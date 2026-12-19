'use server';

import { revalidatePath } from 'next/cache';
import { composeTeacherFullName, extractImagesStoragePath } from '@/constants/teacher';
import { createStaffUser } from '@/lib/actions/staff-user';
import { dbError, validationError, writeAudit } from '@/lib/actions/helpers';
import { normalizePhone } from '@/lib/phone';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireUser } from '@/lib/supabase/auth-helpers';
import { deleteStorageFile, uploadStorageFile } from '@/lib/supabase/storage';
import type { ActionError, ActionResult } from '@/types/action.types';
import {
  createTeacherSchema,
  updateTeacherPasswordSchema,
  updateTeacherSchema,
  type CreateTeacherInput,
  type UpdateTeacherInput,
  type UpdateTeacherPasswordInput,
} from '@/validations/teacher.schema';

/**
 * Pusat data guru: tambah, ubah data akun, biodata pribadi, kepegawaian, foto profil,
 * dan hapus. Hanya admin & super admin. Guru ber-izin jabatan.kelola cukup
 * mengatur jabatan lewat position.actions.
 */

const TEACHER_AVATAR_PREFIX = 'avatars/teachers';

function teacherAvatarPath(profileId: string): string {
  return `${TEACHER_AVATAR_PREFIX}/${profileId}`;
}

async function deleteTeacherAvatarObjects(
  admin: ReturnType<typeof createAdminClient>,
  profileId: string,
  currentAvatarUrl: string | null
): Promise<{ error?: string }> {
  const paths = Array.from(
    new Set(
      [extractImagesStoragePath(currentAvatarUrl), teacherAvatarPath(profileId)].filter(
        (p): p is string => Boolean(p)
      )
    )
  );
  if (paths.length === 0) return {};
  const { error } = await admin.storage.from('images').remove(paths);
  if (error) return { error: `Gagal menghapus berkas foto dari penyimpanan: ${error.message}` };
  return {};
}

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
  revalidatePath('/dashboard/profil');
}

type TeacherRef = {
  id: string;
  profile_id: string;
  name: string;
  email: string | null;
  login_identifier: string;
  avatar_url: string | null;
  role: string;
};

async function clearLoginAttempts(
  admin: ReturnType<typeof createAdminClient>,
  identifiers: (string | null | undefined)[]
): Promise<void> {
  const keys = Array.from(
    new Set(
      identifiers
        .map((e) => e?.trim().toLowerCase())
        .filter((e): e is string => Boolean(e))
        .map((e) => `id:${e}`)
    )
  );
  if (keys.length === 0) return;
  const { error } = await admin.from('login_attempts').delete().in('attempt_key', keys);
  if (error) console.warn('[Teacher] Gagal membersihkan login_attempts:', error.message);
}

async function findTeacher(teacherId: string): Promise<TeacherRef | ActionError> {
  if (!updateTeacherSchema.shape.id.safeParse(teacherId).success) {
    return { success: false, error: 'Guru tidak valid.', code: 'VALIDATION_ERROR' };
  }
  const { data, error } = await createAdminClient()
    .from('teachers')
    .select('id, profile_id, profiles!inner ( name, email, login_identifier, avatar_url, role )')
    .eq('id', teacherId)
    .maybeSingle();
  if (error) return dbError(error, 'Gagal memuat data guru.');
  if (!data) return { success: false, error: 'Data guru tidak ditemukan.', code: 'NOT_FOUND' };
  const profile = (Array.isArray(data.profiles) ? data.profiles[0] : data.profiles) as {
    name: string;
    email: string | null;
    login_identifier: string;
    avatar_url: string | null;
    role: string;
  };
  return {
    id: data.id,
    profile_id: data.profile_id,
    name: profile.name,
    email: profile.email,
    login_identifier: profile.login_identifier,
    avatar_url: profile.avatar_url,
    role: profile.role,
  };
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

  const isActive = data.status === 'aktif';
  if (teacher.profile_id === guard.actorId && !isActive) {
    return { success: false, error: 'Anda tidak dapat menonaktifkan akun Anda sendiri.', code: 'FORBIDDEN' };
  }

  const admin = createAdminClient();
  const nextUsername = data.username.trim().toLowerCase();
  const prevUsername = teacher.login_identifier?.trim().toLowerCase() ?? '';
  const usernameChanged = nextUsername !== prevUsername;

  // Cek keunikan username, NUPTK, NIY, dan NIK secara paralel.
  const escapedUsername = nextUsername.replace(/[\\%_]/g, '\\$&');
  const [takenUsernameRes, takenNuptkRes, takenNiyRes, takenNikRes] = await Promise.all([
    admin
      .from('profiles')
      .select('id')
      .ilike('login_identifier', escapedUsername)
      .neq('id', teacher.profile_id)
      .limit(1)
      .maybeSingle(),
    admin
      .from('teachers')
      .select('id')
      .eq('nuptk', data.nuptk)
      .neq('id', teacher.id)
      .maybeSingle(),
    data.niy
      ? admin
          .from('teachers')
          .select('id')
          .eq('niy', data.niy)
          .neq('id', teacher.id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    data.nik
      ? admin
          .from('teacher_personal_data')
          .select('teacher_id')
          .eq('nik', data.nik)
          .neq('teacher_id', teacher.id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (takenUsernameRes.data) {
    return {
      success: false,
      error: 'Username sudah dipakai akun lain.',
      fieldErrors: { username: ['Username sudah dipakai akun lain.'] },
      code: 'DUPLICATE_ENTRY',
    };
  }
  if (takenNuptkRes.data) {
    return {
      success: false,
      error: 'NUPTK sudah terdaftar untuk guru lain.',
      fieldErrors: { nuptk: ['NUPTK sudah terdaftar untuk guru lain.'] },
      code: 'DUPLICATE_ENTRY',
    };
  }
  if (takenNiyRes.data) {
    return {
      success: false,
      error: 'NIY / NIGY sudah terdaftar untuk guru lain.',
      fieldErrors: { niy: ['NIY / NIGY sudah terdaftar untuk guru lain.'] },
      code: 'DUPLICATE_ENTRY',
    };
  }
  if (takenNikRes.data) {
    return {
      success: false,
      error: 'NIK sudah terdaftar untuk guru lain.',
      fieldErrors: { nik: ['NIK sudah terdaftar untuk guru lain.'] },
      code: 'DUPLICATE_ENTRY',
    };
  }

  const nextEmail = data.email.trim().toLowerCase();
  const prevEmail = teacher.email?.trim().toLowerCase() ?? '';
  const emailChanged = nextEmail !== prevEmail;
  const nextPassword = data.password ?? null;
  const passwordChanged = Boolean(nextPassword);

  // 1. Akun auth: hanya kirim email/password yang benar-benar berubah.
  if (emailChanged || passwordChanged) {
    const authPayload: { email?: string; email_confirm?: boolean; password?: string } = {};
    if (emailChanged) {
      authPayload.email = nextEmail;
      authPayload.email_confirm = true;
    }
    if (nextPassword) {
      authPayload.password = nextPassword;
    }
    const { data: authData, error: authError } = await admin.auth.admin.updateUserById(
      teacher.profile_id,
      authPayload
    );
    if (authError || !authData?.user?.id) {
      const message = authError?.message ?? 'Gagal memperbarui akun autentikasi guru.';
      const duplicate = /already|registered|exists/i.test(message);
      return {
        success: false,
        error: duplicate ? 'Email sudah dipakai akun lain.' : message,
        ...(duplicate ? { fieldErrors: { email: ['Email sudah dipakai akun lain.'] } } : {}),
        code: duplicate ? 'DUPLICATE_ENTRY' : 'SERVER_ERROR',
      };
    }
  }

  const fullName = composeTeacherFullName({
    firstName: data.first_name,
    lastName: data.last_name,
    titlePrefix: data.title_prefix,
    titleSuffix: data.title_suffix,
  });

  // 2. Profil (sinkron profiles.name dan login_identifier = username).
  const { error: profileError } = await admin
    .from('profiles')
    .update({
      name: fullName,
      email: nextEmail,
      login_identifier: nextUsername,
      phone: data.phone ? normalizePhone(data.phone) : null,
      is_active: isActive,
      must_change_password: data.must_change_password,
    })
    .eq('id', teacher.profile_id);
  if (profileError) return dbError(profileError, 'Gagal memperbarui profil guru.');

  // 3. Data pokok & kepegawaian guru.
  const { error: teacherError } = await admin
    .from('teachers')
    .update({
      first_name: data.first_name,
      last_name: data.last_name || '',
      title_prefix: data.title_prefix ?? null,
      title_suffix: data.title_suffix ?? null,
      gender: data.gender ?? null,
      nuptk: data.nuptk,
      status: data.status,
      is_active: isActive,
      employment_type: data.employment_type ?? null,
      niy: data.niy ?? null,
      join_date: data.join_date ?? null,
      last_education: data.last_education ?? null,
      education_major: data.education_major ?? null,
      university: data.university ?? null,
      specialization: data.specialization ?? null,
      is_certified: data.is_certified,
      nrg: data.is_certified ? (data.nrg ?? null) : null,
      bio: data.bio ?? null,
    })
    .eq('id', teacher.id);
  if (teacherError) return dbError(teacherError, 'Gagal memperbarui data kepegawaian guru.');

  // 4. Data pribadi sensitif guru (tabel 1:1 ber-RLS ketat).
  const { error: personalError } = await admin
    .from('teacher_personal_data')
    .upsert(
      {
        teacher_id: teacher.id,
        nik: data.nik ?? null,
        birth_place: data.birth_place ?? null,
        birth_date: data.birth_date ?? null,
        religion: data.religion ?? null,
        marital_status: data.marital_status ?? null,
        blood_type: data.blood_type ?? null,
        ktp_address: data.ktp_address ?? null,
        domicile_address: data.domicile_address ?? null,
        emergency_contact_name: data.emergency_contact_name ?? null,
        emergency_contact_relation: data.emergency_contact_relation ?? null,
        emergency_contact_phone: data.emergency_contact_phone
          ? normalizePhone(data.emergency_contact_phone)
          : null,
      },
      { onConflict: 'teacher_id' }
    );
  if (personalError) return dbError(personalError, 'Gagal memperbarui biodata pribadi guru.');

  if (passwordChanged || usernameChanged) {
    await clearLoginAttempts(admin, [prevEmail, nextEmail, prevUsername, nextUsername]);
  }

  // Jangan mencatat NIK/alamat/kontak darurat di audit log.
  await writeAudit('update_teacher', 'teachers', teacher.id, {
    name: fullName,
    username: nextUsername,
    email: nextEmail,
    status: data.status,
    is_active: isActive,
    password_changed: passwordChanged,
  });
  revalidateTeacherPages();
  revalidatePath('/', 'layout');
  return {
    success: true,
    data: undefined,
    message: passwordChanged
      ? `Data dan password baru ${fullName} berhasil diperbarui.`
      : `Data ${fullName} berhasil diperbarui.`,
  };
}

/** Unggah atau ganti foto profil guru ke Supabase Storage bucket `images` (path kanonik per profile_id). */
export async function updateTeacherAvatarAction(
  teacherId: string,
  file: File | null
): Promise<ActionResult<{ avatar_url: string }>> {
  const guard = await requireAccountManager();
  if ('success' in guard) return guard;
  if (!file || file.size === 0) {
    return { success: false, error: 'Pilih berkas foto terlebih dahulu.', code: 'VALIDATION_ERROR' };
  }

  const teacher = await findTeacher(teacherId);
  if ('success' in teacher) return teacher;
  if (teacher.role === 'super_admin') {
    return { success: false, error: 'Akun Super Admin tidak dapat diubah dari sini.', code: 'FORBIDDEN' };
  }

  const canonicalPath = teacherAvatarPath(teacher.profile_id);
  const oldPath = extractImagesStoragePath(teacher.avatar_url);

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
    if (!res.publicUrl) {
      throw new Error('URL publik foto tidak tersedia.');
    }
    publicUrl = `${res.publicUrl}?v=${Date.now()}`;
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Gagal mengunggah foto profil guru.',
      code: 'VALIDATION_ERROR',
    };
  }

  const admin = createAdminClient();
  const { error: dbErr } = await admin
    .from('profiles')
    .update({ avatar_url: publicUrl })
    .eq('id', teacher.profile_id);
  if (dbErr) {
    // Jika sebelumnya belum ada berkas di path kanonik, bersihkan berkas baru agar tidak jadi yatim.
    if (oldPath !== canonicalPath) {
      await deleteStorageFile('images', canonicalPath).catch(() => undefined);
    }
    return dbError(dbErr, 'Gagal menyimpan URL foto profil guru.');
  }

  // Jika sebelumnya foto disimpan di path lama yang berbeda, hapus permanen dari Storage.
  if (oldPath && oldPath !== canonicalPath) {
    await deleteStorageFile('images', oldPath).catch((err) => {
      console.warn('[Teacher] Gagal menghapus foto lama:', err);
    });
  }

  await writeAudit('update_teacher_avatar', 'teachers', teacher.id, {
    name: teacher.name,
  });
  revalidateTeacherPages();
  revalidatePath('/', 'layout');
  return {
    success: true,
    data: { avatar_url: publicUrl },
    message: `Foto profil ${teacher.name} berhasil diperbarui.`,
  };
}

/** Hapus foto profil guru secara permanen dari Supabase Storage dan kosongkan profiles.avatar_url. */
export async function removeTeacherAvatarAction(teacherId: string): Promise<ActionResult<void>> {
  const guard = await requireAccountManager();
  if ('success' in guard) return guard;

  const teacher = await findTeacher(teacherId);
  if ('success' in teacher) return teacher;
  if (teacher.role === 'super_admin') {
    return { success: false, error: 'Akun Super Admin tidak dapat diubah dari sini.', code: 'FORBIDDEN' };
  }

  const admin = createAdminClient();
  const storageRes = await deleteTeacherAvatarObjects(admin, teacher.profile_id, teacher.avatar_url);
  if (storageRes.error) {
    return { success: false, error: storageRes.error, code: 'SERVER_ERROR' };
  }

  const { error: dbErr } = await admin
    .from('profiles')
    .update({ avatar_url: null })
    .eq('id', teacher.profile_id);
  if (dbErr) return dbError(dbErr, 'Foto dihapus dari penyimpanan, tetapi gagal memperbarui profil.');

  await writeAudit('remove_teacher_avatar', 'teachers', teacher.id, {
    name: teacher.name,
  });
  revalidateTeacherPages();
  revalidatePath('/', 'layout');
  return {
    success: true,
    data: undefined,
    message: `Foto profil ${teacher.name} berhasil dihapus permanen.`,
  };
}

export async function updateTeacherPasswordAction(input: UpdateTeacherPasswordInput): Promise<ActionResult<void>> {
  const guard = await requireAccountManager();
  if ('success' in guard) return guard;
  const parsed = updateTeacherPasswordSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

  const teacher = await findTeacher(parsed.data.id);
  if ('success' in teacher) return teacher;
  if (teacher.role === 'super_admin') {
    return { success: false, error: 'Akun Super Admin tidak dapat diubah dari sini.', code: 'FORBIDDEN' };
  }

  const admin = createAdminClient();
  const { data: authData, error: authError } = await admin.auth.admin.updateUserById(teacher.profile_id, {
    password: parsed.data.password,
  });
  if (authError || !authData?.user?.id) {
    return {
      success: false,
      error: authError?.message ?? 'Gagal memperbarui password guru.',
      code: 'SERVER_ERROR',
    };
  }

  await clearLoginAttempts(admin, [teacher.email, teacher.login_identifier]);
  await writeAudit('update_teacher_password', 'teachers', teacher.id, { name: teacher.name });
  revalidateTeacherPages();
  return {
    success: true,
    data: undefined,
    message: `Password baru ${teacher.name} berhasil disimpan.`,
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

  // Menghapus user auth ikut menghapus profiles → teachers → teacher_personal_data (on delete cascade).
  const { error } = await admin.auth.admin.deleteUser(teacher.profile_id);
  if (error) return { success: false, error: error.message, code: 'SERVER_ERROR' };

  // Bersihkan foto profil dari Supabase Storage agar tidak ada berkas sampah.
  const storageRes = await deleteTeacherAvatarObjects(admin, teacher.profile_id, teacher.avatar_url);
  if (storageRes.error) {
    console.warn('[Teacher] Gagal membersihkan foto guru setelah hapus akun:', storageRes.error);
  }

  await writeAudit('delete_teacher', 'teachers', teacher.id, { name: teacher.name });
  revalidateTeacherPages();
  return { success: true, data: undefined, message: `Guru ${teacher.name} berhasil dihapus.` };
}
