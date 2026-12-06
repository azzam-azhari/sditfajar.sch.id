import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { jakartaToday } from '@/lib/date';
import type { ActionError } from '@/types/action.types';

const FORBIDDEN_RECORD =
  'Anda hanya dapat menilai murid kelas binaan, kelas Tahfidz yang Anda ampu, murid binaan tahsin Anda, atau sebagai koordinator tahfidz.';

/**
 * Aturan bersama catatan Al-Qur'an (tahfidz, tahsin, bacaan): tanggal tidak di masa depan
 * dan guru berhak menilai murid ini (can_record_tahfidz, aturan yang sama dengan RLS).
 */
export async function checkQuranRecord(data: { student_id: string; record_date: string }): Promise<ActionError | null> {
  if (data.record_date > jakartaToday()) {
    return { success: false, error: 'Tanggal tidak boleh di masa depan.', code: 'VALIDATION_ERROR' };
  }
  const supabase = await createClient();
  const { data: allowed } = await supabase.rpc('can_record_tahfidz', { p_student_id: data.student_id });
  if (allowed !== true) return { success: false, error: FORBIDDEN_RECORD, code: 'FORBIDDEN' };
  return null;
}
