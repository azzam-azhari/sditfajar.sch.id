'use server';

import { revalidatePath } from 'next/cache';
import {
  composeTeacherFullName,
  extractImagesStoragePath,
  splitFullName,
} from '@/constants/teacher';
import type { UserRole } from '@/constants/auth';
import { dbError, validationError, writeAudit } from '@/lib/actions/helpers';
import { allowRequest, rateLimitedError } from '@/lib/rate-limit';
import { normalizePhone } from '@/lib/phone';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireUser } from '@/lib/supabase/auth-helpers';
import { deleteStorageFile, uploadStorageFile } from '@/lib/supabase/storage';
import type { ActionError, ActionResult } from '@/types/action.types';
import {
  updateAdminProfileSchema,
  updateParentProfileSchema,
  updateStudentProfileSchema,
  updateTeacherProfileSchema,
  type UpdateAdminProfileInput,
  type UpdateParentProfileInput,
  type UpdateStudentProfileInput,
  type UpdateTeacherProfileInput,
} from '@/validations/profile.schema';

/**
 * Server Actions self-service halaman Profil (/dashboard/profil).
 * Seluruh aksi selalu menggunakan user/profile dari sesi (requireUser),
 * tidak pernah menerima target ID dari klien untuk mencegah IDOR.
 */

const PARENT_EMAIL_DOMAIN = 'wali.sdit-fajar.sch.id';

function avatarPathForRole(role: UserRole, profileId: string): string {
  switch (role) {
    case 'guru':
      return `avatars/teachers/${profileId}`;
    case 'murid':
      return `avatars/students/${profileId}`;
    case 'wali_murid':
      return `avatars/parents/${profileId}`;
    case 'admin':
    case 'super_admin':
    default:
      return `avatars/staff/${profileId}`;
  }
}

function escapeIlike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

function revalidateProfilePaths(role: UserRole) {
  revalidatePath('/dashboard/profil');
  revalidatePath('/', 'layout');
  revalidatePath('/dashboard/super-admin/users');
  if (role === 'guru') {
    revalidatePath('/dashboard/admin/guru');
  } else if (role === 'murid') {
    revalidatePath('/dashboard/admin/siswa');
    revalidatePath('/dashboard/admin/wali-murid');
  } else if (role === 'wali_murid') {
    revalidatePath('/dashboard/admin/wali-murid');
    revalidatePath('/dashboard/admin/siswa');
  }
}

async function clearLoginAttempts(
  admin: ReturnType<typeof createAdminClient>,
  identifiers: (string | null | undefined)[]
): Promise<void> {
  const normalized = Array.from(
    new Set(
      identifiers
        .map((v) => v?.trim().toLowerCase())
        .filter((v): v is string => Boolean(v))
    )
  );
  if (normalized.length === 0) return;
  const legacyKeys = normalized.map((v) => `id:${v}`);
  const rateKeys = normalized.map((v) => `loginIdentifier:${v}`.slice(0, 200));
  const [legacyRes, rateRes] = await Promise.all([
    admin.from('login_attempts').delete().in('attempt_key', legacyKeys),
    admin.from('rate_limit_hits').delete().in('bucket_key', rateKeys),
  ]);
  if (legacyRes.error) console.warn('[Profile] Gagal membersihkan login_attempts:', legacyRes.error.message);
  if (rateRes.error) console.warn('[Profile] Gagal membersihkan rate_limit_hits:', rateRes.error.message);
}

const authEmailError = (message: string): ActionError => {
  const duplicate = /already|registered|exists/i.test(message);
  return {
    success: false,
    error: duplicate ? 'Email sudah dipakai akun lain.' : message,
    ...(duplicate ? { fieldErrors: { email: ['Email sudah dipakai akun lain.'] } } : {}),
    code: duplicate ? 'DUPLICATE_ENTRY' : 'SERVER_ERROR',
  };
};

/** Unggah atau ganti foto profil milik sendiri ke Supabase Storage bucket `images`. */
export async function uploadMyAvatarAction(
  formData: FormData
): Promise<ActionResult<{ avatar_url: string }>> {
  const { profile } = await requireUser();
  if (!(await allowRequest('avatarUpload', profile.id))) {
    return rateLimitedError('Terlalu banyak unggahan foto profil. Coba lagi nanti.');
  }
  const entry = formData.get('file');
  if (!(entry instanceof File) || entry.size === 0) {
    return { success: false, error: 'Pilih berkas foto terlebih dahulu.', code: 'VALIDATION_ERROR' };
  }

  const canonicalPath = avatarPathForRole(profile.role, profile.id);
  const oldPath = extractImagesStoragePath(profile.avatar_url);

  let publicUrl: string;
  try {
    const res = await uploadStorageFile(
      'images',
      canonicalPath,
      await entry.arrayBuffer(),
      entry.name,
      entry.type,
      entry.size,
      { upsert: true }
    );
    if (!res.publicUrl) throw new Error('URL publik foto tidak tersedia.');
    publicUrl = `${res.publicUrl}?v=${Date.now()}`;
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Gagal mengunggah foto profil.',
      code: 'VALIDATION_ERROR',
    };
  }

  const admin = createAdminClient();
  const { error: dbErr } = await admin
    .from('profiles')
    .update({ avatar_url: publicUrl })
    .eq('id', profile.id);
  if (dbErr) {
    if (oldPath !== canonicalPath) {
      await deleteStorageFile('images', canonicalPath).catch(() => undefined);
    }
    return dbError(dbErr, 'Gagal menyimpan URL foto profil.');
  }

  if (oldPath && oldPath !== canonicalPath) {
    await deleteStorageFile('images', oldPath).catch((err) => {
      console.warn('[Profile] Gagal menghapus foto lama:', err);
    });
  }

  await writeAudit('update_own_avatar', 'profiles', profile.id, { role: profile.role });
  revalidateProfilePaths(profile.role);
  return {
    success: true,
    data: { avatar_url: publicUrl },
    message: 'Foto profil berhasil diperbarui.',
  };
}

/** Hapus permanen foto profil milik sendiri dari Storage dan kosongkan profiles.avatar_url. */
export async function removeMyAvatarAction(): Promise<ActionResult<void>> {
  const { profile } = await requireUser();
  const canonicalPath = avatarPathForRole(profile.role, profile.id);
  const oldPath = extractImagesStoragePath(profile.avatar_url);
  const paths = Array.from(new Set([oldPath, canonicalPath].filter((p): p is string => Boolean(p))));

  const admin = createAdminClient();
  if (paths.length > 0) {
    const { error: storageErr } = await admin.storage.from('images').remove(paths);
    if (storageErr) {
      return {
        success: false,
        error: `Gagal menghapus berkas foto dari penyimpanan: ${storageErr.message}`,
        code: 'SERVER_ERROR',
      };
    }
  }

  const { error: dbErr } = await admin
    .from('profiles')
    .update({ avatar_url: null })
    .eq('id', profile.id);
  if (dbErr) {
    return dbError(dbErr, 'Foto dihapus dari penyimpanan, tetapi gagal memperbarui profil.');
  }

  await writeAudit('remove_own_avatar', 'profiles', profile.id, { role: profile.role });
  revalidateProfilePaths(profile.role);
  return {
    success: true,
    data: undefined,
    message: 'Foto profil berhasil dihapus.',
  };
}

/** Edit mandiri profil Admin & Super Admin. */
export async function updateAdminProfileAction(
  input: UpdateAdminProfileInput
): Promise<ActionResult<void>> {
  const { profile } = await requireUser();
  if (profile.role !== 'admin' && profile.role !== 'super_admin') {
    return { success: false, error: 'Akses ditolak.', code: 'FORBIDDEN' };
  }

  const parsed = updateAdminProfileSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);
  const data = parsed.data;

  const admin = createAdminClient();
  const nextUsername = data.username.trim().toLowerCase();
  const prevUsername = profile.login_identifier?.trim().toLowerCase() ?? '';
  const usernameChanged = nextUsername !== prevUsername;

  const nextEmail = data.email.trim().toLowerCase();
  const prevEmail = profile.email?.trim().toLowerCase() ?? '';
  const emailChanged = nextEmail !== prevEmail;

  const [takenUsername, takenAsStudentNis] = await Promise.all([
    admin
      .from('profiles')
      .select('id')
      .ilike('login_identifier', escapeIlike(nextUsername))
      .neq('id', profile.id)
      .limit(1)
      .maybeSingle(),
    admin.from('students').select('id').eq('nis', nextUsername).limit(1).maybeSingle(),
  ]);

  if (takenUsername.data || takenAsStudentNis.data) {
    return {
      success: false,
      error: 'Username sudah dipakai oleh akun lain.',
      fieldErrors: { username: ['Username sudah dipakai oleh akun lain.'] },
      code: 'DUPLICATE_ENTRY',
    };
  }

  if (emailChanged) {
    const { error: authErr } = await admin.auth.admin.updateUserById(profile.id, {
      email: nextEmail,
      email_confirm: true,
    });
    if (authErr) return authEmailError(authErr.message);
  }

  const { error: updateErr } = await admin
    .from('profiles')
    .update({
      name: data.name,
      email: nextEmail,
      login_identifier: nextUsername,
      phone: data.phone ? normalizePhone(data.phone) : null,
    })
    .eq('id', profile.id);
  if (updateErr) return dbError(updateErr, 'Gagal memperbarui profil.');

  if (usernameChanged || emailChanged) {
    await clearLoginAttempts(admin, [prevUsername, nextUsername, prevEmail, nextEmail]);
  }

  await writeAudit('update_own_profile', 'profiles', profile.id, { role: profile.role });
  revalidateProfilePaths(profile.role);
  return {
    success: true,
    data: undefined,
    message: 'Profil Anda berhasil diperbarui.',
  };
}

/** Edit mandiri profil Guru (nama resmi, email, username, NUPTK/NIY, & status tetap terkunci). */
export async function updateTeacherProfileAction(
  input: UpdateTeacherProfileInput
): Promise<ActionResult<void>> {
  const { profile } = await requireUser();
  if (profile.role !== 'guru') {
    return { success: false, error: 'Akses ditolak.', code: 'FORBIDDEN' };
  }

  const parsed = updateTeacherProfileSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);
  const data = parsed.data;

  const admin = createAdminClient();
  const { data: teacher, error: findErr } = await admin
    .from('teachers')
    .select('id, first_name, last_name')
    .eq('profile_id', profile.id)
    .maybeSingle();
  if (findErr) return dbError(findErr, 'Gagal memuat data guru.');
  if (!teacher) {
    return {
      success: false,
      error: 'Data guru belum terhubung dengan akun ini. Hubungi Administrator.',
      code: 'NOT_FOUND',
    };
  }

  if (data.nik) {
    const { data: takenNik } = await admin
      .from('teacher_personal_data')
      .select('teacher_id')
      .eq('nik', data.nik)
      .neq('teacher_id', teacher.id)
      .maybeSingle();
    if (takenNik) {
      return {
        success: false,
        error: 'NIK sudah terdaftar pada data guru lain.',
        fieldErrors: { nik: ['NIK sudah terdaftar pada data guru lain.'] },
        code: 'DUPLICATE_ENTRY',
      };
    }
  }

  const fallback = splitFullName(profile.name);
  const firstName = teacher.first_name?.trim() || fallback.firstName;
  const lastName =
    teacher.last_name !== null && teacher.last_name !== undefined
      ? teacher.last_name
      : fallback.lastName;

  const fullName = composeTeacherFullName({
    firstName,
    lastName,
    titlePrefix: data.title_prefix,
    titleSuffix: data.title_suffix,
  });

  const { error: profileErr } = await admin
    .from('profiles')
    .update({
      name: fullName,
      phone: data.phone ? normalizePhone(data.phone) : null,
    })
    .eq('id', profile.id);
  if (profileErr) return dbError(profileErr, 'Gagal memperbarui nama & nomor HP.');

  const { error: teacherErr } = await admin
    .from('teachers')
    .update({
      title_prefix: data.title_prefix ?? null,
      title_suffix: data.title_suffix ?? null,
      gender: data.gender ?? null,
      bio: data.bio ?? null,
      last_education: data.last_education ?? null,
      education_major: data.education_major ?? null,
      university: data.university ?? null,
      specialization: data.specialization ?? null,
    })
    .eq('id', teacher.id);
  if (teacherErr) return dbError(teacherErr, 'Gagal memperbarui data pendidikan & profil guru.');

  const { error: personalErr } = await admin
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
  if (personalErr) return dbError(personalErr, 'Gagal memperbarui biodata pribadi.');

  // Jangan mencatat NIK, alamat, atau kontak darurat ke audit_logs.
  await writeAudit('update_own_profile', 'teachers', teacher.id, { role: 'guru' });
  revalidateProfilePaths('guru');
  return {
    success: true,
    data: undefined,
    message: 'Profil guru berhasil diperbarui.',
  };
}

/** Edit mandiri profil Wali Murid (catatan admin & relasi anak tetap terkunci). */
export async function updateParentProfileAction(
  input: UpdateParentProfileInput
): Promise<ActionResult<void>> {
  const { profile } = await requireUser();
  if (profile.role !== 'wali_murid') {
    return { success: false, error: 'Akses ditolak.', code: 'FORBIDDEN' };
  }

  const parsed = updateParentProfileSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);
  const data = parsed.data;
  const phone = normalizePhone(data.phone);

  const admin = createAdminClient();
  const { data: parent, error: findErr } = await admin
    .from('parents')
    .select('id')
    .eq('profile_id', profile.id)
    .maybeSingle();
  if (findErr) return dbError(findErr, 'Gagal memuat data wali murid.');
  if (!parent) {
    return {
      success: false,
      error: 'Data wali murid belum terhubung dengan akun ini. Hubungi Administrator.',
      code: 'NOT_FOUND',
    };
  }

  const nextEmail = data.email ? data.email.toLowerCase() : `${phone}@${PARENT_EMAIL_DOMAIN}`;
  const prevEmail = profile.email?.trim().toLowerCase() ?? '';
  const emailChanged = nextEmail !== prevEmail;
  const phoneChanged = phone !== (profile.phone ?? '');

  // Bila login_identifier masih sama persis dengan nomor HP lama, sinkronkan ke nomor HP baru.
  const usesPhoneAsLogin =
    Boolean(profile.phone) &&
    profile.login_identifier?.trim() === profile.phone?.trim();
  const nextLoginIdentifier = usesPhoneAsLogin ? phone : profile.login_identifier;
  const loginChanged = nextLoginIdentifier !== profile.login_identifier;

  const [takenPhone, takenLogin, takenAsStudentNis, takenNik] = await Promise.all([
    admin
      .from('profiles')
      .select('id')
      .eq('role', 'wali_murid')
      .eq('phone', phone)
      .neq('id', profile.id)
      .limit(1)
      .maybeSingle(),
    admin
      .from('profiles')
      .select('id')
      .ilike('login_identifier', escapeIlike(phone))
      .neq('id', profile.id)
      .limit(1)
      .maybeSingle(),
    usesPhoneAsLogin && phoneChanged
      ? admin.from('students').select('id').eq('nis', phone).limit(1).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    data.nik
      ? admin
          .from('parent_personal_data')
          .select('parent_id')
          .eq('nik', data.nik)
          .neq('parent_id', parent.id)
          .limit(1)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (takenPhone.data || takenLogin.data || takenAsStudentNis.data) {
    return {
      success: false,
      error: 'Nomor HP sudah dipakai oleh akun lain.',
      fieldErrors: { phone: ['Nomor HP sudah dipakai oleh akun lain.'] },
      code: 'DUPLICATE_ENTRY',
    };
  }
  if (takenNik.data) {
    return {
      success: false,
      error: 'NIK sudah terdaftar untuk wali murid lain.',
      fieldErrors: { nik: ['NIK sudah terdaftar untuk wali murid lain.'] },
      code: 'DUPLICATE_ENTRY',
    };
  }

  if (emailChanged) {
    const { error: authErr } = await admin.auth.admin.updateUserById(profile.id, {
      email: nextEmail,
      email_confirm: true,
    });
    if (authErr) return authEmailError(authErr.message);
  }

  const { error: profileErr } = await admin
    .from('profiles')
    .update({
      name: data.name,
      email: nextEmail,
      login_identifier: nextLoginIdentifier,
      phone,
    })
    .eq('id', profile.id);
  if (profileErr) return dbError(profileErr, 'Gagal memperbarui profil wali murid.');

  const syncedAddress = data.domicile_address ?? data.ktp_address ?? null;
  const { error: parentErr } = await admin
    .from('parents')
    .update({
      gender: data.gender ?? null,
      occupation: data.occupation ?? null,
      workplace: data.workplace ?? null,
      address: syncedAddress,
    })
    .eq('id', parent.id);
  if (parentErr) return dbError(parentErr, 'Gagal memperbarui data pekerjaan & alamat.');

  const { error: personalErr } = await admin
    .from('parent_personal_data')
    .upsert(
      {
        parent_id: parent.id,
        nik: data.nik ?? null,
        birth_place: data.birth_place ?? null,
        birth_date: data.birth_date ?? null,
        religion: data.religion ?? null,
        last_education: data.last_education ?? null,
        monthly_income: data.monthly_income ?? null,
        alternate_phone: data.alternate_phone ? normalizePhone(data.alternate_phone) : null,
        ktp_address: data.ktp_address ?? null,
        domicile_address: data.domicile_address ?? null,
      },
      { onConflict: 'parent_id' }
    );
  if (personalErr) return dbError(personalErr, 'Gagal memperbarui biodata pribadi.');

  if (phoneChanged || emailChanged || loginChanged) {
    await clearLoginAttempts(admin, [
      profile.phone,
      phone,
      profile.login_identifier,
      nextLoginIdentifier,
      prevEmail,
      nextEmail,
    ]);
  }

  // Jangan mencatat NIK, alamat, penghasilan, atau nomor HP alternatif ke audit_logs.
  await writeAudit('update_own_profile', 'parents', parent.id, { role: 'wali_murid' });
  revalidateProfilePaths('wali_murid');
  return {
    success: true,
    data: undefined,
    message: 'Profil wali murid berhasil diperbarui.',
  };
}

/** Edit mandiri profil Murid (dibatasi aman khusus jenjang SD). */
export async function updateStudentProfileAction(
  input: UpdateStudentProfileInput
): Promise<ActionResult<void>> {
  const { profile } = await requireUser();
  if (profile.role !== 'murid') {
    return { success: false, error: 'Akses ditolak.', code: 'FORBIDDEN' };
  }

  const parsed = updateStudentProfileSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);
  const data = parsed.data;

  const admin = createAdminClient();
  const { data: student, error: findErr } = await admin
    .from('students')
    .select('id')
    .eq('profile_id', profile.id)
    .maybeSingle();
  if (findErr) return dbError(findErr, 'Gagal memuat data murid.');
  if (!student) {
    return {
      success: false,
      error: 'Data murid belum terhubung dengan akun ini. Hubungi Administrator.',
      code: 'NOT_FOUND',
    };
  }

  const { error: studentErr } = await admin
    .from('students')
    .update({
      nickname: data.nickname ?? null,
      hobby: data.hobby ?? null,
    })
    .eq('id', student.id);
  if (studentErr) return dbError(studentErr, 'Gagal memperbarui profil murid.');

  const { error: personalErr } = await admin
    .from('student_personal_data')
    .upsert(
      {
        student_id: student.id,
        transportation: data.transportation ?? null,
        height_cm: data.height_cm ?? null,
        weight_kg: data.weight_kg ?? null,
      },
      { onConflict: 'student_id' }
    );
  if (personalErr) return dbError(personalErr, 'Gagal memperbarui data tambahan murid.');

  await writeAudit('update_own_profile', 'students', student.id, { role: 'murid' });
  revalidateProfilePaths('murid');
  return {
    success: true,
    data: undefined,
    message: 'Profil Anda berhasil diperbarui.',
  };
}
