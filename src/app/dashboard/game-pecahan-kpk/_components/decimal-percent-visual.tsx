'use client';

import {
  formatDecimalHundredths,
  formatFraction,
  formatRupiah,
} from '@/lib/games/fraction-kpk-grade5';
import { cn } from '@/lib/utils';

interface DecimalGridSvgProps {
  shadedCount: number;
  gridSize: 10 | 100;
  accent?: 'rose' | 'violet';
  compact?: boolean;
  fullscreen?: boolean;
}

export function DecimalGridSvg({
  shadedCount,
  gridSize,
  accent = 'rose',
  compact = false,
  fullscreen = false,
}: DecimalGridSvgProps) {
  if (gridSize === 10) {
    const shadedTenths = Math.round(shadedCount / 10);
    return (
      <div
        className={cn(
          'flex w-full overflow-hidden rounded-xl border-2 bg-white shadow-xs dark:bg-slate-900',
          accent === 'rose'
            ? 'border-rose-400 dark:border-rose-600'
            : 'border-violet-400 dark:border-violet-600',
          fullscreen
            ? compact
              ? 'max-w-[300px] h-10 lg:h-12 lg:max-w-[380px] xl:h-14 xl:max-w-[440px]'
              : 'max-w-[340px] h-12 sm:h-16 sm:max-w-[440px] lg:h-20 lg:max-w-[540px] xl:h-24 xl:max-w-[640px]'
            : compact
              ? 'max-w-[280px] h-9 sm:h-10'
              : 'max-w-[340px] h-12 sm:h-14'
        )}
        role="img"
        aria-label={`Pita 10 bagian dengan ${shadedTenths} bagian diwarnai`}
      >
        {Array.from({ length: 10 }, (_, idx) => (
          <div
            key={idx}
            className={cn(
              'flex-1 border-r border-slate-400/70 last:border-r-0 dark:border-slate-600',
              idx < shadedTenths
                ? accent === 'rose'
                  ? 'bg-rose-400/90 dark:bg-rose-500/85'
                  : 'bg-violet-400/90 dark:bg-violet-500/85'
                : 'bg-slate-50 dark:bg-slate-800/70'
            )}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      className={cn(
        'grid grid-cols-10 overflow-hidden rounded-xl border-2 bg-white p-1 shadow-xs dark:bg-slate-900',
        accent === 'rose'
          ? 'border-rose-400 dark:border-rose-600'
          : 'border-violet-400 dark:border-violet-600',
        compact
          ? fullscreen
            ? 'size-28 min-[400px]:size-32 sm:size-36 lg:size-44 xl:size-52 2xl:size-58 gap-0.5'
            : 'size-28 min-[400px]:size-32 gap-0.5'
          : fullscreen
            ? 'size-36 sm:size-46 lg:size-54 xl:size-64 2xl:size-72 gap-0.5 p-1.5'
            : 'size-36 sm:size-44 gap-0.5'
      )}
      role="img"
      aria-label={`Grid 100 kotak dengan ${shadedCount} kotak diwarnai`}
    >
      {Array.from({ length: 100 }, (_, idx) => (
        <div
          key={idx}
          className={cn(
            'rounded-[2px]',
            idx < shadedCount
              ? accent === 'rose'
                ? 'bg-rose-400 dark:bg-rose-500'
                : 'bg-violet-500 dark:bg-violet-400'
              : 'bg-slate-100 dark:bg-slate-800'
          )}
        />
      ))}
    </div>
  );
}

interface DecimalConvertVisualProps {
  numerator: number;
  denominator: number;
  hundredths: number;
  gridSize: 10 | 100;
  showVisualAid: boolean;
  compact?: boolean;
  fullscreen?: boolean;
}

export function DecimalConvertVisual({
  numerator,
  denominator,
  hundredths,
  gridSize,
  showVisualAid,
  compact = false,
  fullscreen = false,
}: DecimalConvertVisualProps) {
  return (
    <div
      className={cn(
        'flex w-full flex-col items-center gap-2.5',
        fullscreen && (!compact ? 'xl:gap-4' : 'lg:gap-3')
      )}
    >
      <div
        className={cn(
          'flex items-center gap-3 font-black tabular-nums',
          compact ? 'text-xl sm:text-2xl' : 'text-3xl sm:text-4xl',
          fullscreen && (!compact ? 'xl:text-5xl 2xl:text-6xl' : 'lg:text-3xl xl:text-4xl')
        )}
      >
        <span className="rounded-xl border-2 border-rose-300 bg-rose-100 px-3.5 py-1 text-rose-900 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-100">
          {formatFraction(numerator, denominator)}
        </span>
        <span className="text-muted-foreground">=</span>
        <span className="rounded-xl border-2 border-dashed border-amber-400 bg-amber-50 px-3.5 py-1 text-amber-800 dark:border-amber-600 dark:bg-amber-950/50 dark:text-amber-200">
          0,??
        </span>
      </div>

      {showVisualAid && (
        <DecimalGridSvg
          shadedCount={hundredths}
          gridSize={gridSize}
          accent="rose"
          compact={compact}
          fullscreen={fullscreen}
        />
      )}
    </div>
  );
}

interface DecimalColumnVisualProps {
  operator: '+' | '-';
  leftHundredths: number;
  rightHundredths: number;
  showVisualAid: boolean;
  compact?: boolean;
  fullscreen?: boolean;
}

function formatTwoDecimalFixed(hundredths: number): string {
  const whole = Math.floor(Math.abs(hundredths) / 100);
  const rem = Math.abs(hundredths) % 100;
  return `${whole},${String(rem).padStart(2, '0')}`;
}

export function DecimalColumnVisual({
  operator,
  leftHundredths,
  rightHundredths,
  showVisualAid,
  compact = false,
  fullscreen = false,
}: DecimalColumnVisualProps) {
  const leftStr = formatDecimalHundredths(leftHundredths);
  const rightStr = formatDecimalHundredths(rightHundredths);
  const opLabel = operator === '+' ? '+' : '−';

  return (
    <div
      className={cn(
        'flex w-full flex-col items-center gap-2.5',
        fullscreen && (!compact ? 'xl:gap-4' : 'lg:gap-3')
      )}
    >
      <div
        className={cn(
          'flex items-center gap-2 font-black tabular-nums sm:gap-3',
          compact ? 'text-xl sm:text-2xl' : 'text-3xl sm:text-4xl',
          fullscreen && (!compact ? 'xl:text-5xl 2xl:text-6xl' : 'lg:text-3xl xl:text-4xl')
        )}
      >
        <span className="text-foreground">{leftStr}</span>
        <span
          className={cn(
            'inline-flex items-center justify-center rounded-xl text-white',
            operator === '+' ? 'bg-emerald-500' : 'bg-amber-500',
            compact ? 'size-7 text-lg sm:size-8' : 'size-10 text-2xl',
            fullscreen && (!compact ? 'xl:size-14 xl:text-4xl' : 'lg:size-9 lg:text-xl')
          )}
        >
          {opLabel}
        </span>
        <span className="text-foreground">{rightStr}</span>
        <span className="text-muted-foreground">= ?</span>
      </div>

      {showVisualAid && (
        <div
          className={cn(
            'rounded-2xl border-2 border-dashed border-rose-300 bg-rose-50/70 font-mono font-black tracking-wider text-slate-800 tabular-nums dark:border-rose-700/70 dark:bg-rose-950/30 dark:text-slate-100',
            compact
              ? fullscreen
                ? 'px-4 py-2 text-base lg:px-6 lg:py-2.5 lg:text-xl xl:text-2xl'
                : 'px-4 py-2 text-base'
              : fullscreen
                ? 'px-6 py-3 text-xl sm:text-2xl xl:px-8 xl:py-4 xl:text-4xl'
                : 'px-5 py-2.5 text-xl sm:text-2xl'
          )}
        >
          <div className="flex flex-col items-end leading-tight">
            <span>{formatTwoDecimalFixed(leftHundredths)}</span>
            <div className="flex w-full items-center justify-between gap-4 border-b-2 border-slate-500 pb-1 dark:border-slate-400">
              <span className="text-rose-600 dark:text-rose-400">{opLabel}</span>
              <span>{formatTwoDecimalFixed(rightHundredths)}</span>
            </div>
            <span className="pt-1 text-amber-600 dark:text-amber-300">?,??</span>
          </div>
        </div>
      )}
    </div>
  );
}

interface PercentShopVisualProps {
  percent: number;
  baseValue: number;
  isMoney: boolean;
  itemName: string;
  itemEmoji: string;
  unitLabel: string;
  showVisualAid: boolean;
  compact?: boolean;
  fullscreen?: boolean;
}

export function PercentShopVisual({
  percent,
  baseValue,
  isMoney,
  itemName,
  itemEmoji,
  unitLabel,
  showVisualAid,
  compact = false,
  fullscreen = false,
}: PercentShopVisualProps) {
  const baseText = isMoney ? formatRupiah(baseValue) : `${baseValue} ${unitLabel}`;

  return (
    <div
      className={cn(
        'flex w-full flex-col items-center gap-2.5 rounded-2xl border-2 border-violet-300 bg-violet-50/75 shadow-xs dark:border-violet-700/70 dark:bg-violet-950/35',
        compact
          ? fullscreen
            ? 'max-w-md p-2.5 sm:p-3 lg:max-w-lg lg:p-4 xl:p-5'
            : 'max-w-sm p-2.5'
          : fullscreen
            ? 'max-w-md p-4 sm:p-5 lg:max-w-xl xl:max-w-2xl xl:gap-4 xl:p-6'
            : 'max-w-md p-4'
      )}
    >
      <div className="flex w-full items-center justify-center gap-3 sm:gap-5">
        <span
          aria-hidden="true"
          className={cn(
            compact ? 'text-3xl sm:text-4xl' : 'text-4xl sm:text-5xl',
            fullscreen && (!compact ? 'xl:text-6xl' : 'lg:text-4xl xl:text-5xl')
          )}
        >
          {itemEmoji}
        </span>
        <div className="min-w-0 text-left">
          <p
            className={cn(
              'truncate font-extrabold text-foreground',
              compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-base',
              fullscreen && (!compact ? 'xl:text-xl' : 'lg:text-base xl:text-lg')
            )}
          >
            {itemName}
          </p>
          <p
            className={cn(
              'font-black text-violet-900 tabular-nums dark:text-violet-100',
              compact ? 'text-base sm:text-lg' : 'text-xl sm:text-2xl',
              fullscreen && (!compact ? 'xl:text-3xl' : 'lg:text-xl xl:text-2xl')
            )}
          >
            {baseText}
          </p>
        </div>
        <span
          className={cn(
            'shrink-0 rounded-2xl bg-violet-600 font-black text-white tabular-nums shadow-xs',
            compact ? 'px-2.5 py-1 text-sm sm:text-base' : 'px-3.5 py-1.5 text-lg sm:text-xl',
            fullscreen && (!compact ? 'xl:px-5 xl:py-2 xl:text-3xl' : 'lg:px-3.5 lg:py-1.5 lg:text-xl')
          )}
        >
          {percent}%
        </span>
      </div>

      {showVisualAid && (
        <div className="w-full space-y-1">
          <div
            className={cn(
              'w-full overflow-hidden rounded-full bg-white p-0.5 shadow-inner dark:bg-slate-900',
              compact ? 'h-4 lg:h-5' : 'h-5 xl:h-7'
            )}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-all duration-300"
              style={{ width: `${percent}%` }}
            />
          </div>
          <div className="flex justify-between text-[10px] font-bold text-muted-foreground tabular-nums sm:text-xs">
            <span>0%</span>
            <span className="text-violet-700 dark:text-violet-300">{percent}% = ?</span>
            <span>100% ({baseText})</span>
          </div>
        </div>
      )}
    </div>
  );
}
