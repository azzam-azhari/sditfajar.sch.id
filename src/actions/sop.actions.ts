'use server';

import { randomUUID } from 'crypto';
import { revalidatePath } from 'next/cache';
import { dbError, invalidIdError, validationError, writeAudit } from '@/lib/actions/helpers';
import { allowRequest, rateLimitedError } from '@/lib/rate-limit';
import {
  getPermissionsForProfile,
  requirePermission,
  requireUser,
} from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import {
  createAdminSignedUrl,
  deleteStorageFile,
  isPathInFolder,
  uploadStorageFile,
} from '@/lib/supabase/storage';
import type { ActionError, ActionResult } from '@/types/action.types';
import {
  sopSchema,
  type SopCategory,
  type SopInput,
  type SopStatus,
} from '@/validations/sop.schema';

export interface SopRow {
  id: string;
  code: string;
  title: string;
  category: SopCategory;
  summary: string | null;
  legal_basis: string | null;
  responsible_party: string | null;
  content: string;
  version: string;
  effective_date: string;
  review_date: string | null;
  status: SopStatus;
  attachment_path: string | null;
  created_at: string;
  updated_at: string;
}

const BUCKET = 'sop-files';
const SOP_SELECT =
  'id, code, title, category, summary, legal_basis, responsible_party, content, version, effective_date, review_date, status, attachment_path, created_at, updated_at';

function mapRow(row: {
  id: string;
  code: string;
  title: string;
  category: string;
  summary: string | null;
  legal_basis: string | null;
  responsible_party: string | null;
  content: string;
  version: string;
  effective_date: string;
  review_date: string | null;
  status: string;
  attachment_path: string | null;
  created_at: string;
  updated_at: string;
}): SopRow {
  return {
    ...row,
    category: row.category as SopCategory,
    status: row.status as SopStatus,
  };
}

async function uploadSopAttachment(sopId: string, file: File): Promise<string | ActionError> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  try {
    const { path } = await uploadStorageFile(
      BUCKET,
      `${sopId}/${randomUUID()}-${safeName}`,
      await file.arrayBuffer(),
      file.name,
      file.type,
      file.size
    );
    return path;
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Gagal mengunggah lampiran PDF SOP.',
      code: 'STORAGE_ERROR',
    };
  }
}

async function removeSopAttachmentFile(sopId: string, path: string | null): Promise<void> {
  if (!path || !isPathInFolder(path, sopId)) return;
  await deleteStorageFile(BUCKET, path).catch((err) =>
    console.warn('[SOP] Gagal menghapus lampiran lama:', err)
  );
}

export async function createSopAction(
  input: SopInput,
  file: File | null
): Promise<ActionResult<SopRow>> {
  const { user } = await requirePermission('sop.kelola');

  const parsed = sopSchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error.flatten().fieldErrors);
  }

  const id = randomUUID();
  let attachmentPath: string | null = null;
  if (file && file.size > 0) {
    if (!(await allowRequest('sopUpload', user.id))) {
      return rateLimitedError(
        'Terlalu banyak unggahan lampiran SOP. Silakan coba lagi beberapa saat lagi.'
      );
    }
    const uploaded = await uploadSopAttachment(id, file);
    if (typeof uploaded !== 'string') return uploaded;
    attachmentPath = uploaded;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('school_sops')
    .insert({
      id,
      ...parsed.data,
      attachment_path: attachmentPath,
    })
    .select(SOP_SELECT)
    .single();

  if (error || !data) {
    await removeSopAttachmentFile(id, attachmentPath);
    if (error?.code === '23505') {
      return {
        success: false,
        error: `Kode SOP "${parsed.data.code}" sudah digunakan. Gunakan kode lain.`,
        fieldErrors: { code: ['Kode SOP sudah digunakan.'] },
        code: 'DUPLICATE_ENTRY',
      };
    }
    return dbError(error, 'Gagal menambahkan SOP sekolah.');
  }

  await writeAudit('create_school_sop', 'school_sops', data.id, {
    code: data.code,
    title: data.title,
    status: data.status,
  });

  revalidatePath('/dashboard/sop-sekolah');

  return {
    success: true,
    data: mapRow(data),
    message: 'SOP sekolah berhasil ditambahkan.',
  };
}

export async function updateSopAction(
  id: string,
  input: SopInput,
  file: File | null,
  removeAttachment: boolean
): Promise<ActionResult<SopRow>> {
  const { user } = await requirePermission('sop.kelola');

  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  const parsed = sopSchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error.flatten().fieldErrors);
  }

  const supabase = await createClient();
  const { data: current } = await supabase
    .from('school_sops')
    .select('attachment_path')
    .eq('id', id)
    .maybeSingle();
  if (!current) {
    return { success: false, error: 'SOP tidak ditemukan.', code: 'NOT_FOUND' };
  }

  let newPath: string | null = null;
  if (file && file.size > 0) {
    if (!(await allowRequest('sopUpload', user.id))) {
      return rateLimitedError(
        'Terlalu banyak unggahan lampiran SOP. Silakan coba lagi beberapa saat lagi.'
      );
    }
    const uploaded = await uploadSopAttachment(id, file);
    if (typeof uploaded !== 'string') return uploaded;
    newPath = uploaded;
  }

  const attachmentChange = newPath
    ? { attachment_path: newPath }
    : removeAttachment
    ? { attachment_path: null }
    : {};

  const { data, error } = await supabase
    .from('school_sops')
    .update({
      ...parsed.data,
      ...attachmentChange,
    })
    .eq('id', id)
    .select(SOP_SELECT)
    .maybeSingle();

  if (error || !data) {
    await removeSopAttachmentFile(id, newPath);
    if (error?.code === '23505') {
      return {
        success: false,
        error: `Kode SOP "${parsed.data.code}" sudah digunakan. Gunakan kode lain.`,
        fieldErrors: { code: ['Kode SOP sudah digunakan.'] },
        code: 'DUPLICATE_ENTRY',
      };
    }
    return error
      ? dbError(error, 'Gagal memperbarui SOP sekolah.')
      : { success: false, error: 'SOP tidak ditemukan.', code: 'NOT_FOUND' };
  }

  if (current.attachment_path && (newPath || removeAttachment)) {
    await removeSopAttachmentFile(id, current.attachment_path);
  }

  await writeAudit('update_school_sop', 'school_sops', data.id, {
    code: data.code,
    title: data.title,
    version: data.version,
    status: data.status,
  });

  revalidatePath('/dashboard/sop-sekolah');

  return {
    success: true,
    data: mapRow(data),
    message: 'SOP sekolah berhasil diperbarui.',
  };
}

export async function deleteSopAction(id: string): Promise<ActionResult<{ id: string }>> {
  await requirePermission('sop.kelola');

  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('school_sops')
    .delete()
    .eq('id', id)
    .select('id, code, title, attachment_path')
    .maybeSingle();

  if (error) {
    return dbError(error, 'Gagal menghapus SOP sekolah.');
  }
  if (!data) {
    return { success: false, error: 'SOP tidak ditemukan.', code: 'NOT_FOUND' };
  }

  await removeSopAttachmentFile(data.id, data.attachment_path);

  await writeAudit('delete_school_sop', 'school_sops', data.id, {
    code: data.code,
    title: data.title,
  });

  revalidatePath('/dashboard/sop-sekolah');

  return {
    success: true,
    data: { id: data.id },
    message: 'SOP sekolah berhasil dihapus.',
  };
}

export async function getSopAttachmentSignedUrlAction(
  id: string
): Promise<ActionResult<{ url: string }>> {
  const { profile } = await requireUser();
  const permissions = await getPermissionsForProfile(profile.id, profile.role);
  if (!permissions.includes('sop.kelola') && !permissions.includes('laporan.lihat_semua')) {
    return {
      success: false,
      error: 'Anda tidak memiliki akses untuk membuka lampiran SOP.',
      code: 'FORBIDDEN',
    };
  }

  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('school_sops')
    .select('id, attachment_path')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    return dbError(error, 'Gagal memuat lampiran SOP.');
  }
  if (!data || !data.attachment_path || !isPathInFolder(data.attachment_path, data.id)) {
    return {
      success: false,
      error: 'Lampiran PDF SOP tidak ditemukan.',
      code: 'NOT_FOUND',
    };
  }

  try {
    const url = await createAdminSignedUrl(BUCKET, data.attachment_path, 300);
    return { success: true, data: { url } };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Gagal membuat tautan lampiran PDF.',
      code: 'STORAGE_ERROR',
    };
  }
}
