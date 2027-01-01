'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { dbError, revalidateDashboards, validationError, writeAudit } from '@/lib/actions/helpers';
import { checkQuranRecord } from '@/lib/actions/quran-records';
import type { TahsinRecordView } from '@/lib/data/tahfidz';
import type { ActionResult } from '@/types/action.types';
import {
  tahsinRecordSchema, tahsinStudentSchema, tahsinUpdateSchema,
  type TahsinRecordInput, type TahsinUpdateInput,
} from '@/validations/fase6.schema';

function revalidateTahsin() {
  revalidateDashboards();
  revalidatePath('/dashboard/guru/tahsin');
  revalidatePath('/dashboard/murid/tahsin');
  revalidatePath('/dashboard/wali-murid/tahsin');
}

export async function getStudentTahsinHistoryAction(
  studentId: string
): Promise<ActionResult<TahsinRecordView[]>> {
  await requireRole(['guru']);
  if (!z.guid().safeParse(studentId).success) {
    return { success: false, error: 'ID siswa tidak valid.', code: 'VALIDATION_ERROR' };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('tahsin_records')
    .select(
      'id, student_id, teacher_id, level, page_start, page_end, score_tajwid, score_makhraj, score_kelancaran, predicate, record_date, notes, profiles(name)'
    )
    .eq('student_id', studentId)
    .order('record_date', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) return dbError(error, 'Gagal memuat riwayat tahsin siswa.');
  return {
    success: true,
    data: (data ?? []) as unknown as TahsinRecordView[],
  };
}

export async function createTahsinRecordAction(input: TahsinRecordInput): Promise<ActionResult<{ id: string }>> {
  const { user } = await requireRole(['guru']);
  const parsed = tahsinRecordSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);
  const invalid = await checkQuranRecord(parsed.data);
  if (invalid) return invalid;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('tahsin_records')
    .insert({ ...parsed.data, teacher_id: user.id })
    .select('id')
    .single();
  if (error || !data) return dbError(error, 'Gagal menyimpan setoran tahsin.');
  await writeAudit('create_tahsin_record', 'tahsin_records', data.id, {
    level: parsed.data.level,
    predicate: parsed.data.predicate,
  });
  revalidateTahsin();
  return { success: true, data: { id: data.id }, message: 'Setoran tahsin berhasil dicatat.' };
}

export async function updateTahsinRecordAction(input: TahsinUpdateInput): Promise<ActionResult<void>> {
  await requireRole(['guru']);
  const parsed = tahsinUpdateSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);
  const invalid = await checkQuranRecord(parsed.data);
  if (invalid) return invalid;
  const { id, ...fields } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.from('tahsin_records').update(fields).eq('id', id).select('id');
  if (error) return dbError(error, 'Gagal memperbarui setoran tahsin.');
  if (!data?.length) return { success: false, error: 'Anda tidak memiliki izin mengubah catatan tahsin ini.', code: 'FORBIDDEN' };
  await writeAudit('update_tahsin_record', 'tahsin_records', id, { predicate: fields.predicate });
  revalidateTahsin();
  return { success: true, data: undefined, message: 'Setoran tahsin diperbarui.' };
}

export async function deleteTahsinRecordAction(id: string): Promise<ActionResult<void>> {
  await requireRole(['guru']);
  if (!z.guid().safeParse(id).success) return { success: false, error: 'Setoran tidak valid.', code: 'VALIDATION_ERROR' };
  const supabase = await createClient();
  const { data, error } = await supabase.from('tahsin_records').delete().eq('id', id).select('id');
  if (error) return dbError(error, 'Gagal menghapus setoran tahsin.');
  if (!data?.length) return { success: false, error: 'Anda tidak memiliki izin menghapus catatan tahsin ini.', code: 'FORBIDDEN' };
  await writeAudit('delete_tahsin_record', 'tahsin_records', id, {});
  revalidateTahsin();
  return { success: true, data: undefined, message: 'Setoran tahsin dihapus.' };
}

type AssignResult = { status: 'ok' } | { status: 'conflict'; teacherName: string };

/**
 * Tambah murid binaan tahsin. Murid yang sedang dipegang pengajar lain menghasilkan
 * status 'conflict' (UI minta konfirmasi), lalu dipindahkan bila replace = true.
 * Hak akses, satu-pengajar-per-murid, dan atomisitas dijaga RPC assign_tahsin_student.
 */
export async function addTahsinStudentAction(input: z.input<typeof tahsinStudentSchema>): Promise<ActionResult<AssignResult>> {
  await requireRole(['guru']);
  const parsed = tahsinStudentSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('assign_tahsin_student', {
    p_student_id: parsed.data.student_id,
    p_replace: parsed.data.replace,
  });
  if (error) return dbError(error, 'Gagal menambahkan murid binaan.');

  const result = data as { status: 'ok' | 'already' | 'conflict' | 'inactive'; teacher_name?: string };
  switch (result.status) {
    case 'already':
      return { success: false, error: 'Murid ini sudah menjadi binaan Anda.', code: 'VALIDATION_ERROR' };
    case 'inactive':
      return { success: false, error: 'Murid tidak aktif di rombel mana pun.', code: 'VALIDATION_ERROR' };
    case 'conflict':
      return { success: true, data: { status: 'conflict', teacherName: result.teacher_name ?? '-' } };
  }

  await writeAudit('assign_tahsin_student', 'tahsin_students', null, {
    student_id: parsed.data.student_id,
    replace: parsed.data.replace,
  });
  revalidateTahsin();
  return {
    success: true,
    data: { status: 'ok' },
    message: parsed.data.replace ? 'Siswa dipindahkan menjadi binaan Anda.' : 'Siswa ditambahkan ke daftar Tahsin Anda.',
  };
}

/** Lepas murid binaan (nonaktif, riwayat setoran tetap). RLS: hanya baris milik sendiri. */
export async function removeTahsinStudentAction(id: string): Promise<ActionResult<void>> {
  await requireRole(['guru']);
  if (!z.guid().safeParse(id).success) return { success: false, error: 'Data tidak valid.', code: 'VALIDATION_ERROR' };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('tahsin_students')
    .update({ is_active: false, ended_at: new Date().toISOString() })
    .eq('id', id)
    .eq('is_active', true)
    .select('id');
  if (error) return dbError(error, 'Gagal melepas siswa binaan.');
  if (!data?.length) return { success: false, error: 'Anda hanya dapat melepas siswa binaan Anda sendiri.', code: 'FORBIDDEN' };
  await writeAudit('remove_tahsin_student', 'tahsin_students', id, {});
  revalidateTahsin();
  return { success: true, data: undefined, message: 'Siswa dilepas dari daftar binaan Anda.' };
}
