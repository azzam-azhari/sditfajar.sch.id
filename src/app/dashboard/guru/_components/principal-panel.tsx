import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import type { Database } from '@/types/database.types';
import { formatTime, jakartaIsoDow, jakartaMonth, jakartaToday, monthRange } from '@/lib/date';
import { ZebraDataTable } from '@/components/common/zebra-data-table';
import { StatusBadge } from '@/components/common/status-badge';
import { SectionCard } from '@/components/lms/section-card';

type TeacherRow = { id: string; profiles: { name: string } | null };
type TeacherAttendanceRow = { teacher_id: string; session: string; status: string; recorded_at: string };

interface TeacherRecap {
  id: string;
  name: string;
  checkIn: TeacherAttendanceRow | null;
  checkOut: TeacherAttendanceRow | null;
}

interface ClassRecap {
  id: string;
  name: string;
  students: number;
  assignments: number;
  completion: number | null;
  averageScore: number | null;
  present: number;
  excused: number;
  sick: number;
  absent: number;
  attendanceRate: number | null;
}

function percent(part: number, total: number): number | null {
  return total > 0 ? Math.round((part / total) * 100) : null;
}

function timeOf(iso: string): string {
  return formatTime(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso))
  );
}

/** Panel jabatan kepala sekolah: rekap presensi seluruh guru/murid dan laporan akademik lintas kelas. */
export async function PrincipalPanel({ activeSemesterId }: { activeSemesterId: string | null }) {
  const supabase = await createClient();
  const today = jakartaToday();
  const isWeekend = jakartaIsoDow() > 5;
  const month = jakartaMonth();
  const { start, end } = monthRange(month);

  const [{ data: teachers }, { data: teacherAttendance }, { data: classRows, error: recapError }] = await Promise.all([
    supabase.from('teachers').select('id, profiles(name)').eq('is_active', true),
    supabase.from('teacher_attendances').select('teacher_id, session, status, recorded_at').eq('attendance_date', today),
    // Hitungan per rombel dilakukan di database (RPC principal_class_recap, RLS pemanggil berlaku);
    // tanpa semester aktif jumlah tugas & pengumpulan bernilai 0.
    supabase.rpc('principal_class_recap', {
      p_semester_id: activeSemesterId,
      p_start: start,
      p_end: end,
    } as Database['public']['Functions']['principal_class_recap']['Args']),
  ]);
  if (recapError) throw new Error(`Gagal memuat rekap kelas: ${recapError.message}`);

  const attendanceRows = (teacherAttendance ?? []) as TeacherAttendanceRow[];
  const teacherRecap: TeacherRecap[] = ((teachers ?? []) as unknown as TeacherRow[])
    .map((t) => ({
      id: t.id,
      name: t.profiles?.name ?? '-',
      checkIn: attendanceRows.find((a) => a.teacher_id === t.id && a.session === 'check_in') ?? null,
      checkOut: attendanceRows.find((a) => a.teacher_id === t.id && a.session === 'check_out') ?? null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const onTime = teacherRecap.filter((t) => t.checkIn?.status === 'present').length;
  const late = teacherRecap.filter((t) => t.checkIn?.status === 'late').length;
  const notYet = teacherRecap.length - onTime - late;

  const classRecap: ClassRecap[] = (classRows ?? []).map((c) => ({
    id: c.classroom_id,
    name: c.name,
    students: c.students,
    assignments: c.assignments,
    completion: percent(c.submitted, c.students * c.assignments),
    averageScore: c.average_score === null ? null : Math.round(Number(c.average_score)),
    present: c.present,
    excused: c.excused,
    sick: c.sick,
    absent: c.absent,
    attendanceRate: percent(c.present, c.attendance_total),
  }));

  return (
    <div className="space-y-6">
      <SectionCard
        title="Kepala Sekolah · Presensi Guru Hari Ini"
        description={
          isWeekend
            ? 'Presensi guru hanya berlaku pada hari kerja (Senin–Jumat).'
            : `Tepat waktu ${onTime} · Terlambat ${late} · Belum check-in ${notYet}`
        }
        action={
          <Link href="/dashboard/guru/rekap-presensi" className="text-xs font-medium text-primary hover:underline">
            Lihat rekap bulanan →
          </Link>
        }
      >
        {isWeekend ? (
          <p className="rounded-lg border border-dashed border-border/80 p-4 text-xs text-muted-foreground">
            Hari ini akhir pekan (Sabtu/Minggu). Presensi guru hanya dapat dicatat pada hari kerja (Senin–Jumat).
          </p>
        ) : (
          <ZebraDataTable<TeacherRecap>
            data={teacherRecap}
            keyExtractor={(row) => row.id}
            emptyText="Belum ada data guru aktif."
            columns={[
              { header: 'Guru', accessorKey: 'name' },
              {
                header: 'Check-in',
                cell: (row) =>
                  row.checkIn ? (
                    <span className="flex items-center gap-1.5">
                      <span className="font-mono text-xs">{timeOf(row.checkIn.recorded_at)}</span>
                      <StatusBadge
                        status={row.checkIn.status === 'late' ? 'Terlambat' : 'Tepat waktu'}
                        variant={row.checkIn.status === 'late' ? 'warning' : 'success'}
                        size="sm"
                      />
                    </span>
                  ) : (
                    <StatusBadge status="Belum" variant="neutral" size="sm" />
                  ),
              },
              {
                header: 'Check-out',
                isMono: true,
                cell: (row) => (row.checkOut ? timeOf(row.checkOut.recorded_at) : '-'),
              },
            ]}
          />
        )}
      </SectionCard>

      <SectionCard
        title="Kepala Sekolah · Laporan Akademik & Presensi Murid per Kelas"
        description={`Pengumpulan dan nilai semester aktif · presensi murid bulan ${month}`}
        action={
          <Link href="/dashboard/sop-sekolah" className="text-xs font-medium text-primary hover:underline">
            Buka SOP Sekolah →
          </Link>
        }
      >
        <ZebraDataTable<ClassRecap>
          data={classRecap}
          keyExtractor={(row) => row.id}
          emptyText="Belum ada rombel pada tahun ajaran aktif."
          columns={[
            { header: 'Kelas', accessorKey: 'name' },
            { header: 'Murid', accessorKey: 'students', isMono: true, align: 'right' },
            { header: 'Tugas', accessorKey: 'assignments', isMono: true, align: 'right' },
            { header: '% Pengumpulan', isMono: true, align: 'right', cell: (row) => (row.completion === null ? '-' : `${row.completion}%`) },
            { header: 'Rata-rata Nilai', isMono: true, align: 'right', cell: (row) => row.averageScore ?? '-' },
            { header: 'H / I / S / A', isMono: true, align: 'right', cell: (row) => `${row.present} / ${row.excused} / ${row.sick} / ${row.absent}` },
            { header: '% Hadir', isMono: true, align: 'right', cell: (row) => (row.attendanceRate === null ? '-' : `${row.attendanceRate}%`) },
          ]}
        />
      </SectionCard>
    </div>
  );
}
