import Link from 'next/link';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { getTeacherContext, ATTENDANCE_LABELS } from '@/lib/data/lms';
import { countAbsentWorkdays, countMissingCheckOut, isRecapMonth } from '@/lib/data/teacher-attendance-recap';
import {
  LEAVE_CATEGORY_LABELS,
  LEAVE_STATUS_LABELS,
  type LeaveCategory,
  type LeaveStatus,
} from '@/validations/leave.schema';
import {
  CORRECTION_STATUS_LABELS,
  formatClockDot,
  formatCompactDate,
  formatDurationDot,
  normalizeTimeToDot,
  resolveDurationLabel,
  type CorrectionStatus,
} from '@/validations/attendance-correction.schema';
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
import { MonthNavigator, MonthSelect } from '@/components/common/month-navigator';
import { SectionCard } from '@/components/lms/section-card';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { AttendanceActions, WeekendToggle } from './_components/attendance-actions';
import {
  AttendanceTable,
  type AttendanceCorrectionDetail,
  type AttendanceLeaveDetail,
  type AttendanceTableRow,
} from './_components/attendance-table';
import { CorrectionApprovals, type HeadmasterCorrectionItem } from './_components/correction-approvals';

export const instant = false;

type AttendanceRow = {
  id: string;
  attendance_date: string;
  session: string;
  status: string;
  recorded_at: string;
  notes: string | null;
};

interface DayRow {
  date: string;
  checkIn: AttendanceRow | null;
  checkOut: AttendanceRow | null;
  /** Status hari itu: dari check-in, atau record lain (mis. izin/sakit yang dicatat admin). */
  status: string;
}

type LeaveQueryRow = {
  id: string;
  category: LeaveCategory;
  reason: string;
  start_date: string;
  end_date: string;
  status: LeaveStatus;
  review_note: string | null;
  created_at: string;
  substitute: { profiles: { name: string } | null } | null;
  reviewer: { name: string } | null;
};

type CorrectionQueryRow = {
  id: string;
  teacher_id: string;
  attendance_date: string;
  original_check_in: string | null;
  original_check_out: string | null;
  requested_check_in: string;
  requested_check_out: string | null;
  reason: string;
  status: CorrectionStatus;
  review_note: string | null;
  created_at: string;
  teacher?: { profiles: { name: string } | null } | null;
  reviewer?: { name: string } | null;
};

const LEAVE_PRIORITY: Record<LeaveStatus, number> = {
  approved: 3,
  pending: 2,
  rejected: 1,
  cancelled: 0,
};

const CORRECTION_PRIORITY: Record<CorrectionStatus, number> = {
  pending: 3,
  approved: 2,
  rejected: 1,
};

function groupByDate(rows: AttendanceRow[]): DayRow[] {
  return Array.from(new Set(rows.map((r) => r.attendance_date))).map((date) => {
    const own = rows.filter((r) => r.attendance_date === date);
    const checkIn = own.find((r) => r.session === 'check_in') ?? null;
    const checkOut = own.find((r) => r.session === 'check_out') ?? null;
    return { date, checkIn, checkOut, status: (checkIn ?? own[0]).status };
  });
}

function fullDateLabel(date: string): string {
  return `${DAY_LABELS[isoDowOf(date)]}, ${formatDate(date)}`;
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
  const canManageAttendance = ctx.permissions.includes('presensi.kelola');

  // Minggu berjalan, dipotong ke bulan berjalan (dimulai paling awal tanggal 1). Selalu memuat hari ini.
  const weekDates = jakartaWeekDates().filter((d) => d.startsWith(currentMonth));

  // Rentang yang dibutuhkan untuk izin & koreksi: bulan terpilih + minggu berjalan.
  const rangeFrom = start < weekDates[0] ? start : weekDates[0];
  const rangeTo = end > weekDates[weekDates.length - 1] ? end : weekDates[weekDates.length - 1];

  const [
    { data: records },
    { data: weekRecords },
    { data: settings },
    { data: leaves },
    ownCorrectionsRes,
    headmasterCorrectionsRes,
  ] = await Promise.all([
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
    // Perizinan non-cancelled (pending / approved / rejected) yang beririsan dengan rentang.
    supabase
      .from('teacher_leave_requests')
      .select(
        `id, category, reason, start_date, end_date, status, review_note, created_at,
         substitute:teachers!teacher_leave_requests_substitute_teacher_id_fkey ( profiles ( name ) ),
         reviewer:profiles!teacher_leave_requests_reviewed_by_fkey ( name )`
      )
      .eq('teacher_id', ctx.teacherId)
      .neq('status', 'cancelled')
      .lte('start_date', rangeTo)
      .gte('end_date', rangeFrom),
    supabase
      .from('teacher_attendance_corrections')
      .select(
        `id, teacher_id, attendance_date, original_check_in, original_check_out,
         requested_check_in, requested_check_out, reason, status, review_note, created_at,
         reviewer:profiles!teacher_attendance_corrections_reviewed_by_fkey ( name )`
      )
      .eq('teacher_id', ctx.teacherId)
      .gte('attendance_date', rangeFrom)
      .lte('attendance_date', rangeTo)
      .order('created_at', { ascending: false }),
    canManageAttendance
      ? supabase
          .from('teacher_attendance_corrections')
          .select(
            `id, teacher_id, attendance_date, original_check_in, original_check_out,
             requested_check_in, requested_check_out, reason, status, review_note, created_at,
             teacher:teachers!teacher_attendance_corrections_teacher_id_fkey ( profiles ( name ) ),
             reviewer:profiles!teacher_attendance_corrections_reviewed_by_fkey ( name )`
          )
          .order('created_at', { ascending: false })
          .limit(50)
      : Promise.resolve({ data: null, error: null }),
  ]);

  // Statistik bulanan tetap HANYA memakai izin berstatus approved (konsisten dengan Rekap & Excel).
  const approvedLeaveByDate = new Map<string, { category: LeaveCategory }>();
  // Tabel presensi menampilkan semua izin non-cancelled (pending / approved / rejected).
  const tableLeaveByDate = new Map<string, { detail: AttendanceLeaveDetail; priority: number; createdAt: string }>();

  for (const l of (leaves ?? []) as unknown as LeaveQueryRow[]) {
    const from = l.start_date > rangeFrom ? l.start_date : rangeFrom;
    const to = l.end_date < rangeTo ? l.end_date : rangeTo;
    const detail: AttendanceLeaveDetail = {
      id: l.id,
      category: l.category,
      categoryLabel: LEAVE_CATEGORY_LABELS[l.category],
      status: l.status,
      statusLabel: LEAVE_STATUS_LABELS[l.status],
      startDate: l.start_date,
      endDate: l.end_date,
      reason: l.reason,
      substituteName: l.substitute?.profiles?.name ?? '-',
      reviewerName: l.reviewer?.name ?? null,
      reviewNote: l.review_note,
    };
    const priority = LEAVE_PRIORITY[l.status] ?? 0;

    for (const d of datesBetween(from, to)) {
      if (l.status === 'approved') {
        approvedLeaveByDate.set(d, { category: l.category });
      }
      const existing = tableLeaveByDate.get(d);
      if (!existing || priority > existing.priority || (priority === existing.priority && l.created_at > existing.createdAt)) {
        tableLeaveByDate.set(d, { detail, priority, createdAt: l.created_at });
      }
    }
  }

  // Koreksi milik guru sendiri (jika tabel belum dimigrasi, fallback kosong tanpa menjatuhkan halaman).
  const correctionByDate = new Map<string, { detail: AttendanceCorrectionDetail; priority: number; createdAt: string }>();
  if (!ownCorrectionsRes.error && ownCorrectionsRes.data) {
    for (const c of ownCorrectionsRes.data as unknown as CorrectionQueryRow[]) {
      const priority = CORRECTION_PRIORITY[c.status] ?? 0;
      const existing = correctionByDate.get(c.attendance_date);
      if (!existing || priority > existing.priority || (priority === existing.priority && c.created_at > existing.createdAt)) {
        correctionByDate.set(c.attendance_date, {
          priority,
          createdAt: c.created_at,
          detail: {
            id: c.id,
            status: c.status,
            statusLabel: CORRECTION_STATUS_LABELS[c.status],
            originalCheckIn: c.original_check_in ? normalizeTimeToDot(c.original_check_in) : null,
            originalCheckOut: c.original_check_out ? normalizeTimeToDot(c.original_check_out) : null,
            requestedCheckIn: normalizeTimeToDot(c.requested_check_in),
            requestedCheckOut: c.requested_check_out ? normalizeTimeToDot(c.requested_check_out) : null,
            reason: c.reason,
            reviewerName: c.reviewer?.name ?? null,
            reviewNote: c.review_note,
          },
        });
      }
    }
  }

  const headmasterCorrectionMigrationMissing = Boolean(canManageAttendance && headmasterCorrectionsRes.error);
  const headmasterCorrections: HeadmasterCorrectionItem[] =
    canManageAttendance && !headmasterCorrectionsRes.error && headmasterCorrectionsRes.data
      ? (headmasterCorrectionsRes.data as unknown as CorrectionQueryRow[]).map((c) => ({
          id: c.id,
          teacherName: c.teacher?.profiles?.name ?? '-',
          date: c.attendance_date,
          compactDate: formatCompactDate(c.attendance_date),
          fullDate: fullDateLabel(c.attendance_date),
          originalCheckIn: c.original_check_in ? normalizeTimeToDot(c.original_check_in) : null,
          originalCheckOut: c.original_check_out ? normalizeTimeToDot(c.original_check_out) : null,
          requestedCheckIn: normalizeTimeToDot(c.requested_check_in),
          requestedCheckOut: c.requested_check_out ? normalizeTimeToDot(c.requested_check_out) : null,
          reason: c.reason,
          status: c.status,
          reviewerName: c.reviewer?.name ?? null,
          reviewNote: c.review_note,
        }))
      : [];

  const days = groupByDate((records ?? []) as AttendanceRow[]);
  const weekByDate = new Map(groupByDate((weekRecords ?? []) as AttendanceRow[]).map((d) => [d.date, d]));
  const monthByDate = new Map(days.map((d) => [d.date, d]));
  const tableDates = showAll ? datesBetween(start, end) : weekDates;

  const attendanceRows: AttendanceTableRow[] = tableDates.map((date) => {
    const day = (showAll ? monthByDate : weekByDate).get(date) ?? null;
    const leave = tableLeaveByDate.get(date)?.detail ?? null;
    const correction = correctionByDate.get(date)?.detail ?? null;
    const checkInIso = day?.checkIn?.recorded_at ?? null;
    const checkOutIso = day?.checkOut?.recorded_at ?? null;

    return {
      date,
      dayLabel: DAY_LABELS[isoDowOf(date)] ?? '',
      compactDate: formatCompactDate(date),
      fullDate: fullDateLabel(date),
      isWeekend: isWeekendDate(date),
      checkInTime: checkInIso ? formatClockDot(checkInIso) : null,
      checkOutTime: checkOutIso ? formatClockDot(checkOutIso) : null,
      durationDisplay: resolveDurationLabel({
        date,
        checkInIso,
        checkOutIso,
        hasLeave: Boolean(leave),
        today,
        hasRecord: Boolean(day),
        status: day?.status ?? null,
      }),
      actualDuration: formatDurationDot(checkInIso, checkOutIso),
      status: day?.status ?? null,
      statusLabel: day ? ATTENDANCE_LABELS[day.status] ?? day.status : null,
      notes: day?.checkIn?.notes ?? day?.checkOut?.notes ?? null,
      leave,
      correction,
    };
  });

  const tableTitle = showAll ? `Kehadiran ${formatMonth(month)}` : 'Kehadiran Minggu Ini';
  // "Minggu ini" selalu kembali ke bulan berjalan; "Semua" mempertahankan bulan terpilih.
  const toggleHref = showAll ? '?' : `?${new URLSearchParams({ ...(isCurrentMonth ? {} : { bulan: month }), tampil: 'semua' })}`;
  const todayRow = weekByDate.get(today);
  const weekendEnabled = Boolean(settings?.teacher_weekend_attendance_enabled);
  const weekendNote = weekendEnabled ? (settings?.teacher_weekend_attendance_note ?? null) : null;
  const dow = jakartaIsoDow();

  // Statistik bulan terpilih. Hari ini belum dihitung alpa / tanpa check-out sebelum hari berakhir.
  const count = (status: string) => days.filter((d) => d.status === status).length;
  // Tepat waktu / terlambat hanya berlaku hari kerja; akhir pekan bebas jam.
  const countWorkday = (status: string) => days.filter((d) => d.status === status && !isWeekendDate(d.date)).length;
  const recordedDates = new Set(days.map((d) => d.date));
  // Aturan alpa & tanpa check-out sama dengan rekap kepala sekolah (lib/data/teacher-attendance-recap).
  const workdaysWithoutRecord = countAbsentWorkdays(month, recordedDates, new Set(approvedLeaveByDate.keys()), today);
  // Hari izin dihitung sampai hari ini (izin yang belum berjalan tidak ikut).
  const leaveUntil = isCurrentMonth ? today : end;
  const leaveDays = { cuti: 0, izin: 0, sakit: 0 };
  for (const d of workdaysBetween(start, leaveUntil)) {
    const leave = approvedLeaveByDate.get(d);
    if (leave && !recordedDates.has(d)) leaveDays[leave.category] += 1;
  }
  // Akhir pekan: Sabtu & Ahad bulan terpilih s.d. hari ini, terlepas dari presensi akhir pekan dibuka atau tidak.
  const weekendDays = datesBetween(start, leaveUntil).filter(isWeekendDate).length;
  const weekendPresent = days.filter((d) => d.checkIn && isWeekendDate(d.date)).length;
  const stats: { label: string; value: number; of?: number; tone: string }[] = [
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
    {
      label: 'Tanpa Check-out',
      value: countMissingCheckOut(
        days.map((d) => ({ date: d.date, hasCheckIn: Boolean(d.checkIn), hasCheckOut: Boolean(d.checkOut) })),
        month,
        today
      ),
      tone: 'text-muted-foreground',
    },
    { label: 'Akhir Pekan', value: weekendPresent, of: weekendDays, tone: 'text-foreground' },
  ];

  return (
    <div className="space-y-3 lg:space-y-6">
      <PageHeader
        title="Presensi Guru"
        className="pb-3 lg:pb-6"
        actionsClassName="hidden lg:flex"
        description="Senin–Jumat check-in 06.30–07.00 WIB tepat waktu, setelahnya terlambat."
      >
        <MonthSelect month={month} max={currentMonth} />
      </PageHeader>

      <section className="flex flex-col gap-2 rounded-xl border border-border/80 bg-card p-2.5 sm:gap-3 sm:p-4 lg:p-5">
        <MonthNavigator month={month} max={currentMonth} />
        <div className="grid grid-cols-3 overflow-hidden rounded-lg border border-border/80 sm:gap-3 sm:overflow-visible sm:rounded-none sm:border-0">
          {stats.map((s) => (
            <div
              key={s.label}
              className="border-r border-b border-border/80 px-1.5 py-1.5 text-center [&:nth-child(3n)]:border-r-0 [&:nth-last-child(-n+3)]:border-b-0 sm:rounded-lg sm:border sm:p-3"
            >
              <div className={cn('font-mono text-base font-semibold tabular-nums sm:text-xl', s.tone)}>
                {s.value}
                {s.of !== undefined && (
                  <span className="ml-0.5 text-[10px] font-normal text-muted-foreground sm:ml-1 sm:text-sm">
                    /{s.of}
                  </span>
                )}
              </div>
              <div className="text-[10px] leading-tight text-muted-foreground sm:text-[11px]">{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-2 lg:space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-foreground">{tableTitle}</h2>
            <p className="text-[11px] text-muted-foreground sm:mt-0.5 sm:text-xs">
              {formatDate(tableDates[0])} – {formatDate(tableDates[tableDates.length - 1])}
            </p>
          </div>
          <Button asChild variant="outline" size="sm" className="h-8 text-xs">
            <Link href={toggleHref} scroll={false}>
              {showAll ? 'Minggu ini' : 'Semua'}
            </Link>
          </Button>
        </div>
        <AttendanceTable rows={attendanceRows} />
      </section>

      {canManageAttendance && (
        <SectionCard
          title="Pengajuan Koreksi Absen Guru"
          description="Khusus pemegang hak akses Kelola Presensi Guru (mis. Kepala Sekolah). Tinjau alasan koreksi lalu terima atau tolak pengajuan."
          className="space-y-2.5 p-3 sm:space-y-4 sm:p-5"
        >
          <CorrectionApprovals
            items={headmasterCorrections}
            migrationMissing={headmasterCorrectionMigrationMissing}
          />
        </SectionCard>
      )}

      <div className={cn('grid gap-3 lg:gap-6', canManageAttendance && 'lg:grid-cols-2')}>
        <SectionCard
          title={`Hari ini · ${DAY_LABELS[dow]}, ${formatDate(today)}`}
          className="space-y-2.5 p-3 sm:space-y-4 sm:p-5"
        >
          <AttendanceActions
            checkIn={todayRow?.checkIn ? { time: formatClockDot(todayRow.checkIn.recorded_at), status: todayRow.checkIn.status } : null}
            checkOut={todayRow?.checkOut ? { time: formatClockDot(todayRow.checkOut.recorded_at) } : null}
            isWeekend={dow > 5}
            weekendEnabled={weekendEnabled}
            weekendNote={weekendNote}
          />
        </SectionCard>

        {canManageAttendance && (
          <SectionCard
            title="Pengaturan Presensi Akhir Pekan"
            description="Khusus pemegang hak akses Kelola Presensi Guru (mis. Kepala Sekolah). Berlaku untuk seluruh guru pada tahun ajaran aktif."
            className="space-y-2.5 p-3 sm:space-y-4 sm:p-5"
          >
            <WeekendToggle enabled={weekendEnabled} note={weekendNote} />
          </SectionCard>
        )}
      </div>
    </div>
  );
}
