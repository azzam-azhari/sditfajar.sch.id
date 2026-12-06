'use client';

import { parseAsString, useQueryState } from 'nuqs';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatMonth, shiftMonth } from '@/lib/date';

/** Jumlah bulan (termasuk bulan berjalan) yang ditawarkan di dropdown desktop. */
const SELECT_MONTHS = 12;

/** Pindah bulan lewat ?bulan=YYYY-MM (render ulang di server); bulan berjalan = tanpa parameter. */
function useMonthParam(max: string) {
  const [, setBulan] = useQueryState('bulan', parseAsString.withOptions({ shallow: false }));
  return (target: string) => setBulan(target >= max ? null : target);
}

/** HP & tablet (di bawah lg): panah kiri–kanan di tepi, nama bulan di tengah. */
export function MonthNavigator({ month, max }: { month: string; max: string }) {
  const go = useMonthParam(max);
  const atMax = month >= max;

  return (
    <div className="flex w-full items-center justify-between gap-2 lg:hidden">
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="size-9 shrink-0"
        aria-label="Bulan sebelumnya"
        onClick={() => go(shiftMonth(month, -1))}
      >
        <ChevronLeft className="size-4" />
      </Button>
      <div className="flex min-w-0 flex-1 flex-col items-center">
        <span className="text-sm font-semibold capitalize" aria-live="polite">
          {formatMonth(month)}
        </span>
        {!atMax && (
          <button type="button" className="text-[11px] text-primary hover:underline" onClick={() => go(max)}>
            Kembali ke bulan ini
          </button>
        )}
      </div>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="size-9 shrink-0"
        aria-label="Bulan berikutnya"
        disabled={atMax}
        onClick={() => go(shiftMonth(month, 1))}
      >
        <ChevronRight className="size-4" />
      </Button>
    </div>
  );
}

/** Laptop (lg+): dropdown bulan, mis. di pojok kanan judul halaman. */
export function MonthSelect({ month, max }: { month: string; max: string }) {
  const go = useMonthParam(max);
  const options = Array.from({ length: SELECT_MONTHS }, (_, i) => shiftMonth(max, -i));
  if (!options.includes(month)) options.push(month);

  return (
    <div className="hidden lg:block">
      <Select value={month} onValueChange={go}>
        <SelectTrigger className="h-9 w-48 text-xs capitalize" aria-label="Pilih bulan">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((m) => (
            <SelectItem key={m} value={m} className="capitalize">
              {formatMonth(m)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
