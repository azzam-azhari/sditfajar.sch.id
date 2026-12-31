'use client';

import type { SchoolPrintIdentity } from '@/app/dashboard/admin/sarana-prasarana/_components/facility-print-report';
import {
  COOPERATIVE_CATEGORY_LABELS,
  COOPERATIVE_UNIT_LABELS,
  type CooperativeCategory,
  type CooperativeUnit,
} from '@/validations/cooperative.schema';
import { rupiah } from '@/components/lms/marketplace-labels';
import type { CooperativeProductRow } from './stock-client';

export function CooperativeStockPrintReport({
  school,
  items,
  filterSummary,
}: {
  school: SchoolPrintIdentity | null;
  items: CooperativeProductRow[];
  filterSummary: string | null;
}) {
  const printedDate = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
  }).format(new Date());

  const totalInventoryValue = items.reduce((sum, item) => {
    if (item.product_type !== 'physical' || item.stock === null) return sum;
    return sum + item.stock * item.cost_price;
  }, 0);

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
          Laporan Stok Produk Koperasi Sekolah
        </h2>
        <p className="text-[10px] text-neutral-600">
          {items.length} produk · Estimasi nilai stok (HPP): {rupiah(totalInventoryValue)} · Dicetak {printedDate}
        </p>
        {filterSummary && (
          <p className="text-[10px] text-neutral-600">Filter: {filterSummary}</p>
        )}
      </div>

      <table className="w-full border-collapse border border-neutral-400 text-[10px]">
        <thead>
          <tr className="bg-neutral-100">
            <th className="border border-neutral-400 px-2 py-1.5 text-center w-8">No</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left w-20">Kode</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Nama Produk</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left w-24">Kategori</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-right w-20">Harga Beli</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-right w-20">Harga Jual</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-center w-16">Stok</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-center w-20">Marketplace</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-center w-16">Status</th>
          </tr>
        </thead>
        <tbody>
          {items.length === 0 ? (
            <tr>
              <td colSpan={9} className="border border-neutral-400 px-3 py-4 text-center italic text-neutral-500">
                Tidak ada produk.
              </td>
            </tr>
          ) : (
            items.map((item, idx) => (
              <tr key={item.id}>
                <td className="border border-neutral-400 px-2 py-1 text-center">{idx + 1}</td>
                <td className="border border-neutral-400 px-2 py-1 font-mono">
                  {item.product_code ?? '-'}
                </td>
                <td className="border border-neutral-400 px-2 py-1">
                  {item.title} ({item.product_type === 'digital' ? 'Digital' : COOPERATIVE_UNIT_LABELS[item.unit as CooperativeUnit] ?? item.unit})
                </td>
                <td className="border border-neutral-400 px-2 py-1">
                  {COOPERATIVE_CATEGORY_LABELS[item.category as CooperativeCategory] ?? item.category}
                </td>
                <td className="border border-neutral-400 px-2 py-1 text-right font-mono">
                  {rupiah(item.cost_price)}
                </td>
                <td className="border border-neutral-400 px-2 py-1 text-right font-mono">
                  {rupiah(item.price)}
                </td>
                <td className="border border-neutral-400 px-2 py-1 text-center font-mono">
                  {item.product_type === 'digital' ? '∞' : item.stock === null ? 'Bebas' : item.stock}
                </td>
                <td className="border border-neutral-400 px-2 py-1 text-center">
                  {item.is_active && item.is_published ? 'Tampil' : 'Tidak'}
                </td>
                <td className="border border-neutral-400 px-2 py-1 text-center">
                  {item.is_active ? 'Aktif' : 'Nonaktif'}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </section>
  );
}
