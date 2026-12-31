'use client';

import type {
  LearningToolStudent,
  PairGenderMode,
  RandomPair,
  RandomPairCategory,
} from '@/lib/learning-tools';
import type { SchoolPrintIdentity } from '@/app/dashboard/admin/sarana-prasarana/_components/facility-print-report';

const MODE_LABELS: Record<PairGenderMode, string> = {
  same_gender: 'Sesama Jenis (L–L & P–P)',
  mixed_gender: 'Campuran (L–P)',
  any: 'Bebas Acak',
};

function categoryLabel(category: RandomPairCategory, isTrio: boolean): string {
  const prefix = isTrio ? 'Bertiga · ' : '';
  switch (category) {
    case 'L-L':
      return `${prefix}L–L`;
    case 'P-P':
      return `${prefix}P–P`;
    case 'L-P':
      return `${prefix}L–P`;
    case 'mixed':
      return `${prefix}Campuran`;
    default:
      return `${prefix}Bebas`;
  }
}

export function PairPrintReport({
  school,
  classroomName,
  academicYearName,
  mode,
  pairs,
  unpaired,
  totalPresent,
  totalStudents,
}: {
  school: SchoolPrintIdentity | null;
  classroomName: string;
  academicYearName: string;
  mode: PairGenderMode;
  pairs: RandomPair[];
  unpaired: LearningToolStudent[];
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
          Daftar Pasangan Siswa Acak
        </h2>
        <p className="text-[11px] text-neutral-700">
          Kelas {classroomName} · Tahun Ajaran {academicYearName} · Mode {MODE_LABELS[mode]}
        </p>
        <p className="text-[10px] text-neutral-600">
          {pairs.length} pasangan
          {unpaired.length > 0 ? ` · ${unpaired.length} menunggu pasangan` : ''} ·{' '}
          {totalPresent} dari {totalStudents} siswa hadir · Dicetak {printedDate}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {pairs.map((pair) => (
          <div
            key={pair.index}
            className="break-inside-avoid rounded-md border border-neutral-400 overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-neutral-400 bg-neutral-100 px-3 py-1.5">
              <span className="font-bold text-xs">Pasangan {pair.index}</span>
              <span className="rounded border border-neutral-400 px-1.5 py-0.5 text-[9px] font-semibold uppercase">
                {categoryLabel(pair.category, pair.isTrio)}
              </span>
            </div>
            <ol className="divide-y divide-neutral-200 px-3 py-1">
              {pair.members.map((member, idx) => (
                <li
                  key={member.id}
                  className="flex items-center justify-between gap-2 py-1"
                >
                  <span>
                    <span className="inline-block w-5 text-neutral-500">
                      {idx + 1}.
                    </span>
                    <span className="font-medium">{member.name}</span>
                  </span>
                  {member.gender && (
                    <span className="text-[10px] font-semibold text-neutral-600">
                      {member.gender}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>

      {unpaired.length > 0 && (
        <div className="break-inside-avoid rounded-md border border-dashed border-neutral-500 overflow-hidden">
          <div className="border-b border-neutral-400 bg-neutral-100 px-3 py-1.5 font-bold text-xs">
            Menunggu Pasangan ({unpaired.length} siswa)
          </div>
          <ol className="divide-y divide-neutral-200 px-3 py-1">
            {unpaired.map((student, idx) => (
              <li
                key={student.id}
                className="flex items-center justify-between gap-2 py-1"
              >
                <span>
                  <span className="inline-block w-5 text-neutral-500">
                    {idx + 1}.
                  </span>
                  <span className="font-medium">{student.name}</span>
                </span>
                <span className="text-[10px] text-neutral-600">
                  {student.gender ?? '-'}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
