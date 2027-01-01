'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { dbError, invalidIdError, writeAudit } from '@/lib/actions/helpers';
import { allowRequest, rateLimitedError } from '@/lib/rate-limit';
import type { ActionResult } from '@/types/action.types';
import {
  evaluateQrCheckInStatus,
  formatJakartaTimeHHMM,
  normalizeQrDeadline,
  parseStudentQrPayload,
  TIME_HHMM_RE,
} from '@/lib/student-qr';
import { jakartaToday } from '@/lib/date';

const scanSchema = z.object({
  payload: z.string().trim().min(1, 'Kode QR wajib diisi.').max(200, 'Kode QR terlalu panjang.'),
  mode: z.enum(['check_in', 'check_out']),
});

export type QrScanOutcome =
  | 'checked_in_on_time'
  | 'checked_in_late'
  | 'already_checked_in'
  | 'checked_out'
  | 'already_checked_out';

export interface QrAttendanceRecordPayload {
  id: string;
  studentId: string;
  studentName: string;
  nis: string;
  avatarUrl: string | null;
  classroomId: string | null;
  classroomName: string | null;
  attendanceDate: string;
  checkInAt: string | null;
  checkInTime: string | null;
  checkInStatus: 'on_time' | 'late' | null;
  checkOutAt: string | null;
  checkOutTime: string | null;
  notes?: string | null;
}

export interface QrScanResult {
  outcome: QrScanOutcome;
  student: {
    id: string;
    name: string;
    nis: string;
    classroomName: string | null;
    avatarUrl: string | null;
  };
  attendanceDate: string;
  scannedTime: string;
  deadline: string;
  lateMinutes: number;
  checkInTime: string | null;
  checkOutTime: string | null;
  checkInStatus: 'on_time' | 'late' | null;
  withoutCheckIn?: boolean;
  record: QrAttendanceRecordPayload;
}

interface StudentLookupRow {
  id: string;
  nis: string;
  is_active: boolean;
  profiles: { name: string | null; avatar_url: string | null } | { name: string | null; avatar_url: string | null }[] | null;
  class_students:
    | Array<{
        classroom_id: string | null;
        status: string | null;
        left_at: string | null;
        classrooms: { name: string | null } | { name: string | null }[] | null;
      }>
    | null;
}

function extractProfile(profiles: StudentLookupRow['profiles']) {
  const row = Array.isArray(profiles) ? profiles[0] : profiles;
  return {
    name: row?.name ?? 'Siswa',
    avatarUrl: row?.avatar_url ?? null,
  };
}

function extractActiveClassroom(classStudents: StudentLookupRow['class_students']) {
  const active = (classStudents ?? []).find((cs) => cs.status === 'active' && !cs.left_at) ?? classStudents?.[0];
  if (!active) return { classroomId: null, classroomName: null };
  const room = Array.isArray(active.classrooms) ? active.classrooms[0] : active.classrooms;
  return {
    classroomId: active.classroom_id ?? null,
    classroomName: room?.name ?? null,
  };
}

/**
 * Memproses scan QR Code absensi harian murid (Masuk batas default 07:00 WIB & Pulang).
 * Akses: super_admin, admin, dan guru.
 */
export async function scanStudentQrAction(input: {
  payload: string;
  mode: 'check_in' | 'check_out';
}): Promise<ActionResult<QrScanResult>> {
  const { user } = await requireRole(['super_admin', 'admin', 'guru']);

  if (!(await allowRequest('qrAttendanceScan', user.id))) {
    return rateLimitedError('Batas pemindaian sementara tercapai. Silakan tunggu beberapa saat.');
  }

  const parsed = scanSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: 'Data pemindaian QR tidak valid.',
      code: 'VALIDATION_ERROR',
    };
  }

  const qr = parseStudentQrPayload(parsed.data.payload);
  if (!qr) {
    return {
      success: false,
      error: 'Format QR Code tidak dikenali sebagai kartu siswa SDIT Fajar.',
      code: 'VALIDATION_ERROR',
    };
  }

  const supabase = await createClient();
  const baseQuery = supabase
    .from('students')
    .select(
      `id, nis, is_active,
       profiles ( name, avatar_url ),
       class_students ( classroom_id, status, left_at, classrooms ( name ) )`
    )
    .eq('is_active', true);

  // Jalankan lookup siswa, batas jam masuk, dan tahun ajaran aktif secara paralel agar antrean super cepat
  const [studentRes, settingsRes, activeYearRes] = await Promise.all([
    qr.kind === 'short_token'
      ? baseQuery.like('qr_token', `${qr.value}%`).limit(2)
      : qr.kind === 'token'
        ? baseQuery.eq('qr_token', qr.value).limit(1)
        : baseQuery.eq('nis', qr.value).limit(1),
    supabase.from('school_settings').select('qr_check_in_deadline').limit(1).maybeSingle(),
    supabase.from('academic_years').select('id').eq('is_active', true).limit(1).maybeSingle(),
  ]);

  if (studentRes.error) {
    return dbError(studentRes.error, 'Gagal mencari data siswa.');
  }

  const matchedRows = studentRes.data ?? [];
  if (matchedRows.length === 0) {
    return {
      success: false,
      error:
        qr.kind === 'nis'
          ? `Siswa aktif dengan NIS ${qr.value} tidak ditemukan.`
          : 'QR Code siswa tidak ditemukan atau akun siswa sudah nonaktif.',
      code: 'NOT_FOUND',
    };
  }
  if (matchedRows.length > 1) {
    return {
      success: false,
      error: 'Terjadi duplikasi awalan kode QR. Mohon reset token QR siswa di halaman ID Card.',
      code: 'DUPLICATE_ENTRY',
    };
  }

  const studentRow = matchedRows[0] as unknown as StudentLookupRow;
  const profile = extractProfile(studentRow.profiles);
  const classroom = extractActiveClassroom(studentRow.class_students);

  const deadline = normalizeQrDeadline(settingsRes.data?.qr_check_in_deadline);
  const activeYear = activeYearRes.data;
  const now = new Date();
  const attendanceDate = jakartaToday(now);
  const evalResult = evaluateQrCheckInStatus(now, deadline);

  const { data: existing, error: existingError } = await supabase
    .from('student_qr_attendances')
    .select('id, check_in_at, check_in_status, check_out_at')
    .eq('student_id', studentRow.id)
    .eq('attendance_date', attendanceDate)
    .maybeSingle();

  if (existingError) {
    return dbError(existingError, 'Gagal memeriksa riwayat absensi hari ini.');
  }

  const studentSummary = {
    id: studentRow.id,
    name: profile.name,
    nis: studentRow.nis,
    classroomName: classroom.classroomName,
    avatarUrl: profile.avatarUrl,
  };

  const toRecordPayload = (saved: {
    id: string;
    check_in_at: string | null;
    check_in_status: string | null;
    check_out_at: string | null;
  }): QrAttendanceRecordPayload => ({
    id: saved.id,
    studentId: studentRow.id,
    studentName: profile.name,
    nis: studentRow.nis,
    avatarUrl: profile.avatarUrl,
    classroomId: classroom.classroomId,
    classroomName: classroom.classroomName,
    attendanceDate,
    checkInAt: saved.check_in_at,
    checkInTime: saved.check_in_at ? formatJakartaTimeHHMM(saved.check_in_at) : null,
    checkInStatus:
      saved.check_in_status === 'late'
        ? 'late'
        : saved.check_in_status === 'on_time'
          ? 'on_time'
          : null,
    checkOutAt: saved.check_out_at,
    checkOutTime: saved.check_out_at ? formatJakartaTimeHHMM(saved.check_out_at) : null,
  });

  if (parsed.data.mode === 'check_in') {
    if (existing?.check_in_at) {
      const existingCheckInStatus =
        existing.check_in_status === 'late' ? 'late' : 'on_time';
      return {
        success: true,
        data: {
          outcome: 'already_checked_in',
          student: studentSummary,
          attendanceDate,
          scannedTime: formatJakartaTimeHHMM(existing.check_in_at),
          deadline,
          lateMinutes: 0,
          checkInTime: formatJakartaTimeHHMM(existing.check_in_at),
          checkOutTime: existing.check_out_at ? formatJakartaTimeHHMM(existing.check_out_at) : null,
          checkInStatus: existingCheckInStatus,
          record: toRecordPayload(existing),
        },
        message: `${profile.name} sudah tercatat masuk pukul ${formatJakartaTimeHHMM(existing.check_in_at)} WIB.`,
      };
    }

    const nowIso = now.toISOString();
    const { data: savedIn, error: saveError } = existing
      ? await supabase
          .from('student_qr_attendances')
          .update({
            check_in_at: nowIso,
            check_in_status: evalResult.status,
            check_in_by: user.id,
            classroom_id: classroom.classroomId,
            academic_year_id: activeYear?.id ?? null,
          })
          .eq('id', existing.id)
          .select('id, check_in_at, check_in_status, check_out_at')
          .single()
      : await supabase
          .from('student_qr_attendances')
          .insert({
            student_id: studentRow.id,
            classroom_id: classroom.classroomId,
            academic_year_id: activeYear?.id ?? null,
            attendance_date: attendanceDate,
            check_in_at: nowIso,
            check_in_status: evalResult.status,
            check_in_by: user.id,
          })
          .select('id, check_in_at, check_in_status, check_out_at')
          .single();

    if (saveError || !savedIn) {
      return dbError(saveError ?? { message: 'Gagal menyimpan data masuk.' }, 'Gagal mencatat absensi masuk.');
    }

    revalidatePath('/dashboard/absensi-qr');
    const isLate = evalResult.status === 'late';
    return {
      success: true,
      data: {
        outcome: isLate ? 'checked_in_late' : 'checked_in_on_time',
        student: studentSummary,
        attendanceDate,
        scannedTime: evalResult.jakartaTime,
        deadline,
        lateMinutes: evalResult.lateMinutes,
        checkInTime: evalResult.jakartaTime,
        checkOutTime: savedIn.check_out_at ? formatJakartaTimeHHMM(savedIn.check_out_at) : null,
        checkInStatus: evalResult.status,
        record: toRecordPayload(savedIn),
      },
      message: isLate
        ? `${profile.name} masuk terlambat ${evalResult.lateMinutes} menit (${evalResult.jakartaTime} WIB).`
        : `${profile.name} masuk tepat waktu (${evalResult.jakartaTime} WIB).`,
    };
  }

  // Mode: check_out (Pulang)
  if (existing?.check_out_at) {
    return {
      success: true,
      data: {
        outcome: 'already_checked_out',
        student: studentSummary,
        attendanceDate,
        scannedTime: formatJakartaTimeHHMM(existing.check_out_at),
        deadline,
        lateMinutes: 0,
        checkInTime: existing.check_in_at ? formatJakartaTimeHHMM(existing.check_in_at) : null,
        checkOutTime: formatJakartaTimeHHMM(existing.check_out_at),
        checkInStatus: existing.check_in_status === 'late' ? 'late' : existing.check_in_status === 'on_time' ? 'on_time' : null,
        record: toRecordPayload(existing),
      },
      message: `${profile.name} sudah tercatat pulang pukul ${formatJakartaTimeHHMM(existing.check_out_at)} WIB.`,
    };
  }

  const nowIso = now.toISOString();
  const { data: savedOut, error: saveOutError } = existing
    ? await supabase
        .from('student_qr_attendances')
        .update({
          check_out_at: nowIso,
          check_out_by: user.id,
        })
        .eq('id', existing.id)
        .select('id, check_in_at, check_in_status, check_out_at')
        .single()
    : await supabase
        .from('student_qr_attendances')
        .insert({
          student_id: studentRow.id,
          classroom_id: classroom.classroomId,
          academic_year_id: activeYear?.id ?? null,
          attendance_date: attendanceDate,
          check_out_at: nowIso,
          check_out_by: user.id,
        })
        .select('id, check_in_at, check_in_status, check_out_at')
        .single();

  if (saveOutError || !savedOut) {
    return dbError(saveOutError ?? { message: 'Gagal menyimpan data pulang.' }, 'Gagal mencatat absensi pulang.');
  }

  revalidatePath('/dashboard/absensi-qr');
  return {
    success: true,
    data: {
      outcome: 'checked_out',
      student: studentSummary,
      attendanceDate,
      scannedTime: evalResult.jakartaTime,
      deadline,
      lateMinutes: 0,
      checkInTime: savedOut.check_in_at ? formatJakartaTimeHHMM(savedOut.check_in_at) : null,
      checkOutTime: evalResult.jakartaTime,
      checkInStatus:
        savedOut.check_in_status === 'late'
          ? 'late'
          : savedOut.check_in_status === 'on_time'
            ? 'on_time'
            : null,
      withoutCheckIn: !savedOut.check_in_at,
      record: toRecordPayload(savedOut),
    },
    message: savedOut.check_in_at
      ? `${profile.name} tercatat pulang (${evalResult.jakartaTime} WIB).`
      : `${profile.name} tercatat pulang (${evalResult.jakartaTime} WIB) tanpa absen masuk pagi.`,
  };
}

/**
 * Mengubah batas jam masuk kelas QR (default 07:00 WIB).
 * Khusus Admin & Super Admin.
 */
export async function updateQrCheckInDeadlineAction(
  deadline: string
): Promise<ActionResult<{ deadline: string }>> {
  await requireRole(['super_admin', 'admin']);
  const trimmed = deadline.trim();
  if (!TIME_HHMM_RE.test(trimmed)) {
    return {
      success: false,
      error: 'Format jam harus HH:MM (contoh: 07:00).',
      code: 'VALIDATION_ERROR',
    };
  }

  const supabase = await createClient();
  const { data: existing, error: fetchError } = await supabase
    .from('school_settings')
    .select('id')
    .limit(1)
    .maybeSingle();

  if (fetchError) return dbError(fetchError, 'Gagal membaca pengaturan sekolah.');

  const { error } = existing
    ? await supabase
        .from('school_settings')
        .update({ qr_check_in_deadline: trimmed })
        .eq('id', existing.id)
    : await supabase.from('school_settings').insert({ qr_check_in_deadline: trimmed });

  if (error) return dbError(error, 'Gagal menyimpan batas jam masuk.');

  await writeAudit('update_qr_check_in_deadline', 'school_settings', existing?.id ?? null, {
    qr_check_in_deadline: trimmed,
  });

  revalidatePath('/dashboard/absensi-qr');
  return {
    success: true,
    data: { deadline: trimmed },
    message: `Batas jam masuk kelas diperbarui menjadi ${trimmed} WIB.`,
  };
}

/**
 * Menghapus catatan absensi QR harian (untuk koreksi kesalahan scan).
 * Khusus Admin & Super Admin.
 */
export async function deleteQrAttendanceAction(id: string): Promise<ActionResult<void>> {
  await requireRole(['super_admin', 'admin']);
  const invalidId = invalidIdError(id);
  if (invalidId) return invalidId;

  const supabase = await createClient();
  const { error } = await supabase.from('student_qr_attendances').delete().eq('id', id);
  if (error) return dbError(error, 'Gagal menghapus catatan absensi QR.');

  await writeAudit('delete_qr_attendance', 'student_qr_attendances', id, {});
  revalidatePath('/dashboard/absensi-qr');
  revalidatePath('/dashboard/guru/presensi-siswa');
  revalidatePath('/dashboard/wali-murid/absensi');
  revalidatePath('/dashboard/murid');
  revalidatePath('/dashboard/wali-murid');
  return {
    success: true,
    data: undefined,
    message: 'Catatan absensi QR berhasil dihapus.',
  };
}

const updateTimeSchema = z.object({
  id: z.string().uuid('ID catatan absensi tidak valid.'),
  checkInTime: z.string().trim().optional().nullable(),
  checkOutTime: z.string().trim().optional().nullable(),
  notes: z.string().trim().max(200, 'Catatan maksimal 200 karakter.').optional().nullable(),
});

/**
 * Mengubah jam datang (check-in) dan jam pulang (check-out) siswa.
 * Fitur edit absensi siswa terpusat HANYA di halaman `/dashboard/absensi-qr`.
 * Akses: super_admin, admin, dan guru.
 */
export async function updateQrAttendanceTimeAction(input: {
  id: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  notes?: string | null;
}): Promise<ActionResult<QrAttendanceRecordPayload>> {
  const { user } = await requireRole(['super_admin', 'admin', 'guru']);
  const parsed = updateTimeSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: 'Data perubahan jam absensi tidak valid.',
      code: 'VALIDATION_ERROR',
    };
  }

  const checkInRaw = (parsed.data.checkInTime ?? '').trim();
  const checkOutRaw = (parsed.data.checkOutTime ?? '').trim();

  if (checkInRaw && !TIME_HHMM_RE.test(checkInRaw)) {
    return {
      success: false,
      error: 'Format Jam Datang harus HH:MM (contoh: 06:55).',
      code: 'VALIDATION_ERROR',
    };
  }
  if (checkOutRaw && !TIME_HHMM_RE.test(checkOutRaw)) {
    return {
      success: false,
      error: 'Format Jam Pulang harus HH:MM (contoh: 14:30).',
      code: 'VALIDATION_ERROR',
    };
  }
  if (!checkInRaw && !checkOutRaw) {
    return {
      success: false,
      error: 'Minimal Jam Datang atau Jam Pulang wajib diisi.',
      code: 'VALIDATION_ERROR',
    };
  }

  const supabase = await createClient();
  const [rowRes, settingsRes] = await Promise.all([
    supabase
      .from('student_qr_attendances')
      .select(
        `id, student_id, classroom_id, attendance_date, check_in_at, check_out_at,
         students ( nis, profiles ( name, avatar_url ) ),
         classrooms ( id, name )`
      )
      .eq('id', parsed.data.id)
      .maybeSingle(),
    supabase.from('school_settings').select('qr_check_in_deadline').limit(1).maybeSingle(),
  ]);

  if (rowRes.error) return dbError(rowRes.error, 'Gagal membaca catatan absensi QR.');
  if (!rowRes.data) {
    return {
      success: false,
      error: 'Catatan absensi QR tidak ditemukan.',
      code: 'NOT_FOUND',
    };
  }

  const existing = rowRes.data;
  const deadline = normalizeQrDeadline(settingsRes.data?.qr_check_in_deadline);
  const checkInAt = checkInRaw ? `${existing.attendance_date}T${checkInRaw}:00+07:00` : null;
  const checkOutAt = checkOutRaw ? `${existing.attendance_date}T${checkOutRaw}:00+07:00` : null;
  const checkInStatus: 'on_time' | 'late' | null = checkInAt
    ? evaluateQrCheckInStatus(new Date(checkInAt), deadline).status
    : null;
  const notesValue = (parsed.data.notes ?? '').trim() || null;

  const { data: updated, error: updateError } = await supabase
    .from('student_qr_attendances')
    .update({
      check_in_at: checkInAt,
      check_in_status: checkInStatus,
      check_in_by: checkInAt ? user.id : null,
      check_out_at: checkOutAt,
      check_out_by: checkOutAt ? user.id : null,
      notes: notesValue,
    })
    .eq('id', existing.id)
    .select('id, check_in_at, check_in_status, check_out_at, notes')
    .single();

  if (updateError || !updated) {
    return dbError(updateError ?? { message: 'Gagal memperbarui jam absensi.' }, 'Gagal memperbarui jam absensi siswa.');
  }

  await writeAudit('update_qr_attendance_time', 'student_qr_attendances', existing.id, {
    checkInTime: checkInRaw || null,
    checkOutTime: checkOutRaw || null,
    checkInStatus,
  });

  revalidatePath('/dashboard/absensi-qr');
  revalidatePath('/dashboard/guru/presensi-siswa');
  revalidatePath('/dashboard/wali-murid/absensi');
  revalidatePath('/dashboard/murid');
  revalidatePath('/dashboard/wali-murid');

  const studentObj = Array.isArray(existing.students) ? existing.students[0] : existing.students;
  const profileObj = studentObj
    ? Array.isArray(studentObj.profiles)
      ? studentObj.profiles[0]
      : studentObj.profiles
    : null;
  const roomObj = Array.isArray(existing.classrooms) ? existing.classrooms[0] : existing.classrooms;

  return {
    success: true,
    data: {
      id: updated.id,
      studentId: existing.student_id,
      studentName: profileObj?.name ?? 'Siswa',
      nis: studentObj?.nis ?? '-',
      avatarUrl: profileObj?.avatar_url ?? null,
      classroomId: roomObj?.id ?? existing.classroom_id ?? null,
      classroomName: roomObj?.name ?? null,
      attendanceDate: existing.attendance_date,
      checkInAt: updated.check_in_at,
      checkInTime: updated.check_in_at ? formatJakartaTimeHHMM(updated.check_in_at) : null,
      checkInStatus:
        updated.check_in_status === 'late'
          ? 'late'
          : updated.check_in_status === 'on_time'
            ? 'on_time'
            : null,
      checkOutAt: updated.check_out_at,
      checkOutTime: updated.check_out_at ? formatJakartaTimeHHMM(updated.check_out_at) : null,
      notes: updated.notes,
    },
    message: `Jam absensi ${profileObj?.name ?? 'siswa'} berhasil diperbarui.`,
  };
}
