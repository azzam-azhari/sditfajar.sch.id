'use client';

import {
  formatRupiah,
  type CanteenItem,
  type RupiahDenomination,
} from '@/lib/games/clock-canteen-grade2';
import { cn } from '@/lib/utils';
import { RupiahPiece } from './rupiah-visual';

interface ItemCardProps {
  item: CanteenItem;
  compact?: boolean;
  fullscreen?: boolean;
}

function CanteenItemCard({
  item,
  compact = false,
  fullscreen = false,
}: ItemCardProps) {
  return (
    <div
      className={cn(
        'flex min-w-0 flex-col items-center justify-center rounded-2xl border-2 border-amber-200/90 bg-white text-center shadow-xs dark:border-amber-800/60 dark:bg-slate-900/70',
        compact
          ? fullscreen
            ? 'min-w-[6.2rem] gap-0.5 px-2 py-1.5 sm:min-w-[7.2rem] sm:gap-1 sm:px-3 sm:py-2 lg:min-w-[9rem] lg:px-3.5 lg:py-2.5 xl:min-w-[10.5rem] xl:gap-1.5 xl:px-4 xl:py-3'
            : 'min-w-[6.2rem] gap-0.5 px-2 py-1.5 sm:min-w-[7.2rem] sm:gap-1 sm:px-3 sm:py-2'
          : fullscreen
            ? 'min-w-[8rem] gap-1.5 px-4 py-3 sm:min-w-[9.5rem] sm:px-5 sm:py-3.5 lg:min-w-[11rem] lg:px-6 lg:py-4 xl:min-w-[13rem] xl:gap-2 xl:px-7 xl:py-5'
            : 'min-w-[8rem] gap-1.5 px-4 py-3 sm:min-w-[9.5rem] sm:px-5 sm:py-3.5'
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'leading-none',
          compact ? 'text-2xl sm:text-3xl' : 'text-4xl sm:text-5xl',
          fullscreen && (!compact ? 'lg:text-5xl xl:text-6xl' : 'lg:text-4xl xl:text-5xl')
        )}
      >
        {item.emoji}
      </span>
      <span
        className={cn(
          'max-w-full truncate font-extrabold text-foreground',
          compact ? 'text-[11px] sm:text-xs' : 'text-sm sm:text-base',
          fullscreen && (!compact ? 'xl:text-xl' : 'lg:text-sm xl:text-base')
        )}
      >
        {item.name}
      </span>
      <span
        className={cn(
          'rounded-full bg-amber-100 font-black text-amber-900 tabular-nums dark:bg-amber-900/60 dark:text-amber-200',
          compact ? 'px-2 py-0.5 text-[11px] sm:text-xs' : 'px-2.5 py-0.5 text-xs sm:text-sm',
          fullscreen && (!compact ? 'xl:px-3.5 xl:py-1 xl:text-lg' : 'lg:px-2.5 lg:text-sm xl:text-base')
        )}
      >
        {formatRupiah(item.price)}
      </span>
    </div>
  );
}

interface CanteenTotalVisualProps {
  items: [CanteenItem, CanteenItem];
  compact?: boolean;
  fullscreen?: boolean;
}

export function CanteenTotalVisual({
  items,
  compact = false,
  fullscreen = false,
}: CanteenTotalVisualProps) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-center',
        compact ? 'gap-1.5 sm:gap-2.5' : 'gap-2.5 sm:gap-4',
        fullscreen && (!compact ? 'xl:gap-6' : 'xl:gap-3.5')
      )}
    >
      <CanteenItemCard item={items[0]} compact={compact} fullscreen={fullscreen} />
      <span
        aria-hidden="true"
        className={cn(
          'inline-flex shrink-0 items-center justify-center rounded-full bg-emerald-500 font-black text-white shadow-xs',
          compact ? 'size-6 text-base sm:size-7 sm:text-lg' : 'size-9 text-2xl sm:size-10',
          fullscreen && (!compact ? 'xl:size-12 xl:text-3xl' : 'lg:size-8 lg:text-xl xl:size-10 xl:text-2xl')
        )}
      >
        +
      </span>
      <CanteenItemCard item={items[1]} compact={compact} fullscreen={fullscreen} />
    </div>
  );
}

interface CanteenChangeVisualProps {
  item: CanteenItem;
  paidDenomination: RupiahDenomination;
  compact?: boolean;
  fullscreen?: boolean;
}

export function CanteenChangeVisual({
  item,
  paidDenomination,
  compact = false,
  fullscreen = false,
}: CanteenChangeVisualProps) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-center',
        compact ? 'gap-2 sm:gap-3' : 'gap-3 sm:gap-5',
        fullscreen && (!compact ? 'xl:gap-8' : 'xl:gap-4')
      )}
    >
      <CanteenItemCard item={item} compact={compact} fullscreen={fullscreen} />
      <div className="flex flex-col items-center gap-1">
        <span
          className={cn(
            'rounded-full bg-sky-100 font-extrabold text-sky-800 dark:bg-sky-900/60 dark:text-sky-200',
            compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-xs',
            fullscreen && (!compact ? 'xl:px-3.5 xl:py-1 xl:text-sm' : 'lg:text-xs')
          )}
        >
          Bayar dengan
        </span>
        <RupiahPiece
          denomination={paidDenomination}
          compact={compact}
          fullscreen={fullscreen}
        />
      </div>
    </div>
  );
}
