'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { CheckCheck, Printer, Save, Users } from 'lucide-react';
import { saveExtracurricularAttendanceAction } from '@/actions/extracurricular.actions';
import { ZebraDataTable } from '@/components/common/zebra-data-table';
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

const OPTIONS: {
  value: ExtracurricularAttendanceStatus;
  label: string;
  short: string;
  tone: string;
}[] = [
  {
    value: 'present',
    label: 'Hadir',
    short: 'H',
    tone: 'data-[on=true]:bg-emerald-600 data-[on=true]:text-white',
  },
  {
    value: 'excused',
    label: 'Izin',
    short: 'I',
    tone: 'data-[on=true]:bg-blue-600 data-[on=true]:text-white',
  },
  {
    value: 'sick',
    label: 'Sakit',
    short: 'S',
    tone: 'data-[on=true]:bg-amber-500 data-[on=true]:text-white',
  },
  {
    value: 'absent',
    label: 'Alpa',
    short: 'A',
    tone: 'data-[on=true]:bg-rose-600 data-[on=true]:text-white',
  },
];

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

  return (
    <>
      <div className="space-y-6 print:hidden">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              Kehadiran Ekstrakurikuler
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Catat kehadiran per pertemuan (Senin–Sabtu) dan pantau rekap bulanan TA {academicYearName}.
            </p>
          </div>
          {isAdmin && (
            <Button asChild variant="outline" size="sm" className="h-9 text-xs">
              <Link href="/dashboard/admin/ekstrakurikuler">
                <Users className="size-3.5 mr-1.5" />
                Kelola Ekstrakurikuler
              </Link>
            </Button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="space-y-1.5 flex-1 sm:max-w-sm">
            <Label htmlFor="ex-select" className="text-xs">
              Ekstrakurikuler
            </Label>
            <Select
              value={selected.id}
              onValueChange={(v) => setParam({ ekskul: v })}
            >
              <SelectTrigger id="ex-select" className="h-9 w-full text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {options.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="text-xs text-muted-foreground pb-2">
            <span className="font-mono text-foreground">{selected.scheduleText}</span>
            {selected.location ? ` · ${selected.location}` : ''}
          </div>
        </div>

        <Tabs
          defaultValue={initialTab}
          onValueChange={(v) => setParam({ tab: v })}
          className="space-y-4"
        >
          <TabsList>
            <TabsTrigger value="catat" className="text-xs">
              Catat Kehadiran
            </TabsTrigger>
            <TabsTrigger value="rekap" className="text-xs">
              Rekap Bulanan
            </TabsTrigger>
          </TabsList>

          <TabsContent value="catat" className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ex-date" className="text-xs">
                  Tanggal Pertemuan
                </Label>
                <Input
                  id="ex-date"
                  type="date"
                  max={todayIso}
                  value={selectedDate}
                  onChange={(e) => {
                    if (e.target.value) setParam({ tanggal: e.target.value, tab: 'catat' });
                  }}
                  className="h-9 w-44 text-xs font-mono"
                />
              </div>
              {selected.canRecord && roster.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 text-xs"
                    disabled={isPending}
                    onClick={() => setAll('present')}
                  >
                    <CheckCheck className="size-3.5 mr-1.5" />
                    Set Semua Hadir
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    className="h-9 text-xs"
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

            {!selected.canRecord && (
              <p className="rounded-lg border border-border/80 bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                Mode hanya lihat: pencatatan kehadiran hanya dapat dilakukan oleh Admin atau Guru Pembina ekstrakurikuler ini.
              </p>
            )}

            {roster.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border/80 bg-card p-6 text-center text-sm text-muted-foreground">
                Belum ada peserta aktif terdaftar pada ekstrakurikuler ini untuk Tahun Ajaran {academicYearName}.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap gap-2 text-xs">
                  {counts.map((c) => (
                    <span
                      key={c.value}
                      className="rounded-md border border-border/80 bg-card px-2.5 py-1 font-mono"
                    >
                      {c.label}: <strong>{c.total}</strong>
                    </span>
                  ))}
                  {alreadyRecorded && (
                    <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
                      Sudah tercatat
                    </span>
                  )}
                </div>

                <ZebraDataTable<ExAttendanceRosterRow>
                  data={roster}
                  keyExtractor={(r) => r.studentId}
                  mobileCards
                  columns={[
                    {
                      header: 'Murid',
                      cardSlot: 'title',
                      cell: (r) => (
                        <div>
                          <span className="font-semibold text-xs text-foreground block">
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
                      cell: (r) => {
                        const current = entries[r.studentId]?.status ?? 'present';
                        return (
                          <div className="inline-flex rounded-md border border-border overflow-hidden">
                            {OPTIONS.map((opt) => (
                              <button
                                key={opt.value}
                                type="button"
                                disabled={!selected.canRecord || isPending}
                                data-on={current === opt.value}
                                title={opt.label}
                                onClick={() =>
                                  setEntries((prev) => ({
                                    ...prev,
                                    [r.studentId]: {
                                      status: opt.value,
                                      notes: prev[r.studentId]?.notes ?? '',
                                    },
                                  }))
                                }
                                className={cn(
                                  'px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60',
                                  'border-r border-border last:border-r-0 hover:bg-muted',
                                  opt.tone
                                )}
                              >
                                {opt.short}
                              </button>
                            ))}
                          </div>
                        );
                      },
                    },
                    {
                      header: 'Catatan',
                      cardSlot: 'full',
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
                          className="h-8 text-xs"
                        />
                      ),
                    },
                  ]}
                />
              </>
            )}
          </TabsContent>

          <TabsContent value="rekap" className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ex-month" className="text-xs">
                  Bulan
                </Label>
                <Input
                  id="ex-month"
                  type="month"
                  value={month}
                  onChange={(e) => {
                    if (e.target.value) setParam({ bulan: e.target.value, tab: 'rekap' });
                  }}
                  className="h-9 w-44 text-xs font-mono"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 text-xs"
                disabled={recap.length === 0}
                onClick={() => window.print()}
              >
                <Printer className="size-3.5 mr-1.5" />
                Cetak PDF
              </Button>
            </div>

            <ZebraDataTable<ExAttendanceRecapRow>
              data={recap}
              keyExtractor={(r) => r.studentId}
              emptyText="Belum ada data peserta untuk rekap bulan ini."
              mobileCards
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
                    <div>
                      <span className="font-semibold text-xs text-foreground block">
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
