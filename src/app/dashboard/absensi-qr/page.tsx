import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { jakartaToday } from '@/lib/date';
import { formatJakartaTimeHHMM, normalizeQrDeadline } from '@/lib/student-qr';
import { QrAttendanceClient, type QrAttendanceRow } from './_components/qr-attendance-client';

export const instant = false;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

interface AttendanceQueryRow {
  id: string;
  student_id: string;
  classroom_id: string | null;
  attendance_date: string;
  check_in_at: string | null;
  check_in_status: string | null;
  check_out_at: string | null;
  notes: string | null;
  students:
    | {
        nis: string;
        profiles:
          | { name: string | null; avatar_url: string | null }
          | { name: string | null; avatar_url: string | null }[]
          | null;
      }
    | {
        nis: string;
        profiles:
          | { name: string | null; avatar_url: string | null }
          | { name: string | null; avatar_url: string | null }[]
          | null;
      }[]
    | null;
  classrooms: { id: string; name: string } | { id: string; name: string }[] | null;
}

export default async function QrAttendancePage(props: {
  searchParams: Promise<{ tanggal?: string }>;
}) {
  const { profile } = await requireRole(['super_admin', 'admin', 'guru']);
  const role = profile.role;
  const params = await props.searchParams;
  const today = jakartaToday();
  const selectedDate = DATE_RE.test(params.tanggal ?? '') ? params.tanggal! : today;

  const supabase = await createClient();

  const [{ data: settings }, { data: activeYear }] = await Promise.all([
    supabase
      .from('school_settings')
      .select('school_name, logo_url, qr_check_in_deadline')
      .limit(1)
      .maybeSingle(),
    supabase
      .from('academic_years')
      .select('id')
      .eq('is_active', true)
      .limit(1)
      .maybeSingle(),
  ]);

  let classroomsQuery = supabase
    .from('classrooms')
    .select('id, name')
    .eq('is_active', true)
    .order('name', { ascending: true });
  if (activeYear?.id) {
    classroomsQuery = classroomsQuery.eq('academic_year_id', activeYear.id);
  }

  const [{ data: classrooms }, { data: recordsRaw }] = await Promise.all([
    classroomsQuery,
    supabase
      .from('student_qr_attendances')
      .select(
        `id, student_id, classroom_id, attendance_date, check_in_at, check_in_status, check_out_at, notes,
         students ( nis, profiles ( name, avatar_url ) ),
         classrooms ( id, name )`
      )
      .eq('attendance_date', selectedDate)
      .order('updated_at', { ascending: false }),
  ]);

  const deadline = normalizeQrDeadline(settings?.qr_check_in_deadline);
  const canManageSettings = role === 'super_admin' || role === 'admin';

  const records: QrAttendanceRow[] = (
    (recordsRaw ?? []) as unknown as AttendanceQueryRow[]
  ).map((row) => {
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
      attendanceDate: row.attendance_date,
      checkInAt: row.check_in_at,
      checkInTime: row.check_in_at ? formatJakartaTimeHHMM(row.check_in_at) : null,
      checkInStatus:
        row.check_in_status === 'late'
          ? 'late'
          : row.check_in_status === 'on_time'
            ? 'on_time'
            : null,
      checkOutAt: row.check_out_at,
      checkOutTime: row.check_out_at ? formatJakartaTimeHHMM(row.check_out_at) : null,
      notes: row.notes,
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          Absensi Murid Scan QR Code
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Pemindaian absensi harian masuk kelas (batas {deadline} WIB) dan pulang siswa menggunakan kamera atau scanner QR USB.
        </p>
      </div>

      <QrAttendanceClient
        key={selectedDate}
        school={{
          name: settings?.school_name || 'SDIT Fajar',
          logoUrl: settings?.logo_url ?? null,
        }}
        selectedDate={selectedDate}
        todayDate={today}
        initialDeadline={deadline}
        canManageSettings={canManageSettings}
        classrooms={(classrooms ?? []).map((c) => ({ id: c.id, name: c.name }))}
        initialRecords={records}
      />
    </div>
  );
}
