'use client';

import { formatFraction } from '@/lib/games/fraction-kpk-grade5';
import { cn } from '@/lib/utils';

interface FractionBarRowProps {
  label: string;
  denominator: number;
  shadedCount: number;
  subdivideTo?: number;
  accent: 'sky' | 'orange' | 'emerald';
  compact?: boolean;
  fullscreen?: boolean;
}

const ACCENT_BG = {
  sky: 'bg-sky-400/90 dark:bg-sky-500/85',
  orange: 'bg-orange-400/90 dark:bg-orange-500/85',
  emerald: 'bg-emerald-400/90 dark:bg-emerald-500/85',
} as const;

function FractionBarRow({
  label,
  denominator,
  shadedCount,
  subdivideTo,
  accent,
  compact = false,
  fullscreen = false,
}: FractionBarRowProps) {
  const showSubdivisions = subdivideTo !== undefined && subdivideTo > denominator;
  const totalSlices = showSubdivisions ? subdivideTo : denominator;
  const ratio = showSubdivisions ? subdivideTo / denominator : 1;
  const effectiveShaded = shadedCount * ratio;

  return (
    <div className="flex w-full items-center gap-2 sm:gap-3">
      <span
        className={cn(
          'shrink-0 text-right font-black text-foreground tabular-nums',
          compact ? 'w-10 text-xs sm:text-sm' : 'w-12 text-sm sm:text-base',
          fullscreen && (!compact ? 'xl:w-16 xl:text-2xl' : 'lg:w-12 lg:text-base xl:text-lg')
        )}
      >
        {label}
      </span>
      <div
        className={cn(
          'relative flex flex-1 overflow-hidden rounded-xl border-2 border-slate-400 bg-white shadow-xs dark:border-slate-600 dark:bg-slate-900',
          compact
            ? fullscreen
              ? 'h-8 sm:h-10 lg:h-12 xl:h-14'
              : 'h-8 sm:h-9'
            : fullscreen
              ? 'h-11 sm:h-14 lg:h-18 xl:h-20'
              : 'h-11 sm:h-12'
        )}
      >
        {Array.from({ length: totalSlices }, (_, idx) => {
          const isShaded = idx < effectiveShaded;
          const isOriginalBoundary = (idx + 1) % ratio === 0;
          return (
            <div
              key={idx}
              className={cn(
                'flex-1 border-r last:border-r-0',
                isOriginalBoundary
                  ? 'border-r-2 border-slate-500 dark:border-slate-400'
                  : 'border-dashed border-slate-400/75 dark:border-slate-500/75',
                isShaded ? ACCENT_BG[accent] : 'bg-slate-50 dark:bg-slate-800/70'
              )}
            />
          );
        })}
      </div>
    </div>
  );
}

interface FractionEquivVisualProps {
  baseNum: number;
  baseDen: number;
  targetNum: number;
  targetDen: number;
  missingPart?: 'numerator' | 'denominator';
  mode: 'equiv' | 'simplify';
  showVisualAid: boolean;
  compact?: boolean;
  fullscreen?: boolean;
}

export function FractionEquivVisual({
  baseNum,
  baseDen,
  targetNum,
  targetDen,
  missingPart,
  mode,
  showVisualAid,
  compact = false,
  fullscreen = false,
}: FractionEquivVisualProps) {
  const leftLabel = formatFraction(baseNum, baseDen);
  const rightLabel =
    mode === 'simplify'
      ? '?'
      : missingPart === 'numerator'
        ? `?/${targetDen}`
        : `${targetNum}/?`;

  return (
    <div
      className={cn(
        'flex w-full flex-col items-center gap-2.5',
        fullscreen
          ? compact
            ? 'max-w-md lg:max-w-lg xl:max-w-xl'
            : 'max-w-md lg:max-w-xl xl:max-w-2xl xl:gap-4'
          : 'max-w-md'
      )}
    >
      <div
        className={cn(
          'flex items-center gap-2.5 font-black tabular-nums sm:gap-3',
          compact ? 'text-lg sm:text-xl' : 'text-2xl sm:text-4xl',
          fullscreen && (!compact ? 'xl:text-5xl 2xl:text-6xl' : 'lg:text-2xl xl:text-3xl')
        )}
      >
        <span className="rounded-xl border-2 border-sky-300 bg-sky-100 px-3 py-1 text-sky-900 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-100">
          {leftLabel}
        </span>
        <span className="text-muted-foreground">=</span>
        <span className="rounded-xl border-2 border-dashed border-amber-400 bg-amber-50 px-3 py-1 text-amber-800 dark:border-amber-600 dark:bg-amber-950/50 dark:text-amber-200">
          {rightLabel}
        </span>
      </div>

      {showVisualAid && (
        <div className={cn('w-full space-y-2', fullscreen && !compact && 'xl:space-y-3')}>
          <FractionBarRow
            label={leftLabel}
            denominator={baseDen}
            shadedCount={baseNum}
            accent="sky"
            compact={compact}
            fullscreen={fullscreen}
          />
          {mode === 'equiv' && (
            <FractionBarRow
              label={rightLabel}
              denominator={targetDen}
              shadedCount={missingPart === 'numerator' ? 0 : targetNum}
              accent="emerald"
              compact={compact}
              fullscreen={fullscreen}
            />
          )}
        </div>
      )}
    </div>
  );
}

interface FractionDiffOpVisualProps {
  operator: '+' | '-';
  leftNum: number;
  leftDen: number;
  rightNum: number;
  rightDen: number;
  commonDen: number;
  leftScaled: number;
  rightScaled: number;
  showVisualAid: boolean;
  compact?: boolean;
  fullscreen?: boolean;
}

export function FractionDiffOpVisual({
  operator,
  leftNum,
  leftDen,
  rightNum,
  rightDen,
  commonDen,
  leftScaled,
  rightScaled,
  showVisualAid,
  compact = false,
  fullscreen = false,
}: FractionDiffOpVisualProps) {
  const leftStr = formatFraction(leftNum, leftDen);
  const rightStr = formatFraction(rightNum, rightDen);
  const opLabel = operator === '+' ? '+' : '−';

  return (
    <div
      className={cn(
        'flex w-full flex-col items-center gap-2.5',
        fullscreen
          ? compact
            ? 'max-w-md lg:max-w-lg xl:max-w-xl'
            : 'max-w-md lg:max-w-xl xl:max-w-2xl xl:gap-4'
          : 'max-w-md'
      )}
    >
      <div
        className={cn(
          'flex items-center gap-2 font-black tabular-nums sm:gap-3',
          compact ? 'text-lg sm:text-xl' : 'text-2xl sm:text-3xl',
          fullscreen && (!compact ? 'xl:text-5xl' : 'lg:text-2xl xl:text-3xl')
        )}
      >
        <span className="rounded-xl border border-sky-300 bg-sky-100 px-2.5 py-0.5 text-sky-800 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-200">
          {leftStr}
        </span>
        <span className="text-muted-foreground">{opLabel}</span>
        <span className="rounded-xl border border-orange-300 bg-orange-100 px-2.5 py-0.5 text-orange-800 dark:border-orange-700 dark:bg-orange-950/60 dark:text-orange-200">
          {rightStr}
        </span>
        <span className="text-muted-foreground">= ?</span>
      </div>

      {showVisualAid && (
        <div className={cn('w-full space-y-2', fullscreen && !compact && 'xl:space-y-3')}>
          <FractionBarRow
            label={`${leftScaled}/${commonDen}`}
            denominator={leftDen}
            shadedCount={leftNum}
            subdivideTo={commonDen}
            accent="sky"
            compact={compact}
            fullscreen={fullscreen}
          />
          <FractionBarRow
            label={`${rightScaled}/${commonDen}`}
            denominator={rightDen}
            shadedCount={rightNum}
            subdivideTo={commonDen}
            accent="orange"
            compact={compact}
            fullscreen={fullscreen}
          />
        </div>
      )}
    </div>
  );
}
