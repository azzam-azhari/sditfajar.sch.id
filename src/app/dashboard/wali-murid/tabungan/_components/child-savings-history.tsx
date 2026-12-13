'use client';

import { SavingTypeBadge, type SavingType } from '@/components/common/saving-type-badge';
import { ZebraDataTable } from '@/components/common/zebra-data-table';
import { formatDate } from '@/lib/date';
import { formatRupiah } from '@/lib/utils';

export interface ChildSavingRow {
  id: string;
  type: SavingType;
  amount: number;
  date: string;
  notes: string;
}

export function ChildSavingsHistory({ rows }: { rows: ChildSavingRow[] }) {
  return (
    <ZebraDataTable<ChildSavingRow>
      mobileCards
      data={rows}
      keyExtractor={(r) => r.id}
      emptyText="Belum ada transaksi tabungan."
      columns={[
        { header: 'Tanggal', cell: (r) => formatDate(r.date), isMono: true, cardSlot: 'title' },
        { header: 'Jenis', cell: (r) => <SavingTypeBadge type={r.type} /> },
        { header: 'Nominal', cell: (r) => formatRupiah(r.amount), isMono: true, align: 'right' },
        { header: 'Catatan', cell: (r) => r.notes || '-', cardSlot: 'full' },
      ]}
    />
  );
}
