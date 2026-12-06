import Link from 'next/link';
import { requireRole, requirePermission } from '@/lib/supabase/auth-helpers';
import { jakartaMonth, formatDate } from '@/lib/date';
import {
  getTeacherAttendanceRecap,
  isRecapMonth,
  type DailyRow,
  type TeacherRecapRow,
} from '@/lib/data/teacher-attendance-recap';
import { PageHeader } from '@/components/common/page-header';
import { StatusBadge } from '@/components/common/status-badge';
import { ZebraDataTable } from '@/components/common/zebra-data-table';
import { SectionCard } from '@/components/lms/section-card';
import { RecapToolbar } from './_components/recap-toolbar';

export const instant = false;

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border/80 p-3 text-center">
      <div className="font-mono text-xl font-semibold">{value}</div>
      <div className="text-[11px] text-muted-foreground">{label}</div>
    </div>
  );
}

export default async function RekapPresensiGuruPage(props: { searchParams: Promise<{ bulan?: string; guru?: string }> }) {
  await requireRole(['guru']);
  // Fitur berbasis jabatan: hanya jabatan dengan permission laporan.lihat_semua (mis. Kepala Sekolah).
  await requirePermission('laporan.lihat_semua');

  const { bulan, guru } = await props.searchParams;
  const month = isRecapMonth(bulan) ? bulan : jakartaMonth();
  const recap = await getTeacherAttendanceRecap(month);

  const selected = guru ? recap.teachers.find((t) => t.id === guru) ?? null : null;
  const selectedDays = selected ? recap.days.filter((d) => d.teacherId === selected.id) : [];
  const totalPresent = recap.teachers.reduce((sum, t) => sum + t.daysPresent, 0);
  const totalLate = recap.teachers.reduce((sum, t) => sum + t.late, 0);
  const totalMissingOut = recap.teachers.reduce((sum, t) => sum + t.missingCheckOut, 0);
  const totalAbsent = recap.teachers.reduce((sum, t) => sum + t.absent, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rekap Presensi Guru"
        description="Rekap bulanan check-in/check-out seluruh guru aktif. Alpa = hari kerja yang sudah lewat tanpa presensi dan tanpa perizinan disetujui; hari ini belum dihitung. Hari libur nasional belum dikecualikan."
      />

      <RecapToolbar month={month} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Stat label="Guru aktif" value={recap.teachers.length} />
        <Stat label="Total hari hadir" value={totalPresent} />
        <Stat label="Total terlambat" value={totalLate} />
        <Stat label="Tanpa check-out" value={totalMissingOut} />
        <Stat label="Total alpa" value={totalAbsent} />
      </div>

      <SectionCard title={`Ringkasan per Guru · ${month}`} description="Klik nama guru untuk melihat detail harian.">
        <ZebraDataTable<TeacherRecapRow>
          data={recap.teachers}
          keyExtractor={(row) => row.id}
          emptyText="Belum ada data guru aktif."
          columns={[
            {
              header: 'Guru',
              cell: (row) => (
                <Link href={`?bulan=${month}&guru=${row.id}`} scroll={false} className="font-medium text-primary hover:underline">
                  {row.name}
                </Link>
              ),
            },
            { header: 'Hari Hadir', accessorKey: 'daysPresent', isMono: true, align: 'right' },
            { header: 'Tepat Waktu', accessorKey: 'onTime', isMono: true, align: 'right' },
            { header: 'Terlambat', accessorKey: 'late', isMono: true, align: 'right' },
            { header: 'Tanpa Check-out', accessorKey: 'missingCheckOut', isMono: true, align: 'right' },
            { header: 'Izin/Sakit/Cuti', accessorKey: 'leaveDays', isMono: true, align: 'right' },
            { header: 'Alpa', accessorKey: 'absent', isMono: true, align: 'right' },
            { header: 'Rata-rata Check-in', isMono: true, align: 'right', cell: (row) => row.averageCheckIn ?? '-' },
          ]}
        />
      </SectionCard>

      {selected && (
        <SectionCard
          title={`Detail Harian · ${selected.name}`}
          description={`${selected.daysPresent} hari hadir · ${selected.late} terlambat · bulan ${month}`}
        >
          <ZebraDataTable<DailyRow>
            data={selectedDays}
            keyExtractor={(d) => d.date}
            emptyText="Belum ada presensi pada bulan ini."
            columns={[
              { header: 'Tanggal', isMono: true, cell: (d) => formatDate(d.date) },
              {
                header: 'Check-in',
                cell: (d) =>
                  d.checkIn ? (
                    <span className="flex items-center gap-1.5">
                      <span className="font-mono text-xs">{d.checkIn}</span>
                      {!d.isWeekend && <StatusBadge status={d.statusLabel} variant={d.status === 'late' ? 'warning' : 'success'} size="sm" />}
                    </span>
                  ) : (
                    '-'
                  ),
              },
              { header: 'Check-out', isMono: true, cell: (d) => d.checkOut ?? '-' },
              { header: 'Keterangan', cell: (d) => d.note ?? '-' },
            ]}
          />
        </SectionCard>
      )}
    </div>
  );
}
