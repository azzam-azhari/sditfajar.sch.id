'use client';

import type { FacilityRow } from '@/actions/facility.actions';
import {
  FACILITY_CATEGORY_LABELS,
  FACILITY_CONDITION_LABELS,
} from '@/validations/facility.schema';

export interface SchoolPrintIdentity {
  school_name: string | null;
  npsn: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  logo_url: string | null;
}

const numberFormatter = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 2,
});

function formatArea(area: number | null): string {
  if (area === null || !Number.isFinite(area)) return '-';
  return numberFormatter.format(area);
}

export function FacilityPrintReport({
  items,
  school,
  filterSummary,
}: {
  items: FacilityRow[];
  school: SchoolPrintIdentity | null;
  filterSummary: string | null;
}) {
  const printedDate = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
  }).format(new Date());

  const counts = {
    baik: items.filter((i) => i.condition === 'baik').length,
    rusak_ringan: items.filter((i) => i.condition === 'rusak_ringan').length,
    rusak_sedang: items.filter((i) => i.condition === 'rusak_sedang').length,
    rusak_berat: items.filter((i) => i.condition === 'rusak_berat').length,
  };
  const totalArea = items.reduce((sum, item) => sum + (item.area_m2 ?? 0), 0);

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
          {school?.npsn && (
            <p className="text-[11px] font-medium">NPSN: {school.npsn}</p>
          )}
          {school?.address && (
            <p className="text-[11px] text-neutral-700">{school.address}</p>
          )}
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
          Laporan Data Sarana dan Prasarana Sekolah
        </h2>
        <p className="text-[11px] text-neutral-700">Tanggal cetak: {printedDate}</p>
        {filterSummary && (
          <p className="text-[10px] text-neutral-600">Filter aktif: {filterSummary}</p>
        )}
      </div>

      <div className="grid grid-cols-6 gap-2 border border-neutral-400 rounded p-2.5 text-[10px]">
        <div>
          <div className="text-neutral-600">Total Sarpras</div>
          <div className="font-bold text-xs font-mono">{items.length}</div>
        </div>
        <div>
          <div className="text-neutral-600">Baik</div>
          <div className="font-bold text-xs font-mono">{counts.baik}</div>
        </div>
        <div>
          <div className="text-neutral-600">Rusak Ringan</div>
          <div className="font-bold text-xs font-mono">{counts.rusak_ringan}</div>
        </div>
        <div>
          <div className="text-neutral-600">Rusak Sedang</div>
          <div className="font-bold text-xs font-mono">{counts.rusak_sedang}</div>
        </div>
        <div>
          <div className="text-neutral-600">Rusak Berat</div>
          <div className="font-bold text-xs font-mono">{counts.rusak_berat}</div>
        </div>
        <div>
          <div className="text-neutral-600">Total Luas</div>
          <div className="font-bold text-xs font-mono">
            {numberFormatter.format(totalArea)} m²
          </div>
        </div>
      </div>

      <table className="w-full border-collapse border border-neutral-400 text-[10px]">
        <thead>
          <tr className="bg-neutral-100">
            <th className="border border-neutral-400 px-2 py-1.5 text-center w-8">No</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">
              Nama Sarana/Prasarana
            </th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Kategori</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Kondisi</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-right">Luas (m²)</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Kapasitas</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Lokasi</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Keterangan</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => (
            <tr key={item.id}>
              <td className="border border-neutral-400 px-2 py-1.5 text-center font-mono">
                {idx + 1}
              </td>
              <td className="border border-neutral-400 px-2 py-1.5 font-medium">
                {item.name}
              </td>
              <td className="border border-neutral-400 px-2 py-1.5">
                {FACILITY_CATEGORY_LABELS[item.category]}
              </td>
              <td className="border border-neutral-400 px-2 py-1.5">
                {FACILITY_CONDITION_LABELS[item.condition]}
              </td>
              <td className="border border-neutral-400 px-2 py-1.5 text-right font-mono">
                {formatArea(item.area_m2)}
              </td>
              <td className="border border-neutral-400 px-2 py-1.5">
                {item.capacity || '-'}
              </td>
              <td className="border border-neutral-400 px-2 py-1.5">
                {item.location || '-'}
              </td>
              <td className="border border-neutral-400 px-2 py-1.5">
                {item.description || '-'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <footer className="flex justify-end pt-8">
        <div className="w-60 text-center text-[11px] space-y-14">
          <div>
            <p>{printedDate}</p>
            <p className="mt-1">Mengetahui,</p>
            <p>Kepala Sekolah / Penanggung Jawab Sarpras</p>
          </div>
          <div className="border-b border-black mx-4" />
        </div>
      </footer>
    </section>
  );
}
