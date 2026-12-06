'use server';

import { revalidatePath } from 'next/cache';
import { createStaffUser, generateTemporaryPassword } from '@/lib/actions/staff-user';
import { dbError, validationError, writeAudit } from '@/lib/actions/helpers';
import { normalizePhone } from '@/lib/phone';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireUser } from '@/lib/supabase/auth-helpers';
import type { ActionError, ActionResult } from '@/types/action.types';
import {
  createTeacherSchema,
  updateTeacherSchema,
  type CreateTeacherInput,
  type UpdateTeacherInput,
} from '@/validations/teacher.schema';

/**
 * Pusat data guru: tambah, ubah data akun & biodata, reset password, hapus.
 * Hanya admin & super admin. Guru ber-izin jabatan.kelola cukup mengatur jabatan
 * lewat position.actions.
 */

async function requireAccountManager(): Promise<{ actorId: string } | ActionError> {
  const { user, profile } = await requireUser();
  if (profile.role !== 'admin' && profile.role !== 'super_admin') {
    return { success: false, error: 'Hanya Admin yang dapat mengelola akun guru.', code: 'FORBIDDEN' };
  }
  return { actorId: user.id };
}

function revalidateTeacherPages() {
  revalidatePath('/dashboard/admin/guru');
  revalidatePath('/dashboard/admin/jabatan');
  revalidatePath('/dashboard/super-admin/users');
}

type TeacherRef = { id: string; profile_id: string; name: string; role: string };

async function findTeacher(teacherId: string): Promise<TeacherRef | ActionError> {
  if (!updateTeacherSchema.shape.id.safeParse(teacherId).success) {
    return { success: false, error: 'Guru tidak valid.', code: 'VALIDATION_ERROR' };
  }
  const { data, error } = await createAdminClient()
    .from('teachers')
    .select('id, profile_id, profiles!inner ( name, role )')
    .eq('id', teacherId)
    .maybeSingle();
  if (error) return dbError(error, 'Gagal memuat data guru.');
  if (!data) return { success: false, error: 'Data guru tidak ditemukan.', code: 'NOT_FOUND' };
  const profile = (Array.isArray(data.profiles) ? data.profiles[0] : data.profiles) as { name: string; role: string };
  return { id: data.id, profile_id: data.profile_id, name: profile.name, role: profile.role };
}

export async function createTeacherAction(
  input: CreateTeacherInput
): Promise<ActionResult<{ userId: string; defaultPassword: string }>> {
  const guard = await requireAccountManager();
  if ('success' in guard) return guard;
  const parsed = createTeacherSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

  const res = await createStaffUser({ ...parsed.data, role: 'guru' });
  if (!res.success) return res;

  await writeAudit('create_teacher', 'profiles', res.data.userId, {
    name: parsed.data.name,
    email: parsed.data.email,
  });
  revalidateTeacherPages();
  return { ...res, message: `Guru ${parsed.data.name} berhasil ditambahkan.` };
}

export async function updateTeacherAction(input: UpdateTeacherInput): Promise<ActionResult<void>> {
  const guard = await requireAccountManager();
  if ('success' in guard) return guard;
  const parsed = updateTeacherSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);
  const data = parsed.data;

  const teacher = await findTeacher(data.id);
  if ('success' in teacher) return teacher;
  if (teacher.role === 'super_admin') {
    return { success: false, error: 'Akun Super Admin tidak dapat diubah dari sini.', code: 'FORBIDDEN' };
  }
  if (teacher.profile_id === guard.actorId && !data.is_active) {
    return { success: false, error: 'Anda tidak dapat menonaktifkan akun Anda sendiri.', code: 'FORBIDDEN' };
  }

  const admin = createAdminClient();

  const { data: takenNuptk } = await admin
    .from('teachers')
    .select('id')
    .eq('nuptk', data.nuptk)
    .neq('id', teacher.id)
    .maybeSingle();
  if (takenNuptk) return { success: false, error: 'NUPTK sudah terdaftar untuk guru lain.', code: 'DUPLICATE_ENTRY' };

  // 1. Akun auth: email & (opsional) password baru.
  const { error: authError } = await admin.auth.admin.updateUserById(teacher.profile_id, {
    email: data.email,
    email_confirm: true,
    ...(data.password ? { password: data.password } : {}),
  });
  if (authError) {
    const duplicate = /already|registered|exists/i.test(authError.message);
    return {
      success: false,
      error: duplicate ? 'Email sudah dipakai akun lain.' : authError.message,
      code: duplicate ? 'DUPLICATE_ENTRY' : 'SERVER_ERROR',
    };
  }

  // 2. Profil.
  const { error: profileError } = await admin
    .from('profiles')
    .update({
      name: data.name,
      email: data.email,
      login_identifier: data.email,
      phone: data.phone ? normalizePhone(data.phone) : null,
      is_active: data.is_active,
      must_change_password: data.must_change_password,
    })
    .eq('id', teacher.profile_id);
  if (profileError) return dbError(profileError, 'Gagal memperbarui profil guru.');

  // 3. Data pokok guru.
  const { error: teacherError } = await admin
    .from('teachers')
    .update({ nuptk: data.nuptk, bio: data.bio || null, is_active: data.is_active })
    .eq('id', teacher.id);
  if (teacherError) return dbError(teacherError, 'Gagal memperbarui data guru.');

  await writeAudit('update_teacher', 'teachers', teacher.id, {
    name: data.name,
    email: data.email,
    is_active: data.is_active,
    password_changed: Boolean(data.password),
  });
  revalidateTeacherPages();
  return { success: true, data: undefined, message: `Data ${data.name} berhasil diperbarui.` };
}

export async function resetTeacherPasswordAction(
  teacherId: string
): Promise<ActionResult<{ temporaryPassword: string }>> {
  const guard = await requireAccountManager();
  if ('success' in guard) return guard;
  const teacher = await findTeacher(teacherId);
  if ('success' in teacher) return teacher;

  const admin = createAdminClient();
  const temporaryPassword = generateTemporaryPassword();
  const { error: authError } = await admin.auth.admin.updateUserById(teacher.profile_id, {
    password: temporaryPassword,
  });
  if (authError) return { success: false, error: authError.message, code: 'SERVER_ERROR' };

  const { error } = await admin.from('profiles').update({ must_change_password: true }).eq('id', teacher.profile_id);
  if (error) return dbError(error, 'Password direset, tetapi gagal mewajibkan ganti password.');

  await writeAudit('reset_teacher_password', 'teachers', teacher.id, { name: teacher.name });
  revalidateTeacherPages();
  return {
    success: true,
    data: { temporaryPassword },
    message: `Password ${teacher.name} berhasil direset.`,
  };
}

/** Hapus permanen hanya guru yang belum punya riwayat; selain itu nonaktifkan agar data tetap utuh. */
export async function deleteTeacherAction(teacherId: string): Promise<ActionResult<void>> {
  const guard = await requireAccountManager();
  if ('success' in guard) return guard;
  const teacher = await findTeacher(teacherId);
  if ('success' in teacher) return teacher;
  if (teacher.profile_id === guard.actorId) {
    return { success: false, error: 'Anda tidak dapat menghapus akun Anda sendiri.', code: 'FORBIDDEN' };
  }

  const admin = createAdminClient();
  const checks: { label: string; table: string; column: string; value: string }[] = [
    { label: 'jabatan', table: 'teacher_positions', column: 'teacher_id', value: teacher.id },
    { label: 'penugasan mengajar', table: 'teaching_assignments', column: 'teacher_id', value: teacher.id },
    { label: 'jadwal', table: 'schedules', column: 'teacher_id', value: teacher.id },
    { label: 'wali kelas', table: 'classrooms', column: 'homeroom_teacher_id', value: teacher.id },
    { label: 'presensi', table: 'teacher_attendances', column: 'teacher_id', value: teacher.id },
    { label: 'materi', table: 'materials', column: 'teacher_id', value: teacher.id },
    { label: 'tugas', table: 'assignments', column: 'teacher_id', value: teacher.id },
    { label: 'nilai', table: 'grades', column: 'teacher_id', value: teacher.id },
    { label: 'perizinan', table: 'teacher_leave_requests', column: 'teacher_id', value: teacher.id },
    { label: 'guru pengganti', table: 'teacher_leave_requests', column: 'substitute_teacher_id', value: teacher.id },
    { label: 'catatan tahfidz', table: 'tahfidz_records', column: 'teacher_id', value: teacher.profile_id },
    { label: 'catatan tahsin', table: 'tahsin_records', column: 'teacher_id', value: teacher.profile_id },
    { label: 'catatan bacaan', table: 'tilawah_records', column: 'teacher_id', value: teacher.profile_id },
    { label: 'murid binaan tahsin', table: 'tahsin_students', column: 'teacher_id', value: teacher.id },
  ];

  const results = await Promise.all(
    checks.map(async (c) => {
      const { count, error } = await admin
        // Nama tabel berasal dari daftar tetap di atas.
        .from(c.table as 'teachers')
        .select('id', { count: 'exact', head: true })
        .eq(c.column as 'id', c.value);
      return { label: c.label, count: count ?? 0, error };
    })
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) return dbError(failed.error, 'Gagal memeriksa riwayat guru.');

  const used = [...new Set(results.filter((r) => r.count > 0).map((r) => r.label))];
  if (used.length > 0) {
    return {
      success: false,
      error: `${teacher.name} sudah memiliki riwayat (${used.join(', ')}). Nonaktifkan saja agar data tetap tersimpan.`,
      code: 'VALIDATION_ERROR',
    };
  }

  // Menghapus user auth ikut menghapus profiles → teachers (on delete cascade).
  const { error } = await admin.auth.admin.deleteUser(teacher.profile_id);
  if (error) return { success: false, error: error.message, code: 'SERVER_ERROR' };

  await writeAudit('delete_teacher', 'teachers', teacher.id, { name: teacher.name });
  revalidateTeacherPages();
  return { success: true, data: undefined, message: `Guru ${teacher.name} berhasil dihapus.` };
}
