'use server';

import { revalidatePath } from 'next/cache';
import { getPermissionsForProfile, requireUser } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { dbError, revalidateDashboards, validationError, writeAudit } from '@/lib/actions/helpers';
import type { ActionError, ActionResult } from '@/types/action.types';
import type { Permission } from '@/constants/permissions';
import {
  assignTeacherPositionSchema,
  createPositionSchema,
  updatePositionSchema,
  type AssignTeacherPositionInput,
  type CreatePositionInput,
  type UpdatePositionInput,
} from '@/validations/position.schema';

/**
 * CRUD jabatan guru, hak akses jabatan, dan penugasan jabatan ke guru.
 * Boleh: super admin, admin, dan guru yang jabatannya punya permission jabatan.kelola.
 * RLS (has_permission('jabatan.kelola')) menegakkan aturan yang sama di database.
 */

const PAGE_PATHS = ['/dashboard/admin/guru', '/dashboard/admin/jabatan'];

async function requirePositionManager(): Promise<{ ok: true } | ActionError> {
  const { profile } = await requireUser();
  const permissions = await getPermissionsForProfile(profile.id, profile.role);
  if (!permissions.includes('jabatan.kelola')) {
    return { success: false, error: 'Anda tidak memiliki hak akses Kelola Jabatan.', code: 'FORBIDDEN' };
  }
  return { ok: true };
}

function revalidatePositions() {
  for (const path of PAGE_PATHS) revalidatePath(path);
  // Menu & halaman berbasis permission ikut berubah.
  revalidateDashboards();
}

/** Samakan isi position_permissions dengan daftar permission yang dipilih. */
async function syncPositionPermissions(positionId: string, permissions: Permission[]): Promise<ActionError | null> {
  const supabase = await createClient();
  let remove = supabase.from('position_permissions').delete().eq('position_id', positionId);
  if (permissions.length > 0) {
    remove = remove.not('permission_code', 'in', `(${permissions.map((p) => `"${p}"`).join(',')})`);
  }
  const { error: deleteError } = await remove;
  if (deleteError) return dbError(deleteError, 'Gagal memperbarui hak akses jabatan.');

  if (permissions.length > 0) {
    const { error: insertError } = await supabase
      .from('position_permissions')
      .upsert(
        permissions.map((code) => ({ position_id: positionId, permission_code: code })),
        { onConflict: 'position_id,permission_code', ignoreDuplicates: true }
      );
    if (insertError) return dbError(insertError, 'Gagal memperbarui hak akses jabatan.');
  }
  return null;
}

export async function createPositionAction(input: CreatePositionInput): Promise<ActionResult<{ id: string }>> {
  const guard = await requirePositionManager();
  if ('success' in guard) return guard;
  const parsed = createPositionSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);
  const { permissions, ...values } = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('positions')
    .insert({ ...values, description: values.description || null })
    .select('id')
    .single();
  if (error || !data) {
    if (error?.code === '23505') {
      return { success: false, error: `Kode jabatan "${values.code}" sudah dipakai.`, code: 'DUPLICATE_ENTRY' };
    }
    return dbError(error, 'Gagal membuat jabatan.');
  }

  const syncError = await syncPositionPermissions(data.id, permissions);
  if (syncError) return syncError;

  await writeAudit('create_position', 'positions', data.id, {
    code: values.code,
    name: values.name,
    permissions: permissions.join(','),
  });
  revalidatePositions();
  return { success: true, data: { id: data.id }, message: `Jabatan ${values.name} berhasil dibuat.` };
}

export async function updatePositionAction(input: UpdatePositionInput): Promise<ActionResult<void>> {
  const guard = await requirePositionManager();
  if ('success' in guard) return guard;
  const parsed = updatePositionSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);
  const { id, permissions, ...values } = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('positions')
    .update({ ...values, description: values.description || null })
    .eq('id', id)
    .select('id');
  if (error) return dbError(error, 'Gagal memperbarui jabatan.');
  if (!data?.length) return { success: false, error: 'Jabatan tidak ditemukan.', code: 'NOT_FOUND' };

  const syncError = await syncPositionPermissions(id, permissions);
  if (syncError) return syncError;

  await writeAudit('update_position', 'positions', id, {
    name: values.name,
    is_active: values.is_active,
    permissions: permissions.join(','),
  });
  revalidatePositions();
  return { success: true, data: undefined, message: `Jabatan ${values.name} berhasil diperbarui.` };
}

export async function togglePositionStatusAction(id: string, isActive: boolean): Promise<ActionResult<void>> {
  const guard = await requirePositionManager();
  if ('success' in guard) return guard;
  const parsed = updatePositionSchema.shape.id.safeParse(id);
  if (!parsed.success || typeof isActive !== 'boolean') {
    return { success: false, error: 'Data tidak valid.', code: 'VALIDATION_ERROR' };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.from('positions').update({ is_active: isActive }).eq('id', id).select('id');
  if (error) return dbError(error, 'Gagal mengubah status jabatan.');
  if (!data?.length) return { success: false, error: 'Jabatan tidak ditemukan.', code: 'NOT_FOUND' };

  await writeAudit(isActive ? 'activate_position' : 'deactivate_position', 'positions', id, {});
  revalidatePositions();
  return { success: true, data: undefined, message: isActive ? 'Jabatan diaktifkan.' : 'Jabatan dinonaktifkan.' };
}

/** Hapus hanya jabatan yang belum pernah ditugaskan; selain itu nonaktifkan agar riwayat tetap ada. */
export async function deletePositionAction(id: string): Promise<ActionResult<void>> {
  const guard = await requirePositionManager();
  if ('success' in guard) return guard;
  const parsed = updatePositionSchema.shape.id.safeParse(id);
  if (!parsed.success) return { success: false, error: 'ID jabatan tidak valid.', code: 'VALIDATION_ERROR' };

  const supabase = await createClient();
  const { count, error: countError } = await supabase
    .from('teacher_positions')
    .select('id', { count: 'exact', head: true })
    .eq('position_id', id);
  if (countError) return dbError(countError, 'Gagal memeriksa penugasan jabatan.');
  if ((count ?? 0) > 0) {
    return {
      success: false,
      error: 'Jabatan ini sudah pernah ditugaskan ke guru. Nonaktifkan saja agar riwayat penugasan tetap tersimpan.',
      code: 'VALIDATION_ERROR',
    };
  }

  const { data, error } = await supabase.from('positions').delete().eq('id', id).select('code');
  if (error) return dbError(error, 'Gagal menghapus jabatan.');
  if (!data?.length) return { success: false, error: 'Jabatan tidak ditemukan.', code: 'NOT_FOUND' };

  await writeAudit('delete_position', 'positions', id, { code: data[0].code });
  revalidatePositions();
  return { success: true, data: undefined, message: 'Jabatan berhasil dihapus.' };
}

/** Tetapkan jabatan ke guru. Kombinasi yang sudah ada diaktifkan kembali, bukan diduplikasi. */
export async function assignTeacherPositionAction(
  input: AssignTeacherPositionInput
): Promise<ActionResult<{ id: string }>> {
  const guard = await requirePositionManager();
  if ('success' in guard) return guard;
  const parsed = assignTeacherPositionSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);
  const values = {
    teacher_id: parsed.data.teacher_id,
    position_id: parsed.data.position_id,
    classroom_id: parsed.data.classroom_id ?? null,
    academic_year_id: parsed.data.academic_year_id ?? null,
  };

  const supabase = await createClient();
  let existingQuery = supabase
    .from('teacher_positions')
    .select('id, is_active')
    .eq('teacher_id', values.teacher_id)
    .eq('position_id', values.position_id);
  existingQuery = values.classroom_id
    ? existingQuery.eq('classroom_id', values.classroom_id)
    : existingQuery.is('classroom_id', null);
  existingQuery = values.academic_year_id
    ? existingQuery.eq('academic_year_id', values.academic_year_id)
    : existingQuery.is('academic_year_id', null);
  const { data: existing, error: existingError } = await existingQuery.limit(1).maybeSingle();
  if (existingError) return dbError(existingError, 'Gagal memeriksa penugasan jabatan.');

  if (existing) {
    if (existing.is_active) {
      return { success: false, error: 'Guru ini sudah memegang jabatan tersebut.', code: 'DUPLICATE_ENTRY' };
    }
    const { error } = await supabase.from('teacher_positions').update({ is_active: true }).eq('id', existing.id);
    if (error) return dbError(error, 'Gagal mengaktifkan kembali jabatan guru.');
    await writeAudit('activate_teacher_position', 'teacher_positions', existing.id, values);
    revalidatePositions();
    return { success: true, data: { id: existing.id }, message: 'Jabatan guru diaktifkan kembali.' };
  }

  const { data, error } = await supabase
    .from('teacher_positions')
    .insert({ ...values, is_active: true })
    .select('id')
    .single();
  if (error || !data) return dbError(error, 'Gagal menetapkan jabatan guru.');

  await writeAudit('assign_teacher_position', 'teacher_positions', data.id, values);
  revalidatePositions();
  return { success: true, data: { id: data.id }, message: 'Jabatan guru berhasil ditetapkan.' };
}

export async function toggleTeacherPositionAction(
  assignmentId: string,
  isActive: boolean
): Promise<ActionResult<void>> {
  const guard = await requirePositionManager();
  if ('success' in guard) return guard;
  const parsed = assignTeacherPositionSchema.shape.teacher_id.safeParse(assignmentId);
  if (!parsed.success || typeof isActive !== 'boolean') {
    return { success: false, error: 'Data tidak valid.', code: 'VALIDATION_ERROR' };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('teacher_positions')
    .update({ is_active: isActive })
    .eq('id', assignmentId)
    .select('id');
  if (error) return dbError(error, 'Gagal mengubah status jabatan guru.');
  if (!data?.length) return { success: false, error: 'Penugasan jabatan tidak ditemukan.', code: 'NOT_FOUND' };

  await writeAudit(isActive ? 'activate_teacher_position' : 'deactivate_teacher_position', 'teacher_positions', assignmentId, {});
  revalidatePositions();
  return { success: true, data: undefined, message: 'Status jabatan guru berhasil diubah.' };
}
