'use client';

import type { SchoolPrintIdentity } from '@/app/dashboard/admin/sarana-prasarana/_components/facility-print-report';
import { formatDateTime } from '@/lib/date';
import { rupiah } from '@/components/lms/marketplace-labels';
import {
  COOPERATIVE_BUYER_LABELS,
  COOPERATIVE_PAYMENT_LABELS,
  type CooperativeBuyerType,
  type CooperativePaymentMethod,
} from '@/validations/cooperative.schema';
import type { CooperativeSaleRow } from './pos-sales-client';

export function SalesPrintReport({
  school,
  sales,
  receiptSale,
}: {
  school: SchoolPrintIdentity | null;
  sales: CooperativeSaleRow[];
  receiptSale: CooperativeSaleRow | null;
}) {
  const printedDate = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
  }).format(new Date());

  if (receiptSale) {
    return (
      <section className="hidden print:block bg-white text-black text-xs mx-auto max-w-sm space-y-4 py-4">
        <div className="border-b-2 border-dashed border-black pb-3 text-center">
          <h1 className="text-base font-bold uppercase">
            {school?.school_name ?? 'SDIT Fajar'}
          </h1>
          <p className="text-[10px]">Koperasi Sekolah</p>
          {school?.address && <p className="text-[10px] text-neutral-700">{school.address}</p>}
        </div>

        <div className="space-y-1 text-[11px]">
          <div className="flex justify-between">
            <span>No. Transaksi</span>
            <span className="font-mono font-bold">{receiptSale.sale_number}</span>
          </div>
          <div className="flex justify-between">
            <span>Tanggal</span>
            <span>{formatDateTime(receiptSale.sale_date)}</span>
          </div>
          <div className="flex justify-between">
            <span>Kasir</span>
            <span>{receiptSale.cashier_name}</span>
          </div>
          <div className="flex justify-between">
            <span>Pembeli</span>
            <span>
              {COOPERATIVE_BUYER_LABELS[receiptSale.buyer_type as CooperativeBuyerType] ??
                receiptSale.buyer_type}
              {receiptSale.buyer_name ? ` — ${receiptSale.buyer_name}` : ''}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Metode</span>
            <span>
              {COOPERATIVE_PAYMENT_LABELS[
                receiptSale.payment_method as CooperativePaymentMethod
              ] ?? receiptSale.payment_method}
            </span>
          </div>
        </div>

        <div className="border-y border-dashed border-black py-2 space-y-1.5 text-[11px]">
          {receiptSale.cooperative_sale_items.map((item) => (
            <div key={item.id} className="space-y-0.5">
              <div className="font-medium">{item.product_title}</div>
              <div className="flex justify-between text-neutral-700">
                <span>
                  {item.quantity} × {rupiah(item.unit_price)}
                </span>
                <span className="font-mono">{rupiah(item.line_total)}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-1 text-[11px]">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span className="font-mono">{rupiah(receiptSale.subtotal)}</span>
          </div>
          {receiptSale.discount_amount > 0 && (
            <div className="flex justify-between">
              <span>Diskon</span>
              <span className="font-mono">-{rupiah(receiptSale.discount_amount)}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-black pt-1 text-sm font-bold">
            <span>TOTAL</span>
            <span className="font-mono">{rupiah(receiptSale.total_amount)}</span>
          </div>
          <div className="flex justify-between">
            <span>Dibayar</span>
            <span className="font-mono">{rupiah(receiptSale.amount_paid)}</span>
          </div>
          {receiptSale.payment_method === 'tunai' && (
            <div className="flex justify-between">
              <span>Kembalian</span>
              <span className="font-mono">{rupiah(receiptSale.change_amount)}</span>
            </div>
          )}
        </div>

        {receiptSale.status === 'voided' && (
          <div className="rounded border border-black p-2 text-center font-bold uppercase">
            TRANSAKSI DIBATALKAN
          </div>
        )}

        <p className="pt-2 text-center text-[10px] text-neutral-600">
          Terima kasih telah berbelanja di Koperasi Sekolah {school?.school_name ?? 'SDIT Fajar'}.
        </p>
      </section>
    );
  }

  const completedSales = sales.filter((s) => s.status === 'completed');
  const totalRevenue = completedSales.reduce((sum, s) => sum + s.total_amount, 0);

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
        </div>
        {school?.logo_url && <div className="size-14 shrink-0" aria-hidden="true" />}
      </header>

      <div className="text-center space-y-1">
        <h2 className="text-sm font-bold uppercase tracking-wide">
          Rekap Penjualan Kasir Koperasi Sekolah
        </h2>
        <p className="text-[10px] text-neutral-600">
          {completedSales.length} transaksi selesai · Total: {rupiah(totalRevenue)} · Dicetak {printedDate}
        </p>
      </div>

      <table className="w-full border-collapse border border-neutral-400 text-[10px]">
        <thead>
          <tr className="bg-neutral-100">
            <th className="border border-neutral-400 px-2 py-1.5 text-left w-28">No. Transaksi</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left w-28">Tanggal</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Pembeli</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Item</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-center w-16">Metode</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-right w-24">Total</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-center w-16">Status</th>
          </tr>
        </thead>
        <tbody>
          {sales.length === 0 ? (
            <tr>
              <td colSpan={7} className="border border-neutral-400 px-3 py-4 text-center italic text-neutral-500">
                Belum ada transaksi penjualan.
              </td>
            </tr>
          ) : (
            sales.map((s) => (
              <tr key={s.id}>
                <td className="border border-neutral-400 px-2 py-1 font-mono">{s.sale_number}</td>
                <td className="border border-neutral-400 px-2 py-1">{formatDateTime(s.sale_date)}</td>
                <td className="border border-neutral-400 px-2 py-1">
                  {COOPERATIVE_BUYER_LABELS[s.buyer_type as CooperativeBuyerType] ?? s.buyer_type}
                  {s.buyer_name ? ` — ${s.buyer_name}` : ''}
                </td>
                <td className="border border-neutral-400 px-2 py-1">
                  {s.cooperative_sale_items.map((i) => `${i.quantity}× ${i.product_title}`).join(', ')}
                </td>
                <td className="border border-neutral-400 px-2 py-1 text-center">
                  {COOPERATIVE_PAYMENT_LABELS[s.payment_method as CooperativePaymentMethod] ?? s.payment_method}
                </td>
                <td className="border border-neutral-400 px-2 py-1 text-right font-mono">
                  {rupiah(s.total_amount)}
                </td>
                <td className="border border-neutral-400 px-2 py-1 text-center">
                  {s.status === 'completed' ? 'Selesai' : 'Batal'}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </section>
  );
}
