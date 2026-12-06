import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { getTeacherContext, ATTENDANCE_LABELS } from '@/lib/data/lms';
import { isRecapMonth } from '@/lib/data/teacher-attendance-recap';
import {
  DAY_LABELS,
  addDays,
  formatDate,
  formatMonth,
  jakartaIsoDow,
  jakartaMonth,
  jakartaToday,
  jakartaWeekDates,
  monthRange,
} from '@/lib/date';
import { PageHeader } from '@/components/common/page-header';
import { EmptyState } from '@/components/common/empty-state';
import { StatusBadge, type StatusBadgeVariant } from '@/components/common/status-badge';
import { ZebraDataTable } from '@/components/common/zebra-data-table';
import { MonthNavigator } from '@/components/common/month-navigator';
import { SectionCard } from '@/components/lms/section-card';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { AttendanceActions, WeekendToggle } from './_components/attendance-actions';

export const instant = false;

type AttendanceRow = { id: string; attendance_date: string; session: string; status: string; recorded_at: string; notes: string | null };

interface DayRow {
  date: string;
  checkIn: AttendanceRow | null;
  checkOut: AttendanceRow | null;
  /** Status hari itu: dari check-in, atau record lain (mis. izin/sakit yang dicatat admin). */
  status: string;
}

const STATUS_VARIANT: Record<string, StatusBadgeVariant> = {
  present: 'success',
  late: 'warning',
  excused: 'info',
  sick: 'info',
  absent: 'danger',
};

function clock(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
}

function groupByDate(rows: AttendanceRow[]): DayRow[] {
  return Array.from(new Set(rows.map((r) => r.attendance_date))).map((date) => {
    const own = rows.filter((r) => r.attendance_date === date);
    const checkIn = own.find((r) => r.session === 'check_in') ?? null;
    const checkOut = own.find((r) => r.session === 'check_out') ?? null;
    return { date, checkIn, checkOut, status: (checkIn ?? own[0]).status };
  });
}

/** Semua tanggal dalam [start, end], format YYYY-MM-DD. */
function datesBetween(start: string, end: string): string[] {
  const result: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) result.push(d);
  return result;
}

/** Hari ISO (1 = Senin … 7 = Minggu) untuk tanggal YYYY-MM-DD. */
function isoDow(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay() || 7;
}

/** Hari kerja (Senin–Jumat) dalam [start, end]. */
function workdays(start: string, end: string): string[] {
  return datesBetween(start, end).filter((d) => isoDow(d) <= 5);
}

interface TableRow {
  date: string;
  day: DayRow | null;
}

/** Durasi check-in → check-out, mis. "7j 45m". */
function duration(checkIn: AttendanceRow | null, checkOut: AttendanceRow | null): string {
  if (!checkIn || !checkOut) return '-';
  const minutes = Math.round((new Date(checkOut.recorded_at).getTime() - new Date(checkIn.recorded_at).getTime()) / 60000);
  if (minutes < 0) return '-';
  return `${Math.floor(minutes / 60)}j ${minutes % 60}m`;
}

export default async function GuruPresensiPage(props: { searchParams: Promise<{ bulan?: string; tampil?: string }> }) {
  const { user } = await requireRole(['guru']);
  const ctx = await getTeacherContext(user.id);
  if (!ctx) return <EmptyState title="Profil guru belum terhubung" description="Hubungi admin sekolah." />;

  const { bulan, tampil } = await props.searchParams;
  const showAll = tampil === 'semua';
  const supabase = await createClient();
  const today = jakartaToday();
  const currentMonth = jakartaMonth();
  const month = isRecapMonth(bulan) && bulan <= currentMonth ? bulan : currentMonth;
  const isCurrentMonth = month === currentMonth;
  const { start, end } = monthRange(month);

  // Minggu berjalan, dipotong ke bulan berjalan (dimulai paling awal tanggal 1). Selalu memuat hari ini.
  const weekDates = jakartaWeekDates().filter((d) => d.startsWith(currentMonth));

  const [{ data: records }, { data: weekRecords }, { data: settings }] = await Promise.all([
    supabase
      .from('teacher_attendances')
      .select('id, attendance_date, session, status, recorded_at, notes')
      .eq('teacher_id', ctx.teacherId)
      .gte('attendance_date', start)
      .lte('attendance_date', end)
      .order('attendance_date', { ascending: false }),
    // Minggu berjalan (Senin–Minggu, bisa lintas bulan); juga sumber status hari ini.
    supabase
      .from('teacher_attendances')
      .select('id, attendance_date, session, status, recorded_at, notes')
      .eq('teacher_id', ctx.teacherId)
      .gte('attendance_date', weekDates[0])
      .lte('attendance_date', weekDates[weekDates.length - 1]),
    supabase
      .from('school_period_settings')
      .select('teacher_weekend_attendance_enabled, teacher_weekend_attendance_note, academic_years!inner(is_active)')
      .eq('academic_years.is_active', true)
      .limit(1)
      .maybeSingle(),
  ]);

  const days = groupByDate((records ?? []) as AttendanceRow[]);
  const weekByDate = new Map(groupByDate((weekRecords ?? []) as AttendanceRow[]).map((d) => [d.date, d]));
  const monthByDate = new Map(days.map((d) => [d.date, d]));
  const tableDates = showAll ? datesBetween(start, end) : weekDates;
  const tableRows: TableRow[] = tableDates.map((date) => ({
    date,
    day: (showAll ? monthByDate : weekByDate).get(date) ?? null,
  }));
  const tableTitle = showAll ? `Kehadiran ${formatMonth(month)}` : 'Kehadiran Minggu Ini';
  // "Minggu ini" selalu kembali ke bulan berjalan; "Semua" mempertahankan bulan terpilih.
  const toggleHref = showAll ? '?' : `?${new URLSearchParams({ ...(isCurrentMonth ? {} : { bulan: month }), tampil: 'semua' })}`;
  const todayRow = weekByDate.get(today);
  const weekendEnabled = Boolean(settings?.teacher_weekend_attendance_enabled);
  const weekendNote = weekendEnabled ? (settings?.teacher_weekend_attendance_note ?? null) : null;
  const isHeadmaster = ctx.positions.includes('kepala_sekolah');
  const dow = jakartaIsoDow();

  // Statistik bulan terpilih. Hari ini belum dihitung alpa / tanpa check-out sebelum hari berakhir.
  const count = (status: string) => days.filter((d) => d.status === status).length;
  const recordedDates = new Set(days.map((d) => d.date));
  const countedUntil = isCurrentMonth ? addDays(today, -1) : end;
  const workdaysWithoutRecord = countedUntil >= start ? workdays(start, countedUntil).filter((d) => !recordedDates.has(d)).length : 0;
  const stats = [
    { label: 'Hadir', value: days.filter((d) => d.checkIn && ['present', 'late'].includes(d.status)).length, tone: 'text-foreground' },
    { label: 'Tepat Waktu', value: count('present'), tone: 'text-emerald-600 dark:text-emerald-400' },
    { label: 'Terlambat', value: count('late'), tone: 'text-amber-600 dark:text-amber-400' },
    { label: ATTENDANCE_LABELS.excused, value: count('excused'), tone: 'text-sky-600 dark:text-sky-400' },
    { label: ATTENDANCE_LABELS.sick, value: count('sick'), tone: 'text-sky-600 dark:text-sky-400' },
    { label: ATTENDANCE_LABELS.absent, value: count('absent') + workdaysWithoutRecord, tone: 'text-rose-600 dark:text-rose-400' },
    { label: 'Tanpa Check-out', value: days.filter((d) => d.checkIn && !d.checkOut && d.date !== today).length, tone: 'text-muted-foreground' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Presensi Guru"
        description="Check-in 06.30–07.00 WIB tercatat tepat waktu; setelah 07.00 tetap dapat check-in hingga 23.59 dengan status terlambat. Check-out mulai 14.30 WIB. Semua waktu memakai jam server."
      />

      <SectionCard
        title="Statistik Bulanan"
        description="Alpa = hari kerja (Senin–Jumat) tanpa presensi."
        action={<MonthNavigator month={month} max={currentMonth} />}
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {stats.map((s) => (
            <div key={s.label} className="rounded-lg border border-border/80 p-3 text-center">
              <div className={cn('font-mono text-xl font-semibold', s.tone)}>{s.value}</div>
              <div className="text-[11px] text-muted-foreground">{s.label}</div>
            </div>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        title={tableTitle}
        description={`${formatDate(tableDates[0])} – ${formatDate(tableDates[tableDates.length - 1])}`}
        action={
          <Button asChild variant="outline" size="sm" className="h-8 text-xs">
            <Link href={toggleHref} scroll={false}>
              {showAll ? 'Minggu ini' : 'Semua'}
            </Link>
          </Button>
        }
      >
        <ZebraDataTable<TableRow>
          data={tableRows}
          keyExtractor={(r) => r.date}
          columns={[
            { header: 'Tanggal', isMono: true, cell: (r) => formatDate(r.date) },
            { header: 'Hari', cell: (r) => DAY_LABELS[isoDow(r.date)] },
            {
              header: 'Check-in',
              cell: ({ day }) =>
                day ? (
                  <span className="flex items-center gap-1.5">
                    {day.checkIn && <span className="font-mono text-xs">{clock(day.checkIn.recorded_at)}</span>}
                    <StatusBadge status={ATTENDANCE_LABELS[day.status] ?? day.status} variant={STATUS_VARIANT[day.status] ?? 'info'} size="sm" />
                  </span>
                ) : (
                  '-'
                ),
            },
            { header: 'Check-out', isMono: true, cell: ({ day }) => (day?.checkOut ? clock(day.checkOut.recorded_at) : '-') },
            { header: 'Durasi', isMono: true, cell: ({ day }) => duration(day?.checkIn ?? null, day?.checkOut ?? null) },
            { header: 'Keterangan', cell: ({ day }) => day?.checkIn?.notes ?? day?.checkOut?.notes ?? '-' },
          ]}
        />
      </SectionCard>

      <div className={cn('grid gap-6', isHeadmaster && 'lg:grid-cols-2')}>
        <SectionCard title={`Hari ini · ${DAY_LABELS[dow]}, ${formatDate(today)}`}>
          <AttendanceActions
            checkIn={todayRow?.checkIn ? { time: clock(todayRow.checkIn.recorded_at), status: todayRow.checkIn.status } : null}
            checkOut={todayRow?.checkOut ? { time: clock(todayRow.checkOut.recorded_at) } : null}
            isWeekend={dow > 5}
            weekendEnabled={weekendEnabled}
            weekendNote={weekendNote}
          />
        </SectionCard>

        {isHeadmaster && (
          <SectionCard
            title="Pengaturan Presensi Akhir Pekan"
            description="Khusus kepala sekolah. Berlaku untuk seluruh guru pada tahun ajaran aktif."
          >
            <WeekendToggle enabled={weekendEnabled} note={weekendNote} />
          </SectionCard>
        )}
      </div>
    </div>
  );
}
