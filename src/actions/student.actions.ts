'use server';

import { revalidatePath } from 'next/cache';
import { extractImagesStoragePath } from '@/constants/student';
import { dbError, invalidIdError, validationError, writeAudit } from '@/lib/actions/helpers';
import { generateTemporaryPassword } from '@/lib/actions/staff-user';
import { jakartaToday } from '@/lib/date';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { deleteStorageFile, uploadStorageFile } from '@/lib/supabase/storage';
import type { ActionError, ActionResult } from '@/types/action.types';
import {
  createStudentSchema,
  updateStudentPasswordSchema,
  updateStudentSchema,
  type CreateStudentInput,
  type UpdateStudentInput,
  type UpdateStudentPasswordInput,
} from '@/validations/student.schema';

/**
 * Pusat data murid: tambah, ubah (biodata, akademik, kesehatan, akun/password, rombel),
 * unggah/hapus foto profil, dan hapus. Hanya admin & super admin.
 */

const STUDENT_EMAIL_DOMAIN = 'siswa.sdit-fajar.sch.id';
const STUDENT_AVATAR_PREFIX = 'avatars/students';

function studentAvatarPath(profileId: string): string {
  return `${STUDENT_AVATAR_PREFIX}/${profileId}`;
}

function escapeIlike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

function revalidateStudentPages() {
  revalidatePath('/dashboard/admin/siswa');
  revalidatePath('/dashboard/admin/wali-murid');
  revalidatePath('/dashboard/profil');
}

async function clearLoginAttempts(
  admin: ReturnType<typeof createAdminClient>,
  identifiers: (string | null | undefined)[]
): Promise<void> {
  const keys = Array.from(
    new Set(
      identifiers
        .map((v) => v?.trim().toLowerCase())
        .filter((v): v is string => Boolean(v))
        .map((v) => `id:${v}`)
    )
  );
  if (keys.length === 0) return;
  const { error } = await admin.from('login_attempts').delete().in('attempt_key', keys);
  if (error) console.warn('[Student] Gagal membersihkan login_attempts:', error.message);
}

async function deleteStudentAvatarObjects(
  admin: ReturnType<typeof createAdminClient>,
  profileId: string,
  currentAvatarUrl: string | null
): Promise<{ error?: string }> {
  const paths = Array.from(
    new Set(
      [extractImagesStoragePath(currentAvatarUrl), studentAvatarPath(profileId)].filter(
        (p): p is string => Boolean(p)
      )
    )
  );
  if (paths.length === 0) return {};
  const { error } = await admin.storage.from('images').remove(paths);
  if (error) return { error: `Gagal menghapus berkas foto dari penyimpanan: ${error.message}` };
  return {};
}

type StudentRef = {
  id: string;
  profile_id: string;
  nis: string;
  name: string;
  email: string | null;
  login_identifier: string;
  avatar_url: string | null;
};

async function findStudent(studentId: string): Promise<StudentRef | ActionError> {
  const invalidId = invalidIdError(studentId);
  if (invalidId) return invalidId;
  const { data, error } = await createAdminClient()
    .from('students')
    .select('id, profile_id, nis, profiles!inner ( name, email, login_identifier, avatar_url )')
    .eq('id', studentId)
    .maybeSingle();
  if (error) return dbError(error, 'Gagal memuat data murid.');
  if (!data) return { success: false, error: 'Murid tidak ditemukan.', code: 'NOT_FOUND' };
  const profile = (Array.isArray(data.profiles) ? data.profiles[0] : data.profiles) as {
    name: string;
    email: string | null;
    login_identifier: string;
    avatar_url: string | null;
  };
  return {
    id: data.id,
    profile_id: data.profile_id,
    nis: data.nis,
    name: profile.name,
    email: profile.email,
    login_identifier: profile.login_identifier,
    avatar_url: profile.avatar_url,
  };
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
  const { data: takenLogin } = await admin
    .from('profiles')
    .select('id')
    .ilike('login_identifier', escapeIlike(data.nis))
    .limit(1)
    .maybeSingle();
  if (takenLogin) {
    return { success: false, error: 'NIS sudah dipakai sebagai identitas login akun lain.', code: 'DUPLICATE_ENTRY' };
  }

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
      status: 'aktif',
      is_active: true,
    })
    .select('id')
    .single();
  if (studentError || !student) return rollback(dbError(studentError, 'Gagal menyimpan data murid.'));

  if (data.address) {
    await admin
      .from('student_personal_data')
      .upsert({ student_id: student.id, domicile_address: data.address }, { onConflict: 'student_id' });
  }

  if (data.classroom_id) {
    const placed = await setStudentClassroom(student.id, data.classroom_id);
    if (placed) return rollback(placed);
  }

  await writeAudit('create_student', 'students', student.id, {
    name: data.name,
    nis: data.nis,
    classroom_id: data.classroom_id ?? null,
  });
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

  const current = await findStudent(id);
  if ('success' in current) return current;

  const admin = createAdminClient();
  const nextUsername = data.username.trim().toLowerCase();
  const prevUsername = current.login_identifier?.trim().toLowerCase() ?? '';
  const usernameChanged = nextUsername !== prevUsername;
  const nisChanged = data.nis !== current.nis;
  const nextPassword = data.password ?? null;
  const passwordChanged = Boolean(nextPassword);

  // Cek keunikan lintas seluruh user (profiles) & antar murid secara paralel.
  const [
    takenUsernameInProfiles,
    takenUsernameAsOtherNis,
    takenNisInStudents,
    takenNisInProfiles,
    takenNisnRes,
    takenNikRes,
  ] = await Promise.all([
    admin
      .from('profiles')
      .select('id')
      .ilike('login_identifier', escapeIlike(nextUsername))
      .neq('id', current.profile_id)
      .limit(1)
      .maybeSingle(),
    admin
      .from('students')
      .select('id')
      .eq('nis', nextUsername)
      .neq('id', id)
      .limit(1)
      .maybeSingle(),
    admin
      .from('students')
      .select('id')
      .eq('nis', data.nis)
      .neq('id', id)
      .limit(1)
      .maybeSingle(),
    admin
      .from('profiles')
      .select('id')
      .ilike('login_identifier', escapeIlike(data.nis))
      .neq('id', current.profile_id)
      .limit(1)
      .maybeSingle(),
    data.nisn
      ? admin
          .from('students')
          .select('id')
          .eq('nisn', data.nisn)
          .neq('id', id)
          .limit(1)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    data.nik
      ? admin
          .from('student_personal_data')
          .select('student_id')
          .eq('nik', data.nik)
          .neq('student_id', id)
          .limit(1)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (takenUsernameInProfiles.data || takenUsernameAsOtherNis.data) {
    return {
      success: false,
      error: 'Username sudah dipakai oleh pengguna lain. Pilih username lain.',
      fieldErrors: { username: ['Username sudah dipakai oleh pengguna lain. Pilih username lain.'] },
      code: 'DUPLICATE_ENTRY',
    };
  }
  if (takenNisInStudents.data || takenNisInProfiles.data) {
    return {
      success: false,
      error: 'NIS sudah dipakai pengguna lain.',
      fieldErrors: { nis: ['NIS sudah dipakai pengguna lain.'] },
      code: 'DUPLICATE_ENTRY',
    };
  }
  if (takenNisnRes.data) {
    return {
      success: false,
      error: 'NISN sudah terdaftar untuk murid lain.',
      fieldErrors: { nisn: ['NISN sudah terdaftar untuk murid lain.'] },
      code: 'DUPLICATE_ENTRY',
    };
  }
  if (takenNikRes.data) {
    return {
      success: false,
      error: 'NIK sudah terdaftar untuk murid lain.',
      fieldErrors: { nik: ['NIK sudah terdaftar untuk murid lain.'] },
      code: 'DUPLICATE_ENTRY',
    };
  }

  // 1. Update password Supabase Auth jika diisi.
  if (nextPassword) {
    const { data: authData, error: authError } = await admin.auth.admin.updateUserById(current.profile_id, {
      password: nextPassword,
    });
    if (authError || !authData?.user?.id) {
      return {
        success: false,
        error: authError?.message ?? 'Gagal memperbarui password murid.',
        code: 'SERVER_ERROR',
      };
    }
  }

  const isActive = data.status === 'aktif';

  // 2. Profil (sinkron nama, username di login_identifier, status aktif, & flag ganti password).
  const { error: profileError } = await admin
    .from('profiles')
    .update({
      name: data.name,
      login_identifier: nextUsername,
      is_active: isActive,
      must_change_password: data.must_change_password,
    })
    .eq('id', current.profile_id);
  if (profileError) return dbError(profileError, 'Gagal memperbarui profil murid.');

  // 3. Data pokok & akademik murid (students.address disinkronkan dengan alamat domisili/KK).
  const syncedAddress = data.domicile_address ?? data.kk_address ?? null;
  const { error: studentError } = await admin
    .from('students')
    .update({
      nis: data.nis,
      nisn: data.nisn ?? null,
      nickname: data.nickname ?? null,
      gender: data.gender,
      birth_place: data.birth_place,
      birth_date: data.birth_date,
      address: syncedAddress,
      status: data.status,
      is_active: isActive,
      enrollment_date: data.enrollment_date ?? null,
      previous_school: data.previous_school ?? null,
      has_kip: data.has_kip,
      kip_number: data.has_kip ? (data.kip_number ?? null) : null,
      hobby: data.hobby ?? null,
      special_notes: data.special_notes ?? null,
    })
    .eq('id', id);
  if (studentError) return dbError(studentError, 'Gagal memperbarui data murid.');

  // 4. Data pribadi, kependudukan, alamat & kesehatan (tabel 1:1 ber-RLS ketat).
  const { error: personalError } = await admin
    .from('student_personal_data')
    .upsert(
      {
        student_id: id,
        nik: data.nik ?? null,
        kk_number: data.kk_number ?? null,
        birth_certificate_number: data.birth_certificate_number ?? null,
        religion: data.religion ?? null,
        citizenship: data.citizenship ?? null,
        child_number: data.child_number ?? null,
        total_siblings: data.total_siblings ?? null,
        living_with: data.living_with ?? null,
        transportation: data.transportation ?? null,
        kk_address: data.kk_address ?? null,
        domicile_address: data.domicile_address ?? null,
        blood_type: data.blood_type ?? null,
        height_cm: data.height_cm ?? null,
        weight_kg: data.weight_kg ?? null,
        medical_history: data.medical_history ?? null,
        special_needs: data.special_needs ?? null,
      },
      { onConflict: 'student_id' }
    );
  if (personalError) return dbError(personalError, 'Gagal memperbarui biodata pribadi murid.');

  // 5. Pindah/atur rombel bila dikirim.
  if (classroom_id !== undefined) {
    const moved = await setStudentClassroom(id, classroom_id);
    if (moved) return moved;
  }

  if (passwordChanged || usernameChanged || nisChanged) {
    await clearLoginAttempts(admin, [prevUsername, nextUsername, current.nis, data.nis, current.email]);
  }

  // Jangan mencatat NIK, No. KK, alamat, atau riwayat kesehatan di audit log.
  await writeAudit('update_student', 'students', id, {
    name: data.name,
    nis: data.nis,
    username: nextUsername,
    status: data.status,
    is_active: isActive,
    classroom_id: classroom_id ?? null,
    password_changed: passwordChanged,
  });
  revalidateStudentPages();
  revalidatePath('/', 'layout');
  return {
    success: true,
    data: undefined,
    message: passwordChanged
      ? `Data dan password baru ${data.name} berhasil diperbarui.`
      : `Data ${data.name} berhasil diperbarui.`,
  };
}

export async function updateStudentPasswordAction(
  input: UpdateStudentPasswordInput
): Promise<ActionResult<void>> {
  await requireRole(['admin', 'super_admin']);
  const parsed = updateStudentPasswordSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

  const student = await findStudent(parsed.data.id);
  if ('success' in student) return student;

  const admin = createAdminClient();
  const { data: authData, error: authError } = await admin.auth.admin.updateUserById(student.profile_id, {
    password: parsed.data.password,
  });
  if (authError || !authData?.user?.id) {
    return {
      success: false,
      error: authError?.message ?? 'Gagal memperbarui password murid.',
      code: 'SERVER_ERROR',
    };
  }

  await clearLoginAttempts(admin, [student.login_identifier, student.nis, student.email]);
  await writeAudit('update_student_password', 'students', student.id, { name: student.name, nis: student.nis });
  revalidateStudentPages();
  return {
    success: true,
    data: undefined,
    message: `Password baru ${student.name} berhasil disimpan.`,
  };
}

/** Unggah atau ganti foto profil murid ke Supabase Storage bucket `images` (path kanonik per profile_id). */
export async function updateStudentAvatarAction(
  studentId: string,
  file: File | null
): Promise<ActionResult<{ avatar_url: string }>> {
  await requireRole(['admin', 'super_admin']);
  if (!file || file.size === 0) {
    return { success: false, error: 'Pilih berkas foto terlebih dahulu.', code: 'VALIDATION_ERROR' };
  }

  const student = await findStudent(studentId);
  if ('success' in student) return student;

  const canonicalPath = studentAvatarPath(student.profile_id);
  const oldPath = extractImagesStoragePath(student.avatar_url);

  let publicUrl: string;
  try {
    const res = await uploadStorageFile(
      'images',
      canonicalPath,
      await file.arrayBuffer(),
      file.name,
      file.type,
      file.size,
      { upsert: true }
    );
    if (!res.publicUrl) throw new Error('URL publik foto tidak tersedia.');
    publicUrl = `${res.publicUrl}?v=${Date.now()}`;
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Gagal mengunggah foto profil murid.',
      code: 'VALIDATION_ERROR',
    };
  }

  const admin = createAdminClient();
  const { error: dbErr } = await admin
    .from('profiles')
    .update({ avatar_url: publicUrl })
    .eq('id', student.profile_id);
  if (dbErr) {
    if (oldPath !== canonicalPath) {
      await deleteStorageFile('images', canonicalPath).catch(() => undefined);
    }
    return dbError(dbErr, 'Gagal menyimpan URL foto profil murid.');
  }

  if (oldPath && oldPath !== canonicalPath) {
    await deleteStorageFile('images', oldPath).catch((err) => {
      console.warn('[Student] Gagal menghapus foto lama:', err);
    });
  }

  await writeAudit('update_student_avatar', 'students', student.id, { name: student.name, nis: student.nis });
  revalidateStudentPages();
  revalidatePath('/', 'layout');
  return {
    success: true,
    data: { avatar_url: publicUrl },
    message: `Foto profil ${student.name} berhasil diperbarui.`,
  };
}

/** Hapus foto profil murid secara permanen dari Supabase Storage dan kosongkan profiles.avatar_url. */
export async function removeStudentAvatarAction(studentId: string): Promise<ActionResult<void>> {
  await requireRole(['admin', 'super_admin']);
  const student = await findStudent(studentId);
  if ('success' in student) return student;

  const admin = createAdminClient();
  const storageRes = await deleteStudentAvatarObjects(admin, student.profile_id, student.avatar_url);
  if (storageRes.error) {
    return { success: false, error: storageRes.error, code: 'SERVER_ERROR' };
  }

  const { error: dbErr } = await admin
    .from('profiles')
    .update({ avatar_url: null })
    .eq('id', student.profile_id);
  if (dbErr) return dbError(dbErr, 'Foto dihapus dari penyimpanan, tetapi gagal memperbarui profil.');

  await writeAudit('remove_student_avatar', 'students', student.id, { name: student.name, nis: student.nis });
  revalidateStudentPages();
  revalidatePath('/', 'layout');
  return {
    success: true,
    data: undefined,
    message: `Foto profil ${student.name} berhasil dihapus permanen.`,
  };
}

/** Hapus permanen hanya murid yang belum punya riwayat; selain itu nonaktifkan agar data tetap utuh. */
export async function deleteStudentAction(studentId: string): Promise<ActionResult<void>> {
  await requireRole(['admin', 'super_admin']);
  const student = await findStudent(studentId);
  if ('success' in student) return student;

  const admin = createAdminClient();
  const history = [
    { label: 'presensi', table: 'student_attendances' },
    { label: 'presensi QR', table: 'student_qr_attendances' },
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
      error: `${student.name} sudah memiliki riwayat (${used.join(', ')}). Nonaktifkan saja agar data tetap tersimpan.`,
      code: 'VALIDATION_ERROR',
    };
  }

  // Menghapus user auth ikut menghapus profiles → students → student_personal_data, class_students, parent_students (cascade).
  const { error: deleteError } = await admin.auth.admin.deleteUser(student.profile_id);
  if (deleteError) return { success: false, error: deleteError.message, code: 'SERVER_ERROR' };

  // Bersihkan foto profil dari Supabase Storage agar tidak ada berkas sampah.
  const storageRes = await deleteStudentAvatarObjects(admin, student.profile_id, student.avatar_url);
  if (storageRes.error) {
    console.warn('[Student] Gagal membersihkan foto murid setelah hapus akun:', storageRes.error);
  }

  await writeAudit('delete_student', 'students', student.id, { name: student.name, nis: student.nis });
  revalidateStudentPages();
  return { success: true, data: undefined, message: `Murid ${student.name} berhasil dihapus.` };
}
