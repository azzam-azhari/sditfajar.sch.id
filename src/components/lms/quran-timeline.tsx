'use client';

import * as React from 'react';
import { BookOpenText, BookMarked, GraduationCap } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PredicateBadge, ScoreCell, type TimelineItem, type TimelineKind } from '@/components/lms/tahfidz-views';

const KINDS: Record<TimelineKind, { label: string; icon: React.ComponentType<{ className?: string }>; tone: string }> = {
  bacaan: { label: 'Bacaan', icon: BookOpenText, tone: 'bg-primary/10 text-primary' },
  tahsin: { label: 'Tahsin', icon: GraduationCap, tone: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' },
  hafalan: { label: 'Hafalan', icon: BookMarked, tone: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' },
};

const dayFormat = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const dayLabel = (date: string) => dayFormat.format(new Date(`${date}T00:00:00Z`));

/** Riwayat gabungan bacaan, tahsin, dan hafalan satu murid, dikelompokkan per tanggal. */
export function QuranTimeline({ items, emptyText = 'Belum ada catatan.' }: { items: TimelineItem[]; emptyText?: string }) {
  const [filter, setFilter] = React.useState<TimelineKind | 'semua'>('semua');
  const counts = React.useMemo(() => {
    const c: Record<TimelineKind, number> = { bacaan: 0, tahsin: 0, hafalan: 0 };
    for (const i of items) c[i.kind] += 1;
    return c;
  }, [items]);
  const visible = filter === 'semua' ? items : items.filter((i) => i.kind === filter);
  const groups = React.useMemo(() => {
    const map = new Map<string, TimelineItem[]>();
    for (const i of visible) map.set(i.date, [...(map.get(i.date) ?? []), i]);
    return [...map.entries()];
  }, [visible]);

  const chips: { value: TimelineKind | 'semua'; label: string; count: number }[] = [
    { value: 'semua', label: 'Semua', count: items.length },
    ...(Object.keys(KINDS) as TimelineKind[]).map((k) => ({ value: k, label: KINDS[k].label, count: counts[k] })),
  ];

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Saring jenis catatan" className="flex flex-wrap gap-2">
        {chips.map((c) => (
          <button
            key={c.value}
            type="button"
            aria-pressed={filter === c.value}
            onClick={() => setFilter(c.value)}
            className={cn(
              'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              filter === c.value ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground hover:bg-muted/60'
            )}
          >
            {c.label}
            <span className={cn('font-mono text-[11px]', filter === c.value ? 'opacity-80' : 'opacity-60')}>{c.count}</span>
          </button>
        ))}
      </div>

      {groups.length === 0 ? (
        <div className="rounded-lg border border-border bg-card px-4 py-10 text-center text-xs text-muted-foreground">{emptyText}</div>
      ) : (
        <ol className="space-y-5">
          {groups.map(([date, list]) => (
            <li key={date} className="space-y-2">
              <h3 className="text-xs font-semibold capitalize text-muted-foreground">{dayLabel(date)}</h3>
              <ul className="space-y-2">
                {list.map((item) => {
                  const kind = KINDS[item.kind];
                  const Icon = kind.icon;
                  return (
                    <li key={`${item.kind}-${item.id}`} className="flex gap-3 rounded-lg border border-border bg-card p-3 sm:p-4">
                      <span className={cn('mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full', kind.tone)} aria-hidden>
                        <Icon className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                          <div className="min-w-0">
                            <p className="text-[11px] font-medium text-muted-foreground">
                              {kind.label}
                              {item.amount && <span className="font-mono"> · {item.amount}</span>}
                            </p>
                            <p className="break-words text-sm font-semibold text-foreground">{item.title}</p>
                          </div>
                          <PredicateBadge value={item.predicate} />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          {(item.score_tajwid !== null || item.score_makhraj !== null || item.score_kelancaran !== null) && (
                            <ScoreCell record={item} />
                          )}
                          {item.teacher && <span>Penyimak: {item.teacher}</span>}
                        </div>
                        {item.notes && <p className="break-words text-xs text-foreground/80">“{item.notes}”</p>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
