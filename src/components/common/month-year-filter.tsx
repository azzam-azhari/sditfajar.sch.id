'use client';

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FILTER_ALL } from '@/lib/date';

const MONTHS = Array.from({ length: 12 }, (_, i) => ({
  value: String(i + 1).padStart(2, '0'),
  label: new Intl.DateTimeFormat('id-ID', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, i, 1))),
}));

/**
 * Filter tahun (kiri) dan bulan (kanan) dengan Select shadcn. `year`/`month` adalah nilai yang sudah
 * ter-resolve di server (null = semua). Setiap perubahan mengirim kedua parameter secara eksplisit
 * (`tahun`, `bulan`; 'semua' untuk semua) agar tidak bergantung pada default "hari ini".
 */
export function MonthYearFilter({
  month,
  year,
  currentYear,
  onChange,
}: {
  month: string | null;
  year: string | null;
  currentYear: number;
  onChange: (params: { tahun: string; bulan: string }) => void;
}) {
  const years = Array.from({ length: 5 }, (_, i) => String(currentYear - i));
  if (year && !years.includes(year)) years.push(year);

  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <Select
        value={year ?? FILTER_ALL}
        onValueChange={(v) => onChange({ tahun: v, bulan: v === FILTER_ALL ? FILTER_ALL : (month ?? FILTER_ALL) })}
      >
        <SelectTrigger className="h-9 w-full text-xs sm:w-36" aria-label="Filter tahun">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={FILTER_ALL} className="text-xs">Semua tahun</SelectItem>
          {years.map((y) => (
            <SelectItem key={y} value={y} className="text-xs">{y}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={month ?? FILTER_ALL}
        // Bulan selalu butuh tahun: bila "Semua tahun", pakai tahun berjalan.
        onValueChange={(v) => onChange({ tahun: year ?? String(currentYear), bulan: v })}
      >
        <SelectTrigger className="h-9 w-full text-xs sm:w-44" aria-label="Filter bulan">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={FILTER_ALL} className="text-xs">Semua bulan</SelectItem>
          {MONTHS.map((m) => (
            <SelectItem key={m.value} value={m.value} className="text-xs">{m.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
