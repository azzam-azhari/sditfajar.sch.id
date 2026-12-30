'use client';

import type { MeetingAttendanceRow } from '@/actions/meeting.actions';
import type { SchoolPrintIdentity } from '@/app/dashboard/admin/sarana-prasarana/_components/facility-print-report';
import { formatDate, formatTime } from '@/lib/date';
import type { MeetingSummaryOption } from '@/lib/data/meeting';
import { MEETING_ATTENDANCE_LABELS } from '@/validations/meeting.schema';

export function MeetingAttendancePrint({
  items,
  selectedMeeting,
  meetingsById,
  school,
}: {
  items: MeetingAttendanceRow[];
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
        <h2 className="text-sm font-bold uppercase tracking-wide">Daftar Hadir Rapat</h2>
        {selectedMeeting && (
          <p className="text-[11px] font-medium">
            {selectedMeeting.title} · {formatDate(selectedMeeting.meeting_date)} (
            {formatTime(selectedMeeting.start_time)}–{formatTime(selectedMeeting.end_time)})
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
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Nama Peserta</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Jabatan</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Status</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-center w-20">Waktu</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-center w-24">Paraf</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => (
            <tr key={item.id}>
              <td className="border border-neutral-400 px-2 py-2 text-center font-mono">
                {idx + 1}
              </td>
              {!selectedMeeting && (
                <td className="border border-neutral-400 px-2 py-2">
                  {meetingsById.get(item.meeting_id)?.title ?? '-'}
                </td>
              )}
              <td className="border border-neutral-400 px-2 py-2 font-medium">
                {item.participant_name}
              </td>
              <td className="border border-neutral-400 px-2 py-2">
                {item.position_label || '-'}
              </td>
              <td className="border border-neutral-400 px-2 py-2">
                {MEETING_ATTENDANCE_LABELS[item.status]}
              </td>
              <td className="border border-neutral-400 px-2 py-2 text-center font-mono">
                {item.attended_at ? formatTime(item.attended_at) : '-'}
              </td>
              <td className="border border-neutral-400 px-2 py-2" />
            </tr>
          ))}
        </tbody>
      </table>

      <footer className="flex justify-end pt-8">
        <div className="w-60 text-center text-[11px] space-y-14">
          <div>
            <p>{printedDate}</p>
            <p className="mt-1">Pimpinan Rapat,</p>
          </div>
          <div>
            <div className="border-b border-black mx-4" />
            {selectedMeeting?.leader_name && (
              <p className="mt-1 font-medium">{selectedMeeting.leader_name}</p>
            )}
          </div>
        </div>
      </footer>
    </section>
  );
}
