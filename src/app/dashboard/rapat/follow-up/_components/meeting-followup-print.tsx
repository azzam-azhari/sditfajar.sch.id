'use client';

import type { MeetingFollowUpRow } from '@/actions/meeting.actions';
import type { SchoolPrintIdentity } from '@/app/dashboard/admin/sarana-prasarana/_components/facility-print-report';
import { formatDate } from '@/lib/date';
import type { MeetingSummaryOption } from '@/lib/data/meeting';
import { MEETING_FOLLOW_UP_LABELS } from '@/validations/meeting.schema';

export function MeetingFollowUpPrint({
  items,
  selectedMeeting,
  meetingsById,
  school,
}: {
  items: MeetingFollowUpRow[];
  selectedMeeting: MeetingSummaryOption | null;
  meetingsById: Map<string, MeetingSummaryOption>;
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
        <h2 className="text-sm font-bold uppercase tracking-wide">
          Laporan Tindak Lanjut (Follow Up) Rapat
        </h2>
        {selectedMeeting && (
          <p className="text-[11px] font-medium">
            {selectedMeeting.title} · {formatDate(selectedMeeting.meeting_date)}
          </p>
        )}
        <p className="text-[10px] text-neutral-600">Tanggal cetak: {printedDate}</p>
      </div>

      <table className="w-full border-collapse border border-neutral-400 text-[10px]">
        <thead>
          <tr className="bg-neutral-100">
            <th className="border border-neutral-400 px-2 py-1.5 text-center w-8">No</th>
            {!selectedMeeting && (
              <th className="border border-neutral-400 px-2 py-1.5 text-left">Rapat</th>
            )}
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Tugas</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Penanggung Jawab</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Deadline</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Status</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Selesai</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => (
            <tr key={item.id}>
              <td className="border border-neutral-400 px-2 py-1.5 text-center font-mono">
                {idx + 1}
              </td>
              {!selectedMeeting && (
                <td className="border border-neutral-400 px-2 py-1.5">
                  {meetingsById.get(item.meeting_id)?.title ?? '-'}
                </td>
              )}
              <td className="border border-neutral-400 px-2 py-1.5">
                <div className="font-medium">{item.task}</div>
                {item.notes && (
                  <div className="text-[9px] text-neutral-600 mt-0.5">{item.notes}</div>
                )}
              </td>
              <td className="border border-neutral-400 px-2 py-1.5">{item.assignee_name}</td>
              <td className="border border-neutral-400 px-2 py-1.5 whitespace-nowrap">
                {item.due_date ? formatDate(item.due_date) : '-'}
              </td>
              <td className="border border-neutral-400 px-2 py-1.5">
                {MEETING_FOLLOW_UP_LABELS[item.status]}
              </td>
              <td className="border border-neutral-400 px-2 py-1.5 whitespace-nowrap">
                {item.completed_date ? formatDate(item.completed_date) : '-'}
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
