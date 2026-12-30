'use client';

import type { KitchenItem } from '@/lib/games/mul-div-fraction-grade3';
import { cn } from '@/lib/utils';

interface KitchenDivVisualProps {
  dividend: number;
  divisor: number;
  quotient: number;
  item: KitchenItem;
  showVisualAid: boolean;
  compact?: boolean;
}

export function KitchenDivVisual({
  dividend,
  divisor,
  quotient,
  item,
  showVisualAid,
  compact = false,
}: KitchenDivVisualProps) {
  return (
    <div className={cn('flex w-full flex-col items-center', compact ? 'gap-2' : 'gap-3')}>
      {/* Kartu Stok Awal */}
      <div
        className={cn(
          'inline-flex items-center gap-2 rounded-2xl border-2 border-amber-300 bg-amber-50 font-black text-amber-900 shadow-xs dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-100',
          compact ? 'px-3 py-1 text-xs sm:text-sm' : 'px-4 py-2 text-sm sm:text-base'
        )}
      >
        <span aria-hidden="true" className={compact ? 'text-base' : 'text-2xl'}>
          {item.emoji}
        </span>
        <span className="tabular-nums">
          {dividend} {item.name} → {divisor} piring adil
        </span>
      </div>

      {/* Barisan Piring Berbagi */}
      <div
        className={cn(
          'flex flex-wrap items-center justify-center',
          compact ? 'gap-1.5 sm:gap-2' : 'gap-2.5 sm:gap-3.5'
        )}
      >
        {Array.from({ length: divisor }, (_, plateIdx) => (
          <div
            key={plateIdx}
            className={cn(
              'flex flex-col items-center justify-center rounded-full border-2 border-dashed border-orange-300 bg-white shadow-xs dark:border-orange-700/80 dark:bg-slate-900/80',
              compact
                ? 'min-h-[54px] min-w-[54px] p-1.5 sm:min-h-[62px] sm:min-w-[62px]'
                : 'min-h-[76px] min-w-[76px] p-2.5 sm:min-h-[86px] sm:min-w-[86px]'
            )}
          >
            {showVisualAid ? (
              <div
                className={cn(
                  'flex max-w-[64px] flex-wrap items-center justify-center leading-none',
                  compact ? 'max-w-[44px] gap-0.5 text-[10px]' : 'gap-0.5 text-xs sm:text-sm'
                )}
                aria-hidden="true"
              >
                {Array.from({ length: quotient }, (_, dotIdx) => (
                  <span key={dotIdx}>{item.emoji}</span>
                ))}
              </div>
            ) : (
              <span
                className={cn(
                  'font-black text-orange-500/80 dark:text-orange-400/80',
                  compact ? 'text-lg' : 'text-2xl'
                )}
              >
                ?
              </span>
            )}
            <span
              className={cn(
                'mt-0.5 font-bold text-muted-foreground',
                compact ? 'text-[9px]' : 'text-[10px]'
              )}
            >
              P{plateIdx + 1}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
