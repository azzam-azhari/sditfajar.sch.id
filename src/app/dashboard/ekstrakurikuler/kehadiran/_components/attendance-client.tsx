'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { CheckCheck, Printer, Save, Users } from 'lucide-react';
import { saveExtracurricularAttendanceAction } from '@/actions/extracurricular.actions';
import { DatePicker } from '@/components/common/date-picker';
import { ZebraDataTable } from '@/components/common/zebra-data-table';
import { formatMonth, shiftMonth } from '@/lib/date';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import type { ExtracurricularAttendanceStatus } from '@/validations/extracurricular.schema';
import {
  ExtracurricularAttendancePrintReport,
  type AttendanceSchoolIdentity,
} from './attendance-print-report';

export interface ExAttendanceOption {
  id: string;
  name: string;
  category: string;
  scheduleText: string;
  coachName: string | null;
  location: string | null;
  canRecord: boolean;
}

export interface ExAttendanceRosterRow {
  studentId: string;
  nis: string;
  name: string;
  classroomName: string | null;
  status: ExtracurricularAttendanceStatus | null;
  notes: string;
}

export interface ExAttendanceRecapRow {
  studentId: string;
  nis: string;
  name: string;
  classroomName: string | null;
  present: number;
  excused: number;
  sick: number;
  absent: number;
  rate: number | null;
}

interface AttendanceOptionConfig {
  value: ExtracurricularAttendanceStatus;
  label: string;
  dotClass: string;
  triggerClass: string;
}

const OPTIONS: AttendanceOptionConfig[] = [
  {
    value: 'present',
    label: 'Hadir',
    dotClass: 'bg-emerald-500',
    triggerClass:
      'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700 dark:border-emerald-500 dark:bg-emerald-600 dark:hover:bg-emerald-500 [&_svg]:text-white [&_[data-slot=status-dot]]:bg-white/90',
  },
  {
    value: 'excused',
    label: 'Izin',
    dotClass: 'bg-blue-500',
    triggerClass:
      'border-blue-600 bg-blue-600 text-white hover:bg-blue-700 dark:border-blue-500 dark:bg-blue-600 dark:hover:bg-blue-500 [&_svg]:text-white [&_[data-slot=status-dot]]:bg-white/90',
  },
  {
    value: 'sick',
    label: 'Sakit',
    dotClass: 'bg-amber-500',
    triggerClass:
      'border-amber-500 bg-amber-500 text-white hover:bg-amber-600 dark:border-amber-500 dark:bg-amber-600 dark:hover:bg-amber-500 [&_svg]:text-white [&_[data-slot=status-dot]]:bg-white/90',
  },
  {
    value: 'absent',
    label: 'Alpa',
    dotClass: 'bg-rose-500',
    triggerClass:
      'border-rose-600 bg-rose-600 text-white hover:bg-rose-700 dark:border-rose-500 dark:bg-rose-600 dark:hover:bg-rose-500 [&_svg]:text-white [&_[data-slot=status-dot]]:bg-white/90',
  },
];

const OPTIONS_BY_VALUE: Record<ExtracurricularAttendanceStatus, AttendanceOptionConfig> = {
  present: OPTIONS[0],
  excused: OPTIONS[1],
  sick: OPTIONS[2],
  absent: OPTIONS[3],
};

export function ExtracurricularAttendanceClient({
  options,
  selected,
  academicYearId,
  academicYearName,
  selectedDate,
  todayIso,
  month,
  roster,
  recap,
  school,
  isAdmin,
  initialTab,
}: {
  options: ExAttendanceOption[];
  selected: ExAttendanceOption;
  academicYearId: string;
  academicYearName: string;
  selectedDate: string;
  todayIso: string;
  month: string;
  roster: ExAttendanceRosterRow[];
  recap: ExAttendanceRecapRow[];
  school: AttendanceSchoolIdentity | null;
  isAdmin: boolean;
  initialTab: 'catat' | 'rekap';
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = React.useTransition();

  const [entries, setEntries] = React.useState<
    Record<string, { status: ExtracurricularAttendanceStatus; notes: string }>
  >(() =>
    Object.fromEntries(
      roster.map((r) => [r.studentId, { status: r.status ?? 'present', notes: r.notes }])
    )
  );

  const alreadyRecorded = roster.some((r) => r.status !== null);

  const setParam = (updates: Record<string, string>) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(updates)) next.set(k, v);
    router.push(`${pathname}?${next.toString()}`);
  };

  const setAll = (status: ExtracurricularAttendanceStatus) => {
    setEntries((prev) =>
      Object.fromEntries(Object.entries(prev).map(([id, v]) => [id, { ...v, status }]))
    );
  };

  const handleSave = () => {
    if (!selected.canRecord || roster.length === 0) return;
    startTransition(async () => {
      const res = await saveExtracurricularAttendanceAction({
        extracurricular_id: selected.id,
        academic_year_id: academicYearId,
        attendance_date: selectedDate,
        records: roster.map((r) => ({
          student_id: r.studentId,
          status: entries[r.studentId]?.status ?? 'present',
          notes: entries[r.studentId]?.notes ?? '',
        })),
      });
      if (res.success) {
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  const counts = OPTIONS.map((o) => ({
    ...o,
    total: Object.values(entries).filter((e) => e.status === o.value).length,
  }));

  const currentYear = Number(todayIso.slice(0, 4));
  const currentMonth = todayIso.slice(0, 7);
  const monthOptions = React.useMemo(() => {
    const opts = Array.from({ length: 12 }, (_, i) => shiftMonth(currentMonth, -i));
    if (!opts.includes(month)) {
      opts.push(month);
      opts.sort((a, b) => b.localeCompare(a));
    }
    return opts;
  }, [currentMonth, month]);

  const scheduleMeta = `TA ${academicYearName} · ${selected.scheduleText}${selected.location ? ` · ${selected.location}` : ''}`;

  const renderExSelect = (id: string) => (
    <div className="space-y-1 min-w-0 sm:w-64">
      <Label htmlFor={id} className="text-[11px] text-muted-foreground">
        Ekstrakurikuler
      </Label>
      <Select value={selected.id} onValueChange={(v) => setParam({ ekskul: v })}>
        <SelectTrigger id={id} className="h-8 w-full text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.id} value={o.id} className="text-xs">
              {o.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <>
      <div className="space-y-3 print:hidden">
        <Tabs
          defaultValue={initialTab}
          onValueChange={(v) => setParam({ tab: v })}
          className="space-y-3"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h1 className="text-lg font-bold tracking-tight text-foreground leading-tight">
                Kehadiran Ekstrakurikuler
              </h1>
              <p className="text-xs text-muted-foreground mt-0.5 truncate">{scheduleMeta}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <TabsList className="h-8">
                <TabsTrigger value="catat" className="text-xs px-3">
                  Catat Kehadiran
                </TabsTrigger>
                <TabsTrigger value="rekap" className="text-xs px-3">
                  Rekap Bulanan
                </TabsTrigger>
              </TabsList>
              {isAdmin && (
                <Button asChild variant="outline" size="sm" className="h-8 text-xs">
                  <Link href="/dashboard/admin/ekstrakurikuler">
                    <Users className="size-3.5 mr-1.5" />
                    Kelola Ekskul
                  </Link>
                </Button>
              )}
            </div>
          </div>

          <TabsContent value="catat" className="space-y-3 mt-0">
            <div className="rounded-xl border border-border/80 bg-card p-3">
              <div className="flex flex-col gap-2 lg:flex-row lg:items-end lg:justify-between">
                <div className="grid grid-cols-2 sm:flex sm:items-end gap-2 flex-1 min-w-0">
                  {renderExSelect('ex-select-catat')}
                  <div className="space-y-1 min-w-0 sm:w-48">
                    <Label htmlFor="ex-date" className="text-[11px] text-muted-foreground">
                      Tanggal
                    </Label>
                    <DatePicker
                      id="ex-date"
                      value={selectedDate}
                      max={todayIso}
                      defaultMonth={selectedDate}
                      startYear={currentYear - 3}
                      endYear={currentYear}
                      clearable={false}
                      onChange={(nextDate) => {
                        if (nextDate) setParam({ tanggal: nextDate, tab: 'catat' });
                      }}
                      className="h-8 px-2.5 text-xs"
                    />
                  </div>
                </div>

                {selected.canRecord && roster.length > 0 && (
                  <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center shrink-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 text-xs"
                      disabled={isPending}
                      onClick={() => setAll('present')}
                    >
                      <CheckCheck className="size-3.5 mr-1.5" />
                      Set Semua Hadir
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      className="h-8 text-xs"
                      disabled={isPending}
                      onClick={handleSave}
                    >
                      <Save className="size-3.5 mr-1.5" />
                      {isPending
                        ? 'Menyimpan...'
                        : alreadyRecorded
                        ? 'Perbarui Kehadiran'
                        : 'Simpan Kehadiran'}
                    </Button>
                  </div>
                )}
              </div>

              {roster.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-t border-border/60 pt-2 text-xs">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    {counts.map((c) => (
                      <span key={c.value} className="inline-flex items-center gap-1.5 font-mono text-xs">
                        <span
                          className={cn('size-2 shrink-0 rounded-full', c.dotClass)}
                          aria-hidden="true"
                        />
                        <span className="text-muted-foreground">{c.label}</span>
                        <strong className="text-foreground">{c.total}</strong>
                      </span>
                    ))}
                  </div>
                  {alreadyRecorded && (
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
                      Sudah tercatat
                    </span>
                  )}
                </div>
              )}

              {!selected.canRecord && (
                <p className="mt-2 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
                  Mode hanya lihat: pencatatan kehadiran hanya dapat dilakukan oleh Admin atau Guru Pembina ekstrakurikuler ini.
                </p>
              )}
            </div>

            {roster.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border/80 bg-card p-6 text-center text-sm text-muted-foreground">
                Belum ada peserta aktif terdaftar pada ekstrakurikuler ini untuk Tahun Ajaran {academicYearName}.
              </div>
            ) : (
              <ZebraDataTable<ExAttendanceRosterRow>
                data={roster}
                keyExtractor={(r) => r.studentId}
                mobileLayout="stacked"
                columns={[
                  {
                    header: 'Murid',
                    cardSlot: 'title',
                    cell: (r) => (
                      <div className="min-w-0">
                        <span className="font-semibold text-xs text-foreground leading-tight block truncate">
                          {r.name}
                        </span>
                        <span className="text-[11px] font-mono text-muted-foreground">
                          {r.nis}
                          {r.classroomName ? ` · ${r.classroomName}` : ''}
                        </span>
                      </div>
                    ),
                  },
                  {
                    header: 'Status',
                    cardSlot: 'action',
                    headerClassName: 'w-36',
                    cell: (r) => {
                      const current = entries[r.studentId]?.status ?? 'present';
                      const currentOpt = OPTIONS_BY_VALUE[current];
                      return (
                        <Select
                          value={current}
                          disabled={!selected.canRecord || isPending}
                          onValueChange={(value) =>
                            setEntries((prev) => ({
                              ...prev,
                              [r.studentId]: {
                                status: value as ExtracurricularAttendanceStatus,
                                notes: prev[r.studentId]?.notes ?? '',
                              },
                            }))
                          }
                        >
                          <SelectTrigger
                            aria-label={`Status kehadiran ${r.name}`}
                            className={cn(
                              'h-8 w-28 sm:w-32 text-xs font-semibold shadow-xs transition-colors',
                              currentOpt.triggerClass
                            )}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {OPTIONS.map((opt) => (
                              <SelectItem
                                key={opt.value}
                                value={opt.value}
                                className="text-xs"
                              >
                                <span className="inline-flex items-center gap-2">
                                  <span
                                    data-slot="status-dot"
                                    className={cn('size-2 shrink-0 rounded-full', opt.dotClass)}
                                    aria-hidden="true"
                                  />
                                  <span>{opt.label}</span>
                                </span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      );
                    },
                  },
                  {
                    header: 'Catatan',
                    mobileLabel: 'Catatan',
                    cell: (r) => (
                      <Input
                        maxLength={300}
                        disabled={!selected.canRecord || isPending}
                        placeholder="Catatan opsional"
                        value={entries[r.studentId]?.notes ?? ''}
                        onChange={(e) =>
                          setEntries((prev) => ({
                            ...prev,
                            [r.studentId]: {
                              status: prev[r.studentId]?.status ?? 'present',
                              notes: e.target.value,
                            },
                          }))
                        }
                        className="h-7 lg:h-8 text-xs"
                      />
                    ),
                  },
                ]}
              />
            )}
          </TabsContent>

          <TabsContent value="rekap" className="space-y-3 mt-0">
            <div className="rounded-xl border border-border/80 bg-card p-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div className="grid grid-cols-2 sm:flex sm:items-end gap-2 flex-1 min-w-0">
                  {renderExSelect('ex-select-rekap')}
                  <div className="space-y-1 min-w-0 sm:w-44">
                    <Label htmlFor="ex-month" className="text-[11px] text-muted-foreground">
                      Bulan
                    </Label>
                    <Select
                      value={month}
                      onValueChange={(v) => setParam({ bulan: v, tab: 'rekap' })}
                    >
                      <SelectTrigger id="ex-month" className="h-8 w-full text-xs capitalize">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {monthOptions.map((m) => (
                          <SelectItem key={m} value={m} className="text-xs capitalize">
                            {formatMonth(m)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs shrink-0"
                  disabled={recap.length === 0}
                  onClick={() => window.print()}
                >
                  <Printer className="size-3.5 mr-1.5" />
                  Cetak PDF
                </Button>
              </div>
            </div>

            <ZebraDataTable<ExAttendanceRecapRow>
              data={recap}
              keyExtractor={(r) => r.studentId}
              emptyText="Belum ada data peserta untuk rekap bulan ini."
              mobileLayout="stacked"
              columns={[
                {
                  header: 'No',
                  isMono: true,
                  align: 'center',
                  headerClassName: 'w-12',
                  cell: (_r, idx) => idx + 1,
                },
                {
                  header: 'Murid',
                  cardSlot: 'title',
                  cell: (r) => (
                    <div className="min-w-0">
                      <span className="font-semibold text-xs text-foreground leading-tight block truncate">
                        {r.name}
                      </span>
                      <span className="text-[11px] font-mono text-muted-foreground">
                        {r.nis}
                        {r.classroomName ? ` · ${r.classroomName}` : ''}
                      </span>
                    </div>
                  ),
                },
                { header: 'Hadir', isMono: true, align: 'center', accessorKey: 'present' },
                { header: 'Izin', isMono: true, align: 'center', accessorKey: 'excused' },
                { header: 'Sakit', isMono: true, align: 'center', accessorKey: 'sick' },
                { header: 'Alpa', isMono: true, align: 'center', accessorKey: 'absent' },
                {
                  header: '% Hadir',
                  isMono: true,
                  align: 'right',
                  cell: (r) => (r.rate === null ? '-' : `${r.rate}%`),
                },
              ]}
            />
          </TabsContent>
        </Tabs>
      </div>

      <ExtracurricularAttendancePrintReport
        extracurricular={selected}
        academicYearName={academicYearName}
        month={month}
        recap={recap}
        school={school}
      />
    </>
  );
}
