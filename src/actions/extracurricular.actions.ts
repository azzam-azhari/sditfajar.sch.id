'use server';

import { randomUUID } from 'crypto';
import { revalidatePath } from 'next/cache';
import { dbError, expireTag, invalidIdError, validationError, writeAudit } from '@/lib/actions/helpers';
import { PUBLIC_EXTRACURRICULARS_TAG } from '@/lib/data/extracurricular';
import { allowRequest, rateLimitedError } from '@/lib/rate-limit';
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
  addExtracurricularMembersSchema,
  extracurricularSchema,
  saveExtracurricularAttendanceSchema,
  type AddExtracurricularMembersInput,
  type ExtracurricularCategory,
  type ExtracurricularIconKey,
  type ExtracurricularInput,
  type SaveExtracurricularAttendanceInput,
} from '@/validations/extracurricular.schema';

export interface ExtracurricularRow {
  id: string;
  slug: string;
  name: string;
  category: ExtracurricularCategory;
  icon_key: ExtracurricularIconKey;
  schedule_text: string;
  target_grades: string;
  description: string;
  cover_url: string | null;
  cover_path: string | null;
  cover_alt: string | null;
  cover_position: string | null;
  coach_teacher_id: string | null;
  coach_name: string | null;
  facility_id: string | null;
  location: string | null;
  quota: number | null;
  sort_order: number;
  is_active: boolean;
  show_on_public: boolean;
  created_at: string;
  updated_at: string;
}

const EX_SELECT =
  'id, slug, name, category, icon_key, schedule_text, target_grades, description, cover_url, cover_path, cover_alt, cover_position, coach_teacher_id, coach_name, facility_id, location, quota, sort_order, is_active, show_on_public, created_at, updated_at';

function mapRow(row: {
  id: string;
  slug: string;
  name: string;
  category: string;
  icon_key: string;
  schedule_text: string;
  target_grades: string;
  description: string;
  cover_url: string | null;
  cover_path: string | null;
  cover_alt: string | null;
  cover_position: string | null;
  coach_teacher_id: string | null;
  coach_name: string | null;
  facility_id: string | null;
  location: string | null;
  quota: number | null;
  sort_order: number;
  is_active: boolean;
  show_on_public: boolean;
  created_at: string;
  updated_at: string;
}): ExtracurricularRow {
  return {
    ...row,
    category: row.category as ExtracurricularCategory,
    icon_key: row.icon_key as ExtracurricularIconKey,
  };
}

function slugifyName(name: string): string {
  const base = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return base || 'ekstrakurikuler';
}

const hasFile = (file: File | null): file is File => Boolean(file && file.size > 0);

async function uploadExtracurricularCover(
  file: File,
  extracurricularId: string
): Promise<{ cover_url: string; cover_path: string } | ActionError> {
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
      `extracurriculars/${extracurricularId}/${randomUUID()}-${safeName}`,
      rawBuffer,
      file.name,
      file.type,
      rawBuffer.byteLength
    );
    return { cover_url: res.publicUrl ?? '', cover_path: res.path };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Gagal mengunggah foto ekstrakurikuler.',
      code: 'STORAGE_ERROR',
    };
  }
}

async function removeCover(extracurricularId: string, path: string | null | undefined): Promise<void> {
  if (!path || !isPathInFolder(path, `extracurriculars/${extracurricularId}`)) return;
  await deleteStorageFile('images', path).catch((err) =>
    console.warn('[Extracurricular] Gagal menghapus foto lama:', err)
  );
}

function revalidateExtracurricularPaths(): void {
  expireTag(PUBLIC_EXTRACURRICULARS_TAG);
  revalidatePath('/ekstrakurikuler');
  revalidatePath('/dashboard', 'layout');
  revalidatePath('/dashboard/admin/ekstrakurikuler');
  revalidatePath('/dashboard/ekstrakurikuler/kehadiran');
  revalidatePath('/dashboard/murid/ekstrakurikuler');
  revalidatePath('/dashboard/wali-murid/ekstrakurikuler');
  revalidatePath('/dashboard/guru');
}

export async function createExtracurricularAction(
  input: ExtracurricularInput,
  coverFile: File | null = null
): Promise<ActionResult<ExtracurricularRow>> {
  const { user } = await requireRole(['admin', 'super_admin']);
  if (!(await allowRequest('extracurricularWrite', user.id))) {
    return rateLimitedError(
      'Terlalu banyak perubahan data ekstrakurikuler. Coba lagi beberapa saat lagi.'
    );
  }

  const parsed = extracurricularSchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error.flatten().fieldErrors);
  }

  const id = randomUUID();
  const slug = `${slugifyName(parsed.data.name)}-${id.slice(0, 6)}`;
  let coverValues: { cover_url: string | null; cover_path: string | null } = {
    cover_url: null,
    cover_path: null,
  };

  if (hasFile(coverFile)) {
    const uploaded = await uploadExtracurricularCover(coverFile, id);
    if ('success' in uploaded) return uploaded;
    coverValues = uploaded;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('extracurriculars')
    .insert({
      id,
      slug,
      ...parsed.data,
      location: parsed.data.facility_id ? null : parsed.data.location,
      cover_url: coverValues.cover_url,
      cover_path: coverValues.cover_path,
    })
    .select(EX_SELECT)
    .single();

  if (error || !data) {
    await removeCover(id, coverValues.cover_path);
    return dbError(error, 'Gagal menambahkan ekstrakurikuler.');
  }

  await writeAudit('create_extracurricular', 'extracurriculars', data.id, {
    name: data.name,
    category: data.category,
    show_on_public: data.show_on_public,
  });

  revalidateExtracurricularPaths();

  return {
    success: true,
    data: mapRow(data),
    message: 'Ekstrakurikuler berhasil ditambahkan.',
  };
}

export async function updateExtracurricularAction(
  id: string,
  input: ExtracurricularInput,
  coverFile: File | null = null,
  removeExistingCover = false
): Promise<ActionResult<ExtracurricularRow>> {
  const { user } = await requireRole(['admin', 'super_admin']);
  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  if (!(await allowRequest('extracurricularWrite', user.id))) {
    return rateLimitedError(
      'Terlalu banyak perubahan data ekstrakurikuler. Coba lagi beberapa saat lagi.'
    );
  }

  const parsed = extracurricularSchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error.flatten().fieldErrors);
  }

  const supabase = await createClient();
  const { data: current } = await supabase
    .from('extracurriculars')
    .select('cover_path')
    .eq('id', id)
    .maybeSingle();
  if (!current) {
    return { success: false, error: 'Ekstrakurikuler tidak ditemukan.', code: 'NOT_FOUND' };
  }

  let newCover: { cover_url: string; cover_path: string } | null = null;
  if (hasFile(coverFile)) {
    const uploaded = await uploadExtracurricularCover(coverFile, id);
    if ('success' in uploaded) return uploaded;
    newCover = uploaded;
  }

  const coverUpdate = newCover
    ? { cover_url: newCover.cover_url, cover_path: newCover.cover_path }
    : removeExistingCover
    ? { cover_url: null, cover_path: null }
    : {};

  const { data, error } = await supabase
    .from('extracurriculars')
    .update({
      ...parsed.data,
      location: parsed.data.facility_id ? null : parsed.data.location,
      ...coverUpdate,
    })
    .eq('id', id)
    .select(EX_SELECT)
    .maybeSingle();

  if (error || !data) {
    await removeCover(id, newCover?.cover_path);
    return error
      ? dbError(error, 'Gagal memperbarui ekstrakurikuler.')
      : { success: false, error: 'Ekstrakurikuler tidak ditemukan.', code: 'NOT_FOUND' };
  }

  if (current.cover_path && (newCover || removeExistingCover)) {
    await removeCover(id, current.cover_path);
  }

  await writeAudit('update_extracurricular', 'extracurriculars', data.id, {
    name: data.name,
    category: data.category,
    is_active: data.is_active,
    show_on_public: data.show_on_public,
  });

  revalidateExtracurricularPaths();

  return {
    success: true,
    data: mapRow(data),
    message: 'Ekstrakurikuler berhasil diperbarui.',
  };
}

export async function deleteExtracurricularAction(
  id: string
): Promise<ActionResult<{ id: string }>> {
  await requireRole(['admin', 'super_admin']);
  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('extracurriculars')
    .delete()
    .eq('id', id)
    .select('id, name, cover_path')
    .maybeSingle();

  if (error) {
    return dbError(error, 'Gagal menghapus ekstrakurikuler.');
  }
  if (!data) {
    return { success: false, error: 'Ekstrakurikuler tidak ditemukan.', code: 'NOT_FOUND' };
  }

  await removeCover(data.id, data.cover_path);

  await writeAudit('delete_extracurricular', 'extracurriculars', data.id, {
    name: data.name,
  });

  revalidateExtracurricularPaths();

  return {
    success: true,
    data: { id: data.id },
    message: 'Ekstrakurikuler berhasil dihapus.',
  };
}

export async function addExtracurricularMembersAction(
  input: AddExtracurricularMembersInput
): Promise<ActionResult<{ added: number }>> {
  await requireRole(['admin', 'super_admin']);
  const parsed = addExtracurricularMembersSchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error.flatten().fieldErrors);
  }

  const supabase = await createClient();
  const { data: activeYear } = await supabase
    .from('academic_years')
    .select('id')
    .eq('is_active', true)
    .limit(1)
    .maybeSingle();
  if (!activeYear) {
    return {
      success: false,
      error: 'Belum ada tahun ajaran aktif. Aktifkan tahun ajaran terlebih dahulu.',
      code: 'VALIDATION_ERROR',
    };
  }

  const rows = Array.from(new Set(parsed.data.student_ids)).map((student_id) => ({
    extracurricular_id: parsed.data.extracurricular_id,
    student_id,
    academic_year_id: activeYear.id,
    is_active: true,
  }));

  const { error } = await supabase
    .from('extracurricular_members')
    .upsert(rows, { onConflict: 'extracurricular_id,student_id,academic_year_id' });

  if (error) {
    return dbError(error, 'Gagal menambahkan peserta ekstrakurikuler.');
  }

  await writeAudit(
    'add_extracurricular_members',
    'extracurricular_members',
    parsed.data.extracurricular_id,
    { count: rows.length, academic_year_id: activeYear.id }
  );

  revalidateExtracurricularPaths();

  return {
    success: true,
    data: { added: rows.length },
    message: `${rows.length} peserta berhasil ditambahkan.`,
  };
}

export async function removeExtracurricularMemberAction(
  memberId: string
): Promise<ActionResult<{ id: string }>> {
  await requireRole(['admin', 'super_admin']);
  const idErr = invalidIdError(memberId);
  if (idErr) return idErr;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('extracurricular_members')
    .delete()
    .eq('id', memberId)
    .select('id, extracurricular_id, student_id')
    .maybeSingle();

  if (error) {
    return dbError(error, 'Gagal mengeluarkan peserta ekstrakurikuler.');
  }
  if (!data) {
    return { success: false, error: 'Data peserta tidak ditemukan.', code: 'NOT_FOUND' };
  }

  await writeAudit('remove_extracurricular_member', 'extracurricular_members', data.id, {
    extracurricular_id: data.extracurricular_id,
    student_id: data.student_id,
  });

  revalidateExtracurricularPaths();

  return {
    success: true,
    data: { id: data.id },
    message: 'Peserta berhasil dihapus dari ekstrakurikuler.',
  };
}

export async function saveExtracurricularAttendanceAction(
  input: SaveExtracurricularAttendanceInput
): Promise<ActionResult<{ saved: number }>> {
  await requireRole(['admin', 'super_admin', 'guru']);
  const parsed = saveExtracurricularAttendanceSchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error.flatten().fieldErrors);
  }

  const supabase = await createClient();
  const { data: activeYear } = await supabase
    .from('academic_years')
    .select('id')
    .eq('is_active', true)
    .limit(1)
    .maybeSingle();
  if (!activeYear) {
    return {
      success: false,
      error: 'Belum ada tahun ajaran aktif. Aktifkan tahun ajaran terlebih dahulu.',
      code: 'VALIDATION_ERROR',
    };
  }

  const rows = parsed.data.records.map((r) => ({
    extracurricular_id: parsed.data.extracurricular_id,
    academic_year_id: activeYear.id,
    attendance_date: parsed.data.attendance_date,
    student_id: r.student_id,
    status: r.status,
    notes: r.notes,
  }));

  const { error } = await supabase
    .from('extracurricular_attendances')
    .upsert(rows, { onConflict: 'extracurricular_id,student_id,attendance_date' });

  if (error) {
    return dbError(error, 'Gagal menyimpan kehadiran ekstrakurikuler.');
  }

  await writeAudit(
    'save_extracurricular_attendance',
    'extracurricular_attendances',
    parsed.data.extracurricular_id,
    { attendance_date: parsed.data.attendance_date, count: rows.length }
  );

  revalidatePath('/dashboard/ekstrakurikuler/kehadiran');
  revalidatePath('/dashboard/murid/ekstrakurikuler');
  revalidatePath('/dashboard/wali-murid/ekstrakurikuler');
  revalidatePath('/dashboard/guru');

  return {
    success: true,
    data: { saved: rows.length },
    message: `Kehadiran ${rows.length} peserta berhasil disimpan.`,
  };
}
