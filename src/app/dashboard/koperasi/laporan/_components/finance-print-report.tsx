'use client';

import type { SchoolPrintIdentity } from '@/app/dashboard/admin/sarana-prasarana/_components/facility-print-report';
import { formatDateTime } from '@/lib/date';
import { rupiah } from '@/components/lms/marketplace-labels';
import type { UnifiedLedgerRow } from './finance-report-client';

export function CooperativeFinancePrintReport({
  school,
  periodLabel,
  summary,
  rows,
}: {
  school: SchoolPrintIdentity | null;
  periodLabel: string;
  summary: {
    revenue: number;
    cost: number;
    profit: number;
    marginPct: number;
    txCount: number;
    unitCount: number;
  };
  rows: UnifiedLedgerRow[];
}) {
  const printedDate = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
  }).format(new Date());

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
          Laporan Keuangan Koperasi Sekolah
        </h2>
        <p className="text-[11px] text-neutral-700">Periode: {periodLabel}</p>
        <p className="text-[10px] text-neutral-600">Dicetak: {printedDate}</p>
      </div>

      <div className="grid grid-cols-4 gap-3 text-center">
        <div className="rounded border border-neutral-400 p-2">
          <div className="text-[10px] text-neutral-600">Total Omzet</div>
          <div className="font-mono text-xs font-bold">{rupiah(summary.revenue)}</div>
        </div>
        <div className="rounded border border-neutral-400 p-2">
          <div className="text-[10px] text-neutral-600">Total HPP / Modal</div>
          <div className="font-mono text-xs font-bold">{rupiah(summary.cost)}</div>
        </div>
        <div className="rounded border border-neutral-400 p-2">
          <div className="text-[10px] text-neutral-600">Laba Kotor ({summary.marginPct.toFixed(1)}%)</div>
          <div className="font-mono text-xs font-bold">{rupiah(summary.profit)}</div>
        </div>
        <div className="rounded border border-neutral-400 p-2">
          <div className="text-[10px] text-neutral-600">Transaksi / Unit</div>
          <div className="font-mono text-xs font-bold">
            {summary.txCount} tx / {summary.unitCount} unit
          </div>
        </div>
      </div>

      <table className="w-full border-collapse border border-neutral-400 text-[10px]">
        <thead>
          <tr className="bg-neutral-100">
            <th className="border border-neutral-400 px-2 py-1.5 text-left w-28">Ref / No.</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left w-28">Tanggal</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-center w-20">Sumber</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Pembeli</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-center w-12">Unit</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-right w-20">Omzet</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-right w-20">HPP</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-right w-20">Laba</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={8} className="border border-neutral-400 px-3 py-4 text-center italic text-neutral-500">
                Tidak ada transaksi pada periode ini.
              </td>
            </tr>
          ) : (
            rows.map((r) => (
              <tr key={r.id}>
                <td className="border border-neutral-400 px-2 py-1 font-mono">{r.refNumber}</td>
                <td className="border border-neutral-400 px-2 py-1">{formatDateTime(r.date)}</td>
                <td className="border border-neutral-400 px-2 py-1 text-center">
                  {r.source === 'kasir' ? 'Kasir' : 'Marketplace'}
                </td>
                <td className="border border-neutral-400 px-2 py-1">{r.customer}</td>
                <td className="border border-neutral-400 px-2 py-1 text-center font-mono">
                  {r.unitCount}
                </td>
                <td className="border border-neutral-400 px-2 py-1 text-right font-mono">
                  {rupiah(r.revenue)}
                </td>
                <td className="border border-neutral-400 px-2 py-1 text-right font-mono">
                  {rupiah(r.cost)}
                </td>
                <td className="border border-neutral-400 px-2 py-1 text-right font-mono">
                  {rupiah(r.profit)}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <div className="grid grid-cols-2 gap-8 pt-6 text-center text-[11px]">
        <div className="space-y-12">
          <p>Mengetahui,<br />Kepala Sekolah</p>
          <p className="font-semibold underline">___________________________</p>
        </div>
        <div className="space-y-12">
          <p>Pengurus Koperasi / Bendahara,<br />{printedDate}</p>
          <p className="font-semibold underline">___________________________</p>
        </div>
      </div>
    </section>
  );
}
