'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { MonthYearFilter } from '@/components/common/month-year-filter';

/** Menulis filter bulan/tahun ke URL (?bulan=MM&tahun=YYYY) dan kembali ke halaman 1. */
export function MonthFilter({ month, year, currentYear }: { month: string | null; year: string | null; currentYear: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const update = (updates: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(updates)) {
      params.set(k, v);
    }
    params.delete('page');
    router.push(`${pathname}?${params.toString()}`);
  };

  return <MonthYearFilter month={month} year={year} currentYear={currentYear} onChange={update} />;
}
