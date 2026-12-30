'use client';

import type { SchoolPrintIdentity } from '@/app/dashboard/admin/sarana-prasarana/_components/facility-print-report';
import { DAY_LABELS, formatTime } from '@/lib/date';
import { DUTY_DAYS, TEACHER_DUTY_SHIFT_LABELS } from '@/validations/duty-schedule.schema';
import type { TeacherDutyItem } from './teacher-duty-client';

export function TeacherDutyPrintReport({
  items,
  academicYearName,
  school,
}: {
  items: TeacherDutyItem[];
  academicYearName: string;
  school: SchoolPrintIdentity | null;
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
        <h2 className="text-sm font-bold uppercase tracking-wide">Jadwal Piket Guru</h2>
        <p className="text-[11px] text-neutral-700">Tahun Ajaran {academicYearName}</p>
        <p className="text-[10px] text-neutral-600">Tanggal cetak: {printedDate}</p>
      </div>

      <table className="w-full border-collapse border border-neutral-400 text-[10px]">
        <thead>
          <tr className="bg-neutral-100">
            <th className="border border-neutral-400 px-2 py-1.5 text-left w-24">Hari</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Nama Guru</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left w-28">Shift / Jam</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left w-32">Peran</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left w-32">Area Tugas</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Catatan</th>
          </tr>
        </thead>
        <tbody>
          {DUTY_DAYS.map((day) => {
            const dayItems = items
              .filter((item) => item.day_of_week === day)
              .sort((a, b) => a.teacherName.localeCompare(b.teacherName, 'id'));

            if (dayItems.length === 0) {
              return (
                <tr key={day}>
                  <td className="border border-neutral-400 px-2 py-1.5 font-semibold">
                    {DAY_LABELS[day]}
                  </td>
                  <td
                    colSpan={5}
                    className="border border-neutral-400 px-2 py-1.5 text-neutral-500 italic"
                  >
                    Tidak ada jadwal piket
                  </td>
                </tr>
              );
            }

            return dayItems.map((item, idx) => (
              <tr key={item.id}>
                {idx === 0 && (
                  <td
                    rowSpan={dayItems.length}
                    className="border border-neutral-400 px-2 py-1.5 font-semibold align-top"
                  >
                    {DAY_LABELS[day]}
                  </td>
                )}
                <td className="border border-neutral-400 px-2 py-1.5 font-medium">
                  {item.teacherName}
                </td>
                <td className="border border-neutral-400 px-2 py-1.5">
                  <div>{TEACHER_DUTY_SHIFT_LABELS[item.shift]}</div>
                  {item.start_time && item.end_time && (
                    <div className="font-mono text-[9px] text-neutral-600">
                      {formatTime(item.start_time)}–{formatTime(item.end_time)}
                    </div>
                  )}
                </td>
                <td className="border border-neutral-400 px-2 py-1.5">
                  {item.role_label || '-'}
                </td>
                <td className="border border-neutral-400 px-2 py-1.5">
                  {item.duty_area || '-'}
                </td>
                <td className="border border-neutral-400 px-2 py-1.5">{item.notes || '-'}</td>
              </tr>
            ));
          })}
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
