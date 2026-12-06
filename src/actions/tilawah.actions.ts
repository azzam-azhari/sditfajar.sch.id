'use server';

import { z } from 'zod';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { dbError, revalidateDashboards, validationError, writeAudit } from '@/lib/actions/helpers';
import { checkQuranRecord } from '@/lib/actions/quran-records';
import type { ActionResult } from '@/types/action.types';
import {
  tilawahRecordSchema, tilawahUpdateSchema,
  type TilawahRecordInput, type TilawahUpdateInput,
} from '@/validations/fase6.schema';

export async function createTilawahRecordAction(input: TilawahRecordInput): Promise<ActionResult<{ id: string }>> {
  const { user } = await requireRole(['guru']);
  const parsed = tilawahRecordSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);
  const invalid = await checkQuranRecord(parsed.data);
  if (invalid) return invalid;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('tilawah_records')
    .insert({ ...parsed.data, teacher_id: user.id })
    .select('id')
    .single();
  if (error || !data) return dbError(error, 'Gagal menyimpan bacaan.');
  await writeAudit('create_tilawah_record', 'tilawah_records', data.id, {
    range: `${parsed.data.surah_start}:${parsed.data.ayat_start}-${parsed.data.surah_end}:${parsed.data.ayat_end}`,
    predicate: parsed.data.predicate,
  });
  revalidateDashboards();
  return { success: true, data: { id: data.id }, message: 'Bacaan berhasil dicatat.' };
}

export async function updateTilawahRecordAction(input: TilawahUpdateInput): Promise<ActionResult<void>> {
  await requireRole(['guru']);
  const parsed = tilawahUpdateSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);
  const invalid = await checkQuranRecord(parsed.data);
  if (invalid) return invalid;
  const { id, ...fields } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.from('tilawah_records').update(fields).eq('id', id).select('id');
  if (error) return dbError(error, 'Gagal memperbarui bacaan.');
  if (!data?.length) return { success: false, error: 'Anda hanya dapat mengubah bacaan yang Anda catat.', code: 'FORBIDDEN' };
  await writeAudit('update_tilawah_record', 'tilawah_records', id, { predicate: fields.predicate });
  revalidateDashboards();
  return { success: true, data: undefined, message: 'Bacaan diperbarui.' };
}

export async function deleteTilawahRecordAction(id: string): Promise<ActionResult<void>> {
  await requireRole(['guru']);
  if (!z.guid().safeParse(id).success) return { success: false, error: 'Bacaan tidak valid.', code: 'VALIDATION_ERROR' };
  const supabase = await createClient();
  const { data, error } = await supabase.from('tilawah_records').delete().eq('id', id).select('id');
  if (error) return dbError(error, 'Gagal menghapus bacaan.');
  if (!data?.length) return { success: false, error: 'Anda hanya dapat menghapus bacaan yang Anda catat.', code: 'FORBIDDEN' };
  await writeAudit('delete_tilawah_record', 'tilawah_records', id, {});
  revalidateDashboards();
  return { success: true, data: undefined, message: 'Bacaan dihapus.' };
}
