'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { dbError, invalidIdError, revalidateDashboards, validationError, writeAudit } from '@/lib/actions/helpers';
import { generateTemporaryPassword } from '@/lib/actions/staff-user';
import { normalizePhone } from '@/lib/phone';
import { createAdminClient } from '@/lib/supabase/admin';
import type { ActionError, ActionResult } from '@/types/action.types';
import {
  createParentSchema,
  linkParentStudentSchema,
  updateParentSchema,
  type CreateParentInput,
  type LinkParentStudentInput,
  type UpdateParentInput,
} from '@/validations/parent.schema';

const ADMIN_WALI_PATH = '/dashboard/admin/wali-murid';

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

  const { data, error } = await supabase
    .from('parent_students')
    .insert({ ...parsed.data, is_primary: false })
    .select('id')
    .single();
  if (error?.code === '23505') {
    return { success: false, error: 'Murid ini sudah terhubung ke akun wali tersebut.', code: 'DUPLICATE_ENTRY' };
  }
  if (error || !data) return dbError(error, 'Gagal menautkan murid ke akun wali.');

  await writeAudit('link_parent_student', 'parent_students', data.id, parsed.data);
  revalidatePath(ADMIN_WALI_PATH);
  revalidateDashboards();
  return { success: true, data: { id: data.id }, message: 'Murid berhasil ditautkan ke akun wali.' };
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
  revalidatePath(ADMIN_WALI_PATH);
  revalidateDashboards();
  return { success: true, data: undefined, message: 'Tautan murid dilepas dari akun wali.' };
}

/**
 * Pusat data wali murid: tambah, ubah, reset password, hapus. Hanya admin & super admin.
 * Akun wali = auth user + profiles (login_identifier = nomor HP) + parents; anak ditautkan terpisah.
 */

const PARENT_EMAIL_DOMAIN = 'wali.sdit-fajar.sch.id';

const syntheticEmail = (phone: string) => `${phone}@${PARENT_EMAIL_DOMAIN}`;

/** Nomor HP dipakai sebagai ID login, jadi harus unik di antara akun wali. */
async function phoneTaken(phone: string, exceptProfileId?: string): Promise<boolean | ActionError> {
  let query = createAdminClient().from('profiles').select('id').eq('role', 'wali_murid').eq('login_identifier', phone);
  if (exceptProfileId) query = query.neq('id', exceptProfileId);
  const { data, error } = await query.limit(1).maybeSingle();
  if (error) return dbError(error, 'Gagal memeriksa nomor HP.');
  return Boolean(data);
}

type ParentRef = { id: string; profile_id: string; name: string };

async function findParent(parentId: string): Promise<ParentRef | ActionError> {
  const invalid = invalidIdError(parentId);
  if (invalid) return invalid;
  const { data, error } = await createAdminClient()
    .from('parents')
    .select('id, profile_id, profiles!inner ( name )')
    .eq('id', parentId)
    .maybeSingle();
  if (error) return dbError(error, 'Gagal memuat data wali murid.');
  if (!data) return { success: false, error: 'Data wali murid tidak ditemukan.', code: 'NOT_FOUND' };
  const profile = (Array.isArray(data.profiles) ? data.profiles[0] : data.profiles) as { name: string };
  return { id: data.id, profile_id: data.profile_id, name: profile.name };
}

const authEmailError = (message: string): ActionError => {
  const duplicate = /already|registered|exists/i.test(message);
  return {
    success: false,
    error: duplicate ? 'Email sudah dipakai akun lain.' : message,
    code: duplicate ? 'DUPLICATE_ENTRY' : 'SERVER_ERROR',
  };
};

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
  if (taken) return { success: false, error: 'Nomor HP sudah dipakai wali murid lain.', code: 'DUPLICATE_ENTRY' };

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

  await writeAudit('create_parent', 'parents', parent.id, { name: data.name, phone });
  revalidatePath(ADMIN_WALI_PATH);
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

  const taken = await phoneTaken(phone, parent.profile_id);
  if (typeof taken !== 'boolean') return taken;
  if (taken) return { success: false, error: 'Nomor HP sudah dipakai wali murid lain.', code: 'DUPLICATE_ENTRY' };

  const admin = createAdminClient();
  const email = data.email ? data.email.toLowerCase() : syntheticEmail(phone);

  const { error: authError } = await admin.auth.admin.updateUserById(parent.profile_id, { email, email_confirm: true });
  if (authError) return authEmailError(authError.message);

  const { error: profileError } = await admin
    .from('profiles')
    .update({ name: data.name, email, login_identifier: phone, phone, is_active: data.is_active })
    .eq('id', parent.profile_id);
  if (profileError) return dbError(profileError, 'Gagal memperbarui profil wali murid.');

  const { error: parentError } = await admin
    .from('parents')
    .update({ occupation: data.occupation || null, address: data.address || null })
    .eq('id', parent.id);
  if (parentError) return dbError(parentError, 'Gagal memperbarui data wali murid.');

  await writeAudit('update_parent', 'parents', parent.id, { name: data.name, phone, is_active: data.is_active });
  revalidatePath(ADMIN_WALI_PATH);
  revalidateDashboards();
  return { success: true, data: undefined, message: `Data ${data.name} berhasil diperbarui.` };
}

export async function resetParentPasswordAction(
  parentId: string
): Promise<ActionResult<{ temporaryPassword: string }>> {
  await requireRole(['admin', 'super_admin']);
  const parent = await findParent(parentId);
  if ('success' in parent) return parent;

  const admin = createAdminClient();
  const temporaryPassword = generateTemporaryPassword('WaliFajar');
  const { error: authError } = await admin.auth.admin.updateUserById(parent.profile_id, { password: temporaryPassword });
  if (authError) return { success: false, error: authError.message, code: 'SERVER_ERROR' };

  const { error } = await admin.from('profiles').update({ must_change_password: true }).eq('id', parent.profile_id);
  if (error) return dbError(error, 'Password direset, tetapi gagal mewajibkan ganti password.');

  await writeAudit('reset_parent_password', 'parents', parent.id, { name: parent.name });
  revalidatePath(ADMIN_WALI_PATH);
  return { success: true, data: { temporaryPassword }, message: `Password ${parent.name} berhasil direset.` };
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

  // Menghapus user auth ikut menghapus profiles → parents → parent_students (on delete cascade).
  const { error } = await admin.auth.admin.deleteUser(parent.profile_id);
  if (error) return { success: false, error: error.message, code: 'SERVER_ERROR' };

  await writeAudit('delete_parent', 'parents', parent.id, { name: parent.name });
  revalidatePath(ADMIN_WALI_PATH);
  revalidateDashboards();
  return { success: true, data: undefined, message: `Wali murid ${parent.name} berhasil dihapus.` };
}
