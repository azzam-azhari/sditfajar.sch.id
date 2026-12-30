'use client';

import type { SchoolPrintIdentity } from '@/app/dashboard/admin/sarana-prasarana/_components/facility-print-report';
import { formatDate, formatTime } from '@/lib/date';
import {
  MEETING_CATEGORY_LABELS,
  MEETING_STATUS_LABELS,
  MEETING_VISIBILITY_LABELS,
} from '@/validations/meeting.schema';
import type { MeetingWithRelations } from './meeting-schedule-client';

export function MeetingSchedulePrint({
  items,
  school,
}: {
  items: MeetingWithRelations[];
  school: SchoolPrintIdentity | null;
}) {
  const printedDate = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long' }).format(
    new Date()
  );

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
        <h2 className="text-sm font-bold uppercase tracking-wide">Daftar Jadwal Rapat Sekolah</h2>
        <p className="text-[10px] text-neutral-600">Tanggal cetak: {printedDate}</p>
      </div>

      <table className="w-full border-collapse border border-neutral-400 text-[10px]">
        <thead>
          <tr className="bg-neutral-100">
            <th className="border border-neutral-400 px-2 py-1.5 text-center w-8">No</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Judul Rapat</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Tanggal & Jam</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Lokasi</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Pimpinan</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Akses</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Status</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => (
            <tr key={item.id}>
              <td className="border border-neutral-400 px-2 py-1.5 text-center font-mono">
                {idx + 1}
              </td>
              <td className="border border-neutral-400 px-2 py-1.5">
                <div className="font-medium">{item.title}</div>
                <div className="text-[9px] text-neutral-600">
                  {MEETING_CATEGORY_LABELS[item.category]}
                </div>
              </td>
              <td className="border border-neutral-400 px-2 py-1.5 whitespace-nowrap">
                <div>{formatDate(item.meeting_date)}</div>
                <div className="font-mono text-[9px] text-neutral-600">
                  {formatTime(item.start_time)}–{formatTime(item.end_time)}
                </div>
              </td>
              <td className="border border-neutral-400 px-2 py-1.5">{item.location || '-'}</td>
              <td className="border border-neutral-400 px-2 py-1.5">{item.leader_name || '-'}</td>
              <td className="border border-neutral-400 px-2 py-1.5">
                {MEETING_VISIBILITY_LABELS[item.visibility]}
              </td>
              <td className="border border-neutral-400 px-2 py-1.5">
                {MEETING_STATUS_LABELS[item.status]}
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
            <p>Kepala Sekolah</p>
          </div>
          <div className="border-b border-black mx-4" />
        </div>
      </footer>
    </section>
  );
}
