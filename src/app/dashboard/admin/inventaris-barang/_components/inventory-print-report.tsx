'use client';

import type { InventoryItemRow } from '@/actions/inventory.actions';
import { formatDate } from '@/lib/date';
import {
  INVENTORY_CATEGORY_LABELS,
  INVENTORY_CONDITION_LABELS,
  INVENTORY_FUNDING_SOURCE_LABELS,
  INVENTORY_UNIT_LABELS,
} from '@/validations/inventory.schema';

export interface InventorySchoolIdentity {
  school_name: string | null;
  npsn: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  logo_url: string | null;
}

const currencyFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

const intFormatter = new Intl.NumberFormat('id-ID');

export function InventoryPrintReport({
  items,
  school,
  filterSummary,
}: {
  items: InventoryItemRow[];
  school: InventorySchoolIdentity | null;
  filterSummary: string | null;
}) {
  const printedDate = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
  }).format(new Date());

  const totalUnits = items.reduce((sum, item) => sum + item.quantity, 0);
  const goodUnits = items
    .filter((item) => item.condition === 'baik')
    .reduce((sum, item) => sum + item.quantity, 0);
  const damagedUnits = totalUnits - goodUnits;
  const totalValue = items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);

  return (
    <section className="hidden print:block bg-white text-black text-xs space-y-5">
      <header className="flex items-start gap-4 border-b-2 border-black pb-4">
        {school?.logo_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={school.logo_url}
            alt="Logo sekolah"
            className="size-14 shrink-0 object-contain"
          />
        )}
        <div className="flex-1 text-center">
          <h1 className="text-lg font-bold tracking-wide uppercase">
            {school?.school_name ?? 'SDIT Fajar'}
          </h1>
          {school?.npsn && <p className="text-[11px] font-medium">NPSN: {school.npsn}</p>}
          {school?.address && <p className="text-[11px] text-neutral-700">{school.address}</p>}
          {(school?.phone || school?.email) && (
            <p className="text-[10px] text-neutral-600">
              {[school?.phone, school?.email].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>
        {school?.logo_url && <div className="size-14 shrink-0" aria-hidden="true" />}
      </header>

      <div className="text-center space-y-1">
        <h2 className="text-sm font-bold uppercase tracking-wide">
          Laporan Data Inventaris Barang Sekolah
        </h2>
        <p className="text-[11px] text-neutral-700">Tanggal cetak: {printedDate}</p>
        {filterSummary && (
          <p className="text-[10px] text-neutral-600">Filter aktif: {filterSummary}</p>
        )}
      </div>

      <div className="grid grid-cols-5 gap-2 border border-neutral-400 rounded p-2.5 text-[10px]">
        <div>
          <div className="text-neutral-600">Jenis Barang</div>
          <div className="font-bold text-xs font-mono">{intFormatter.format(items.length)}</div>
        </div>
        <div>
          <div className="text-neutral-600">Total Unit</div>
          <div className="font-bold text-xs font-mono">{intFormatter.format(totalUnits)}</div>
        </div>
        <div>
          <div className="text-neutral-600">Unit Baik</div>
          <div className="font-bold text-xs font-mono">{intFormatter.format(goodUnits)}</div>
        </div>
        <div>
          <div className="text-neutral-600">Perlu Perbaikan</div>
          <div className="font-bold text-xs font-mono">{intFormatter.format(damagedUnits)}</div>
        </div>
        <div>
          <div className="text-neutral-600">Total Nilai Aset</div>
          <div className="font-bold text-xs font-mono">{currencyFormatter.format(totalValue)}</div>
        </div>
      </div>

      <table className="w-full border-collapse border border-neutral-400 text-[9px]">
        <thead>
          <tr className="bg-neutral-100">
            <th className="border border-neutral-400 px-1.5 py-1 text-center w-7">No</th>
            <th className="border border-neutral-400 px-1.5 py-1 text-left w-16">Kode</th>
            <th className="border border-neutral-400 px-1.5 py-1 text-left">Nama &amp; Merk</th>
            <th className="border border-neutral-400 px-1.5 py-1 text-left">Kategori</th>
            <th className="border border-neutral-400 px-1.5 py-1 text-right">Jumlah</th>
            <th className="border border-neutral-400 px-1.5 py-1 text-left">Kondisi</th>
            <th className="border border-neutral-400 px-1.5 py-1 text-right">Harga/Unit</th>
            <th className="border border-neutral-400 px-1.5 py-1 text-right">Total Nilai</th>
            <th className="border border-neutral-400 px-1.5 py-1 text-left">Sumber &amp; Tgl</th>
            <th className="border border-neutral-400 px-1.5 py-1 text-left">Lokasi</th>
            <th className="border border-neutral-400 px-1.5 py-1 text-left">Ket.</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => (
            <tr key={item.id}>
              <td className="border border-neutral-400 px-1.5 py-1 text-center font-mono">
                {idx + 1}
              </td>
              <td className="border border-neutral-400 px-1.5 py-1 font-mono">
                {item.item_code || '-'}
              </td>
              <td className="border border-neutral-400 px-1.5 py-1">
                <span className="font-medium block">{item.name}</span>
                {item.brand && <span className="text-neutral-600">{item.brand}</span>}
              </td>
              <td className="border border-neutral-400 px-1.5 py-1">
                {INVENTORY_CATEGORY_LABELS[item.category]}
              </td>
              <td className="border border-neutral-400 px-1.5 py-1 text-right font-mono whitespace-nowrap">
                {intFormatter.format(item.quantity)} {INVENTORY_UNIT_LABELS[item.unit]}
              </td>
              <td className="border border-neutral-400 px-1.5 py-1">
                {INVENTORY_CONDITION_LABELS[item.condition]}
              </td>
              <td className="border border-neutral-400 px-1.5 py-1 text-right font-mono whitespace-nowrap">
                {currencyFormatter.format(item.unit_price)}
              </td>
              <td className="border border-neutral-400 px-1.5 py-1 text-right font-mono whitespace-nowrap">
                {currencyFormatter.format(item.quantity * item.unit_price)}
              </td>
              <td className="border border-neutral-400 px-1.5 py-1">
                <span className="block">
                  {item.funding_source
                    ? INVENTORY_FUNDING_SOURCE_LABELS[item.funding_source]
                    : '-'}
                </span>
                {item.acquisition_date && (
                  <span className="font-mono text-neutral-600">
                    {formatDate(item.acquisition_date)}
                  </span>
                )}
              </td>
              <td className="border border-neutral-400 px-1.5 py-1">{item.location || '-'}</td>
              <td className="border border-neutral-400 px-1.5 py-1">{item.description || '-'}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <footer className="flex justify-end pt-8">
        <div className="w-60 text-center text-[11px] space-y-14">
          <div>
            <p>{printedDate}</p>
            <p className="mt-1">Mengetahui,</p>
            <p className="font-semibold">
              Kepala Sekolah / Penanggung Jawab Sarpras
            </p>
          </div>
          <div className="border-b border-black mx-4" />
        </div>
      </footer>
    </section>
  );
}
