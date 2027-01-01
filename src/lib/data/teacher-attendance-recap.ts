import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { SCHOOL_TIME_ZONE, addDays, datesBetween, jakartaToday, monthRange, workdaysBetween } from '@/lib/date';
import { ATTENDANCE_LABELS } from '@/lib/data/lms';

/** Bulan YYYY-MM yang valid untuk rekap. */
export function isRecapMonth(value: string | null | undefined): value is string {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value ?? '');
}

/*
 * Aturan hitung presensi guru, dipakai bersama halaman Presensi Guru, Rekap, dan ekspor Excel:
 * - Hari yang "selesai" = sampai kemarin (bulan berjalan) atau akhir bulan (bulan lampau).
 *   Hari ini belum dihitung alpa / tanpa check-out sebelum hari berakhir.
 * - Alpa = hari kerja (Senin–Jumat) yang selesai, tanpa presensi dan tanpa perizinan disetujui.
 *   Hari libur nasional belum dikecualikan (kalender libur belum tersedia).
 */

/** Tanggal terakhir bulan `month` yang sudah selesai; < awal bulan bila belum ada. */
export function settledUntil(month: string, today: string = jakartaToday()): string {
  const { end } = monthRange(month);
  const yesterday = addDays(today, -1);
  return yesterday < end ? yesterday : end;
}

/** Jumlah hari alpa dalam bulan, sesuai aturan di atas. */
export function countAbsentWorkdays(month: string, recordedDates: Set<string>, leaveDates: Set<string>, today?: string): number {
  const { start } = monthRange(month);
  return workdaysBetween(start, settledUntil(month, today)).filter((d) => !recordedDates.has(d) && !leaveDates.has(d)).length;
}

/** Jumlah hari dengan check-in tanpa check-out, tidak termasuk hari yang belum selesai. */
export function countMissingCheckOut(
  days: { date: string; hasCheckIn: boolean; hasCheckOut: boolean }[],
  month: string,
  today?: string
): number {
  const until = settledUntil(month, today);
  return days.filter((d) => d.hasCheckIn && !d.hasCheckOut && d.date <= until).length;
}

export interface TeacherRecapRow {
  id: string;
  name: string;
  daysPresent: number;
  onTime: number;
  late: number;
  missingCheckOut: number;
  /** Hari kerja tanpa presensi yang tercakup perizinan disetujui (sampai hari ini). */
  leaveDays: number;
  absent: number;
  /** Rata-rata jam check-in "HH.MM" (WIB), null bila belum pernah check-in. */
  averageCheckIn: string | null;
}

export type PhotoProofState = 'available' | 'purged' | 'none';

export interface DailyRow {
  teacherId: string;
  teacherName: string;
  date: string;
  checkInId: string | null;
  checkIn: string | null;
  checkInPhoto: PhotoProofState;
  checkInDistance: number | null;
  checkInLat: number | null;
  checkInLng: number | null;
  checkInLocationName: string | null;
  status: string | null;
  statusLabel: string;
  checkOutId: string | null;
  checkOut: string | null;
  checkOutPhoto: PhotoProofState;
  checkOutDistance: number | null;
  checkOutLat: number | null;
  checkOutLng: number | null;
  checkOutLocationName: string | null;
  /** Keterangan presensi, null bila tidak ada. */
  note: string | null;
}

export interface TeacherAttendanceRecap {
  month: string;
  teachers: TeacherRecapRow[];
  days: DailyRow[];
}

type TeacherRow = { id: string; profiles: { name: string } | null };
type AttendanceRow = {
  id: string;
  teacher_id: string;
  attendance_date: string;
  session: string;
  status: string;
  recorded_at: string;
  notes: string | null;
  photo_path: string | null;
  photo_purged_at: string | null;
  latitude: number | null;
  longitude: number | null;
  distance_meters: number | null;
  location_name: string | null;
};

function photoStateOf(row: AttendanceRow | null): PhotoProofState {
  if (!row) return 'none';
  if (row.photo_path) return 'available';
  if (row.photo_purged_at) return 'purged';
  return 'none';
}

const PAGE_SIZE = 1000;

/** Jam WIB "HH.MM" dari timestamp. */
function clock(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: SCHOOL_TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .format(new Date(iso))
    .replace(':', '.');
}

function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split('.').map(Number);
  return h * 60 + m;
}

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Rekap presensi seluruh guru aktif untuk satu bulan. Presensi dibaca dengan sesi pengguna,
 * jadi RLS teacher_attendances (permission laporan.lihat_semua) tetap berlaku.
 * Pemanggil wajib sudah memeriksa permission laporan.lihat_semua: rentang perizinan disetujui
 * dibaca dengan admin client (hanya kolom guru & tanggal), karena RLS perizinan mensyaratkan
 * perizinan.setujui yang belum tentu dimiliki pemegang laporan.lihat_semua.
 */
export async function getTeacherAttendanceRecap(month: string): Promise<TeacherAttendanceRecap> {
  const supabase = await createClient();
  const { start, end } = monthRange(month);
  const today = jakartaToday();

  // Perizinan dan daftar guru tidak saling bergantung: ambil bersamaan.
  const [{ data: leaves, error: leaveError }, { data: teachers, error: teacherError }] = await Promise.all([
    createAdminClient()
      .from('teacher_leave_requests')
      .select('teacher_id, start_date, end_date')
      .eq('status', 'approved')
      .lte('start_date', end)
      .gte('end_date', start),
    supabase.from('teachers').select('id, profiles(name)').eq('is_active', true),
  ]);
  if (leaveError) throw new Error(`Gagal memuat perizinan guru: ${leaveError.message}`);
  const leaveDatesByTeacher = new Map<string, Set<string>>();
  for (const l of leaves ?? []) {
    const set = leaveDatesByTeacher.get(l.teacher_id) ?? new Set<string>();
    for (const d of datesBetween(l.start_date > start ? l.start_date : start, l.end_date < end ? l.end_date : end)) set.add(d);
    leaveDatesByTeacher.set(l.teacher_id, set);
  }

  if (teacherError) throw new Error(`Gagal memuat data guru: ${teacherError.message}`);

  // Satu bulan bisa melebihi batas baris PostgREST, jadi dibaca per halaman.
  const records: AttendanceRow[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('teacher_attendances')
      .select(
        'id, teacher_id, attendance_date, session, status, recorded_at, notes, photo_path, photo_purged_at, latitude, longitude, distance_meters, location_name'
      )
      .gte('attendance_date', start)
      .lte('attendance_date', end)
      .order('attendance_date')
      .order('id')
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(`Gagal memuat presensi guru: ${error.message}`);
    records.push(...((data ?? []) as AttendanceRow[]));
    if (!data || data.length < PAGE_SIZE) break;
  }

  const teacherList = ((teachers ?? []) as unknown as TeacherRow[])
    .map((t) => ({ id: t.id, name: t.profiles?.name ?? '-' }))
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));
  const names = new Map(teacherList.map((t) => [t.id, t.name]));

  // Gabungkan check-in & check-out per (guru, tanggal).
  const byKey = new Map<string, { checkIn: AttendanceRow | null; checkOut: AttendanceRow | null; teacherId: string; date: string }>();
  for (const r of records) {
    if (!names.has(r.teacher_id)) continue; // guru nonaktif tidak ikut direkap
    const key = `${r.teacher_id}|${r.attendance_date}`;
    const entry = byKey.get(key) ?? { checkIn: null, checkOut: null, teacherId: r.teacher_id, date: r.attendance_date };
    if (r.session === 'check_in') entry.checkIn = r;
    else if (r.session === 'check_out') entry.checkOut = r;
    byKey.set(key, entry);
  }

  const days: DailyRow[] = [...byKey.values()]
    .map((e) => ({
      teacherId: e.teacherId,
      teacherName: names.get(e.teacherId) ?? '-',
      date: e.date,
      checkInId: e.checkIn?.id ?? null,
      checkIn: e.checkIn ? clock(e.checkIn.recorded_at) : null,
      checkInPhoto: photoStateOf(e.checkIn),
      checkInDistance: e.checkIn?.distance_meters ?? null,
      checkInLat: e.checkIn?.latitude ?? null,
      checkInLng: e.checkIn?.longitude ?? null,
      checkInLocationName: e.checkIn?.location_name ?? null,
      status: e.checkIn?.status ?? null,
      statusLabel: e.checkIn ? (ATTENDANCE_LABELS[e.checkIn.status] ?? e.checkIn.status) : 'Tanpa check-in',
      checkOutId: e.checkOut?.id ?? null,
      checkOut: e.checkOut ? clock(e.checkOut.recorded_at) : null,
      checkOutPhoto: photoStateOf(e.checkOut),
      checkOutDistance: e.checkOut?.distance_meters ?? null,
      checkOutLat: e.checkOut?.latitude ?? null,
      checkOutLng: e.checkOut?.longitude ?? null,
      checkOutLocationName: e.checkOut?.location_name ?? null,
      note: e.checkIn?.notes ?? e.checkOut?.notes ?? null,
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.teacherName.localeCompare(b.teacherName, 'id'));

  const teacherRows: TeacherRecapRow[] = teacherList.map((t) => {
    const own = days.filter((d) => d.teacherId === t.id);
    const withCheckIn = own.filter((d) => d.checkIn);
    const avg = withCheckIn.length
      ? Math.round(withCheckIn.reduce((sum, d) => sum + minutesOf(d.checkIn as string), 0) / withCheckIn.length)
      : null;
    const recordedDates = new Set(own.map((d) => d.date));
    const leaveDates = leaveDatesByTeacher.get(t.id) ?? new Set<string>();
    const leaveUntil = today < end ? today : end;
    return {
      id: t.id,
      name: t.name,
      daysPresent: withCheckIn.length,
      onTime: withCheckIn.filter((d) => d.status === 'present').length,
      late: withCheckIn.filter((d) => d.status === 'late').length,
      missingCheckOut: countMissingCheckOut(
        own.map((d) => ({ date: d.date, hasCheckIn: Boolean(d.checkIn), hasCheckOut: Boolean(d.checkOut) })),
        month,
        today
      ),
      leaveDays: workdaysBetween(start, leaveUntil).filter((d) => leaveDates.has(d) && !recordedDates.has(d)).length,
      absent: countAbsentWorkdays(month, recordedDates, leaveDates, today),
      averageCheckIn: avg === null ? null : `${pad(Math.floor(avg / 60))}.${pad(avg % 60)}`,
    };
  });

  return { month, teachers: teacherRows, days };
}
