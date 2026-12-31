'use server';

import { randomUUID } from 'crypto';
import { revalidatePath } from 'next/cache';
import { dbError, expireTag, invalidIdError, validationError, writeAudit } from '@/lib/actions/helpers';
import { allowRequest, rateLimitedError } from '@/lib/rate-limit';
import {
  MANAGEMENT_PROFILE_TAG,
  mapManagementMemberRow,
  mapManagementSettingsRow,
  type ManagementMemberItem,
  type ManagementPageSettings,
} from '@/lib/data/management-profile';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import {
  contentMatchesMime,
  deleteStorageFile,
  isPathInFolder,
  uploadStorageFile,
  validateFileServer,
} from '@/lib/supabase/storage';
import type { ActionError, ActionResult } from '@/types/action.types';
import {
  managementMemberSchema,
  managementPageSettingsSchema,
  type ManagementMemberInput,
  type ManagementPageSettingsInput,
} from '@/validations/management-profile.schema';

const MEMBER_SELECT =
  'id, category, name, role_title, education, description, photo_url, photo_path, sort_order, is_active, created_at, updated_at';

const SETTINGS_SELECT =
  'id, page_badge, page_title, page_description, leaders_eyebrow, leaders_title, teachers_eyebrow, teachers_title, teachers_subtitle, commitment_title, commitment_description, updated_at';

const hasFile = (file: File | null | undefined): file is File => Boolean(file && file.size > 0);

function revalidateManagementProfile(): void {
  expireTag(MANAGEMENT_PROFILE_TAG);
  revalidatePath('/profil/manajemen');
  revalidatePath('/dashboard/admin/profil-manajemen');
}

async function uploadManagementPhoto(
  file: File,
  memberId: string
): Promise<{ photo_url: string; photo_path: string } | ActionError> {
  const rawBuffer = Buffer.from(await file.arrayBuffer());
  const validation = validateFileServer(file.name, file.type, rawBuffer.byteLength, 'images');
  if (!validation.valid) {
    return {
      success: false,
      error: validation.error ?? 'Berkas gambar tidak valid.',
      code: 'VALIDATION_ERROR',
    };
  }
  if (!contentMatchesMime(rawBuffer.subarray(0, 16), file.type)) {
    return {
      success: false,
      error: 'Isi berkas tidak sesuai dengan format gambar.',
      code: 'VALIDATION_ERROR',
    };
  }
  try {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const res = await uploadStorageFile(
      'images',
      `management-profiles/${memberId}/${randomUUID()}-${safeName}`,
      rawBuffer,
      file.name,
      file.type,
      rawBuffer.byteLength
    );
    return { photo_url: res.publicUrl ?? '', photo_path: res.path };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Gagal mengunggah foto profil manajemen.',
      code: 'STORAGE_ERROR',
    };
  }
}

async function removeManagementPhoto(memberId: string, path: string | null | undefined): Promise<void> {
  if (!path || !isPathInFolder(path, `management-profiles/${memberId}`)) return;
  await deleteStorageFile('images', path).catch((err) =>
    console.warn('[ManagementProfile] Gagal menghapus foto lama:', err)
  );
}

export async function updateManagementPageSettingsAction(
  input: ManagementPageSettingsInput
): Promise<ActionResult<ManagementPageSettings>> {
  const { user } = await requireRole(['admin', 'super_admin']);

  const parsed = managementPageSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error.flatten().fieldErrors);
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('management_page_settings')
    .upsert(
      {
        singleton_key: 'main',
        page_badge: parsed.data.page_badge,
        page_title: parsed.data.page_title,
        page_description: parsed.data.page_description,
        leaders_eyebrow: parsed.data.leaders_eyebrow,
        leaders_title: parsed.data.leaders_title,
        teachers_eyebrow: parsed.data.teachers_eyebrow,
        teachers_title: parsed.data.teachers_title,
        teachers_subtitle: parsed.data.teachers_subtitle,
        commitment_title: parsed.data.commitment_title,
        commitment_description: parsed.data.commitment_description,
        updated_by: user.id,
      },
      { onConflict: 'singleton_key' }
    )
    .select(SETTINGS_SELECT)
    .single();

  if (error || !data) {
    return dbError(error, 'Gagal menyimpan pengaturan teks halaman Profil Manajemen.');
  }

  await writeAudit('update_management_page_settings', 'management_page_settings', data.id, {
    page_title: parsed.data.page_title,
  });

  revalidateManagementProfile();

  return {
    success: true,
    data: mapManagementSettingsRow(data),
    message: 'Teks halaman Profil Manajemen berhasil diperbarui.',
  };
}

export async function createManagementMemberAction(
  input: ManagementMemberInput,
  photoFile: File | null = null
): Promise<ActionResult<ManagementMemberItem>> {
  const { user } = await requireRole(['admin', 'super_admin']);

  const parsed = managementMemberSchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error.flatten().fieldErrors);
  }

  const memberId = randomUUID();
  let photoUrl: string | null = parsed.data.preset_photo_url;
  let photoPath: string | null = null;

  if (hasFile(photoFile)) {
    if (!(await allowRequest('managementUpload', user.id))) {
      return rateLimitedError('Terlalu banyak unggahan foto profil manajemen. Silakan coba lagi nanti.');
    }
    const uploaded = await uploadManagementPhoto(photoFile, memberId);
    if ('success' in uploaded) return uploaded;
    photoUrl = uploaded.photo_url;
    photoPath = uploaded.photo_path;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('management_members')
    .insert({
      id: memberId,
      category: parsed.data.category,
      name: parsed.data.name,
      role_title: parsed.data.role_title,
      education: parsed.data.education,
      description: parsed.data.description,
      photo_url: photoUrl,
      photo_path: photoPath,
      sort_order: parsed.data.sort_order,
      is_active: parsed.data.is_active,
      created_by: user.id,
      updated_by: user.id,
    })
    .select(MEMBER_SELECT)
    .single();

  if (error || !data) {
    await removeManagementPhoto(memberId, photoPath);
    return dbError(error, 'Gagal menambahkan anggota profil manajemen.');
  }

  await writeAudit('create_management_member', 'management_members', data.id, {
    category: data.category,
    name: data.name,
    role_title: data.role_title,
  });

  revalidateManagementProfile();

  return {
    success: true,
    data: mapManagementMemberRow(data),
    message:
      data.category === 'leader'
        ? 'Pimpinan sekolah berhasil ditambahkan.'
        : 'Dewan guru berhasil ditambahkan.',
  };
}

export async function updateManagementMemberAction(
  id: string,
  input: ManagementMemberInput,
  options: { file?: File | null; removePhoto?: boolean } = {}
): Promise<ActionResult<ManagementMemberItem>> {
  const { user } = await requireRole(['admin', 'super_admin']);

  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  const parsed = managementMemberSchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error.flatten().fieldErrors);
  }

  const supabase = await createClient();
  const { data: existing, error: fetchError } = await supabase
    .from('management_members')
    .select('id, photo_url, photo_path')
    .eq('id', id)
    .maybeSingle();

  if (fetchError) {
    return dbError(fetchError, 'Gagal membaca data anggota.');
  }
  if (!existing) {
    return { success: false, error: 'Data anggota tidak ditemukan.', code: 'NOT_FOUND' };
  }

  let nextPhotoUrl = existing.photo_url;
  let nextPhotoPath = existing.photo_path;
  let uploadedPhotoPath: string | null = null;
  let oldPathToDelete: string | null = null;

  if (hasFile(options.file)) {
    if (!(await allowRequest('managementUpload', user.id))) {
      return rateLimitedError('Terlalu banyak unggahan foto profil manajemen. Silakan coba lagi nanti.');
    }
    const uploaded = await uploadManagementPhoto(options.file, id);
    if ('success' in uploaded) return uploaded;
    uploadedPhotoPath = uploaded.photo_path;
    nextPhotoUrl = uploaded.photo_url;
    nextPhotoPath = uploaded.photo_path;
    oldPathToDelete = existing.photo_path;
  } else if (options.removePhoto) {
    nextPhotoUrl = null;
    nextPhotoPath = null;
    oldPathToDelete = existing.photo_path;
  } else if (
    parsed.data.preset_photo_url &&
    parsed.data.preset_photo_url !== existing.photo_url
  ) {
    nextPhotoUrl = parsed.data.preset_photo_url;
    nextPhotoPath = null;
    oldPathToDelete = existing.photo_path;
  }

  const { data, error } = await supabase
    .from('management_members')
    .update({
      category: parsed.data.category,
      name: parsed.data.name,
      role_title: parsed.data.role_title,
      education: parsed.data.education,
      description: parsed.data.description,
      photo_url: nextPhotoUrl,
      photo_path: nextPhotoPath,
      sort_order: parsed.data.sort_order,
      is_active: parsed.data.is_active,
      updated_by: user.id,
    })
    .eq('id', id)
    .select(MEMBER_SELECT)
    .single();

  if (error || !data) {
    await removeManagementPhoto(id, uploadedPhotoPath);
    return dbError(error, 'Gagal memperbarui anggota profil manajemen.');
  }

  if (oldPathToDelete && oldPathToDelete !== nextPhotoPath) {
    await removeManagementPhoto(id, oldPathToDelete);
  }

  await writeAudit('update_management_member', 'management_members', data.id, {
    category: data.category,
    name: data.name,
    role_title: data.role_title,
  });

  revalidateManagementProfile();

  return {
    success: true,
    data: mapManagementMemberRow(data),
    message: 'Data anggota berhasil diperbarui.',
  };
}

export async function toggleManagementMemberActiveAction(
  id: string,
  isActive: boolean
): Promise<ActionResult<ManagementMemberItem>> {
  const { user } = await requireRole(['admin', 'super_admin']);

  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('management_members')
    .update({
      is_active: Boolean(isActive),
      updated_by: user.id,
    })
    .eq('id', id)
    .select(MEMBER_SELECT)
    .single();

  if (error || !data) {
    return dbError(error, 'Gagal mengubah status tampil anggota.');
  }

  await writeAudit('toggle_management_member', 'management_members', data.id, {
    name: data.name,
    is_active: data.is_active,
  });

  revalidateManagementProfile();

  return {
    success: true,
    data: mapManagementMemberRow(data),
    message: data.is_active
      ? `${data.name} ditampilkan di halaman publik.`
      : `${data.name} disembunyikan dari halaman publik.`,
  };
}

export async function reorderManagementMemberAction(
  id: string,
  direction: 'up' | 'down'
): Promise<ActionResult<ManagementMemberItem[]>> {
  const { user } = await requireRole(['admin', 'super_admin']);

  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  if (direction !== 'up' && direction !== 'down') {
    return { success: false, error: 'Arah urutan tidak valid.', code: 'VALIDATION_ERROR' };
  }

  const supabase = await createClient();
  const { data: target, error: targetError } = await supabase
    .from('management_members')
    .select('id, category, name')
    .eq('id', id)
    .maybeSingle();

  if (targetError) {
    return dbError(targetError, 'Gagal membaca urutan anggota.');
  }
  if (!target) {
    return { success: false, error: 'Data anggota tidak ditemukan.', code: 'NOT_FOUND' };
  }

  const { data: list, error: listError } = await supabase
    .from('management_members')
    .select(MEMBER_SELECT)
    .eq('category', target.category)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });

  if (listError || !list) {
    return dbError(listError, 'Gagal memuat daftar urutan anggota.');
  }

  const idx = list.findIndex((item) => item.id === id);
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (idx === -1 || swapIdx < 0 || swapIdx >= list.length) {
    return {
      success: true,
      data: list.map(mapManagementMemberRow),
      message: 'Urutan tidak berubah.',
    };
  }

  const reordered = [...list];
  const [moved] = reordered.splice(idx, 1);
  reordered.splice(swapIdx, 0, moved);

  const updates = reordered
    .map((item, index) => ({ item, nextOrder: index + 1 }))
    .filter(({ item, nextOrder }) => item.sort_order !== nextOrder);

  for (const { item, nextOrder } of updates) {
    const { error: updateErr } = await supabase
      .from('management_members')
      .update({ sort_order: nextOrder, updated_by: user.id })
      .eq('id', item.id);
    if (updateErr) {
      return dbError(updateErr, 'Gagal memperbarui urutan anggota.');
    }
    item.sort_order = nextOrder;
  }

  await writeAudit('reorder_management_member', 'management_members', id, {
    category: target.category,
    name: target.name,
    direction,
  });

  revalidateManagementProfile();

  return {
    success: true,
    data: reordered.map(mapManagementMemberRow),
    message: 'Urutan berhasil diperbarui.',
  };
}

export async function deleteManagementMemberAction(
  id: string
): Promise<ActionResult<{ id: string }>> {
  await requireRole(['admin', 'super_admin']);

  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  const supabase = await createClient();
  const { data: existing, error: fetchError } = await supabase
    .from('management_members')
    .select('id, name, category, photo_path')
    .eq('id', id)
    .maybeSingle();

  if (fetchError) {
    return dbError(fetchError, 'Gagal membaca data anggota.');
  }
  if (!existing) {
    return { success: false, error: 'Data anggota tidak ditemukan.', code: 'NOT_FOUND' };
  }

  const { error: deleteError } = await supabase
    .from('management_members')
    .delete()
    .eq('id', id);

  if (deleteError) {
    return dbError(deleteError, 'Gagal menghapus anggota profil manajemen.');
  }

  await removeManagementPhoto(id, existing.photo_path);

  await writeAudit('delete_management_member', 'management_members', id, {
    category: existing.category,
    name: existing.name,
  });

  revalidateManagementProfile();

  return {
    success: true,
    data: { id },
    message: `${existing.name} berhasil dihapus.`,
  };
}
