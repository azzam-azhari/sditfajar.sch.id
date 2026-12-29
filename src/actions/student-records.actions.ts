'use server';

import { randomUUID } from 'crypto';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { roleHasAllPermissions } from '@/constants/permissions';
import { allowRequest, rateLimitedError } from '@/lib/rate-limit';
import { createClient } from '@/lib/supabase/server';
import { deleteStorageFile, isPathInFolder, uploadStorageFile } from '@/lib/supabase/storage';
import { dbError, invalidIdError, revalidateDashboards, validationError, writeAudit } from '@/lib/actions/helpers';
import type { ActionError, ActionResult } from '@/types/action.types';
import {
  achievementSchema,
  achievementUpdateSchema,
  violationSchema,
  violationUpdateSchema,
  type AchievementInput,
  type AchievementUpdateInput,
  type ViolationInput,
  type ViolationUpdateInput,
} from '@/validations/student-records.schema';

/*
 * Staf boleh mencatat. Siapa yang boleh mengubah/menghapus baris tertentu (guru hanya
 * catatannya sendiri) dijaga RLS (migration 042): baris di luar hak akses kembali 0 baris.
 */
const STAFF = ['super_admin', 'admin', 'guru'] as const;
const BUCKET = 'achievement-photos';

const notAllowed: ActionError = {
  success: false,
  error: 'Data tidak ditemukan atau Anda hanya dapat mengubah catatan yang Anda buat.',
  code: 'FORBIDDEN',
};

async function uploadPhoto(achievementId: string, file: File): Promise<string | ActionError> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  try {
    const { path } = await uploadStorageFile(
      BUCKET,
      `${achievementId}/${randomUUID()}-${safeName}`,
      await file.arrayBuffer(),
      file.name,
      file.type,
      file.size
    );
    return path;
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Gagal mengunggah foto.', code: 'STORAGE_ERROR' };
  }
}

/** photo_path bisa diisi klien lewat API, jadi hanya berkas di folder baris itu sendiri yang boleh dihapus. */
async function removePhotoFile(achievementId: string, path: string | null): Promise<void> {
  if (!path || !isPathInFolder(path, achievementId)) return;
  await deleteStorageFile(BUCKET, path).catch((err) => console.warn('[Action] Gagal menghapus foto prestasi:', err));
}

export async function createAchievementAction(
  input: AchievementInput,
  file: File | null
): Promise<ActionResult<void>> {
  const { user } = await requireRole([...STAFF]);
  const parsed = achievementSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

  // ID dibuat di server agar foto bisa diunggah ke folder baris ini sebelum baris disimpan.
  const id = randomUUID();
  let photoPath: string | null = null;
  if (file && file.size > 0) {
    if (!(await allowRequest('achievementUpload', user.id))) {
      return rateLimitedError('Terlalu banyak unggahan foto prestasi. Silakan coba lagi beberapa saat lagi.');
    }
    const uploaded = await uploadPhoto(id, file);
    if (typeof uploaded !== 'string') return uploaded;
    photoPath = uploaded;
  }

  const supabase = await createClient();
  const { error } = await supabase.from('student_achievements').insert({ id, ...parsed.data, photo_path: photoPath });
  if (error) {
    await removePhotoFile(id, photoPath);
    return dbError(error, 'Gagal menyimpan prestasi.');
  }
  await writeAudit('create_student_achievement', 'student_achievements', id, { student_id: parsed.data.student_id });
  revalidateDashboards();
  return { success: true, data: undefined, message: 'Prestasi berhasil dicatat.' };
}

export async function updateAchievementAction(
  input: AchievementUpdateInput,
  file: File | null,
  removePhoto: boolean
): Promise<ActionResult<void>> {
  const { user, profile } = await requireRole([...STAFF]);
  const parsed = achievementUpdateSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

  const { id, ...fields } = parsed.data;
  const supabase = await createClient();
  const { data: current } = await supabase
    .from('student_achievements')
    .select('photo_path, recorded_by')
    .eq('id', id)
    .maybeSingle();
  if (!current) return notAllowed;
  if (!roleHasAllPermissions(profile.role) && current.recorded_by !== user.id) return notAllowed;

  let newPath: string | null = null;
  if (file && file.size > 0) {
    if (!(await allowRequest('achievementUpload', user.id))) {
      return rateLimitedError('Terlalu banyak unggahan foto prestasi. Silakan coba lagi beberapa saat lagi.');
    }
    const uploaded = await uploadPhoto(id, file);
    if (typeof uploaded !== 'string') return uploaded;
    newPath = uploaded;
  }
  const photoChange = newPath ? { photo_path: newPath } : removePhoto === true ? { photo_path: null } : {};

  const { data, error } = await supabase
    .from('student_achievements')
    .update({ ...fields, ...photoChange })
    .eq('id', id)
    .select('id');
  if (error || !data?.length) {
    await removePhotoFile(id, newPath);
    return error ? dbError(error, 'Gagal memperbarui prestasi.') : notAllowed;
  }
  if ('photo_path' in photoChange) await removePhotoFile(id, current.photo_path);

  await writeAudit('update_student_achievement', 'student_achievements', id, {});
  revalidateDashboards();
  return { success: true, data: undefined, message: 'Prestasi diperbarui.' };
}

export async function deleteAchievementAction(id: string): Promise<ActionResult<void>> {
  await requireRole([...STAFF]);
  const invalidId = invalidIdError(id);
  if (invalidId) return invalidId;

  const supabase = await createClient();
  const { data, error } = await supabase.from('student_achievements').delete().eq('id', id).select('photo_path');
  if (error) return dbError(error, 'Gagal menghapus prestasi.');
  if (!data?.length) return notAllowed;
  await removePhotoFile(id, data[0].photo_path);

  await writeAudit('delete_student_achievement', 'student_achievements', id, {});
  revalidateDashboards();
  return { success: true, data: undefined, message: 'Prestasi dihapus.' };
}

export async function createViolationAction(input: ViolationInput): Promise<ActionResult<void>> {
  await requireRole([...STAFF]);
  const parsed = violationSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

  const supabase = await createClient();
  const { data, error } = await supabase.from('student_violations').insert(parsed.data).select('id').single();
  if (error || !data) return dbError(error, 'Gagal menyimpan pelanggaran.');
  await writeAudit('create_student_violation', 'student_violations', data.id, {
    student_id: parsed.data.student_id,
    points: parsed.data.points,
  });
  revalidateDashboards();
  return { success: true, data: undefined, message: 'Pelanggaran berhasil dicatat.' };
}

export async function updateViolationAction(input: ViolationUpdateInput): Promise<ActionResult<void>> {
  await requireRole([...STAFF]);
  const parsed = violationUpdateSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

  const { id, ...fields } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.from('student_violations').update(fields).eq('id', id).select('id');
  if (error) return dbError(error, 'Gagal memperbarui pelanggaran.');
  if (!data?.length) return notAllowed;

  await writeAudit('update_student_violation', 'student_violations', id, { points: fields.points });
  revalidateDashboards();
  return { success: true, data: undefined, message: 'Pelanggaran diperbarui.' };
}

export async function deleteViolationAction(id: string): Promise<ActionResult<void>> {
  await requireRole([...STAFF]);
  const invalidId = invalidIdError(id);
  if (invalidId) return invalidId;

  const supabase = await createClient();
  const { data, error } = await supabase.from('student_violations').delete().eq('id', id).select('id');
  if (error) return dbError(error, 'Gagal menghapus pelanggaran.');
  if (!data?.length) return notAllowed;

  await writeAudit('delete_student_violation', 'student_violations', id, {});
  revalidateDashboards();
  return { success: true, data: undefined, message: 'Pelanggaran dihapus.' };
}
