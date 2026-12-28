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
}

function CanteenItemCard({ item, compact = false }: ItemCardProps) {
  return (
    <div
      className={cn(
        'flex min-w-0 flex-col items-center justify-center rounded-2xl border-2 border-amber-200/90 bg-white text-center shadow-xs dark:border-amber-800/60 dark:bg-slate-900/70',
        compact
          ? 'min-w-[6.2rem] gap-0.5 px-2 py-1.5 sm:min-w-[7.2rem] sm:gap-1 sm:px-3 sm:py-2'
          : 'min-w-[8rem] gap-1.5 px-4 py-3 sm:min-w-[9.5rem] sm:px-5 sm:py-3.5'
      )}
    >
      <span
        aria-hidden="true"
        className={cn('leading-none', compact ? 'text-2xl sm:text-3xl' : 'text-4xl sm:text-5xl')}
      >
        {item.emoji}
      </span>
      <span
        className={cn(
          'max-w-full truncate font-extrabold text-foreground',
          compact ? 'text-[11px] sm:text-xs' : 'text-sm sm:text-base'
        )}
      >
        {item.name}
      </span>
      <span
        className={cn(
          'rounded-full bg-amber-100 font-black text-amber-900 tabular-nums dark:bg-amber-900/60 dark:text-amber-200',
          compact ? 'px-2 py-0.5 text-[11px] sm:text-xs' : 'px-2.5 py-0.5 text-xs sm:text-sm'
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
}

export function CanteenTotalVisual({ items, compact = false }: CanteenTotalVisualProps) {
  return (
    <div className={cn('flex flex-wrap items-center justify-center', compact ? 'gap-1.5 sm:gap-2.5' : 'gap-2.5 sm:gap-4')}>
      <CanteenItemCard item={items[0]} compact={compact} />
      <span
        aria-hidden="true"
        className={cn(
          'inline-flex shrink-0 items-center justify-center rounded-full bg-emerald-500 font-black text-white shadow-xs',
          compact ? 'size-6 text-base sm:size-7 sm:text-lg' : 'size-9 text-2xl sm:size-10'
        )}
      >
        +
      </span>
      <CanteenItemCard item={items[1]} compact={compact} />
    </div>
  );
}

interface CanteenChangeVisualProps {
  item: CanteenItem;
  paidDenomination: RupiahDenomination;
  compact?: boolean;
}

export function CanteenChangeVisual({
  item,
  paidDenomination,
  compact = false,
}: CanteenChangeVisualProps) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-center',
        compact ? 'gap-2 sm:gap-3' : 'gap-3 sm:gap-5'
      )}
    >
      <CanteenItemCard item={item} compact={compact} />
      <div className="flex flex-col items-center gap-1">
        <span
          className={cn(
            'rounded-full bg-sky-100 font-extrabold text-sky-800 dark:bg-sky-900/60 dark:text-sky-200',
            compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-xs'
          )}
        >
          Bayar dengan
        </span>
        <RupiahPiece denomination={paidDenomination} compact={compact} />
      </div>
    </div>
  );
}
