'use client';

import type { RupiahDenomination } from '@/lib/games/clock-canteen-grade2';
import { cn } from '@/lib/utils';

interface RupiahPieceProps {
  denomination: RupiahDenomination;
  compact?: boolean;
  fullscreen?: boolean;
}

const NOTE_STYLES: Record<
  'note_1000' | 'note_2000' | 'note_5000' | 'note_10000',
  { outer: string; inner: string; text: string; badge: string }
> = {
  note_1000: {
    outer: 'border-lime-600 bg-gradient-to-br from-lime-100 via-yellow-50 to-lime-200 dark:border-lime-500 dark:from-lime-200 dark:via-yellow-100 dark:to-lime-300',
    inner: 'border-lime-600/35',
    text: 'text-lime-950',
    badge: 'bg-lime-700 text-white',
  },
  note_2000: {
    outer: 'border-slate-500 bg-gradient-to-br from-slate-100 via-zinc-50 to-slate-200 dark:border-slate-400 dark:from-slate-200 dark:via-zinc-100 dark:to-slate-300',
    inner: 'border-slate-600/30',
    text: 'text-slate-900',
    badge: 'bg-slate-700 text-white',
  },
  note_5000: {
    outer: 'border-amber-700 bg-gradient-to-br from-amber-100 via-orange-50 to-amber-200 dark:border-amber-500 dark:from-amber-200 dark:via-orange-100 dark:to-amber-300',
    inner: 'border-amber-800/30',
    text: 'text-amber-950',
    badge: 'bg-amber-800 text-white',
  },
  note_10000: {
    outer: 'border-purple-700 bg-gradient-to-br from-purple-100 via-fuchsia-50 to-purple-200 dark:border-purple-500 dark:from-purple-200 dark:via-fuchsia-100 dark:to-purple-300',
    inner: 'border-purple-700/30',
    text: 'text-purple-950',
    badge: 'bg-purple-700 text-white',
  },
};

export function RupiahPiece({
  denomination,
  compact = false,
  fullscreen = false,
}: RupiahPieceProps) {
  if (denomination.kind === 'coin') {
    const isBimetal = denomination.id === 'coin_1000';
    return (
      <div
        aria-hidden="true"
        className={cn(
          'relative inline-flex shrink-0 items-center justify-center rounded-full shadow-sm select-none',
          compact
            ? fullscreen
              ? 'size-13 min-[400px]:size-14 sm:size-16 lg:size-20 xl:size-22'
              : 'size-13 min-[400px]:size-14 sm:size-16'
            : fullscreen
              ? 'size-18 sm:size-22 lg:size-24 xl:size-28'
              : 'size-18 sm:size-21',
          isBimetal
            ? 'border-[3px] border-slate-400 bg-gradient-to-br from-slate-200 via-slate-100 to-slate-300'
            : 'border-[3px] border-amber-500 bg-gradient-to-br from-amber-100 via-yellow-50 to-amber-300'
        )}
      >
        <div
          className={cn(
            'flex flex-col items-center justify-center rounded-full border leading-none',
            isBimetal
              ? 'size-[72%] border-amber-500/70 bg-gradient-to-br from-amber-200 via-yellow-100 to-amber-300 text-amber-950'
              : 'size-[82%] border-amber-600/35 text-amber-950'
          )}
        >
          <span
            className={cn(
              'font-bold opacity-80',
              compact ? 'text-[8px]' : 'text-[9px] sm:text-[10px]',
              fullscreen && (!compact ? 'xl:text-xs' : 'lg:text-[9px]')
            )}
          >
            Rp
          </span>
          <span
            className={cn(
              'font-black tracking-tight tabular-nums',
              compact ? 'text-[11px] sm:text-xs' : 'text-sm sm:text-base',
              fullscreen && (!compact ? 'xl:text-xl' : 'lg:text-sm xl:text-base')
            )}
          >
            {isBimetal ? '1.000' : '500'}
          </span>
        </div>
      </div>
    );
  }

  const noteId = denomination.id as keyof typeof NOTE_STYLES;
  const style = NOTE_STYLES[noteId];
  const shortAmount = denomination.label.replace('Rp', '');

  return (
    <div
      aria-hidden="true"
      className={cn(
        'relative inline-flex shrink-0 flex-col justify-between overflow-hidden rounded-lg border-2 shadow-sm select-none',
        compact
          ? fullscreen
            ? 'h-13 w-23 p-1 min-[400px]:h-14 min-[400px]:w-25 sm:h-16 sm:w-30 sm:p-1.5 lg:h-20 lg:w-36 xl:h-22 xl:w-42 xl:p-2'
            : 'h-13 w-23 p-1 min-[400px]:h-14 min-[400px]:w-25 sm:h-16 sm:w-29 sm:p-1.5'
          : fullscreen
            ? 'h-18 w-33 p-1.5 sm:h-22 sm:w-42 sm:p-2 lg:h-24 lg:w-46 xl:h-28 xl:w-52 xl:p-2.5'
            : 'h-18 w-33 p-1.5 sm:h-21 sm:w-39 sm:p-2',
        style.outer
      )}
    >
      <div
        className={cn(
          'flex h-full w-full flex-col justify-between rounded-[5px] border border-dashed px-1.5 py-1',
          style.inner
        )}
      >
        <div className="flex items-center justify-between gap-1">
          <span
            className={cn(
              'rounded px-1 py-0.5 font-black tracking-wide uppercase leading-none',
              compact ? 'text-[7px] sm:text-[8px]' : 'text-[8px] sm:text-[9px]',
              style.badge
            )}
          >
            RUPIAH
          </span>
          <span className={cn('font-bold opacity-70', compact ? 'text-[8px]' : 'text-[9px] sm:text-[10px]', style.text)}>
            BI
          </span>
        </div>
        <div className="flex items-baseline justify-center gap-0.5 leading-none">
          <span className={cn('font-extrabold opacity-80', compact ? 'text-[9px] sm:text-[10px]' : 'text-[11px] sm:text-xs', style.text)}>
            Rp
          </span>
          <span
            className={cn(
              'font-black tracking-tight tabular-nums',
              compact ? 'text-sm sm:text-base' : 'text-lg sm:text-xl',
              fullscreen && (!compact ? 'lg:text-2xl xl:text-3xl' : 'lg:text-lg xl:text-xl'),
              style.text
            )}
          >
            {shortAmount}
          </span>
        </div>
      </div>
    </div>
  );
}

interface RupiahVisualProps {
  denominations: readonly RupiahDenomination[];
  compact?: boolean;
  fullscreen?: boolean;
  className?: string;
}

export function RupiahVisual({
  denominations,
  compact = false,
  fullscreen = false,
  className,
}: RupiahVisualProps) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-center',
        compact ? 'gap-1.5 sm:gap-2' : 'gap-2.5 sm:gap-3.5',
        fullscreen && (!compact ? 'lg:gap-4 xl:gap-5' : 'lg:gap-2.5 xl:gap-3'),
        className
      )}
    >
      {denominations.map((denom, idx) => (
        <RupiahPiece
          key={`${denom.id}-${idx}`}
          denomination={denom}
          compact={compact}
          fullscreen={fullscreen}
        />
      ))}
    </div>
  );
}
