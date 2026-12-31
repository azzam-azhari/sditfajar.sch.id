import Link from 'next/link';
import { CalendarDays, ClipboardCheck, Clock, MapPin, Users } from 'lucide-react';
import { getCoachExtracurricularDashboard } from '@/lib/data/extracurricular-portal';
import { formatDate, formatMonth } from '@/lib/date';
import { SectionCard } from '@/components/lms/section-card';
import { StatusBadge, type StatusBadgeVariant } from '@/components/common/status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

function rateVariant(rate: number | null): StatusBadgeVariant {
  if (rate === null) return 'neutral';
  if (rate >= 80) return 'success';
  if (rate >= 60) return 'warning';
  return 'destructive';
}

/** Panel pembina ekstrakurikuler pada dashboard guru; tidak dirender bila bukan pembina. */
export async function ExtracurricularCoachPanel({ teacherId }: { teacherId: string }) {
  const { academicYearName, month, items } = await getCoachExtracurricularDashboard(teacherId);
  if (items.length === 0) return null;

  return (
    <SectionCard
      title="Ekstrakurikuler Binaan"
      description={`${items.length} ekstrakurikuler aktif · bulan ${formatMonth(month)}${academicYearName ? ` · Tahun Ajaran ${academicYearName}` : ''}`}
      action={
        <Button asChild variant="ghost" size="sm" className="h-7 text-xs">
          <Link href="/dashboard/ekstrakurikuler/kehadiran">Buka kehadiran</Link>
        </Button>
      }
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex flex-col gap-3 rounded-xl border border-border/80 bg-muted/20 p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-foreground">{item.name}</h3>
                  <Badge variant="outline" className="text-[11px]">
                    {item.category}
                  </Badge>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-3.5 text-primary" aria-hidden="true" />
                    {item.scheduleText}
                  </span>
                  {item.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3.5 text-primary" aria-hidden="true" />
                      {item.location}
                    </span>
                  )}
                </div>
              </div>
              <StatusBadge
                status={
                  item.monthSummary.rate === null
                    ? 'Belum ada sesi'
                    : `${item.monthSummary.rate}% Hadir`
                }
                variant={rateVariant(item.monthSummary.rate)}
                size="sm"
                className="shrink-0"
              />
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-lg border border-border/60 bg-background p-2.5 text-center">
              <div>
                <div className="inline-flex items-center gap-1 font-mono text-sm font-semibold text-foreground">
                  <Users className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  {item.memberCount}
                </div>
                <div className="text-[10px] text-muted-foreground">Peserta Aktif</div>
              </div>
              <div>
                <div className="font-mono text-sm font-semibold text-foreground">
                  {item.monthSessions}
                </div>
                <div className="text-[10px] text-muted-foreground">Sesi Bulan Ini</div>
              </div>
              <div>
                <div className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-foreground">
                  <CalendarDays className="size-3 text-muted-foreground" aria-hidden="true" />
                  {item.latestDate ? formatDate(item.latestDate) : '-'}
                </div>
                <div className="text-[10px] text-muted-foreground">Absen Terakhir</div>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5 text-center font-mono text-[11px]">
              <div className="rounded-md bg-emerald-50 px-1.5 py-1 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                H: {item.monthSummary.present}
              </div>
              <div className="rounded-md bg-blue-50 px-1.5 py-1 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400">
                I: {item.monthSummary.excused}
              </div>
              <div className="rounded-md bg-amber-50 px-1.5 py-1 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400">
                S: {item.monthSummary.sick}
              </div>
              <div className="rounded-md bg-rose-50 px-1.5 py-1 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400">
                A: {item.monthSummary.absent}
              </div>
            </div>

            <div className="mt-auto flex flex-wrap gap-2 pt-1">
              <Button asChild size="sm" className="flex-1">
                <Link href={`/dashboard/ekstrakurikuler/kehadiran?ekskul=${item.id}`}>
                  <ClipboardCheck className="mr-1.5 size-3.5" aria-hidden="true" />
                  Catat Kehadiran
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm" className="flex-1">
                <Link href={`/dashboard/ekstrakurikuler/kehadiran?ekskul=${item.id}&tab=rekap`}>
                  Rekap Bulanan
                </Link>
              </Button>
            </div>
          </div>
        ))}
      </div>
    </SectionCard>
  );
}
