import 'server-only';
import { randomInt } from 'crypto';
import { splitFullName } from '@/constants/teacher';
import { normalizePhone } from '@/lib/phone';
import { createAdminClient } from '@/lib/supabase/admin';
import type { ActionResult } from '@/types/action.types';
import { createStaffUserSchema, type CreateStaffUserInput } from '@/validations/super-admin.schema';

const TEMP_PASSWORD_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';

/** Password sementara acak kriptografis (CSPRNG) untuk akun baru / reset. */
export function generateTemporaryPassword(prefix = 'SDITFajar'): string {
  let token = '';
  for (let i = 0; i < 8; i++) {
    token += TEMP_PASSWORD_ALPHABET[randomInt(TEMP_PASSWORD_ALPHABET.length)];
  }
  return `${prefix}-${token}!`;
}

/**
 * Buat akun staf (auth + profil + data guru bila role guru) dengan rollback bila gagal.
 * Pemanggil wajib sudah memeriksa hak akses dan menulis audit log.
 */
export async function createStaffUser(
  input: CreateStaffUserInput
): Promise<ActionResult<{ userId: string; defaultPassword: string }>> {
  const parsed = createStaffUserSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Data staf tidak valid.',
      fieldErrors: parsed.error.flatten().fieldErrors,
      code: 'VALIDATION_ERROR',
    };
  }

  const adminClient = createAdminClient();

  if (parsed.data.role === 'guru') {
    const { data: takenNuptk } = await adminClient
      .from('teachers')
      .select('id')
      .eq('nuptk', parsed.data.nuptk as string)
      .maybeSingle();
    if (takenNuptk) {
      return { success: false, error: 'NUPTK sudah terdaftar untuk guru lain.', code: 'DUPLICATE_ENTRY' };
    }
  }

  const defaultPassword = generateTemporaryPassword('FajarStaf');

  // 1. Buat akun Supabase Auth
  const { data: authData, error: authError } = await adminClient.auth.admin.createUser({
    email: parsed.data.email,
    password: defaultPassword,
    email_confirm: true,
    user_metadata: {
      name: parsed.data.name,
      role: parsed.data.role,
      login_identifier: parsed.data.email,
    },
  });

  if (authError || !authData.user) {
    return {
      success: false,
      error: authError?.message || 'Gagal membuat akun autentikasi pengguna.',
      code: 'SERVER_ERROR',
    };
  }

  const newUserId = authData.user.id;

  // 2. Buat profil
  const { error: profileError } = await adminClient.from('profiles').insert({
    id: newUserId,
    name: parsed.data.name,
    email: parsed.data.email,
    login_identifier: parsed.data.email,
    role: parsed.data.role,
    phone: parsed.data.phone ? normalizePhone(parsed.data.phone) : null,
    is_active: true,
    must_change_password: true,
  });

  if (profileError) {
    // Rollback user auth jika profile gagal
    await adminClient.auth.admin.deleteUser(newUserId);
    return { success: false, error: profileError.message, code: 'SERVER_ERROR' };
  }

  // 3. Jika rolenya guru, buat entitas teachers
  if (parsed.data.role === 'guru') {
    const { firstName, lastName } = splitFullName(parsed.data.name);
    const { error: teacherError } = await adminClient.from('teachers').insert({
      profile_id: newUserId,
      first_name: firstName,
      last_name: lastName,
      nuptk: parsed.data.nuptk as string,
      bio: parsed.data.bio || null,
      status: 'aktif',
      is_active: true,
    });

    if (teacherError) {
      await adminClient.from('profiles').delete().eq('id', newUserId);
      await adminClient.auth.admin.deleteUser(newUserId);
      return teacherError.code === '23505'
        ? { success: false, error: 'NUPTK sudah terdaftar untuk guru lain.', code: 'DUPLICATE_ENTRY' }
        : { success: false, error: teacherError.message, code: 'SERVER_ERROR' };
    }
  }

  return {
    success: true,
    data: { userId: newUserId, defaultPassword },
    message: `Pengguna ${parsed.data.name} (${parsed.data.role}) berhasil ditambahkan.`,
  };
}
