import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { getTeacherContext } from '@/lib/data/lms';
import { jakartaToday } from '@/lib/date';
import { formatJakartaTimeHHMM, normalizeQrDeadline } from '@/lib/student-qr';
import { PageHeader } from '@/components/common/page-header';
import { EmptyState } from '@/components/common/empty-state';
import {
  ReadonlyQrAttendanceView,
  type ReadonlyQrRow,
} from './_components/readonly-qr-attendance-view';

export const instant = false;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export default async function PresensiSiswaPage(props: {
  searchParams: Promise<{ tanggal?: string }>;
}) {
  const { user } = await requireRole(['guru']);
  const ctx = await getTeacherContext(user.id);
  if (!ctx) {
    return (
      <EmptyState
        title="Profil guru belum terhubung"
        description="Hubungi admin sekolah."
      />
    );
  }

  const params = await props.searchParams;
  const today = jakartaToday();
  const selectedDate = DATE_RE.test(params.tanggal ?? '') ? params.tanggal! : today;

  // Gabungkan kelas yang diampu dan kelas binaan wali kelas
  const classMap = new Map<string, string>();
  for (const a of ctx.assignments) classMap.set(a.classroom.id, a.classroom.name);
  for (const h of ctx.homerooms) classMap.set(h.id, h.name);
  const classrooms = Array.from(classMap, ([id, name]) => ({ id, name })).sort((a, b) =>
    a.name.localeCompare(b.name, 'id')
  );
  const classIds = classrooms.map((c) => c.id);

  const supabase = await createClient();
  const [{ data: settings }, { data: recordsRaw }] = await Promise.all([
    supabase
      .from('school_settings')
      .select('qr_check_in_deadline')
      .limit(1)
      .maybeSingle(),
    classIds.length > 0
      ? supabase
          .from('student_qr_attendances')
          .select(
            `id, student_id, classroom_id, check_in_at, check_in_status, check_out_at, notes,
             students ( nis, profiles ( name, avatar_url ) ),
             classrooms ( id, name )`
          )
          .eq('attendance_date', selectedDate)
          .in('classroom_id', classIds)
          .order('updated_at', { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);

  const deadline = normalizeQrDeadline(settings?.qr_check_in_deadline);
  const rows: ReadonlyQrRow[] = (recordsRaw ?? []).map((row) => {
    const studentObj = Array.isArray(row.students) ? row.students[0] : row.students;
    const profileObj = studentObj
      ? Array.isArray(studentObj.profiles)
        ? studentObj.profiles[0]
        : studentObj.profiles
      : null;
    const roomObj = Array.isArray(row.classrooms) ? row.classrooms[0] : row.classrooms;
    return {
      id: row.id,
      studentId: row.student_id,
      studentName: profileObj?.name ?? 'Siswa',
      nis: studentObj?.nis ?? '-',
      avatarUrl: profileObj?.avatar_url ?? null,
      classroomId: roomObj?.id ?? row.classroom_id ?? null,
      classroomName: roomObj?.name ?? null,
      checkInTime: row.check_in_at ? formatJakartaTimeHHMM(row.check_in_at) : null,
      checkInStatus:
        row.check_in_status === 'late'
          ? 'late'
          : row.check_in_status === 'on_time'
            ? 'on_time'
            : null,
      checkOutTime: row.check_out_at ? formatJakartaTimeHHMM(row.check_out_at) : null,
      notes: row.notes,
    };
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kehadiran Murid"
        description="Rekap kehadiran harian siswa (hanya-baca) yang terpusat dari Absensi QR Murid."
      />
      <ReadonlyQrAttendanceView
        selectedDate={selectedDate}
        todayDate={today}
        deadline={deadline}
        classrooms={classrooms}
        rows={rows}
      />
    </div>
  );
}
