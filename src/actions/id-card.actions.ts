'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { dbError, invalidIdError, writeAudit } from '@/lib/actions/helpers';
import { allowRequest, rateLimitedError } from '@/lib/rate-limit';
import type { ActionResult } from '@/types/action.types';
import { idCardConfigSchema, type IdCardConfig } from '@/lib/id-card-config';

/**
 * Menyimpan konfigurasi desain ID Card Siswa ke `school_settings.id_card_config`.
 * Khusus Admin & Super Admin.
 */
export async function saveIdCardConfigAction(
  input: unknown
): Promise<ActionResult<IdCardConfig>> {
  const { user } = await requireRole(['super_admin', 'admin']);

  if (!(await allowRequest('idCardConfigWrite', user.id))) {
    return rateLimitedError('Terlalu sering menyimpan pengaturan desain ID Card. Coba lagi sebentar lagi.');
  }

  const parsed = idCardConfigSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: 'Pengaturan desain ID Card tidak valid.',
      fieldErrors: parsed.error.flatten().fieldErrors,
      code: 'VALIDATION_ERROR',
    };
  }

  const supabase = await createClient();
  const { data: existing, error: fetchError } = await supabase
    .from('school_settings')
    .select('id')
    .limit(1)
    .maybeSingle();

  if (fetchError) {
    return dbError(fetchError, 'Gagal membaca pengaturan sekolah.');
  }

  const payload = { id_card_config: parsed.data };
  const { error } = existing
    ? await supabase.from('school_settings').update(payload).eq('id', existing.id)
    : await supabase.from('school_settings').insert(payload);

  if (error) {
    return dbError(error, 'Gagal menyimpan desain ID Card.');
  }

  await writeAudit('update_id_card_config', 'school_settings', existing?.id ?? null, {
    template: parsed.data.template,
    orientation: parsed.data.orientation,
    cardSize: parsed.data.cardSize,
    showQrCode: parsed.data.showQrCode,
    finish: parsed.data.finish,
    lanyardSize: parsed.data.lanyardSize,
  });

  revalidatePath('/dashboard/admin/id-card-siswa');
  return {
    success: true,
    data: parsed.data,
    message: 'Desain ID Card Siswa berhasil disimpan.',
  };
}

/**
 * Menerbitkan ulang token QR Code pribadi siswa (mis. bila kartu hilang).
 * Khusus Admin & Super Admin.
 */
export async function regenerateStudentQrTokenAction(
  studentId: string
): Promise<ActionResult<{ qr_token: string }>> {
  await requireRole(['super_admin', 'admin']);
  const invalidId = invalidIdError(studentId);
  if (invalidId) return invalidId;

  const newToken = `${crypto.randomUUID().replace(/-/g, '')}${crypto.randomUUID().replace(/-/g, '')}`;
  const supabase = await createClient();

  const { error } = await supabase
    .from('students')
    .update({ qr_token: newToken })
    .eq('id', studentId);

  if (error) {
    return dbError(error, 'Gagal memperbarui token QR siswa.');
  }

  await writeAudit('regenerate_student_qr_token', 'students', studentId, {});
  revalidatePath('/dashboard/admin/id-card-siswa');

  return {
    success: true,
    data: { qr_token: newToken },
    message: 'Token QR Code siswa berhasil diperbarui. Kartu lama tidak berlaku lagi.',
  };
}
