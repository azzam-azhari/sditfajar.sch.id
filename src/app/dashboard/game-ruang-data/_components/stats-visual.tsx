'use client';

import { cn } from '@/lib/utils';

interface MeanBarChartSvgProps {
  labels: string[];
  values: number[];
  sum: number;
  unitLabel: string;
  showVisualAid: boolean;
  compact?: boolean;
  fullscreen?: boolean;
}

const BAR_COLORS = [
  'fill-sky-400 dark:fill-sky-500',
  'fill-amber-400 dark:fill-amber-500',
  'fill-emerald-400 dark:fill-emerald-500',
  'fill-violet-400 dark:fill-violet-500',
  'fill-rose-400 dark:fill-rose-500',
] as const;

export function MeanBarChartSvg({
  labels,
  values,
  sum,
  unitLabel,
  showVisualAid,
  compact = false,
  fullscreen = false,
}: MeanBarChartSvgProps) {
  const viewW = 340;
  const viewH = 165;
  const padL = 26;
  const padR = 16;
  const padT = 26;
  const padB = 28;
  const plotW = viewW - padL - padR;
  const plotH = viewH - padT - padB;
  const maxVal = Math.max(1, ...values);
  const slotW = plotW / Math.max(1, values.length);
  const barW = Math.min(44, slotW * 0.62);

  return (
    <div className="flex w-full flex-col items-center gap-1.5">
      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
        role="img"
        aria-label={`Diagram batang data ${values.join(', ')} ${unitLabel}`}
        className={cn(
          'w-full select-none',
          compact
            ? fullscreen
              ? 'max-w-[340px] h-28 min-[400px]:h-32 sm:h-36 lg:h-44 lg:max-w-[440px] xl:h-52 xl:max-w-[520px]'
              : 'max-w-[320px] h-28 sm:h-32'
            : fullscreen
              ? 'max-w-[360px] h-40 sm:h-48 sm:max-w-[460px] lg:h-56 lg:max-w-[560px] xl:h-64 xl:max-w-[660px]'
              : 'max-w-[360px] h-40 sm:h-44'
        )}
      >
        {/* Garis bantu horizontal */}
        {[0, 0.5, 1].map((t) => {
          const gy = padT + plotH * (1 - t);
          return (
            <line
              key={t}
              x1={padL}
              y1={gy}
              x2={viewW - padR}
              y2={gy}
              strokeWidth={t === 0 ? 2 : 1}
              strokeDasharray={t === 0 ? undefined : '4 4'}
              className={
                t === 0
                  ? 'stroke-slate-400 dark:stroke-slate-500'
                  : 'stroke-slate-200 dark:stroke-slate-700'
              }
            />
          );
        })}

        {values.map((val, idx) => {
          const bh = (val / maxVal) * (plotH - 6);
          const bx = padL + idx * slotW + (slotW - barW) / 2;
          const by = padT + plotH - bh;
          return (
            <g key={idx}>
              <rect
                x={bx}
                y={by}
                width={barW}
                height={Math.max(4, bh)}
                rx={6}
                className={BAR_COLORS[idx % BAR_COLORS.length]}
              />
              <text
                x={bx + barW / 2}
                y={by - 7}
                textAnchor="middle"
                fontSize={12.5}
                className="fill-slate-800 font-black tabular-nums dark:fill-slate-100"
              >
                {val}
              </text>
              <text
                x={bx + barW / 2}
                y={padT + plotH + 17}
                textAnchor="middle"
                fontSize={11}
                className="fill-muted-foreground font-bold"
              >
                {labels[idx]}
              </text>
            </g>
          );
        })}
      </svg>

      {showVisualAid && (
        <div
          className={cn(
            'inline-flex items-center gap-2 rounded-full border border-amber-300 bg-amber-50 px-3 py-0.5 font-extrabold text-amber-900 tabular-nums dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200',
            compact ? 'text-[10px] sm:text-xs' : 'text-xs sm:text-sm',
            fullscreen && (!compact ? 'xl:px-4 xl:py-1 xl:text-base' : 'lg:text-xs')
          )}
        >
          <span>Jumlah = {sum}</span>
          <span>·</span>
          <span>Banyak data = {values.length}</span>
        </div>
      )}
    </div>
  );
}

interface DataChipsVisualProps {
  kind: 'median' | 'mode';
  values: number[];
  sortedValues?: number[];
  showVisualAid: boolean;
  compact?: boolean;
  fullscreen?: boolean;
}

export function DataChipsVisual({
  kind,
  values,
  sortedValues,
  showVisualAid,
  compact = false,
  fullscreen = false,
}: DataChipsVisualProps) {
  const midIdx = sortedValues ? Math.floor(sortedValues.length / 2) : -1;

  // Hitung frekuensi untuk Modus (urut berdasarkan nilai agar tidak membocorkan pemenang)
  const freqEntries =
    kind === 'mode'
      ? Array.from(
          values.reduce((acc, v) => {
            acc.set(v, (acc.get(v) ?? 0) + 1);
            return acc;
          }, new Map<number, number>())
        ).sort((a, b) => a[0] - b[0])
      : [];

  return (
    <div
      className={cn(
        'flex w-full flex-col items-center gap-2.5',
        fullscreen && (!compact ? 'xl:gap-4' : 'lg:gap-3')
      )}
    >
      {/* Baris data acak */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
        {values.map((v, idx) => (
          <span
            key={`raw-${idx}`}
            className={cn(
              'inline-flex items-center justify-center rounded-xl border-2 border-rose-300 bg-rose-50 font-black text-rose-900 tabular-nums shadow-xs dark:border-rose-700 dark:bg-rose-950/50 dark:text-rose-100',
              compact
                ? fullscreen
                  ? 'size-9 text-sm sm:size-10 sm:text-base lg:size-12 lg:text-xl xl:size-14 xl:text-2xl'
                  : 'size-9 text-sm sm:size-10 sm:text-base'
                : fullscreen
                  ? 'size-11 text-lg sm:size-13 sm:text-2xl lg:size-15 xl:size-18 xl:text-3xl'
                  : 'size-11 text-lg sm:size-12 sm:text-xl'
            )}
          >
            {v}
          </span>
        ))}
      </div>

      {/* Alat bantu Median: data terurut dengan sorotan posisi tengah */}
      {showVisualAid && kind === 'median' && sortedValues && (
        <div className="flex flex-col items-center gap-1">
          <span
            className={cn(
              'text-[10px] font-bold uppercase tracking-wide text-muted-foreground sm:text-xs',
              fullscreen && !compact && 'xl:text-sm'
            )}
          >
            Urut kecil → besar (posisi tengah disorot)
          </span>
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {sortedValues.map((v, idx) => {
              const isMid = idx === midIdx;
              return (
                <span
                  key={`sort-${idx}`}
                  className={cn(
                    'inline-flex items-center justify-center rounded-lg border-2 font-black tabular-nums',
                    compact
                      ? fullscreen
                        ? 'size-7 text-xs lg:size-9 lg:text-sm xl:size-10 xl:text-base'
                        : 'size-7 text-xs'
                      : fullscreen
                        ? 'size-9 text-sm sm:size-11 sm:text-base xl:size-13 xl:text-xl'
                        : 'size-8 text-sm sm:size-9',
                    isMid
                      ? 'border-emerald-500 bg-emerald-500 text-white shadow-sm ring-2 ring-emerald-300/70'
                      : 'border-slate-300 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  )}
                >
                  {isMid ? '?' : v}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Alat bantu Modus: daftar frekuensi per angka */}
      {showVisualAid && kind === 'mode' && (
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {freqEntries.map(([val, count]) => (
            <span
              key={`freq-${val}`}
              className={cn(
                'rounded-full border border-slate-300 bg-white px-2.5 py-0.5 font-extrabold text-slate-700 tabular-nums dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200',
                compact ? 'text-[10px] sm:text-xs' : 'text-xs sm:text-sm',
                fullscreen && (!compact ? 'xl:px-3.5 xl:py-1 xl:text-base' : 'lg:text-xs')
              )}
            >
              {val}: {count}×
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
