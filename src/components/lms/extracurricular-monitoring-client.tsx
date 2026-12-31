'use client';

import * as React from 'react';
import {
  BookOpen,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  Clock,
  Compass,
  Cpu,
  Dumbbell,
  HeartPulse,
  Languages,
  MapPin,
  Music,
  Palette,
  PenTool,
  Shield,
  Sparkles,
  Target,
  Tent,
  Trophy,
  UserCheck,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { StatCard } from '@/components/common/stat-card';
import { StatusBadge, type StatusBadgeVariant } from '@/components/common/status-badge';
import { ZebraDataTable } from '@/components/common/zebra-data-table';
import { DataTablePagination } from '@/components/common/data-table-pagination';
import { SectionCard } from '@/components/lms/section-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useTablePagination } from '@/hooks/use-table-pagination';
import { formatDate, formatMonth } from '@/lib/date';
import { summarizeExtracurricularAttendance } from '@/lib/data/extracurricular-summary';
import type {
  StudentExtracurricularAttendanceItem,
  StudentExtracurricularItem,
} from '@/lib/data/extracurricular-portal';
import { cn } from '@/lib/utils';
import type {
  ExtracurricularAttendanceStatus,
  ExtracurricularIconKey,
} from '@/validations/extracurricular.schema';

const ICON_MAP: Record<ExtracurricularIconKey, LucideIcon> = {
  compass: Compass,
  target: Target,
  cpu: Cpu,
  trophy: Trophy,
  'pen-tool': PenTool,
  'heart-pulse': HeartPulse,
  languages: Languages,
  'book-open': BookOpen,
  music: Music,
  palette: Palette,
  sparkles: Sparkles,
  dumbbell: Dumbbell,
  tent: Tent,
  shield: Shield,
};

const STATUS_META: Record<
  ExtracurricularAttendanceStatus,
  { label: string; variant: StatusBadgeVariant }
> = {
  present: { label: 'Hadir', variant: 'success' },
  excused: { label: 'Izin', variant: 'info' },
  sick: { label: 'Sakit', variant: 'warning' },
  absent: { label: 'Alpa', variant: 'destructive' },
};

const ALL_FILTER = 'all';

function rateBadgeVariant(rate: number | null): StatusBadgeVariant {
  if (rate === null) return 'neutral';
  if (rate >= 80) return 'success';
  if (rate >= 60) return 'warning';
  return 'destructive';
}

export function ExtracurricularMonitoringClient({
  academicYearName,
  items,
  attendances,
  currentMonth,
  subjectLabel = 'Anda',
}: {
  academicYearName: string;
  items: StudentExtracurricularItem[];
  attendances: StudentExtracurricularAttendanceItem[];
  currentMonth: string;
  subjectLabel?: string;
}) {
  const [selectedExId, setSelectedExId] = React.useState<string>(ALL_FILTER);
  const [selectedMonth, setSelectedMonth] = React.useState<string>(ALL_FILTER);
  const monitoringRef = React.useRef<HTMLDivElement | null>(null);

  const monthOptions = React.useMemo(() => {
    const set = new Set<string>([currentMonth]);
    for (const row of attendances) {
      if (row.attendanceDate.length >= 7) {
        set.add(row.attendanceDate.slice(0, 7));
      }
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [attendances, currentMonth]);

  const filteredAttendances = React.useMemo(() => {
    return attendances.filter((row) => {
      if (selectedExId !== ALL_FILTER && row.extracurricularId !== selectedExId) return false;
      if (selectedMonth !== ALL_FILTER && !row.attendanceDate.startsWith(selectedMonth)) {
        return false;
      }
      return true;
    });
  }, [attendances, selectedExId, selectedMonth]);

  const filteredSummary = React.useMemo(
    () => summarizeExtracurricularAttendance(filteredAttendances),
    [filteredAttendances]
  );

  const pagination = useTablePagination(filteredAttendances, { defaultPageSize: 10 });

  const handleSelectFromCard = (extracurricularId: string) => {
    setSelectedExId(extracurricularId);
    pagination.resetPage();
    monitoringRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-6">
      <SectionCard
        title={`Ekstrakurikuler yang Diikuti (${items.length})`}
        description={`Kegiatan aktif yang diikuti ${subjectLabel} pada Tahun Ajaran ${academicYearName}.`}
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => {
            const Icon = ICON_MAP[item.iconKey] ?? Sparkles;
            const isSelected = selectedExId === item.extracurricularId;
            return (
              <article
                key={item.membershipId}
                className={cn(
                  'flex h-full flex-col overflow-hidden rounded-xl border bg-card transition-colors',
                  isSelected
                    ? 'border-primary ring-1 ring-primary/30'
                    : 'border-border/80 hover:border-foreground/20'
                )}
              >
                <div className="relative aspect-[16/9] overflow-hidden bg-muted">
                  {item.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.coverUrl}
                      alt={item.coverAlt || item.name}
                      loading="lazy"
                      style={item.coverPosition ? { objectPosition: item.coverPosition } : undefined}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/15 via-primary/5 to-transparent">
                      <Icon
                        className="size-12 text-primary/45"
                        strokeWidth={1.35}
                        aria-hidden="true"
                      />
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
                    <span className="flex size-8 items-center justify-center rounded-lg bg-background/90 text-primary shadow-xs ring-1 ring-border/60 backdrop-blur-sm">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <Badge
                      variant={item.category === 'Wajib' ? 'default' : 'secondary'}
                      className="shadow-xs backdrop-blur-sm"
                    >
                      {item.category}
                    </Badge>
                  </div>
                </div>

                <div className="flex flex-1 flex-col gap-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-semibold leading-snug text-foreground">
                      {item.name}
                    </h3>
                    <StatusBadge
                      status={
                        item.summary.rate === null
                          ? 'Belum ada sesi'
                          : `${item.summary.rate}% Hadir`
                      }
                      variant={rateBadgeVariant(item.summary.rate)}
                      size="sm"
                      className="shrink-0"
                    />
                  </div>

                  <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>

                  <dl className="space-y-1.5 text-xs text-muted-foreground">
                    <div className="flex items-start gap-2">
                      <Clock className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                      <span>{item.scheduleText}</span>
                    </div>
                    {item.location && (
                      <div className="flex items-start gap-2">
                        <MapPin
                          className="mt-0.5 size-3.5 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                        <span>{item.location}</span>
                      </div>
                    )}
                    {item.coachName && (
                      <div className="flex items-start gap-2">
                        <UserCheck
                          className="mt-0.5 size-3.5 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                        <span>Pembina: {item.coachName}</span>
                      </div>
                    )}
                    {item.joinedAt && (
                      <div className="flex items-start gap-2">
                        <CalendarDays
                          className="mt-0.5 size-3.5 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                        <span>Bergabung: {formatDate(item.joinedAt)}</span>
                      </div>
                    )}
                  </dl>

                  <div className="mt-auto space-y-3 border-t border-border/60 pt-3">
                    <div className="grid grid-cols-4 gap-1.5 text-center font-mono text-[11px]">
                      <div className="rounded-md bg-emerald-50 px-1.5 py-1 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                        <div className="font-semibold">{item.summary.present}</div>
                        <div className="text-[10px] opacity-80">Hadir</div>
                      </div>
                      <div className="rounded-md bg-blue-50 px-1.5 py-1 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400">
                        <div className="font-semibold">{item.summary.excused}</div>
                        <div className="text-[10px] opacity-80">Izin</div>
                      </div>
                      <div className="rounded-md bg-amber-50 px-1.5 py-1 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400">
                        <div className="font-semibold">{item.summary.sick}</div>
                        <div className="text-[10px] opacity-80">Sakit</div>
                      </div>
                      <div className="rounded-md bg-rose-50 px-1.5 py-1 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400">
                        <div className="font-semibold">{item.summary.absent}</div>
                        <div className="text-[10px] opacity-80">Alpa</div>
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant={isSelected ? 'default' : 'outline'}
                      size="sm"
                      className="w-full"
                      onClick={() =>
                        isSelected
                          ? setSelectedExId(ALL_FILTER)
                          : handleSelectFromCard(item.extracurricularId)
                      }
                    >
                      {isSelected ? 'Menampilkan Absensi Ini' : 'Lihat Riwayat Absensi'}
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </SectionCard>

      <div ref={monitoringRef} className="scroll-mt-4">
        <SectionCard
          title="Monitoring Riwayat Absensi"
          description={`Rekap kehadiran ekstrakurikuler ${subjectLabel} pada Tahun Ajaran ${academicYearName}.`}
          action={
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <Select
                value={selectedExId}
                onValueChange={(value) => {
                  setSelectedExId(value);
                  pagination.resetPage();
                }}
              >
                <SelectTrigger className="w-full sm:w-[220px]" aria-label="Filter ekstrakurikuler">
                  <SelectValue placeholder="Semua Ekstrakurikuler" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_FILTER}>Semua Ekstrakurikuler</SelectItem>
                  {items.map((item) => (
                    <SelectItem key={item.extracurricularId} value={item.extracurricularId}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={selectedMonth}
                onValueChange={(value) => {
                  setSelectedMonth(value);
                  pagination.resetPage();
                }}
              >
                <SelectTrigger className="w-full sm:w-[190px]" aria-label="Filter bulan">
                  <SelectValue placeholder="Semua Bulan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_FILTER}>Semua Bulan</SelectItem>
                  {monthOptions.map((m) => (
                    <SelectItem key={m} value={m}>
                      {formatMonth(m)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              title="Tingkat Kehadiran"
              value={filteredSummary.rate === null ? '-' : `${filteredSummary.rate}%`}
              description={`${filteredSummary.present} dari ${filteredSummary.total} pertemuan`}
              icon={<CalendarCheck className="size-4" />}
              isMono
            />
            <StatCard
              title="Hadir"
              value={filteredSummary.present}
              description="Pertemuan diikuti"
              icon={<CheckCircle2 className="size-4 text-emerald-600" />}
              isMono
            />
            <StatCard
              title="Izin & Sakit"
              value={`${filteredSummary.excused} / ${filteredSummary.sick}`}
              description={`${filteredSummary.excused} izin · ${filteredSummary.sick} sakit`}
              icon={<Clock className="size-4 text-amber-600" />}
              isMono
            />
            <StatCard
              title="Alpa"
              value={filteredSummary.absent}
              description="Tanpa keterangan"
              icon={<XCircle className="size-4 text-rose-600" />}
              isMono
            />
          </div>

          <ZebraDataTable<StudentExtracurricularAttendanceItem>
            data={pagination.paginatedItems}
            keyExtractor={(row) => row.id}
            emptyText="Belum ada catatan absensi ekstrakurikuler untuk filter yang dipilih."
            columns={[
              {
                header: 'Tanggal',
                isMono: true,
                cell: (row) => formatDate(row.attendanceDate),
              },
              {
                header: 'Ekstrakurikuler',
                cell: (row) => <span className="font-medium">{row.extracurricularName}</span>,
              },
              {
                header: 'Status',
                cell: (row) => {
                  const meta = STATUS_META[row.status] ?? { label: row.status, variant: 'neutral' as const };
                  return <StatusBadge status={meta.label} variant={meta.variant} size="sm" dot />;
                },
              },
              {
                header: 'Catatan Pembina',
                cell: (row) => (
                  <span className="text-muted-foreground">{row.notes || '-'}</span>
                ),
              },
            ]}
          />

          {filteredAttendances.length > 0 && (
            <DataTablePagination
              {...pagination.paginationProps}
              itemLabel="riwayat absensi"
            />
          )}
        </SectionCard>
      </div>
    </div>
  );
}
