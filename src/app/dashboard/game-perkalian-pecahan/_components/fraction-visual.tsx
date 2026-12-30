'use client';

import {
  formatFraction,
  type FractionValue,
} from '@/lib/games/mul-div-fraction-grade3';
import { cn } from '@/lib/utils';

interface FractionPizzaSvgProps {
  numerator: number;
  denominator: number;
  compact?: boolean;
  fullscreen?: boolean;
}

function polarPoint(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

export function FractionPizzaSvg({
  numerator,
  denominator,
  compact = false,
  fullscreen = false,
}: FractionPizzaSvgProps) {
  const size = 140;
  const cx = size / 2;
  const cy = size / 2;
  const outerR = 62;
  const sliceR = 54;
  const angleStep = 360 / denominator;

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className={cn(
        'h-auto select-none drop-shadow-xs',
        compact
          ? fullscreen
            ? 'w-24 sm:w-32 lg:w-44 xl:w-52 2xl:w-60'
            : 'w-24 sm:w-28'
          : fullscreen
            ? 'w-36 sm:w-48 lg:w-56 xl:w-68 2xl:w-76'
            : 'w-36 sm:w-44'
      )}
      role="img"
      aria-label={`Pizza terbagi ${denominator} bagian dengan ${numerator} bagian diwarnai`}
    >
      {/* Kulit pizza */}
      <circle cx={cx} cy={cy} r={outerR} fill="#D97706" />
      <circle cx={cx} cy={cy} r={sliceR + 2} fill="#FEF3C7" />

      {/* Juring potongan */}
      {Array.from({ length: denominator }, (_, idx) => {
        const startAngle = idx * angleStep;
        const endAngle = (idx + 1) * angleStep;
        const start = polarPoint(cx, cy, sliceR, startAngle);
        const end = polarPoint(cx, cy, sliceR, endAngle);
        const largeArc = angleStep > 180 ? 1 : 0;
        const isShaded = idx < numerator;
        const d = `M ${cx} ${cy} L ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${sliceR} ${sliceR} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)} Z`;

        const mid = polarPoint(cx, cy, sliceR * 0.62, startAngle + angleStep / 2);

        return (
          <g key={idx}>
            <path
              d={d}
              fill={isShaded ? '#FB923C' : '#FFFBEB'}
              stroke="#92400E"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {isShaded && (
              <circle cx={mid.x} cy={mid.y} r="4.8" fill="#E11D48" opacity="0.82" />
            )}
          </g>
        );
      })}
      <circle cx={cx} cy={cy} r="3.5" fill="#92400E" />
    </svg>
  );
}

interface FractionBarSvgProps {
  denominator: number;
  shadedCount: number;
  secondShadedCount?: number;
  compact?: boolean;
  fullscreen?: boolean;
  label?: string;
}

export function FractionBarSvg({
  denominator,
  shadedCount,
  secondShadedCount = 0,
  compact = false,
  fullscreen = false,
  label,
}: FractionBarSvgProps) {
  return (
    <div
      className={cn(
        'flex w-full flex-col items-center gap-1',
        fullscreen
          ? compact
            ? 'max-w-[340px] lg:max-w-[440px] xl:max-w-[520px]'
            : 'max-w-[340px] lg:max-w-[560px] xl:max-w-[680px]'
          : 'max-w-[340px]'
      )}
    >
      {label && (
        <span className="text-[11px] font-bold text-muted-foreground tabular-nums">{label}</span>
      )}
      <div
        className={cn(
          'flex w-full overflow-hidden rounded-xl border-2 border-slate-400 bg-white shadow-xs dark:border-slate-600 dark:bg-slate-900',
          compact
            ? fullscreen
              ? 'h-9 sm:h-11 lg:h-14 xl:h-16'
              : 'h-9 sm:h-10'
            : fullscreen
              ? 'h-12 sm:h-16 lg:h-20 xl:h-24'
              : 'h-12 sm:h-14'
        )}
        role="img"
        aria-label={`Batang pecahan ${denominator} bagian`}
      >
        {Array.from({ length: denominator }, (_, idx) => {
          const isFirst = idx < shadedCount;
          const isSecond = !isFirst && idx < shadedCount + secondShadedCount;
          return (
            <div
              key={idx}
              className={cn(
                'flex flex-1 items-center justify-center border-r-2 border-slate-400/80 last:border-r-0 dark:border-slate-600',
                isFirst && 'bg-sky-400/90 dark:bg-sky-500/85',
                isSecond && 'bg-orange-400/90 dark:bg-orange-500/85',
                !isFirst && !isSecond && 'bg-slate-50 dark:bg-slate-800/70'
              )}
            />
          );
        })}
      </div>
    </div>
  );
}

interface FractionGridSvgProps {
  numerator: number;
  denominator: number;
  compact?: boolean;
  fullscreen?: boolean;
}

export function FractionGridSvg({
  numerator,
  denominator,
  compact = false,
  fullscreen = false,
}: FractionGridSvgProps) {
  const cols = denominator === 4 ? 2 : denominator === 6 ? 3 : 4;
  const rows = 2;

  return (
    <div
      className={cn(
        'grid overflow-hidden rounded-2xl border-2 border-rose-400 bg-white p-1.5 shadow-xs dark:border-rose-600 dark:bg-slate-900',
        compact ? 'gap-1' : 'gap-1.5',
        fullscreen && 'p-2 lg:gap-2'
      )}
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      role="img"
      aria-label={`Loyang ${rows} kali ${cols} dengan ${numerator} kotak diwarnai`}
    >
      {Array.from({ length: rows * cols }, (_, idx) => {
        const isShaded = idx < numerator;
        return (
          <div
            key={idx}
            className={cn(
              'rounded-lg border transition-colors',
              compact
                ? fullscreen
                  ? 'size-8 sm:size-10 lg:size-13 xl:size-16'
                  : 'size-8 sm:size-9'
                : fullscreen
                  ? 'size-12 sm:size-16 lg:size-20 xl:size-24'
                  : 'size-12 sm:size-14',
              isShaded
                ? 'border-rose-500 bg-rose-400/90 dark:border-rose-400 dark:bg-rose-500/80'
                : 'border-slate-300 bg-slate-100/80 dark:border-slate-700 dark:bg-slate-800/60'
            )}
          />
        );
      })}
    </div>
  );
}

interface FractionExtremaVisualProps {
  items: FractionValue[];
  showVisualAid: boolean;
  compact?: boolean;
  fullscreen?: boolean;
}

const COMPARE_BAR_COLORS = [
  'bg-sky-400 dark:bg-sky-500',
  'bg-amber-400 dark:bg-amber-500',
  'bg-violet-400 dark:bg-violet-500',
  'bg-teal-400 dark:bg-teal-500',
] as const;

export function FractionExtremaVisual({
  items,
  showVisualAid,
  compact = false,
  fullscreen = false,
}: FractionExtremaVisualProps) {
  if (!showVisualAid) {
    return (
      <div className={cn('flex flex-wrap items-center justify-center gap-2', fullscreen && 'xl:gap-4')}>
        {items.map((frac, idx) => (
          <span
            key={`${frac.numerator}/${frac.denominator}-${idx}`}
            className={cn(
              'inline-flex items-center justify-center rounded-xl border-2 border-violet-200 bg-violet-50 font-black text-violet-900 tabular-nums dark:border-violet-800 dark:bg-violet-950/50 dark:text-violet-100',
              compact ? 'px-2.5 py-1 text-sm' : 'px-4 py-2 text-lg sm:text-xl',
              fullscreen && (!compact ? 'lg:px-6 lg:py-3 lg:text-2xl xl:text-3xl' : 'lg:px-4 lg:py-2 lg:text-lg xl:text-xl')
            )}
          >
            {formatFraction(frac.numerator, frac.denominator)}
          </span>
        ))}
      </div>
    );
  }

  return (
    <div
      className={cn(
        'w-full space-y-1.5',
        compact ? 'space-y-1' : '',
        fullscreen
          ? compact
            ? 'max-w-md lg:max-w-lg lg:space-y-2'
            : 'max-w-md lg:max-w-xl xl:max-w-2xl xl:space-y-2.5'
          : 'max-w-md'
      )}
    >
      {items.map((frac, idx) => {
        const label = formatFraction(frac.numerator, frac.denominator);
        return (
          <div key={`${label}-${idx}`} className="flex items-center gap-2">
            <span
              className={cn(
                'shrink-0 text-right font-black text-foreground tabular-nums',
                compact ? 'w-10 text-xs' : 'w-10 text-sm sm:text-base',
                fullscreen && (!compact ? 'lg:w-14 lg:text-lg xl:text-xl' : 'lg:w-12 lg:text-sm xl:text-base')
              )}
            >
              {label}
            </span>
            <div
              className={cn(
                'flex flex-1 overflow-hidden rounded-lg border border-slate-400/80 bg-slate-100/80 dark:border-slate-600 dark:bg-slate-800/70',
                compact
                  ? fullscreen
                    ? 'h-5 sm:h-6 lg:h-8 xl:h-9'
                    : 'h-5 sm:h-6'
                  : fullscreen
                    ? 'h-7 sm:h-9 lg:h-11 xl:h-12'
                    : 'h-7 sm:h-8'
              )}
            >
              {Array.from({ length: frac.denominator }, (_, segIdx) => (
                <div
                  key={segIdx}
                  className={cn(
                    'flex-1 border-r border-slate-400/60 last:border-r-0 dark:border-slate-600/80',
                    segIdx < frac.numerator && COMPARE_BAR_COLORS[idx % COMPARE_BAR_COLORS.length]
                  )}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
