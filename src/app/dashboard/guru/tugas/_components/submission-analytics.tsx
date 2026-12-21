'use client';

import * as React from 'react';
import { Bar, BarChart, XAxis, YAxis } from 'recharts';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import { cn } from '@/lib/utils';
import type { RosterRow } from './tugas-types';

const STATUS_CHART_CONFIG = {
  graded: {
    label: 'Dinilai',
    theme: { light: '#10b981', dark: '#34d399' },
  },
  submitted: {
    label: 'Terkumpul',
    theme: { light: '#3b82f6', dark: '#60a5fa' },
  },
  late: {
    label: 'Terlambat',
    theme: { light: '#f59e0b', dark: '#fbbf24' },
  },
  notSubmitted: {
    label: 'Belum',
    theme: { light: '#cbd5e1', dark: '#475569' },
  },
} satisfies ChartConfig;

const SCORE_CHART_CONFIG = {
  count: {
    label: 'Murid',
    theme: { light: '#2563eb', dark: '#60a5fa' },
  },
} satisfies ChartConfig;

export function SubmissionAnalytics({
  roster,
  maxScore,
}: {
  roster: RosterRow[];
  maxScore: number;
}) {
  const [expanded, setExpanded] = React.useState(true);
  const [mobileChart, setMobileChart] = React.useState<'status' | 'score'>('status');

  const stats = React.useMemo(() => {
    const total = roster.length;
    let graded = 0;
    let submittedOnly = 0;
    let late = 0;
    let notSubmitted = 0;
    const scores: number[] = [];

    for (const r of roster) {
      const st = r.submission?.status ?? 'not_submitted';
      if (st === 'graded') graded++;
      else if (st === 'submitted') submittedOnly++;
      else if (st === 'late') late++;
      else notSubmitted++;

      if (r.submission?.score !== null && r.submission?.score !== undefined) {
        scores.push(Number(r.submission.score));
      }
    }

    const submittedTotal = graded + submittedOnly + late;
    const avgScore =
      scores.length > 0
        ? scores.reduce((acc, v) => acc + v, 0) / scores.length
        : null;
    const safeMax = maxScore > 0 ? maxScore : 100;

    const buckets = [
      { range: '<60', count: 0 },
      { range: '60s', count: 0 },
      { range: '70s', count: 0 },
      { range: '80s', count: 0 },
      { range: '90+', count: 0 },
    ];
    for (const s of scores) {
      const pct = (s / safeMax) * 100;
      if (pct < 60) buckets[0].count++;
      else if (pct < 70) buckets[1].count++;
      else if (pct < 80) buckets[2].count++;
      else if (pct < 90) buckets[3].count++;
      else buckets[4].count++;
    }

    return {
      total,
      graded,
      submittedOnly,
      late,
      notSubmitted,
      submittedTotal,
      avgScore,
      scoredCount: scores.length,
      pctSubmitted: total > 0 ? Math.round((submittedTotal / total) * 100) : 0,
      statusData: [
        {
          name: 'Status',
          graded,
          submitted: submittedOnly,
          late,
          notSubmitted,
        },
      ],
      scoreData: buckets,
    };
  }, [roster, maxScore]);

  const formattedAvg =
    stats.avgScore === null
      ? '—'
      : Number.isInteger(stats.avgScore)
        ? String(stats.avgScore)
        : stats.avgScore.toFixed(1);

  return (
    <div
      className="rounded-lg border border-border/80 bg-muted/25 px-2.5 py-2"
      data-vaul-no-drag
    >
      {/* Baris KPI ringkas + tombol lipat */}
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
        <div className="grid flex-1 grid-cols-4 gap-1.5 min-w-[220px]">
          <MetricChip
            label="Terkumpul"
            value={`${stats.submittedTotal}/${stats.total}`}
            sub={`${stats.pctSubmitted}%`}
          />
          <MetricChip
            label="Dinilai"
            value={`${stats.graded}`}
            accent="emerald"
          />
          <MetricChip
            label="Terlambat"
            value={`${stats.late}`}
            accent={stats.late > 0 ? 'amber' : undefined}
          />
          <MetricChip
            label="Rata-rata"
            value={formattedAvg}
            sub={stats.scoredCount > 0 ? `/${maxScore}` : undefined}
          />
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md px-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          aria-expanded={expanded}
          aria-label={expanded ? 'Sembunyikan grafik ringkasan' : 'Tampilkan grafik ringkasan'}
        >
          <span className="hidden sm:inline">{expanded ? 'Sembunyikan' : 'Grafik'}</span>
          {expanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
        </button>
      </div>

      {expanded && stats.total > 0 && (
        <div className="mt-2 border-t border-border/60 pt-2">
          {/* Switch mini di mobile agar hemat tinggi vertikal */}
          <div className="mb-1.5 flex items-center justify-between gap-2 sm:hidden">
            <div className="inline-flex rounded-md bg-muted p-0.5 text-[10px]">
              <button
                type="button"
                onClick={() => setMobileChart('status')}
                className={cn(
                  'rounded px-2 py-0.5 font-medium transition-colors',
                  mobileChart === 'status'
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground'
                )}
              >
                Status
              </button>
              <button
                type="button"
                onClick={() => setMobileChart('score')}
                className={cn(
                  'rounded px-2 py-0.5 font-medium transition-colors',
                  mobileChart === 'score'
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground'
                )}
              >
                Sebaran Nilai
              </button>
            </div>
            <span className="text-[10px] text-muted-foreground">
              {mobileChart === 'status'
                ? `${stats.notSubmitted} belum`
                : `${stats.scoredCount} dinilai`}
            </span>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {/* Mini Chart 1: Proporsi Status */}
            <div className={cn('min-w-0', mobileChart !== 'status' && 'hidden sm:block')}>
              <div className="mb-1 hidden items-center justify-between text-[10px] text-muted-foreground sm:flex">
                <span className="font-medium text-foreground/80">Proporsi Status</span>
                <span>{stats.notSubmitted} belum mengumpulkan</span>
              </div>
              <ChartContainer
                config={STATUS_CHART_CONFIG}
                className="aspect-auto h-[26px] w-full"
                initialDimension={{ width: 280, height: 26 }}
              >
                <BarChart
                  accessibilityLayer
                  data={stats.statusData}
                  layout="vertical"
                  margin={{ top: 2, right: 0, bottom: 2, left: 0 }}
                  barSize={14}
                >
                  <XAxis type="number" hide domain={[0, stats.total]} />
                  <YAxis type="category" dataKey="name" hide />
                  <ChartTooltip
                    cursor={false}
                    content={<ChartTooltipContent hideLabel />}
                  />
                  <Bar
                    dataKey="graded"
                    stackId="status"
                    fill="var(--color-graded)"
                    radius={[3, 0, 0, 3]}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="submitted"
                    stackId="status"
                    fill="var(--color-submitted)"
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="late"
                    stackId="status"
                    fill="var(--color-late)"
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="notSubmitted"
                    stackId="status"
                    fill="var(--color-notSubmitted)"
                    radius={[0, 3, 3, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ChartContainer>
              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] text-muted-foreground">
                <LegendDot color="bg-emerald-500" label="Dinilai" count={stats.graded} />
                <LegendDot color="bg-blue-500" label="Terkumpul" count={stats.submittedOnly} />
                <LegendDot color="bg-amber-500" label="Terlambat" count={stats.late} />
                <LegendDot color="bg-slate-300 dark:bg-slate-600" label="Belum" count={stats.notSubmitted} />
              </div>
            </div>

            {/* Mini Chart 2: Sebaran Nilai */}
            <div className={cn('min-w-0', mobileChart !== 'score' && 'hidden sm:block')}>
              <div className="mb-1 hidden items-center justify-between text-[10px] text-muted-foreground sm:flex">
                <span className="font-medium text-foreground/80">Sebaran Nilai (%)</span>
                <span>{stats.scoredCount} murid dinilai</span>
              </div>
              {stats.scoredCount === 0 ? (
                <div className="flex h-[48px] items-center justify-center rounded-md border border-dashed border-border/80 text-[11px] text-muted-foreground">
                  Belum ada nilai yang disimpan.
                </div>
              ) : (
                <ChartContainer
                  config={SCORE_CHART_CONFIG}
                  className="aspect-auto h-[48px] w-full"
                  initialDimension={{ width: 280, height: 48 }}
                >
                  <BarChart
                    accessibilityLayer
                    data={stats.scoreData}
                    margin={{ top: 2, right: 2, bottom: 0, left: 2 }}
                  >
                    <XAxis
                      dataKey="range"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={2}
                      fontSize={10}
                    />
                    <YAxis hide allowDecimals={false} />
                    <ChartTooltip
                      cursor={{ fill: 'var(--color-muted)', opacity: 0.4 }}
                      content={<ChartTooltipContent indicator="line" />}
                    />
                    <Bar
                      dataKey="count"
                      fill="var(--color-count)"
                      radius={[3, 3, 0, 0]}
                      maxBarSize={24}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ChartContainer>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MetricChip({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: 'emerald' | 'amber';
}) {
  return (
    <div className="min-w-0 rounded-md bg-background/80 px-2 py-1 ring-1 ring-border/50">
      <div className="truncate text-[9px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className="flex items-baseline gap-0.5 leading-tight">
        <span
          className={cn(
            'font-mono text-xs font-semibold tabular-nums text-foreground',
            accent === 'emerald' && 'text-emerald-600 dark:text-emerald-400',
            accent === 'amber' && 'text-amber-600 dark:text-amber-400'
          )}
        >
          {value}
        </span>
        {sub && (
          <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
            {sub}
          </span>
        )}
      </div>
    </div>
  );
}

function LegendDot({
  color,
  label,
  count,
}: {
  color: string;
  label: string;
  count: number;
}) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      <span className={cn('size-2 rounded-[2px]', color)} aria-hidden="true" />
      <span>{label}</span>
      <span className="font-mono text-foreground/80 tabular-nums">{count}</span>
    </span>
  );
}
