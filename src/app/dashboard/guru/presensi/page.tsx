import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { getTeacherContext, ATTENDANCE_LABELS } from '@/lib/data/lms';
import { countAbsentWorkdays, countMissingCheckOut, isRecapMonth } from '@/lib/data/teacher-attendance-recap';
import { LEAVE_CATEGORY_LABELS, type LeaveCategory } from '@/validations/leave.schema';
import {
  DAY_LABELS,
  datesBetween,
  formatDate,
  formatMonth,
  isWeekendDate,
  isoDowOf,
  jakartaIsoDow,
  jakartaMonth,
  jakartaToday,
  jakartaWeekDates,
  monthRange,
  workdaysBetween,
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

/** Perizinan disetujui yang mencakup suatu tanggal. */
type Leave = { category: LeaveCategory; reason: string };

interface TableRow {
  date: string;
  day: DayRow | null;
  leave: Leave | null;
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

  // Rentang yang dibutuhkan untuk izin: bulan terpilih + minggu berjalan.
  const leaveFrom = start < weekDates[0] ? start : weekDates[0];
  const leaveTo = end > weekDates[weekDates.length - 1] ? end : weekDates[weekDates.length - 1];

  const [{ data: records }, { data: weekRecords }, { data: settings }, { data: leaves }] = await Promise.all([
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
    // Perizinan yang disetujui (migrasi 014) yang beririsan dengan rentang di atas.
    supabase
      .from('teacher_leave_requests')
      .select('category, reason, start_date, end_date')
      .eq('teacher_id', ctx.teacherId)
      .eq('status', 'approved')
      .lte('start_date', leaveTo)
      .gte('end_date', leaveFrom),
  ]);

  const leaveByDate = new Map<string, Leave>();
  for (const l of (leaves ?? []) as (Leave & { start_date: string; end_date: string })[]) {
    const from = l.start_date > leaveFrom ? l.start_date : leaveFrom;
    const to = l.end_date < leaveTo ? l.end_date : leaveTo;
    for (const d of datesBetween(from, to)) leaveByDate.set(d, { category: l.category, reason: l.reason });
  }

  const days = groupByDate((records ?? []) as AttendanceRow[]);
  const weekByDate = new Map(groupByDate((weekRecords ?? []) as AttendanceRow[]).map((d) => [d.date, d]));
  const monthByDate = new Map(days.map((d) => [d.date, d]));
  const tableDates = showAll ? datesBetween(start, end) : weekDates;
  const tableRows: TableRow[] = tableDates.map((date) => ({
    date,
    day: (showAll ? monthByDate : weekByDate).get(date) ?? null,
    leave: leaveByDate.get(date) ?? null,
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
  // Tepat waktu / terlambat hanya berlaku hari kerja; akhir pekan bebas jam.
  const countWorkday = (status: string) => days.filter((d) => d.status === status && !isWeekendDate(d.date)).length;
  const recordedDates = new Set(days.map((d) => d.date));
  // Aturan alpa & tanpa check-out sama dengan rekap kepala sekolah (lib/data/teacher-attendance-recap).
  const workdaysWithoutRecord = countAbsentWorkdays(month, recordedDates, new Set(leaveByDate.keys()), today);
  // Hari izin dihitung sampai hari ini (izin yang belum berjalan tidak ikut).
  const leaveUntil = isCurrentMonth ? today : end;
  const leaveDays = { cuti: 0, izin: 0, sakit: 0 };
  for (const d of workdaysBetween(start, leaveUntil)) {
    const leave = leaveByDate.get(d);
    if (leave && !recordedDates.has(d)) leaveDays[leave.category] += 1;
  }
  // Akhir pekan: Sabtu & Ahad bulan terpilih s.d. hari ini, terlepas dari presensi akhir pekan dibuka atau tidak.
  const weekendDays = datesBetween(start, leaveUntil).filter(isWeekendDate).length;
  const weekendPresent = days.filter((d) => d.checkIn && isWeekendDate(d.date)).length;
  const stats: { label: string; value: number; of?: number; tone: string; className?: string }[] = [
    {
      label: 'Hadir',
      value: days.filter((d) => d.checkIn && ['present', 'late'].includes(d.status) && !isWeekendDate(d.date)).length,
      tone: 'text-foreground',
    },
    { label: 'Tepat Waktu', value: countWorkday('present'), tone: 'text-emerald-600 dark:text-emerald-400' },
    { label: 'Terlambat', value: countWorkday('late'), tone: 'text-amber-600 dark:text-amber-400' },
    { label: ATTENDANCE_LABELS.excused, value: count('excused') + leaveDays.izin, tone: 'text-sky-600 dark:text-sky-400' },
    { label: ATTENDANCE_LABELS.sick, value: count('sick') + leaveDays.sakit, tone: 'text-sky-600 dark:text-sky-400' },
    { label: 'Cuti', value: leaveDays.cuti, tone: 'text-violet-600 dark:text-violet-400' },
    { label: ATTENDANCE_LABELS.absent, value: count('absent') + workdaysWithoutRecord, tone: 'text-rose-600 dark:text-rose-400' },
    { label: 'Tanpa Check-out', value: countMissingCheckOut(days.map((d) => ({ date: d.date, hasCheckIn: Boolean(d.checkIn), hasCheckOut: Boolean(d.checkOut) })), month, today), tone: 'text-muted-foreground' },
    { label: 'Hadir Akhir Pekan', value: weekendPresent, of: weekendDays, tone: 'text-foreground', className: 'col-span-2 sm:col-span-1' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Presensi Guru"
        description="Senin–Jumat: check-in 06.30–07.00 WIB tercatat tepat waktu; setelah 07.00 tetap dapat check-in hingga 23.59 dengan status terlambat. Check-out dapat dilakukan kapan saja setelah check-in. Sabtu & Ahad (jika dibuka): tanpa batas jam, dengan konfirmasi; keterangan opsional. Semua waktu memakai jam server."
      />

      <section className="space-y-3">
        <MonthNavigator month={month} max={currentMonth} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {stats.map((s) => (
            <div key={s.label} className={cn('rounded-lg border border-border/80 bg-card p-3 text-center', s.className)}>
              <div className={cn('font-mono text-xl font-semibold', s.tone)}>
                {s.value}
                {s.of !== undefined && <span className="ml-1 text-sm font-normal text-muted-foreground">dari {s.of}</span>}
              </div>
              <div className="text-[11px] text-muted-foreground">{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-foreground">{tableTitle}</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {formatDate(tableDates[0])} – {formatDate(tableDates[tableDates.length - 1])}
            </p>
          </div>
          <Button asChild variant="outline" size="sm" className="h-8 text-xs">
            <Link href={toggleHref} scroll={false}>
              {showAll ? 'Minggu ini' : 'Semua'}
            </Link>
          </Button>
        </div>
        <ZebraDataTable<TableRow>
          data={tableRows}
          keyExtractor={(r) => r.date}
          mobileCards
          columns={[
            {
              header: 'Tanggal',
              cardSlot: 'title',
              className: 'whitespace-nowrap',
              cell: (r) => (
                <span>
                  <span className="font-medium">{DAY_LABELS[isoDowOf(r.date)]}</span>,{' '}
                  <span className="font-mono text-xs tracking-tight">{formatDate(r.date)}</span>
                </span>
              ),
            },
            {
              header: 'Check-in',
              cell: ({ date, day, leave }) =>
                day && day.checkIn && isWeekendDate(date) ? (
                  <span className="font-mono text-xs">{clock(day.checkIn.recorded_at)}</span>
                ) : day ? (
                  <span className="flex flex-wrap items-center gap-1.5">
                    {day.checkIn && <span className="font-mono text-xs">{clock(day.checkIn.recorded_at)}</span>}
                    <StatusBadge status={ATTENDANCE_LABELS[day.status] ?? day.status} variant={STATUS_VARIANT[day.status] ?? 'info'} size="sm" />
                  </span>
                ) : leave ? (
                  <StatusBadge status={LEAVE_CATEGORY_LABELS[leave.category]} variant="info" size="sm" />
                ) : (
                  '-'
                ),
            },
            { header: 'Check-out', isMono: true, cell: ({ day }) => (day?.checkOut ? clock(day.checkOut.recorded_at) : '-') },
            { header: 'Durasi', isMono: true, cell: ({ day }) => duration(day?.checkIn ?? null, day?.checkOut ?? null) },
            {
              header: 'Keterangan',
              cardSlot: 'full',
              cell: ({ day, leave }) => day?.checkIn?.notes ?? day?.checkOut?.notes ?? (!day && leave ? leave.reason : '-'),
            },
          ]}
        />
      </section>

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
