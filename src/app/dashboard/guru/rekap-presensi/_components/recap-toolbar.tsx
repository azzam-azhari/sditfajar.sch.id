'use client';

import { parseAsString, useQueryStates } from 'nuqs';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/** Pilih bulan (?bulan=YYYY-MM, render ulang di server) dan unduh rekap sebagai .xlsx. */
export function RecapToolbar({ month }: { month: string }) {
  const [, setParams] = useQueryStates(
    { bulan: parseAsString, guru: parseAsString },
    { shallow: false }
  );

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="space-y-1.5">
        <Label htmlFor="recap-month" className="text-xs">Bulan</Label>
        <Input
          id="recap-month"
          type="month"
          className="h-9 w-44 text-xs"
          value={month}
          onChange={(e) => {
            if (e.target.value) setParams({ bulan: e.target.value, guru: null });
          }}
        />
      </div>
      <Button asChild size="sm" className="h-9">
        <a href={`/api/rekap-presensi-guru?bulan=${month}`} download>
          <Download className="size-4" />
          Export Excel
        </a>
      </Button>
    </div>
  );
}
