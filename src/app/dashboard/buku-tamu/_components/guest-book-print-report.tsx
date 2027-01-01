'use client';

import type { GuestBookRow } from '@/actions/guest-book.actions';
import {
  GUEST_CATEGORY_LABELS,
  GUEST_STATUS_LABELS,
} from '@/validations/guest-book.schema';

export interface SchoolPrintIdentity {
  school_name: string | null;
  npsn: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  logo_url: string | null;
}

function formatDateLong(dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return dateStr;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

function formatDateShort(dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return dateStr;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function GuestBookPrintReport({
  items,
  school,
  filterSummary,
  todayIso,
}: {
  items: GuestBookRow[];
  school: SchoolPrintIdentity | null;
  filterSummary: string | null;
  todayIso: string;
}) {
  const printedDateLabel = formatDateLong(todayIso);
  const totalVisitors = items.reduce((sum, item) => sum + item.visitor_count, 0);
  const visitingCount = items.filter((i) => i.status === 'visiting').length;
  const completedCount = items.length - visitingCount;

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
          Laporan Buku Tamu Sekolah
        </h2>
        <p className="text-[11px] text-neutral-700">Tanggal cetak: {printedDateLabel}</p>
        {filterSummary && (
          <p className="text-[10px] text-neutral-600">Filter aktif: {filterSummary}</p>
        )}
      </div>

      <div className="grid grid-cols-4 gap-2 border border-neutral-400 rounded p-2.5 text-[10px]">
        <div>
          <div className="text-neutral-600">Total Kunjungan</div>
          <div className="font-bold text-xs font-mono">{items.length}</div>
        </div>
        <div>
          <div className="text-neutral-600">Total Orang</div>
          <div className="font-bold text-xs font-mono">{totalVisitors}</div>
        </div>
        <div>
          <div className="text-neutral-600">Sedang Berkunjung</div>
          <div className="font-bold text-xs font-mono">{visitingCount}</div>
        </div>
        <div>
          <div className="text-neutral-600">Selesai</div>
          <div className="font-bold text-xs font-mono">{completedCount}</div>
        </div>
      </div>

      <table className="w-full border-collapse text-[10px]">
        <thead>
          <tr className="bg-neutral-100">
            <th className="border border-neutral-400 px-1.5 py-1.5 text-center w-7">No</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left w-28">
              Tanggal &amp; Jam
            </th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">
              Nama Tamu &amp; Instansi
            </th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left w-24">Kategori</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Keperluan</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left w-28">Bertemu</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-center w-20">Status</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-center w-16">Paraf</th>
          </tr>
        </thead>
        <tbody>
          {items.length === 0 ? (
            <tr>
              <td
                colSpan={8}
                className="border border-neutral-400 px-3 py-6 text-center text-neutral-600"
              >
                Tidak ada data kunjungan tamu pada filter yang dipilih.
              </td>
            </tr>
          ) : (
            items.map((item, idx) => (
              <tr key={item.id}>
                <td className="border border-neutral-400 px-1.5 py-1.5 text-center align-top">
                  {idx + 1}
                </td>
                <td className="border border-neutral-400 px-2 py-1.5 align-top whitespace-nowrap">
                  <div className="font-medium">{formatDateShort(item.visit_date)}</div>
                  <div className="font-mono text-[9px] text-neutral-700">
                    {item.check_in_time}–{item.check_out_time ?? '...'} WIB
                  </div>
                </td>
                <td className="border border-neutral-400 px-2 py-1.5 align-top">
                  <div className="font-medium">{item.visitor_name}</div>
                  {item.institution && (
                    <div className="text-[9px] text-neutral-700">{item.institution}</div>
                  )}
                  {item.visitor_count > 1 && (
                    <div className="text-[9px] text-neutral-600">
                      ({item.visitor_count} orang)
                    </div>
                  )}
                </td>
                <td className="border border-neutral-400 px-2 py-1.5 align-top">
                  {GUEST_CATEGORY_LABELS[item.visitor_category]}
                </td>
                <td className="border border-neutral-400 px-2 py-1.5 align-top">
                  {item.purpose}
                </td>
                <td className="border border-neutral-400 px-2 py-1.5 align-top">
                  {item.host_name}
                </td>
                <td className="border border-neutral-400 px-2 py-1.5 text-center align-top">
                  {GUEST_STATUS_LABELS[item.status]}
                </td>
                <td className="border border-neutral-400 px-2 py-5 align-top" />
              </tr>
            ))
          )}
        </tbody>
      </table>

      <footer className="grid grid-cols-2 gap-12 pt-8 text-[11px] break-inside-avoid">
        <div className="text-center space-y-14">
          <div>
            <p className="text-neutral-600">Mengetahui,</p>
            <p className="font-semibold">Kepala Sekolah</p>
          </div>
          <div className="border-t border-black pt-1 mx-10">
            <p className="text-[10px] text-neutral-600">
              (................................................)
            </p>
          </div>
        </div>
        <div className="text-center space-y-14">
          <div>
            <p className="text-neutral-600">{printedDateLabel}</p>
            <p className="font-semibold">Petugas Tata Usaha (TU)</p>
          </div>
          <div className="border-t border-black pt-1 mx-10">
            <p className="text-[10px] text-neutral-600">
              (................................................)
            </p>
          </div>
        </div>
      </footer>
    </section>
  );
}
