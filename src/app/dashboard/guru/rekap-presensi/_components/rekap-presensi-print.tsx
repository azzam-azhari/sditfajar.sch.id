'use client';

import type { TeacherAttendanceRecap } from '@/lib/data/teacher-attendance-recap';
import { formatMonth } from '@/lib/date';

export interface RecapSchoolIdentity {
  school_name: string | null;
  npsn: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  logo_url: string | null;
}

function formatDateLong(dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return dateStr;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function RekapPresensiPrint({
  recap,
  school,
  todayIso,
  locationSummary,
}: {
  recap: TeacherAttendanceRecap;
  school: RecapSchoolIdentity | null;
  todayIso: string;
  locationSummary: string | null;
}) {
  const printedDateLabel = formatDateLong(todayIso);
  const totalPresent = recap.teachers.reduce((sum, t) => sum + t.daysPresent, 0);
  const totalLate = recap.teachers.reduce((sum, t) => sum + t.late, 0);
  const totalAbsent = recap.teachers.reduce((sum, t) => sum + t.absent, 0);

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
          Rekapitulasi Presensi Guru — {formatMonth(recap.month)}
        </h2>
        <p className="text-[11px] text-neutral-700">Tanggal cetak: {printedDateLabel}</p>
        {locationSummary && (
          <p className="text-[10px] text-neutral-600">Lokasi absensi: {locationSummary}</p>
        )}
      </div>

      <div className="grid grid-cols-4 gap-2 border border-neutral-400 rounded p-2.5 text-[10px]">
        <div>
          <div className="text-neutral-600">Guru Aktif</div>
          <div className="font-bold text-xs font-mono">{recap.teachers.length}</div>
        </div>
        <div>
          <div className="text-neutral-600">Total Hari Hadir</div>
          <div className="font-bold text-xs font-mono">{totalPresent}</div>
        </div>
        <div>
          <div className="text-neutral-600">Total Terlambat</div>
          <div className="font-bold text-xs font-mono">{totalLate}</div>
        </div>
        <div>
          <div className="text-neutral-600">Total Alpa</div>
          <div className="font-bold text-xs font-mono">{totalAbsent}</div>
        </div>
      </div>

      <table className="w-full border-collapse text-[10px]">
        <thead>
          <tr className="bg-neutral-100">
            <th className="border border-neutral-400 px-1.5 py-1.5 text-center w-7">No</th>
            <th className="border border-neutral-400 px-2 py-1.5 text-left">Nama Guru</th>
            <th className="border border-neutral-400 px-1.5 py-1.5 text-center">Hadir</th>
            <th className="border border-neutral-400 px-1.5 py-1.5 text-center">Tepat Waktu</th>
            <th className="border border-neutral-400 px-1.5 py-1.5 text-center">Terlambat</th>
            <th className="border border-neutral-400 px-1.5 py-1.5 text-center">Tanpa Out</th>
            <th className="border border-neutral-400 px-1.5 py-1.5 text-center">Izin/Sakit/Cuti</th>
            <th className="border border-neutral-400 px-1.5 py-1.5 text-center">Alpa</th>
            <th className="border border-neutral-400 px-1.5 py-1.5 text-center">Rata-rata In</th>
          </tr>
        </thead>
        <tbody>
          {recap.teachers.length === 0 ? (
            <tr>
              <td
                colSpan={9}
                className="border border-neutral-400 px-3 py-6 text-center text-neutral-600"
              >
                Belum ada data guru aktif.
              </td>
            </tr>
          ) : (
            recap.teachers.map((t, i) => (
              <tr key={t.id}>
                <td className="border border-neutral-400 px-1.5 py-1.5 text-center">{i + 1}</td>
                <td className="border border-neutral-400 px-2 py-1.5 font-medium">{t.name}</td>
                <td className="border border-neutral-400 px-1.5 py-1.5 text-center font-mono">
                  {t.daysPresent}
                </td>
                <td className="border border-neutral-400 px-1.5 py-1.5 text-center font-mono">
                  {t.onTime}
                </td>
                <td className="border border-neutral-400 px-1.5 py-1.5 text-center font-mono">
                  {t.late}
                </td>
                <td className="border border-neutral-400 px-1.5 py-1.5 text-center font-mono">
                  {t.missingCheckOut}
                </td>
                <td className="border border-neutral-400 px-1.5 py-1.5 text-center font-mono">
                  {t.leaveDays}
                </td>
                <td className="border border-neutral-400 px-1.5 py-1.5 text-center font-mono">
                  {t.absent}
                </td>
                <td className="border border-neutral-400 px-1.5 py-1.5 text-center font-mono">
                  {t.averageCheckIn ?? '-'}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <footer className="grid grid-cols-2 gap-12 pt-8 text-[11px] break-inside-avoid">
        <div className="text-center space-y-14">
          <div>
            <p className="text-neutral-600">Mengetahui,</p>
            <p className="font-semibold">Kepala Sekolah</p>
          </div>
          <div className="border-t border-black pt-1 mx-10">
            <p className="text-[10px] text-neutral-600">
              (................................................)
            </p>
          </div>
        </div>
        <div className="text-center space-y-14">
          <div>
            <p className="text-neutral-600">{printedDateLabel}</p>
            <p className="font-semibold">Admin Kepegawaian</p>
          </div>
          <div className="border-t border-black pt-1 mx-10">
            <p className="text-[10px] text-neutral-600">
              (................................................)
            </p>
          </div>
        </div>
      </footer>
    </section>
  );
}
