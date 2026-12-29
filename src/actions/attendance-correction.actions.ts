'use server';

import { revalidatePath } from 'next/cache';
import { requireRole, requireUser } from '@/lib/supabase/auth-helpers';
import { roleHasAllPermissions } from '@/constants/permissions';
import { createClient } from '@/lib/supabase/server';
import { allowRequest, rateLimitedError } from '@/lib/rate-limit';
import { dbError, validationError, writeAudit } from '@/lib/actions/helpers';
import type { ActionError, ActionResult } from '@/types/action.types';
import {
  normalizeTimeToPg,
  reviewAttendanceCorrectionSchema,
  submitAttendanceCorrectionSchema,
  type ReviewAttendanceCorrectionInput,
  type SubmitAttendanceCorrectionInput,
} from '@/validations/attendance-correction.schema';

async function requireTeacher(): Promise<{ userId: string; teacherId: string } | ActionError> {
  const { user } = await requireRole(['guru']);
  const supabase = await createClient();
  const { data } = await supabase
    .from('teachers')
    .select('id')
    .eq('profile_id', user.id)
    .eq('is_active', true)
    .maybeSingle();
  if (!data) return { success: false, error: 'Profil guru tidak ditemukan.', code: 'FORBIDDEN' };
  return { userId: user.id, teacherId: data.id };
}

export async function submitAttendanceCorrectionAction(
  input: SubmitAttendanceCorrectionInput
): Promise<ActionResult<{ id: string }>> {
  const teacher = await requireTeacher();
  if ('success' in teacher) return teacher;
  if (!(await allowRequest('attendanceCorrection', teacher.userId))) {
    return rateLimitedError('Terlalu banyak pengajuan koreksi absen. Silakan coba lagi dalam 1 jam.');
  }

  const parsed = submitAttendanceCorrectionSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

  const requestedCheckIn = normalizeTimeToPg(parsed.data.requested_check_in);
  const requestedCheckOut = parsed.data.requested_check_out
    ? normalizeTimeToPg(parsed.data.requested_check_out)
    : null;

  const supabase = await createClient();
  // Snapshot jam awal & status 'pending' ditetapkan oleh trigger database (migrasi 043).
  const { data, error } = await supabase
    .from('teacher_attendance_corrections')
    .insert({
      teacher_id: teacher.teacherId,
      attendance_date: parsed.data.attendance_date,
      requested_check_in: requestedCheckIn,
      requested_check_out: requestedCheckOut,
      reason: parsed.data.reason,
    })
    .select('id')
    .single();

  if (error || !data) {
    if (error?.code === '23505') {
      return {
        success: false,
        error: 'Sudah ada pengajuan koreksi yang menunggu persetujuan pada tanggal tersebut.',
        code: 'DUPLICATE_ENTRY',
      };
    }
    return dbError(error, 'Gagal mengirim pengajuan koreksi absen.');
  }

  await writeAudit('submit_attendance_correction', 'teacher_attendance_corrections', data.id, {
    attendance_date: parsed.data.attendance_date,
    requested_check_in: requestedCheckIn,
    requested_check_out: requestedCheckOut,
  });
  revalidatePath('/dashboard/guru/presensi');
  return {
    success: true,
    data: { id: data.id },
    message: 'Pengajuan koreksi absen terkirim. Menunggu persetujuan kepala sekolah.',
  };
}

export async function reviewAttendanceCorrectionAction(
  input: ReviewAttendanceCorrectionInput
): Promise<ActionResult<void>> {
  const { user, profile } = await requireUser();
  const parsed = reviewAttendanceCorrectionSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

  // Berbasis hak akses jabatan presensi.kelola (default: Kepala Sekolah; admin/super admin otomatis).
  const supabase = await createClient();
  const { data: allowed } = await supabase.rpc('has_permission', { perm: 'presensi.kelola' });
  if (allowed !== true) {
    return {
      success: false,
      error: 'Anda tidak memiliki hak akses Kelola Presensi Guru untuk memproses pengajuan koreksi.',
      code: 'FORBIDDEN',
    };
  }

  // Cegah self-approval untuk non-admin (selaras dengan trigger DB migrasi 050).
  if (!roleHasAllPermissions(profile.role)) {
    const [{ data: myTeacher }, { data: target }] = await Promise.all([
      supabase.from('teachers').select('id').eq('profile_id', user.id).maybeSingle(),
      supabase.from('teacher_attendance_corrections').select('teacher_id').eq('id', parsed.data.id).maybeSingle(),
    ]);
    if (myTeacher && target && target.teacher_id === myTeacher.id) {
      return {
        success: false,
        error: 'Anda tidak dapat menyetujui atau menolak pengajuan koreksi absen milik sendiri.',
        code: 'FORBIDDEN',
      };
    }
  }

  const { data, error } = await supabase
    .from('teacher_attendance_corrections')
    .update({
      status: parsed.data.decision,
      review_note: parsed.data.note || null,
    })
    .eq('id', parsed.data.id)
    .eq('status', 'pending')
    .select('id');

  if (error) return dbError(error, 'Gagal memproses pengajuan koreksi absen.');
  if (!data?.length) {
    return {
      success: false,
      error: 'Pengajuan koreksi tidak ditemukan atau sudah diproses.',
      code: 'NOT_FOUND',
    };
  }

  await writeAudit(
    parsed.data.decision === 'approved' ? 'approve_attendance_correction' : 'reject_attendance_correction',
    'teacher_attendance_corrections',
    parsed.data.id,
    { note: parsed.data.note || null }
  );
  revalidatePath('/dashboard/guru/presensi');
  revalidatePath('/dashboard/guru/rekap-presensi');
  return {
    success: true,
    data: undefined,
    message:
      parsed.data.decision === 'approved'
        ? 'Pengajuan koreksi diterima dan presensi guru telah diperbarui.'
        : 'Pengajuan koreksi ditolak.',
  };
}
