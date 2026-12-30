'use client';

import type { SopRow } from '@/actions/sop.actions';
import { NewsContent } from '@/components/common/news-content';
import { formatDate } from '@/lib/date';
import { SOP_CATEGORY_LABELS, SOP_STATUS_LABELS } from '@/validations/sop.schema';

export interface SopSchoolIdentity {
  school_name: string | null;
  npsn: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  logo_url: string | null;
}

function KopSurat({ school }: { school: SopSchoolIdentity | null }) {
  return (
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
  );
}

export function SopPrintView({
  sop,
  items,
  school,
  filterSummary,
}: {
  sop: SopRow | null;
  items: SopRow[];
  school: SopSchoolIdentity | null;
  filterSummary: string | null;
}) {
  const printedDate = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
  }).format(new Date());

  if (sop) {
    return (
      <section className="hidden print:block bg-white text-black text-xs space-y-5">
        <KopSurat school={school} />

        <div className="text-center space-y-1">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-neutral-600">
            Standar Operasional Prosedur (SOP)
          </p>
          <h2 className="text-base font-bold uppercase tracking-wide">{sop.title}</h2>
        </div>

        <table className="w-full border-collapse border border-neutral-500 text-[11px]">
          <tbody>
            <tr>
              <th className="border border-neutral-500 bg-neutral-100 px-2.5 py-1.5 text-left w-36">
                No. Dokumen / Kode
              </th>
              <td className="border border-neutral-500 px-2.5 py-1.5 font-mono font-semibold">
                {sop.code}
              </td>
              <th className="border border-neutral-500 bg-neutral-100 px-2.5 py-1.5 text-left w-32">
                Versi / Status
              </th>
              <td className="border border-neutral-500 px-2.5 py-1.5">
                v{sop.version} · {SOP_STATUS_LABELS[sop.status]}
              </td>
            </tr>
            <tr>
              <th className="border border-neutral-500 bg-neutral-100 px-2.5 py-1.5 text-left">
                Bidang
              </th>
              <td className="border border-neutral-500 px-2.5 py-1.5">
                {SOP_CATEGORY_LABELS[sop.category]}
              </td>
              <th className="border border-neutral-500 bg-neutral-100 px-2.5 py-1.5 text-left">
                Tanggal Berlaku
              </th>
              <td className="border border-neutral-500 px-2.5 py-1.5 font-mono">
                {formatDate(sop.effective_date)}
              </td>
            </tr>
            <tr>
              <th className="border border-neutral-500 bg-neutral-100 px-2.5 py-1.5 text-left">
                Penanggung Jawab
              </th>
              <td className="border border-neutral-500 px-2.5 py-1.5">
                {sop.responsible_party || '-'}
              </td>
              <th className="border border-neutral-500 bg-neutral-100 px-2.5 py-1.5 text-left">
                Tinjau Ulang
              </th>
              <td className="border border-neutral-500 px-2.5 py-1.5 font-mono">
                {sop.review_date ? formatDate(sop.review_date) : '-'}
              </td>
            </tr>
            <tr>
              <th className="border border-neutral-500 bg-neutral-100 px-2.5 py-1.5 text-left align-top">
                Dasar Hukum / Acuan
              </th>
              <td colSpan={3} className="border border-neutral-500 px-2.5 py-1.5">
                {sop.legal_basis || '-'}
              </td>
            </tr>
          </tbody>
        </table>

        {sop.summary && (
          <div className="space-y-1">
            <h3 className="text-xs font-bold uppercase tracking-wide border-b border-neutral-400 pb-0.5">
              Tujuan &amp; Ruang Lingkup
            </h3>
            <p className="text-[11px] leading-relaxed">{sop.summary}</p>
          </div>
        )}

        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wide border-b border-neutral-400 pb-0.5">
            Prosedur Pelaksanaan
          </h3>
          <NewsContent
            content={sop.content}
            className="text-[11px] leading-relaxed text-black space-y-2.5 [&_h2]:text-xs [&_h2]:text-black [&_h3]:text-[11px] [&_h3]:text-black [&_strong]:text-black"
          />
        </div>

        <footer className="flex justify-between items-end pt-8 text-[11px]">
          <p className="text-[10px] text-neutral-600">Dicetak pada: {printedDate}</p>
          <div className="w-60 text-center space-y-14">
            <div>
              <p>Disahkan oleh,</p>
              <p className="font-semibold">Kepala Sekolah {school?.school_name ?? 'SDIT Fajar'}</p>
            </div>
            <div className="border-b border-black mx-4" />
          </div>
        </footer>
      </section>
    );
  }

  return (
    <section className="hidden print:block bg-white text-black text-xs space-y-5">
      <KopSurat school={school} />

      <div className="text-center space-y-1">
        <h2 className="text-sm font-bold uppercase tracking-wide">
          Daftar Induk Standar Operasional Prosedur (SOP) Sekolah
        </h2>
        <p className="text-[11px] text-neutral-700">Tanggal cetak: {printedDate}</p>
        {filterSummary && (
          <p className="text-[10px] text-neutral-600">Filter aktif: {filterSummary}</p>
        )}
      </div>

      <table className="w-full border-collapse border border-neutral-400 text-[10px]">
        <thead>
          <tr className="bg-neutral-100">
            <th className="border border-neutral-400 px-2 py-1.5 text-center w-8">No</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left w-24">Kode</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Judul SOP</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Bidang</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Penanggung Jawab</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-center w-14">Versi</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left w-24">Berlaku</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left w-20">Status</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => (
            <tr key={item.id}>
              <td className="border border-neutral-400 px-2 py-1.5 text-center font-mono">
                {idx + 1}
              </td>
              <td className="border border-neutral-400 px-2 py-1.5 font-mono font-semibold">
                {item.code}
              </td>
              <td className="border border-neutral-400 px-2 py-1.5 font-medium">{item.title}</td>
              <td className="border border-neutral-400 px-2 py-1.5">
                {SOP_CATEGORY_LABELS[item.category]}
              </td>
              <td className="border border-neutral-400 px-2 py-1.5">
                {item.responsible_party || '-'}
              </td>
              <td className="border border-neutral-400 px-2 py-1.5 text-center font-mono">
                v{item.version}
              </td>
              <td className="border border-neutral-400 px-2 py-1.5 font-mono">
                {formatDate(item.effective_date)}
              </td>
              <td className="border border-neutral-400 px-2 py-1.5">
                {SOP_STATUS_LABELS[item.status]}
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
            <p className="font-semibold">Kepala Sekolah {school?.school_name ?? 'SDIT Fajar'}</p>
          </div>
          <div className="border-b border-black mx-4" />
        </div>
      </footer>
    </section>
  );
}
