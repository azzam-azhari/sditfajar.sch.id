'use client';

import type { RandomGroup } from '@/lib/learning-tools';
import type { SchoolPrintIdentity } from '@/app/dashboard/admin/sarana-prasarana/_components/facility-print-report';

export function GroupPrintReport({
  school,
  classroomName,
  academicYearName,
  groups,
  totalPresent,
  totalStudents,
}: {
  school: SchoolPrintIdentity | null;
  classroomName: string;
  academicYearName: string;
  groups: RandomGroup[];
  totalPresent: number;
  totalStudents: number;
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
          Daftar Pembagian Kelompok Belajar
        </h2>
        <p className="text-[11px] text-neutral-700">
          Kelas {classroomName} · Tahun Ajaran {academicYearName}
        </p>
        <p className="text-[10px] text-neutral-600">
          {groups.length} kelompok · {totalPresent} dari {totalStudents} siswa hadir · Dicetak {printedDate}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {groups.map((group) => {
          const maleCount = group.members.filter((m) => m.gender === 'L').length;
          const femaleCount = group.members.filter((m) => m.gender === 'P').length;
          return (
            <div
              key={group.index}
              className="break-inside-avoid rounded-md border border-neutral-400 overflow-hidden"
            >
              <div className="flex items-center justify-between border-b border-neutral-400 bg-neutral-100 px-3 py-1.5">
                <span className="font-bold text-xs">Kelompok {group.index}</span>
                <span className="text-[10px] text-neutral-700">
                  {group.members.length} siswa
                  {maleCount > 0 || femaleCount > 0 ? ` (${maleCount}L / ${femaleCount}P)` : ''}
                </span>
              </div>
              <ol className="divide-y divide-neutral-200 px-3 py-1">
                {group.members.map((member, idx) => {
                  const isLeader = member.id === group.leaderId;
                  return (
                    <li
                      key={member.id}
                      className="flex items-center justify-between gap-2 py-1"
                    >
                      <span>
                        <span className="inline-block w-5 text-neutral-500">{idx + 1}.</span>
                        <span className={isLeader ? 'font-bold' : ''}>{member.name}</span>
                        {isLeader && (
                          <span className="ml-1.5 rounded border border-neutral-500 px-1 py-0.5 text-[9px] font-semibold uppercase">
                            Ketua
                          </span>
                        )}
                      </span>
                      {member.gender && (
                        <span className="text-[10px] text-neutral-600">{member.gender}</span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          );
        })}
      </div>
    </section>
  );
}
