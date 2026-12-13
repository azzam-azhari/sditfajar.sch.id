'use server';

import { z } from 'zod';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { dbError, revalidateDashboards, validationError, writeAudit } from '@/lib/actions/helpers';
import type { ActionError, ActionResult } from '@/types/action.types';
import { savingSchema, savingUpdateSchema, type SavingInput, type SavingUpdateInput } from '@/validations/savings.schema';

/*
 * Hanya guru yang boleh menulis; apakah ia wali kelas rombel tersebut, murid anggota rombel,
 * saldo, dan batas 1 setoran/hari dijaga RLS + trigger database (migration 035).
 */

function savingError(error: Parameters<typeof dbError>[0], fallback: string): ActionError {
  if (error?.code === '23505') {
    return { success: false, error: 'Murid ini sudah menabung pada tanggal tersebut.', code: 'DUPLICATE_ENTRY' };
  }
  return dbError(error, fallback);
}

export async function createSavingAction(input: SavingInput): Promise<ActionResult<{ id: string }>> {
  await requireRole(['guru']);
  const parsed = savingSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

  const supabase = await createClient();
  const { data, error } = await supabase.from('student_savings').insert(parsed.data).select('id').single();
  if (error || !data) return savingError(error, 'Gagal menyimpan tabungan.');
  await writeAudit('create_student_saving', 'student_savings', data.id, {
    type: parsed.data.type,
    amount: parsed.data.amount,
    student_id: parsed.data.student_id,
  });
  revalidateDashboards();
  return { success: true, data: { id: data.id }, message: 'Tabungan berhasil dicatat.' };
}

export async function updateSavingAction(input: SavingUpdateInput): Promise<ActionResult<void>> {
  await requireRole(['guru']);
  const parsed = savingUpdateSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

  const { id, ...fields } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.from('student_savings').update(fields).eq('id', id).select('id');
  if (error) return savingError(error, 'Gagal memperbarui tabungan.');
  if (!data?.length) {
    return { success: false, error: 'Anda hanya dapat mengubah tabungan rombel yang Anda ampu.', code: 'FORBIDDEN' };
  }
  await writeAudit('update_student_saving', 'student_savings', id, { type: fields.type, amount: fields.amount });
  revalidateDashboards();
  return { success: true, data: undefined, message: 'Tabungan diperbarui.' };
}

export async function deleteSavingAction(id: string): Promise<ActionResult<void>> {
  await requireRole(['guru']);
  if (!z.guid().safeParse(id).success) {
    return { success: false, error: 'Data tabungan tidak valid.', code: 'VALIDATION_ERROR' };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.from('student_savings').delete().eq('id', id).select('id');
  if (error) return savingError(error, 'Gagal menghapus tabungan.');
  if (!data?.length) {
    return { success: false, error: 'Anda hanya dapat menghapus tabungan rombel yang Anda ampu.', code: 'FORBIDDEN' };
  }
  await writeAudit('delete_student_saving', 'student_savings', id, {});
  revalidateDashboards();
  return { success: true, data: undefined, message: 'Tabungan dihapus.' };
}
