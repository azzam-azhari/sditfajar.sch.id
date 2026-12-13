'use server';

import { revalidatePath } from 'next/cache';
import { dbError, invalidIdError, validationError, writeAudit } from '@/lib/actions/helpers';
import { generateTemporaryPassword } from '@/lib/actions/staff-user';
import { jakartaToday } from '@/lib/date';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireRole } from '@/lib/supabase/auth-helpers';
import type { ActionError, ActionResult } from '@/types/action.types';
import {
  createStudentSchema,
  updateStudentSchema,
  type CreateStudentInput,
  type UpdateStudentInput,
} from '@/validations/student.schema';

/**
 * Pusat data murid: tambah, ubah (termasuk rombel), reset password, hapus.
 * Hanya admin & super admin. Akun murid = auth user + profiles (login_identifier = NIS) + students.
 */

const STUDENT_EMAIL_DOMAIN = 'siswa.sdit-fajar.sch.id';

function revalidateStudentPages() {
  revalidatePath('/dashboard/admin/siswa');
  revalidatePath('/dashboard/admin/wali-murid');
}

async function nisTaken(nis: string, exceptStudentId?: string): Promise<boolean | ActionError> {
  const admin = createAdminClient();
  let query = admin.from('students').select('id').eq('nis', nis);
  if (exceptStudentId) query = query.neq('id', exceptStudentId);
  const { data, error } = await query.limit(1).maybeSingle();
  if (error) return dbError(error, 'Gagal memeriksa NIS.');
  return Boolean(data);
}

async function assertActiveClassroom(classroomId: string): Promise<ActionError | null> {
  const { data, error } = await createAdminClient()
    .from('classrooms')
    .select('id, is_active')
    .eq('id', classroomId)
    .maybeSingle();
  if (error) return dbError(error, 'Gagal memuat rombel.');
  if (!data) return { success: false, error: 'Rombel tidak ditemukan.', code: 'NOT_FOUND' };
  if (!data.is_active) return { success: false, error: 'Rombel tujuan tidak aktif.', code: 'VALIDATION_ERROR' };
  return null;
}

/**
 * Pindahkan keanggotaan aktif murid ke rombel tujuan (null = keluarkan dari rombel).
 * Keanggotaan tujuan dibuat lebih dulu, baru yang lama ditutup: bila gagal di tengah jalan,
 * murid punya dua rombel aktif (bisa diulang), bukan nol rombel.
 */
async function setStudentClassroom(studentId: string, classroomId: string | null): Promise<ActionError | null> {
  const admin = createAdminClient();
  const today = jakartaToday();

  const { data: active, error: activeError } = await admin
    .from('class_students')
    .select('classroom_id')
    .eq('student_id', studentId)
    .eq('status', 'active')
    .is('left_at', null);
  if (activeError) return dbError(activeError, 'Gagal memuat rombel murid.');

  if (classroomId) {
    const invalid = await assertActiveClassroom(classroomId);
    if (invalid) return invalid;
    if (!(active ?? []).some((a) => a.classroom_id === classroomId)) {
      const { error } = await admin
        .from('class_students')
        .upsert(
          { classroom_id: classroomId, student_id: studentId, status: 'active', left_at: null, joined_at: today },
          { onConflict: 'classroom_id,student_id' }
        );
      if (error) return dbError(error, 'Gagal menempatkan murid di rombel.');
    }
  }

  const stale = (active ?? []).filter((a) => a.classroom_id !== classroomId);
  if (stale.length) {
    const { error } = await admin
      .from('class_students')
      .update({ status: 'moved', left_at: today })
      .eq('student_id', studentId)
      .eq('status', 'active')
      .is('left_at', null)
      .in('classroom_id', stale.map((a) => a.classroom_id));
    if (error) return dbError(error, 'Gagal menutup rombel lama murid.');
  }
  return null;
}

export async function createStudentAction(
  input: CreateStudentInput
): Promise<ActionResult<{ studentId: string; login: string; initialPassword: string }>> {
  await requireRole(['admin', 'super_admin']);
  const parsed = createStudentSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);
  const data = parsed.data;

  const taken = await nisTaken(data.nis);
  if (typeof taken !== 'boolean') return taken;
  if (taken) return { success: false, error: 'NIS sudah dipakai murid lain.', code: 'DUPLICATE_ENTRY' };
  if (data.classroom_id) {
    const invalid = await assertActiveClassroom(data.classroom_id);
    if (invalid) return invalid;
  }

  const admin = createAdminClient();
  const initialPassword = generateTemporaryPassword('FajarMurid');
  const email = `${data.nis}@${STUDENT_EMAIL_DOMAIN}`;

  const { data: authData, error: authError } = await admin.auth.admin.createUser({
    email,
    password: initialPassword,
    email_confirm: true,
    user_metadata: { name: data.name, role: 'murid', login_identifier: data.nis },
  });
  if (authError || !authData.user) {
    return { success: false, error: authError?.message || 'Gagal membuat akun murid.', code: 'SERVER_ERROR' };
  }
  const userId = authData.user.id;

  // Menghapus user auth ikut menghapus profiles → students → class_students (on delete cascade).
  const rollback = async (error: ActionError): Promise<ActionError> => {
    await admin.auth.admin.deleteUser(userId);
    return error;
  };

  const { error: profileError } = await admin.from('profiles').insert({
    id: userId,
    name: data.name,
    email,
    login_identifier: data.nis,
    role: 'murid',
    is_active: true,
    must_change_password: true,
  });
  if (profileError) return rollback(dbError(profileError, 'Gagal membuat profil murid.'));

  const { data: student, error: studentError } = await admin
    .from('students')
    .insert({
      profile_id: userId,
      nis: data.nis,
      nisn: data.nisn || null,
      gender: data.gender,
      birth_place: data.birth_place,
      birth_date: data.birth_date,
      address: data.address || null,
      is_active: true,
    })
    .select('id')
    .single();
  if (studentError || !student) return rollback(dbError(studentError, 'Gagal menyimpan data murid.'));

  if (data.classroom_id) {
    const placed = await setStudentClassroom(student.id, data.classroom_id);
    if (placed) return rollback(placed);
  }

  await writeAudit('create_student', 'students', student.id, { name: data.name, nis: data.nis, classroom_id: data.classroom_id ?? null });
  revalidateStudentPages();
  return {
    success: true,
    data: { studentId: student.id, login: data.nis, initialPassword },
    message: `Murid ${data.name} berhasil ditambahkan.`,
  };
}

export async function updateStudentAction(input: UpdateStudentInput): Promise<ActionResult<void>> {
  await requireRole(['admin', 'super_admin']);
  const parsed = updateStudentSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);
  const { id, classroom_id, ...data } = parsed.data;

  const admin = createAdminClient();
  const { data: current, error: currentError } = await admin
    .from('students')
    .select('id, profile_id')
    .eq('id', id)
    .maybeSingle();
  if (currentError) return dbError(currentError, 'Gagal memuat data murid.');
  if (!current) return { success: false, error: 'Murid tidak ditemukan.', code: 'NOT_FOUND' };

  const taken = await nisTaken(data.nis, id);
  if (typeof taken !== 'boolean') return taken;
  if (taken) return { success: false, error: 'NIS sudah dipakai murid lain.', code: 'DUPLICATE_ENTRY' };

  // Login mencari profiles.login_identifier, jadi NIS dan nama profil diubah bersama data murid.
  const { error: profileError } = await admin
    .from('profiles')
    .update({ name: data.name, login_identifier: data.nis, is_active: data.is_active })
    .eq('id', current.profile_id);
  if (profileError) return dbError(profileError, 'Gagal memperbarui profil murid.');

  const { error: studentError } = await admin
    .from('students')
    .update({
      nis: data.nis,
      nisn: data.nisn || null,
      gender: data.gender,
      birth_place: data.birth_place,
      birth_date: data.birth_date,
      address: data.address || null,
      is_active: data.is_active,
    })
    .eq('id', id);
  if (studentError) return dbError(studentError, 'Gagal memperbarui data murid.');

  // undefined = rombel tidak disentuh; null = keluarkan dari rombel.
  if (classroom_id !== undefined) {
    const moved = await setStudentClassroom(id, classroom_id);
    if (moved) return moved;
  }

  await writeAudit('update_student', 'students', id, { ...data, classroom_id: classroom_id ?? null });
  revalidateStudentPages();
  return { success: true, data: undefined, message: 'Data murid berhasil diperbarui.' };
}

export async function resetStudentPasswordAction(studentId: string): Promise<ActionResult<{ temporaryPassword: string }>> {
  await requireRole(['admin', 'super_admin']);
  const invalidId = invalidIdError(studentId);
  if (invalidId) return invalidId;

  const admin = createAdminClient();
  const { data: student, error } = await admin.from('students').select('id, profile_id').eq('id', studentId).maybeSingle();
  if (error) return dbError(error, 'Gagal memuat data murid.');
  if (!student) return { success: false, error: 'Murid tidak ditemukan.', code: 'NOT_FOUND' };

  const temporaryPassword = generateTemporaryPassword('FajarMurid');
  const { error: authError } = await admin.auth.admin.updateUserById(student.profile_id, { password: temporaryPassword });
  if (authError) return { success: false, error: authError.message, code: 'SERVER_ERROR' };
  const { error: flagError } = await admin.from('profiles').update({ must_change_password: true }).eq('id', student.profile_id);
  if (flagError) return dbError(flagError, 'Password direset, tetapi gagal mewajibkan ganti password.');

  await writeAudit('reset_student_password', 'students', student.id, {});
  return { success: true, data: { temporaryPassword }, message: 'Password murid berhasil direset.' };
}

/** Hapus permanen hanya murid yang belum punya riwayat; selain itu nonaktifkan agar data tetap utuh. */
export async function deleteStudentAction(studentId: string): Promise<ActionResult<void>> {
  await requireRole(['admin', 'super_admin']);
  const invalidId = invalidIdError(studentId);
  if (invalidId) return invalidId;

  const admin = createAdminClient();
  const { data: student, error } = await admin
    .from('students')
    .select('id, profile_id, profiles!inner ( name )')
    .eq('id', studentId)
    .maybeSingle();
  if (error) return dbError(error, 'Gagal memuat data murid.');
  if (!student) return { success: false, error: 'Murid tidak ditemukan.', code: 'NOT_FOUND' };
  const profile = Array.isArray(student.profiles) ? student.profiles[0] : student.profiles;

  const history = [
    { label: 'presensi', table: 'student_attendances' },
    { label: 'nilai', table: 'grades' },
    { label: 'pengumpulan tugas', table: 'assignment_submissions' },
    { label: 'setoran tahfidz', table: 'tahfidz_records' },
    { label: 'catatan tahsin', table: 'tahsin_records' },
    { label: 'catatan bacaan', table: 'tilawah_records' },
    { label: 'tabungan', table: 'student_savings' },
    { label: 'tagihan', table: 'payment_invoices' },
    { label: 'kuitansi', table: 'payment_receipts' },
  ] as const;
  const results = await Promise.all(
    history.map(async (h) => {
      const { count, error: countError } = await admin
        .from(h.table)
        .select('id', { count: 'exact', head: true })
        .eq('student_id', studentId);
      return { label: h.label, count: count ?? 0, error: countError };
    })
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) return dbError(failed.error, 'Gagal memeriksa riwayat murid.');
  const used = results.filter((r) => r.count > 0).map((r) => r.label);
  if (used.length) {
    return {
      success: false,
      error: `${profile?.name ?? 'Murid ini'} sudah memiliki riwayat (${used.join(', ')}). Nonaktifkan saja agar data tetap tersimpan.`,
      code: 'VALIDATION_ERROR',
    };
  }

  // Menghapus user auth ikut menghapus profiles → students → class_students & parent_students (cascade).
  const { error: deleteError } = await admin.auth.admin.deleteUser(student.profile_id);
  if (deleteError) return { success: false, error: deleteError.message, code: 'SERVER_ERROR' };

  await writeAudit('delete_student', 'students', student.id, { name: profile?.name });
  revalidateStudentPages();
  return { success: true, data: undefined, message: `Murid ${profile?.name ?? ''} berhasil dihapus.`.replace('  ', ' ') };
}
