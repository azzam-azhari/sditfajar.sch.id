'use client';

import type { ExAttendanceOption, ExAttendanceRecapRow } from './attendance-client';

export interface AttendanceSchoolIdentity {
  school_name: string | null;
  npsn: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  logo_url: string | null;
}

export function ExtracurricularAttendancePrintReport({
  extracurricular,
  academicYearName,
  month,
  recap,
  school,
}: {
  extracurricular: ExAttendanceOption;
  academicYearName: string;
  month: string;
  recap: ExAttendanceRecapRow[];
  school: AttendanceSchoolIdentity | null;
}) {
  const printedDate = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
  }).format(new Date());

  const [yearNum, monthNum] = month.split('-').map(Number);
  const monthLabel =
    yearNum && monthNum
      ? new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(
          new Date(yearNum, monthNum - 1, 1)
        )
      : month;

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
          Rekap Kehadiran Ekstrakurikuler — {extracurricular.name}
        </h2>
        <p className="text-[11px] text-neutral-700">
          Bulan: {monthLabel} · Tahun Ajaran {academicYearName}
        </p>
        <p className="text-[10px] text-neutral-600">
          Jadwal: {extracurricular.scheduleText}
          {extracurricular.location ? ` · Lokasi: ${extracurricular.location}` : ''}
        </p>
      </div>

      <table className="w-full border-collapse border border-neutral-400 text-[10px]">
        <thead>
          <tr className="bg-neutral-100">
            <th className="border border-neutral-400 px-2 py-1.5 text-center w-8">No</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left w-24">NIS</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Nama Murid</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Rombel</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-center w-14">Hadir</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-center w-14">Izin</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-center w-14">Sakit</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-center w-14">Alpa</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-center w-16">% Hadir</th>
          </tr>
        </thead>
        <tbody>
          {recap.map((row, idx) => (
            <tr key={row.studentId}>
              <td className="border border-neutral-400 px-2 py-1.5 text-center font-mono">
                {idx + 1}
              </td>
              <td className="border border-neutral-400 px-2 py-1.5 font-mono">{row.nis}</td>
              <td className="border border-neutral-400 px-2 py-1.5 font-medium">{row.name}</td>
              <td className="border border-neutral-400 px-2 py-1.5">
                {row.classroomName || '-'}
              </td>
              <td className="border border-neutral-400 px-2 py-1.5 text-center font-mono">
                {row.present}
              </td>
              <td className="border border-neutral-400 px-2 py-1.5 text-center font-mono">
                {row.excused}
              </td>
              <td className="border border-neutral-400 px-2 py-1.5 text-center font-mono">
                {row.sick}
              </td>
              <td className="border border-neutral-400 px-2 py-1.5 text-center font-mono">
                {row.absent}
              </td>
              <td className="border border-neutral-400 px-2 py-1.5 text-center font-mono">
                {row.rate === null ? '-' : `${row.rate}%`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <footer className="flex justify-end pt-8">
        <div className="w-60 text-center text-[11px] space-y-14">
          <div>
            <p>{printedDate}</p>
            <p className="mt-1">Pembina / Penanggung Jawab</p>
            <p className="font-semibold">{extracurricular.name}</p>
          </div>
          <div className="border-b border-black mx-4" />
        </div>
      </footer>
    </section>
  );
}
