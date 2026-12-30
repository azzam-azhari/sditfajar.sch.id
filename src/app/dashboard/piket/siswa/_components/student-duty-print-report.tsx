'use client';

import type { SchoolPrintIdentity } from '@/app/dashboard/admin/sarana-prasarana/_components/facility-print-report';
import { DAY_LABELS } from '@/lib/date';
import type { StudentDutyItem } from './student-duty-client';

export function StudentDutyPrintReport({
  items,
  days,
  classroomName,
  homeroomTeacherName,
  academicYearName,
  school,
}: {
  items: StudentDutyItem[];
  days: readonly number[];
  classroomName: string;
  homeroomTeacherName: string | null;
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
        <h2 className="text-base font-bold uppercase tracking-wide">
          Jadwal Piket Kelas {classroomName}
        </h2>
        <p className="text-[11px] text-neutral-700">
          Tahun Ajaran {academicYearName}
          {homeroomTeacherName ? ` · Wali Kelas: ${homeroomTeacherName}` : ''}
        </p>
        <p className="text-[10px] text-neutral-600">Tanggal cetak: {printedDate}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {days.map((day) => {
          const dayItems = items
            .filter((item) => item.day_of_week === day)
            .sort(
              (a, b) =>
                Number(b.is_leader) - Number(a.is_leader) ||
                a.studentName.localeCompare(b.studentName, 'id')
            );

          return (
            <div key={day} className="border border-neutral-500 rounded overflow-hidden">
              <div className="bg-neutral-200 border-b border-neutral-500 px-3 py-1.5 text-center font-bold uppercase text-[11px]">
                {DAY_LABELS[day]}
              </div>
              <div className="p-2.5">
                {dayItems.length === 0 ? (
                  <p className="text-center text-[10px] text-neutral-500 italic py-2">
                    Belum ada jadwal
                  </p>
                ) : (
                  <ol className="space-y-1 text-[11px]">
                    {dayItems.map((item, idx) => (
                      <li key={item.id} className="flex items-start gap-1.5">
                        <span className="font-mono text-[10px] text-neutral-600 w-4 shrink-0">
                          {idx + 1}.
                        </span>
                        <div className="min-w-0">
                          <span className="font-medium">
                            {item.studentName}
                            {item.is_leader ? ' (Ketua)' : ''}
                          </span>
                          {item.task_label && (
                            <span className="block text-[9px] text-neutral-600">
                              {item.task_label}
                            </span>
                          )}
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <footer className="flex justify-end pt-8">
        <div className="w-60 text-center text-[11px] space-y-14">
          <div>
            <p>{printedDate}</p>
            <p className="mt-1">Wali Kelas {classroomName},</p>
          </div>
          <div>
            <div className="border-b border-black mx-4" />
            {homeroomTeacherName && (
              <p className="mt-1 font-medium">{homeroomTeacherName}</p>
            )}
          </div>
        </div>
      </footer>
    </section>
  );
}
