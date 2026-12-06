import { createClient } from '@/lib/supabase/server';
import { SCHOOL_TIME_ZONE, monthRange } from '@/lib/date';
import { ATTENDANCE_LABELS } from '@/lib/data/lms';

/** Bulan YYYY-MM yang valid untuk rekap. */
export function isRecapMonth(value: string | null | undefined): value is string {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value ?? '');
}

export interface TeacherRecapRow {
  id: string;
  name: string;
  daysPresent: number;
  onTime: number;
  late: number;
  missingCheckOut: number;
  /** Rata-rata jam check-in "HH.MM" (WIB), null bila belum pernah check-in. */
  averageCheckIn: string | null;
}

export interface DailyRow {
  teacherId: string;
  teacherName: string;
  date: string;
  checkIn: string | null;
  status: string | null;
  statusLabel: string;
  checkOut: string | null;
  /** Keterangan kegiatan (presensi akhir pekan), null bila tidak ada. */
  note: string | null;
}

export interface TeacherAttendanceRecap {
  month: string;
  teachers: TeacherRecapRow[];
  days: DailyRow[];
}

type TeacherRow = { id: string; profiles: { name: string } | null };
type AttendanceRow = {
  teacher_id: string;
  attendance_date: string;
  session: string;
  status: string;
  recorded_at: string;
  notes: string | null;
};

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
 * Rekap presensi seluruh guru aktif untuk satu bulan. Dibaca dengan sesi pengguna,
 * jadi RLS teacher_attendances (permission laporan.lihat_semua) tetap berlaku.
 */
export async function getTeacherAttendanceRecap(month: string): Promise<TeacherAttendanceRecap> {
  const supabase = await createClient();
  const { start, end } = monthRange(month);

  const { data: teachers, error: teacherError } = await supabase.from('teachers').select('id, profiles(name)').eq('is_active', true);
  if (teacherError) throw new Error(`Gagal memuat data guru: ${teacherError.message}`);

  // Satu bulan bisa melebihi batas baris PostgREST, jadi dibaca per halaman.
  const records: AttendanceRow[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('teacher_attendances')
      .select('teacher_id, attendance_date, session, status, recorded_at, notes')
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
      checkIn: e.checkIn ? clock(e.checkIn.recorded_at) : null,
      status: e.checkIn?.status ?? null,
      statusLabel: e.checkIn ? (ATTENDANCE_LABELS[e.checkIn.status] ?? e.checkIn.status) : 'Tanpa check-in',
      checkOut: e.checkOut ? clock(e.checkOut.recorded_at) : null,
      note: e.checkIn?.notes ?? e.checkOut?.notes ?? null,
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.teacherName.localeCompare(b.teacherName, 'id'));

  const teacherRows: TeacherRecapRow[] = teacherList.map((t) => {
    const own = days.filter((d) => d.teacherId === t.id);
    const withCheckIn = own.filter((d) => d.checkIn);
    const avg = withCheckIn.length
      ? Math.round(withCheckIn.reduce((sum, d) => sum + minutesOf(d.checkIn as string), 0) / withCheckIn.length)
      : null;
    return {
      id: t.id,
      name: t.name,
      daysPresent: withCheckIn.length,
      onTime: withCheckIn.filter((d) => d.status === 'present').length,
      late: withCheckIn.filter((d) => d.status === 'late').length,
      missingCheckOut: withCheckIn.filter((d) => !d.checkOut).length,
      averageCheckIn: avg === null ? null : `${pad(Math.floor(avg / 60))}.${pad(avg % 60)}`,
    };
  });

  return { month, teachers: teacherRows, days };
}
