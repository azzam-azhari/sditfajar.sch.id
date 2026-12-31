'use server';

import { revalidatePath } from 'next/cache';
import { getPermissionsForProfile, requireUser } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { dbError, revalidateDashboards, validationError, writeAudit } from '@/lib/actions/helpers';
import type { ActionError, ActionResult } from '@/types/action.types';
import { HOMEROOM_POSITION_CODE, type Permission } from '@/constants/permissions';
import { releaseClassroomHomeroom, setClassroomHomeroom } from '@/lib/actions/homeroom-sync';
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
 * Jabatan & penugasan: super admin, admin, dan guru yang jabatannya punya permission jabatan.kelola
 * (RLS has_permission('jabatan.kelola')).
 * Hak akses jabatan (position_permissions): hanya super admin (RLS is_super_admin()), agar
 * pemegang jabatan.kelola tidak bisa menambah hak akses jabatannya sendiri.
 */

const PAGE_PATHS = ['/dashboard/admin/guru', '/dashboard/admin/jabatan', '/dashboard/admin/rombel'];

type PositionManager = { ok: true; isAdmin: boolean; isSuperAdmin: boolean; ownTeacherId: string | null };

const PERMISSIONS_FORBIDDEN: ActionError = {
  success: false,
  error: 'Hanya super admin yang dapat mengatur hak akses jabatan.',
  code: 'FORBIDDEN',
};

async function requirePositionManager(): Promise<PositionManager | ActionError> {
  const { profile } = await requireUser();
  const permissions = await getPermissionsForProfile(profile.id, profile.role);
  if (!permissions.includes('jabatan.kelola')) {
    return { success: false, error: 'Anda tidak memiliki hak akses Kelola Jabatan.', code: 'FORBIDDEN' };
  }
  const isSuperAdmin = profile.role === 'super_admin';
  const isAdmin = profile.role === 'admin' || isSuperAdmin;
  if (isAdmin) return { ok: true, isAdmin, isSuperAdmin, ownTeacherId: null };
  const { data: teacher } = await (await createClient())
    .from('teachers')
    .select('id')
    .eq('profile_id', profile.id)
    .maybeSingle();
  return { ok: true, isAdmin, isSuperAdmin, ownTeacherId: teacher?.id ?? null };
}

/*
 * Guru ber-jabatan.kelola tidak boleh mengubah jabatan yang ia pegang sendiri maupun
 * penugasan jabatannya sendiri; jika boleh, ia bisa menambah hak akses apa pun ke dirinya.
 * RLS (migration 030) menegakkan aturan yang sama; cek di sini memberi pesan yang jelas dan
 * melindungi sinkronisasi wali kelas yang memakai service role.
 */
const SELF_ESCALATION_ERROR: ActionError = {
  success: false,
  error: 'Jabatan yang Anda pegang dan penugasan jabatan Anda sendiri hanya dapat diubah oleh admin.',
  code: 'FORBIDDEN',
};

async function holdsPosition(manager: PositionManager, positionId: string): Promise<boolean> {
  if (manager.isAdmin) return false;
  if (!manager.ownTeacherId) return false;
  const { count } = await (await createClient())
    .from('teacher_positions')
    .select('id', { count: 'exact', head: true })
    .eq('teacher_id', manager.ownTeacherId)
    .eq('position_id', positionId);
  return (count ?? 0) > 0;
}

function isOwnAssignment(manager: PositionManager, teacherId: string): boolean {
  return !manager.isAdmin && manager.ownTeacherId === teacherId;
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
  if (permissions && !guard.isSuperAdmin) return PERMISSIONS_FORBIDDEN;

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

  if (permissions) {
    const syncError = await syncPositionPermissions(data.id, permissions);
    if (syncError) return syncError;
  }

  await writeAudit('create_position', 'positions', data.id, {
    code: values.code,
    name: values.name,
    ...(permissions ? { permissions: permissions.join(',') } : {}),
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
  if (permissions && !guard.isSuperAdmin) return PERMISSIONS_FORBIDDEN;
  if (await holdsPosition(guard, id)) return SELF_ESCALATION_ERROR;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('positions')
    .update({ ...values, description: values.description || null })
    .eq('id', id)
    .select('id');
  if (error) return dbError(error, 'Gagal memperbarui jabatan.');
  if (!data?.length) return { success: false, error: 'Jabatan tidak ditemukan.', code: 'NOT_FOUND' };

  if (permissions) {
    const syncError = await syncPositionPermissions(id, permissions);
    if (syncError) return syncError;
  }

  await writeAudit('update_position', 'positions', id, {
    name: values.name,
    is_active: values.is_active,
    ...(permissions ? { permissions: permissions.join(',') } : {}),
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
  if (await holdsPosition(guard, id)) return SELF_ESCALATION_ERROR;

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
  if (isOwnAssignment(guard, parsed.data.teacher_id)) return SELF_ESCALATION_ERROR;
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

  const { data: position, error: positionError } = await supabase
    .from('positions')
    .select('code, is_active')
    .eq('id', parsed.data.position_id)
    .maybeSingle();
  if (positionError) return dbError(positionError, 'Gagal memuat jabatan.');
  if (!position?.is_active) return { success: false, error: 'Jabatan tidak ditemukan atau nonaktif.', code: 'NOT_FOUND' };

  // Wali Kelas selalu terikat rombel dan disinkronkan dengan wali kelas di halaman Rombel.
  if (position.code === HOMEROOM_POSITION_CODE) {
    const classroomId = parsed.data.classroom_id;
    if (!classroomId) {
      return {
        success: false,
        error: 'Pilih rombel untuk jabatan Wali Kelas.',
        fieldErrors: { classroom_id: ['Pilih rombel untuk jabatan Wali Kelas.'] },
        code: 'VALIDATION_ERROR',
      };
    }
    const { data: classroom, error: classroomError } = await supabase
      .from('classrooms')
      .select('name, homeroom_teacher_id, academic_year_id')
      .eq('id', classroomId)
      .maybeSingle();
    if (classroomError) return dbError(classroomError, 'Gagal memuat rombel.');
    if (!classroom) return { success: false, error: 'Rombel tidak ditemukan.', code: 'NOT_FOUND' };
    if (classroom.academic_year_id !== activeYear.id) {
      return {
        success: false,
        error: 'Rombel wali kelas harus berasal dari tahun ajaran aktif.',
        code: 'VALIDATION_ERROR',
      };
    }
    if (classroom.homeroom_teacher_id === parsed.data.teacher_id) {
      return { success: false, error: `Guru ini sudah menjadi wali kelas ${classroom.name}.`, code: 'DUPLICATE_ENTRY' };
    }

    const syncError = await setClassroomHomeroom(classroomId, parsed.data.teacher_id);
    if (syncError) return syncError;
    await writeAudit('assign_homeroom_teacher', 'classrooms', classroomId, {
      teacher_id: parsed.data.teacher_id,
      previous_teacher_id: classroom.homeroom_teacher_id,
    });
    revalidatePositions();
    return {
      success: true,
      data: { id: classroomId },
      message: `Ditetapkan sebagai wali kelas ${classroom.name}.`,
    };
  }

  // Jabatan selain Wali Kelas tidak terikat rombel dan selalu masuk ke tahun ajaran aktif.
  const values = {
    teacher_id: parsed.data.teacher_id,
    position_id: parsed.data.position_id,
    classroom_id: null,
    academic_year_id: activeYear.id,
  };

  let existingQuery = supabase
    .from('teacher_positions')
    .select('id, is_active')
    .eq('teacher_id', values.teacher_id)
    .eq('position_id', values.position_id);
  existingQuery = existingQuery.is('classroom_id', null);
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
  if (!guard.isAdmin) {
    const { data: target } = await supabase.from('teacher_positions').select('teacher_id').eq('id', assignmentId).maybeSingle();
    if (target && isOwnAssignment(guard, target.teacher_id)) return SELF_ESCALATION_ERROR;
  }
  const { data, error } = await supabase
    .from('teacher_positions')
    .update({ is_active: isActive })
    .eq('id', assignmentId)
    .select('teacher_id, classroom_id, positions ( code )');
  if (error) return dbError(error, 'Gagal mengubah status jabatan guru.');
  if (!data?.length) return { success: false, error: 'Penugasan jabatan tidak ditemukan.', code: 'NOT_FOUND' };

  // Wali kelas ber-rombel: samakan wali kelas di halaman Rombel.
  const row = data[0];
  const rowPosition = Array.isArray(row.positions) ? row.positions[0] : row.positions;
  if (rowPosition?.code === HOMEROOM_POSITION_CODE && row.classroom_id) {
    const syncError = isActive
      ? await setClassroomHomeroom(row.classroom_id, row.teacher_id)
      : await releaseClassroomHomeroom(row.classroom_id, row.teacher_id);
    if (syncError) return syncError;
  }

  await writeAudit(isActive ? 'activate_teacher_position' : 'deactivate_teacher_position', 'teacher_positions', assignmentId, {});
  revalidatePositions();
  return { success: true, data: undefined, message: 'Status jabatan guru berhasil diubah.' };
}
