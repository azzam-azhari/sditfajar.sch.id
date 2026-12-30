'use client';

import type {
  MeetingAttendanceRow,
  MeetingFollowUpRow,
  MeetingMinuteRow,
} from '@/actions/meeting.actions';
import type { SchoolPrintIdentity } from '@/app/dashboard/admin/sarana-prasarana/_components/facility-print-report';
import { formatDate, formatTime } from '@/lib/date';
import type { MeetingSummaryOption } from '@/lib/data/meeting';
import {
  MEETING_ATTENDANCE_LABELS,
  MEETING_CATEGORY_LABELS,
  MEETING_FOLLOW_UP_LABELS,
} from '@/validations/meeting.schema';

export function MeetingMinutePrint({
  items,
  meetingsById,
  attendances,
  followUps,
  school,
}: {
  items: MeetingMinuteRow[];
  meetingsById: Map<string, MeetingSummaryOption>;
  attendances: MeetingAttendanceRow[];
  followUps: MeetingFollowUpRow[];
  school: SchoolPrintIdentity | null;
}) {
  const printedDate = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long' }).format(
    new Date()
  );

  return (
    <section className="hidden print:block bg-white text-black text-xs space-y-6">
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

      {items.map((minute, index) => {
        const meeting = meetingsById.get(minute.meeting_id);
        const mAtt = attendances.filter((a) => a.meeting_id === minute.meeting_id);
        const mFu = followUps.filter((f) => f.meeting_id === minute.meeting_id);
        const presentCount = mAtt.filter(
          (a) => a.status === 'present' || a.status === 'late'
        ).length;

        return (
          <article
            key={minute.id}
            className={index > 0 ? 'break-before-page pt-2 space-y-4' : 'space-y-4'}
          >
            <div className="text-center space-y-0.5">
              <h2 className="text-sm font-bold uppercase tracking-wide">Notulen Rapat Resmi</h2>
              <p className="text-[11px] font-medium">{meeting?.title ?? 'Rapat Sekolah'}</p>
            </div>

            <table className="w-full text-[11px] border border-neutral-400 border-collapse">
              <tbody>
                <tr>
                  <td className="border border-neutral-400 px-2.5 py-1 bg-neutral-100 font-semibold w-36">
                    Kategori
                  </td>
                  <td className="border border-neutral-400 px-2.5 py-1">
                    {meeting ? MEETING_CATEGORY_LABELS[meeting.category] : '-'}
                  </td>
                  <td className="border border-neutral-400 px-2.5 py-1 bg-neutral-100 font-semibold w-32">
                    Tanggal
                  </td>
                  <td className="border border-neutral-400 px-2.5 py-1">
                    {meeting ? formatDate(meeting.meeting_date) : '-'}
                  </td>
                </tr>
                <tr>
                  <td className="border border-neutral-400 px-2.5 py-1 bg-neutral-100 font-semibold">
                    Pimpinan Rapat
                  </td>
                  <td className="border border-neutral-400 px-2.5 py-1">
                    {meeting?.leader_name || '-'}
                  </td>
                  <td className="border border-neutral-400 px-2.5 py-1 bg-neutral-100 font-semibold">
                    Waktu / Tempat
                  </td>
                  <td className="border border-neutral-400 px-2.5 py-1">
                    {meeting
                      ? `${formatTime(meeting.start_time)}–${formatTime(meeting.end_time)} · ${meeting.location || '-'}`
                      : '-'}
                  </td>
                </tr>
                <tr>
                  <td className="border border-neutral-400 px-2.5 py-1 bg-neutral-100 font-semibold">
                    Notulis
                  </td>
                  <td className="border border-neutral-400 px-2.5 py-1">
                    {minute.note_taker_name}
                  </td>
                  <td className="border border-neutral-400 px-2.5 py-1 bg-neutral-100 font-semibold">
                    Kehadiran
                  </td>
                  <td className="border border-neutral-400 px-2.5 py-1">
                    {mAtt.length > 0 ? `${presentCount} dari ${mAtt.length} peserta hadir` : '-'}
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="space-y-1">
              <h3 className="font-bold text-[11px] uppercase">I. Pembahasan</h3>
              <p className="whitespace-pre-wrap border border-neutral-300 rounded p-2.5 text-[11px] leading-relaxed">
                {minute.discussion}
              </p>
            </div>

            <div className="space-y-1">
              <h3 className="font-bold text-[11px] uppercase">II. Keputusan Rapat</h3>
              <p className="whitespace-pre-wrap border border-neutral-300 rounded p-2.5 text-[11px] leading-relaxed">
                {minute.decisions}
              </p>
            </div>

            {mFu.length > 0 && (
              <div className="space-y-1">
                <h3 className="font-bold text-[11px] uppercase">III. Tindak Lanjut</h3>
                <table className="w-full border-collapse border border-neutral-400 text-[10px]">
                  <thead>
                    <tr className="bg-neutral-100">
                      <th className="border border-neutral-400 px-2 py-1 text-center w-8">No</th>
                      <th className="border border-neutral-400 px-2 py-1 text-left">Tugas</th>
                      <th className="border border-neutral-400 px-2 py-1 text-left">PJ</th>
                      <th className="border border-neutral-400 px-2 py-1 text-left">Deadline</th>
                      <th className="border border-neutral-400 px-2 py-1 text-left">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mFu.map((f, idx) => (
                      <tr key={f.id}>
                        <td className="border border-neutral-400 px-2 py-1 text-center">
                          {idx + 1}
                        </td>
                        <td className="border border-neutral-400 px-2 py-1">{f.task}</td>
                        <td className="border border-neutral-400 px-2 py-1">{f.assignee_name}</td>
                        <td className="border border-neutral-400 px-2 py-1">
                          {f.due_date ? formatDate(f.due_date) : '-'}
                        </td>
                        <td className="border border-neutral-400 px-2 py-1">
                          {MEETING_FOLLOW_UP_LABELS[f.status]}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {mAtt.length > 0 && (
              <div className="space-y-1">
                <h3 className="font-bold text-[11px] uppercase">
                  {mFu.length > 0 ? 'IV.' : 'III.'} Ringkasan Kehadiran
                </h3>
                <div className="text-[10px] border border-neutral-300 rounded p-2">
                  {mAtt
                    .map(
                      (a) =>
                        `${a.participant_name} (${MEETING_ATTENDANCE_LABELS[a.status]})`
                    )
                    .join(' · ')}
                </div>
              </div>
            )}

            <footer className="grid grid-cols-2 gap-8 pt-8 text-center text-[11px]">
              <div className="space-y-14">
                <div>
                  <p>Mengetahui,</p>
                  <p className="font-medium">Pimpinan Rapat</p>
                </div>
                <div>
                  <div className="border-b border-black mx-8" />
                  <p className="mt-1 font-medium">{meeting?.leader_name || ' '}</p>
                </div>
              </div>
              <div className="space-y-14">
                <div>
                  <p>{printedDate}</p>
                  <p className="font-medium">Notulis</p>
                </div>
                <div>
                  <div className="border-b border-black mx-8" />
                  <p className="mt-1 font-medium">{minute.note_taker_name}</p>
                </div>
              </div>
            </footer>
          </article>
        );
      })}
    </section>
  );
}
