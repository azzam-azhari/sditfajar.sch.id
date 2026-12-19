'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { extractImagesStoragePath } from '@/constants/parent';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { dbError, invalidIdError, revalidateDashboards, validationError, writeAudit } from '@/lib/actions/helpers';
import { generateTemporaryPassword } from '@/lib/actions/staff-user';
import { normalizePhone } from '@/lib/phone';
import { createAdminClient } from '@/lib/supabase/admin';
import { deleteStorageFile, uploadStorageFile } from '@/lib/supabase/storage';
import type { ActionError, ActionResult } from '@/types/action.types';
import {
  createParentSchema,
  linkParentStudentSchema,
  updateParentPasswordSchema,
  updateParentSchema,
  updateParentStudentLinkSchema,
  type CreateParentInput,
  type LinkParentStudentInput,
  type UpdateParentInput,
  type UpdateParentPasswordInput,
  type UpdateParentStudentLinkInput,
} from '@/validations/parent.schema';

/**
 * Pusat data wali murid: tambah, ubah (biodata, pekerjaan/ekonomi, akun/password),
 * kelola tautan anak (dua arah dengan Data Murid), foto profil, & hapus.
 * Hanya admin & super admin.
 */

const ADMIN_WALI_PATH = '/dashboard/admin/wali-murid';
const ADMIN_SISWA_PATH = '/dashboard/admin/siswa';
const PARENT_EMAIL_DOMAIN = 'wali.sdit-fajar.sch.id';
const PARENT_AVATAR_PREFIX = 'avatars/parents';

const syntheticEmail = (phone: string) => `${phone}@${PARENT_EMAIL_DOMAIN}`;

function parentAvatarPath(profileId: string): string {
  return `${PARENT_AVATAR_PREFIX}/${profileId}`;
}

function escapeIlike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

function revalidateParentPages() {
  revalidatePath(ADMIN_WALI_PATH);
  revalidatePath(ADMIN_SISWA_PATH);
  revalidatePath('/dashboard/profil');
  revalidateDashboards();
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
  if (error) console.warn('[Parent] Gagal membersihkan login_attempts:', error.message);
}

async function deleteParentAvatarObjects(
  admin: ReturnType<typeof createAdminClient>,
  profileId: string,
  currentAvatarUrl: string | null
): Promise<{ error?: string }> {
  const paths = Array.from(
    new Set(
      [extractImagesStoragePath(currentAvatarUrl), parentAvatarPath(profileId)].filter(
        (p): p is string => Boolean(p)
      )
    )
  );
  if (paths.length === 0) return {};
  const { error } = await admin.storage.from('images').remove(paths);
  if (error) return { error: `Gagal menghapus berkas foto dari penyimpanan: ${error.message}` };
  return {};
}

type ParentRef = {
  id: string;
  profile_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  login_identifier: string;
  avatar_url: string | null;
};

async function findParent(parentId: string): Promise<ParentRef | ActionError> {
  const invalid = invalidIdError(parentId);
  if (invalid) return invalid;
  const { data, error } = await createAdminClient()
    .from('parents')
    .select('id, profile_id, profiles!inner ( name, email, phone, login_identifier, avatar_url )')
    .eq('id', parentId)
    .maybeSingle();
  if (error) return dbError(error, 'Gagal memuat data wali murid.');
  if (!data) return { success: false, error: 'Data wali murid tidak ditemukan.', code: 'NOT_FOUND' };
  const profile = (Array.isArray(data.profiles) ? data.profiles[0] : data.profiles) as {
    name: string;
    email: string | null;
    phone: string | null;
    login_identifier: string;
    avatar_url: string | null;
  };
  return {
    id: data.id,
    profile_id: data.profile_id,
    name: profile.name,
    email: profile.email,
    phone: profile.phone,
    login_identifier: profile.login_identifier,
    avatar_url: profile.avatar_url,
  };
}

/** Nomor HP dipakai login wali, jadi tidak boleh bentrok dengan wali lain atau login_identifier user lain. */
async function phoneTaken(phone: string, exceptProfileId?: string): Promise<boolean | ActionError> {
  const admin = createAdminClient();
  let phoneQuery = admin.from('profiles').select('id').eq('role', 'wali_murid').eq('phone', phone);
  let loginQuery = admin.from('profiles').select('id').ilike('login_identifier', escapeIlike(phone));
  if (exceptProfileId) {
    phoneQuery = phoneQuery.neq('id', exceptProfileId);
    loginQuery = loginQuery.neq('id', exceptProfileId);
  }
  const [phoneRes, loginRes] = await Promise.all([
    phoneQuery.limit(1).maybeSingle(),
    loginQuery.limit(1).maybeSingle(),
  ]);
  if (phoneRes.error) return dbError(phoneRes.error, 'Gagal memeriksa nomor HP.');
  if (loginRes.error) return dbError(loginRes.error, 'Gagal memeriksa identitas login.');
  return Boolean(phoneRes.data || loginRes.data);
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

/** Tautkan murid ke akun wali murid. Satu wali dapat terhubung ke beberapa anak. */
export async function linkParentStudentAction(input: LinkParentStudentInput): Promise<ActionResult<{ id: string }>> {
  await requireRole(['admin', 'super_admin']);
  const parsed = linkParentStudentSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

  const supabase = await createClient();
  const [{ data: parent }, { data: student }] = await Promise.all([
    supabase.from('parents').select('id').eq('id', parsed.data.parent_id).maybeSingle(),
    supabase.from('students').select('id, is_active').eq('id', parsed.data.student_id).maybeSingle(),
  ]);
  if (!parent) return { success: false, error: 'Akun wali murid tidak ditemukan.', code: 'NOT_FOUND' };
  if (!student?.is_active) return { success: false, error: 'Murid tidak ditemukan atau sudah tidak aktif.', code: 'NOT_FOUND' };

  const admin = createAdminClient();
  const { data: existingLink, error: existingErr } = await admin
    .from('parent_students')
    .select('id')
    .eq('parent_id', parsed.data.parent_id)
    .eq('student_id', parsed.data.student_id)
    .maybeSingle();
  if (existingErr) return dbError(existingErr, 'Gagal memeriksa tautan murid.');
  if (existingLink) {
    return { success: false, error: 'Murid ini sudah terhubung ke akun wali tersebut.', code: 'DUPLICATE_ENTRY' };
  }

  if (parsed.data.is_primary) {
    const { error: resetErr } = await admin
      .from('parent_students')
      .update({ is_primary: false })
      .eq('student_id', parsed.data.student_id);
    if (resetErr) return dbError(resetErr, 'Gagal memperbarui wali utama sebelumnya.');
  }

  const { data, error } = await admin
    .from('parent_students')
    .insert({
      parent_id: parsed.data.parent_id,
      student_id: parsed.data.student_id,
      relationship: parsed.data.relationship,
      is_primary: parsed.data.is_primary ?? false,
    })
    .select('id')
    .single();
  if (error?.code === '23505') {
    return { success: false, error: 'Murid ini sudah terhubung ke akun wali tersebut.', code: 'DUPLICATE_ENTRY' };
  }
  if (error || !data) return dbError(error, 'Gagal menautkan murid ke akun wali.');

  await writeAudit('link_parent_student', 'parent_students', data.id, {
    parent_id: parsed.data.parent_id,
    student_id: parsed.data.student_id,
    relationship: parsed.data.relationship,
    is_primary: parsed.data.is_primary ?? false,
  });
  revalidateParentPages();
  return { success: true, data: { id: data.id }, message: 'Murid berhasil ditautkan ke akun wali.' };
}

/** Ubah hubungan atau status Wali Utama pada tautan anak yang sudah ada. */
export async function updateParentStudentLinkAction(
  input: UpdateParentStudentLinkInput
): Promise<ActionResult<void>> {
  await requireRole(['admin', 'super_admin']);
  const parsed = updateParentStudentLinkSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

  const admin = createAdminClient();
  const { data: link, error: loadErr } = await admin
    .from('parent_students')
    .select('id, parent_id, student_id')
    .eq('id', parsed.data.id)
    .maybeSingle();
  if (loadErr) return dbError(loadErr, 'Gagal memuat data tautan.');
  if (!link) return { success: false, error: 'Tautan tidak ditemukan.', code: 'NOT_FOUND' };

  if (parsed.data.is_primary) {
    const { error: resetErr } = await admin
      .from('parent_students')
      .update({ is_primary: false })
      .eq('student_id', link.student_id)
      .neq('id', link.id);
    if (resetErr) return dbError(resetErr, 'Gagal memperbarui wali utama sebelumnya.');
  }

  const { error } = await admin
    .from('parent_students')
    .update({
      relationship: parsed.data.relationship,
      is_primary: parsed.data.is_primary,
    })
    .eq('id', link.id);
  if (error) return dbError(error, 'Gagal memperbarui tautan anak.');

  await writeAudit('update_parent_student_link', 'parent_students', link.id, {
    parent_id: link.parent_id,
    student_id: link.student_id,
    relationship: parsed.data.relationship,
    is_primary: parsed.data.is_primary,
  });
  revalidateParentPages();
  return { success: true, data: undefined, message: 'Relasi anak berhasil diperbarui.' };
}

/** Lepas tautan murid dari akun wali murid. */
export async function unlinkParentStudentAction(linkId: string): Promise<ActionResult<void>> {
  await requireRole(['admin', 'super_admin']);
  const id = z.guid().safeParse(linkId);
  if (!id.success) return { success: false, error: 'Data tautan tidak valid.', code: 'VALIDATION_ERROR' };

  const supabase = await createClient();
  const { data: link } = await supabase
    .from('parent_students')
    .select('id, parent_id, student_id, relationship')
    .eq('id', id.data)
    .maybeSingle();
  if (!link) return { success: false, error: 'Tautan tidak ditemukan.', code: 'NOT_FOUND' };

  const { error } = await supabase.from('parent_students').delete().eq('id', link.id);
  if (error) return dbError(error, 'Gagal melepas tautan murid.');

  await writeAudit('unlink_parent_student', 'parent_students', link.id, {
    parent_id: link.parent_id,
    student_id: link.student_id,
    relationship: link.relationship,
  });
  revalidateParentPages();
  return { success: true, data: undefined, message: 'Tautan murid dilepas dari akun wali.' };
}

export async function createParentAction(
  input: CreateParentInput
): Promise<ActionResult<{ parentId: string; login: string; initialPassword: string }>> {
  await requireRole(['admin', 'super_admin']);
  const parsed = createParentSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);
  const data = parsed.data;
  const phone = normalizePhone(data.phone);

  const taken = await phoneTaken(phone);
  if (typeof taken !== 'boolean') return taken;
  if (taken) return { success: false, error: 'Nomor HP sudah dipakai pengguna lain.', code: 'DUPLICATE_ENTRY' };

  const admin = createAdminClient();
  const email = data.email ? data.email.toLowerCase() : syntheticEmail(phone);
  const initialPassword = generateTemporaryPassword('WaliFajar');

  const { data: authData, error: authError } = await admin.auth.admin.createUser({
    email,
    password: initialPassword,
    email_confirm: true,
    user_metadata: { name: data.name, role: 'wali_murid', login_identifier: phone },
  });
  if (authError || !authData.user) return authEmailError(authError?.message || 'Gagal membuat akun wali murid.');
  const userId = authData.user.id;

  // Menghapus user auth ikut menghapus profiles → parents (on delete cascade).
  const rollback = async (error: ActionError): Promise<ActionError> => {
    await admin.auth.admin.deleteUser(userId);
    return error;
  };

  const { error: profileError } = await admin.from('profiles').insert({
    id: userId,
    name: data.name,
    email,
    login_identifier: phone,
    role: 'wali_murid',
    phone,
    is_active: true,
    must_change_password: true,
  });
  if (profileError) return rollback(dbError(profileError, 'Gagal menyimpan profil wali murid.'));

  const { data: parent, error: parentError } = await admin
    .from('parents')
    .insert({ profile_id: userId, occupation: data.occupation || null, address: data.address || null })
    .select('id')
    .single();
  if (parentError || !parent) return rollback(dbError(parentError, 'Gagal menyimpan data wali murid.'));

  if (data.address) {
    await admin
      .from('parent_personal_data')
      .upsert({ parent_id: parent.id, domicile_address: data.address }, { onConflict: 'parent_id' });
  }

  await writeAudit('create_parent', 'parents', parent.id, { name: data.name, phone });
  revalidateParentPages();
  return {
    success: true,
    data: { parentId: parent.id, login: phone, initialPassword },
    message: `Wali murid ${data.name} berhasil ditambahkan.`,
  };
}

export async function updateParentAction(input: UpdateParentInput): Promise<ActionResult<void>> {
  await requireRole(['admin', 'super_admin']);
  const parsed = updateParentSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);
  const data = parsed.data;
  const phone = normalizePhone(data.phone);

  const parent = await findParent(data.id);
  if ('success' in parent) return parent;

  const admin = createAdminClient();
  const nextUsername = data.username.trim().toLowerCase();
  const prevUsername = parent.login_identifier?.trim().toLowerCase() ?? '';
  const usernameChanged = nextUsername !== prevUsername;
  const nextEmail = data.email ? data.email.toLowerCase() : syntheticEmail(phone);
  const prevEmail = parent.email?.trim().toLowerCase() ?? '';
  const emailChanged = nextEmail !== prevEmail;
  const phoneChanged = phone !== (parent.phone ?? '');
  const nextPassword = data.password ?? null;
  const passwordChanged = Boolean(nextPassword);

  // Cek keunikan lintas seluruh user (profiles), NIS murid, No. HP wali, dan NIK secara paralel.
  const [takenUsernameInProfiles, takenUsernameAsStudentNis, takenPhone, takenNikRes] = await Promise.all([
    admin
      .from('profiles')
      .select('id')
      .ilike('login_identifier', escapeIlike(nextUsername))
      .neq('id', parent.profile_id)
      .limit(1)
      .maybeSingle(),
    admin
      .from('students')
      .select('id')
      .eq('nis', nextUsername)
      .limit(1)
      .maybeSingle(),
    phoneTaken(phone, parent.profile_id),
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

  if (takenUsernameInProfiles.data || takenUsernameAsStudentNis.data) {
    return {
      success: false,
      error: 'Username sudah dipakai oleh pengguna lain. Pilih username lain.',
      fieldErrors: { username: ['Username sudah dipakai oleh pengguna lain. Pilih username lain.'] },
      code: 'DUPLICATE_ENTRY',
    };
  }
  if (typeof takenPhone !== 'boolean') return takenPhone;
  if (takenPhone) {
    return {
      success: false,
      error: 'Nomor HP sudah dipakai pengguna lain.',
      fieldErrors: { phone: ['Nomor HP sudah dipakai pengguna lain.'] },
      code: 'DUPLICATE_ENTRY',
    };
  }
  if (takenNikRes.data) {
    return {
      success: false,
      error: 'NIK sudah terdaftar untuk wali murid lain.',
      fieldErrors: { nik: ['NIK sudah terdaftar untuk wali murid lain.'] },
      code: 'DUPLICATE_ENTRY',
    };
  }

  // 1. Update Auth hanya jika email atau password berubah.
  if (emailChanged || passwordChanged) {
    const authPayload: { email?: string; email_confirm?: boolean; password?: string } = {};
    if (emailChanged) {
      authPayload.email = nextEmail;
      authPayload.email_confirm = true;
    }
    if (nextPassword) {
      authPayload.password = nextPassword;
    }
    const { error: authError } = await admin.auth.admin.updateUserById(parent.profile_id, authPayload);
    if (authError) return authEmailError(authError.message);
  }

  // 2. Update profil.
  const { error: profileError } = await admin
    .from('profiles')
    .update({
      name: data.name,
      email: nextEmail,
      login_identifier: nextUsername,
      phone,
      is_active: data.is_active,
      must_change_password: data.must_change_password,
    })
    .eq('id', parent.profile_id);
  if (profileError) return dbError(profileError, 'Gagal memperbarui profil wali murid.');

  // 3. Update data pokok wali (parents.address disinkronkan dengan domisili/KTP).
  const syncedAddress = data.domicile_address ?? data.ktp_address ?? null;
  const { error: parentError } = await admin
    .from('parents')
    .update({
      gender: data.gender ?? null,
      occupation: data.occupation ?? null,
      workplace: data.workplace ?? null,
      address: syncedAddress,
      notes: data.notes ?? null,
    })
    .eq('id', parent.id);
  if (parentError) return dbError(parentError, 'Gagal memperbarui data wali murid.');

  // 4. Upsert biodata sensitif wali murid (tabel 1:1 ber-RLS ketat).
  const { error: personalError } = await admin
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
  if (personalError) return dbError(personalError, 'Gagal memperbarui biodata pribadi wali murid.');

  if (passwordChanged || usernameChanged || phoneChanged || emailChanged) {
    await clearLoginAttempts(admin, [parent.phone, phone, prevUsername, nextUsername, prevEmail, nextEmail]);
  }

  // Jangan mencatat NIK, alamat, penghasilan, atau nomor HP alternatif di audit log.
  await writeAudit('update_parent', 'parents', parent.id, {
    name: data.name,
    username: nextUsername,
    phone,
    is_active: data.is_active,
    password_changed: passwordChanged,
  });
  revalidateParentPages();
  revalidatePath('/', 'layout');
  return {
    success: true,
    data: undefined,
    message: passwordChanged
      ? `Data dan password baru ${data.name} berhasil diperbarui.`
      : `Data ${data.name} berhasil diperbarui.`,
  };
}

export async function updateParentPasswordAction(
  input: UpdateParentPasswordInput
): Promise<ActionResult<void>> {
  await requireRole(['admin', 'super_admin']);
  const parsed = updateParentPasswordSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

  const parent = await findParent(parsed.data.id);
  if ('success' in parent) return parent;

  const admin = createAdminClient();
  const { data: authData, error: authError } = await admin.auth.admin.updateUserById(parent.profile_id, {
    password: parsed.data.password,
  });
  if (authError || !authData?.user?.id) {
    return {
      success: false,
      error: authError?.message ?? 'Gagal memperbarui password wali murid.',
      code: 'SERVER_ERROR',
    };
  }

  await clearLoginAttempts(admin, [parent.phone, parent.login_identifier, parent.email]);
  await writeAudit('update_parent_password', 'parents', parent.id, { name: parent.name });
  revalidateParentPages();
  return {
    success: true,
    data: undefined,
    message: `Password baru ${parent.name} berhasil disimpan.`,
  };
}

/** Unggah atau ganti foto profil wali murid ke Supabase Storage bucket `images`. */
export async function updateParentAvatarAction(
  parentId: string,
  file: File | null
): Promise<ActionResult<{ avatar_url: string }>> {
  await requireRole(['admin', 'super_admin']);
  if (!file || file.size === 0) {
    return { success: false, error: 'Pilih berkas foto terlebih dahulu.', code: 'VALIDATION_ERROR' };
  }

  const parent = await findParent(parentId);
  if ('success' in parent) return parent;

  const canonicalPath = parentAvatarPath(parent.profile_id);
  const oldPath = extractImagesStoragePath(parent.avatar_url);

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
      error: err instanceof Error ? err.message : 'Gagal mengunggah foto profil wali murid.',
      code: 'VALIDATION_ERROR',
    };
  }

  const admin = createAdminClient();
  const { error: dbErr } = await admin
    .from('profiles')
    .update({ avatar_url: publicUrl })
    .eq('id', parent.profile_id);
  if (dbErr) {
    if (oldPath !== canonicalPath) {
      await deleteStorageFile('images', canonicalPath).catch(() => undefined);
    }
    return dbError(dbErr, 'Gagal menyimpan URL foto profil wali murid.');
  }

  if (oldPath && oldPath !== canonicalPath) {
    await deleteStorageFile('images', oldPath).catch((err) => {
      console.warn('[Parent] Gagal menghapus foto lama:', err);
    });
  }

  await writeAudit('update_parent_avatar', 'parents', parent.id, { name: parent.name });
  revalidateParentPages();
  revalidatePath('/', 'layout');
  return {
    success: true,
    data: { avatar_url: publicUrl },
    message: `Foto profil ${parent.name} berhasil diperbarui.`,
  };
}

/** Hapus foto profil wali murid secara permanen dari Supabase Storage dan kosongkan profiles.avatar_url. */
export async function removeParentAvatarAction(parentId: string): Promise<ActionResult<void>> {
  await requireRole(['admin', 'super_admin']);
  const parent = await findParent(parentId);
  if ('success' in parent) return parent;

  const admin = createAdminClient();
  const storageRes = await deleteParentAvatarObjects(admin, parent.profile_id, parent.avatar_url);
  if (storageRes.error) {
    return { success: false, error: storageRes.error, code: 'SERVER_ERROR' };
  }

  const { error: dbErr } = await admin
    .from('profiles')
    .update({ avatar_url: null })
    .eq('id', parent.profile_id);
  if (dbErr) return dbError(dbErr, 'Foto dihapus dari penyimpanan, tetapi gagal memperbarui profil.');

  await writeAudit('remove_parent_avatar', 'parents', parent.id, { name: parent.name });
  revalidateParentPages();
  revalidatePath('/', 'layout');
  return {
    success: true,
    data: undefined,
    message: `Foto profil ${parent.name} berhasil dihapus permanen.`,
  };
}

/** Hapus permanen hanya wali tanpa riwayat tagihan/pesanan; selain itu nonaktifkan agar data keuangan utuh. */
export async function deleteParentAction(parentId: string): Promise<ActionResult<void>> {
  await requireRole(['admin', 'super_admin']);
  const parent = await findParent(parentId);
  if ('success' in parent) return parent;

  const admin = createAdminClient();
  const checks = [
    { label: 'tagihan', table: 'payment_invoices' },
    { label: 'pesanan marketplace', table: 'marketplace_orders' },
    { label: 'bukti pembayaran', table: 'payment_proofs' },
  ] as const;
  const results = await Promise.all(
    checks.map(async (c) => {
      const { count, error } = await admin
        .from(c.table)
        .select('id', { count: 'exact', head: true })
        .eq('parent_id', parent.id);
      return { label: c.label, count: count ?? 0, error };
    })
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) return dbError(failed.error, 'Gagal memeriksa riwayat wali murid.');
  const used = results.filter((r) => r.count > 0).map((r) => r.label);
  if (used.length > 0) {
    return {
      success: false,
      error: `${parent.name} sudah memiliki riwayat (${used.join(', ')}). Nonaktifkan saja agar data tetap tersimpan.`,
      code: 'VALIDATION_ERROR',
    };
  }

  // Menghapus user auth ikut menghapus profiles → parents → parent_personal_data & parent_students (on delete cascade).
  const { error } = await admin.auth.admin.deleteUser(parent.profile_id);
  if (error) return { success: false, error: error.message, code: 'SERVER_ERROR' };

  const storageRes = await deleteParentAvatarObjects(admin, parent.profile_id, parent.avatar_url);
  if (storageRes.error) {
    console.warn('[Parent] Gagal membersihkan foto wali setelah hapus akun:', storageRes.error);
  }

  await writeAudit('delete_parent', 'parents', parent.id, { name: parent.name });
  revalidateParentPages();
  return { success: true, data: undefined, message: `Wali murid ${parent.name} berhasil dihapus.` };
}
