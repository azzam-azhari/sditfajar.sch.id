'use client';

import { parseAsString, useQueryState } from 'nuqs';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatMonth, shiftMonth } from '@/lib/date';

/** Navigasi bulan sebelumnya/berikutnya lewat ?bulan=YYYY-MM (render ulang di server). */
export function MonthNavigator({ month, max }: { month: string; max: string }) {
  const [, setBulan] = useQueryState('bulan', parseAsString.withOptions({ shallow: false }));
  const go = (target: string) => setBulan(target >= max ? null : target);
  const atMax = month >= max;

  return (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="size-8"
        aria-label="Bulan sebelumnya"
        onClick={() => go(shiftMonth(month, -1))}
      >
        <ChevronLeft className="size-4" />
      </Button>
      <span className="min-w-36 text-center text-sm font-semibold capitalize" aria-live="polite">
        {formatMonth(month)}
      </span>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="size-8"
        aria-label="Bulan berikutnya"
        disabled={atMax}
        onClick={() => go(shiftMonth(month, 1))}
      >
        <ChevronRight className="size-4" />
      </Button>
      {!atMax && (
        <Button type="button" variant="ghost" size="sm" className="h-8 text-xs" onClick={() => go(max)}>
          Bulan ini
        </Button>
      )}
    </div>
  );
}
