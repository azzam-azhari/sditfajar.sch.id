import { redirect } from 'next/navigation';
import { getPermissionsForProfile, requireRole } from '@/lib/supabase/auth-helpers';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { getActiveAcademicYear } from '@/lib/data/reference';
import { getTeacherContext } from '@/lib/data/lms';
import { jakartaMonth, jakartaToday, monthRange } from '@/lib/date';
import { EmptyState } from '@/components/common/empty-state';
import { PageHeader } from '@/components/common/page-header';
import {
  ExtracurricularAttendanceClient,
  type ExAttendanceOption,
  type ExAttendanceRecapRow,
  type ExAttendanceRosterRow,
} from './_components/attendance-client';

export const instant = false;

export default async function KehadiranEkstrakurikulerPage(props: {
  searchParams: Promise<{ ekskul?: string; tanggal?: string; bulan?: string; tab?: string }>;
}) {
  const { user, profile } = await requireRole(['super_admin', 'admin', 'guru']);
  const isAdmin = profile.role === 'admin' || profile.role === 'super_admin';
  const params = await props.searchParams;
  const supabase = await createClient();

  const [permissions, teacherCtx, activeYear, { data: school }] = await Promise.all([
    getPermissionsForProfile(profile.id, profile.role),
    profile.role === 'guru' ? getTeacherContext(user.id) : Promise.resolve(null),
    getActiveAcademicYear(),
    supabase
      .from('school_settings')
      .select('school_name, npsn, address, phone, email, logo_url')
      .limit(1)
      .maybeSingle(),
  ]);

  const canViewAllReports = permissions.includes('laporan.lihat_semua');

  const { data: exRows } = await supabase
    .from('extracurriculars')
    .select('id, name, category, schedule_text, coach_teacher_id, coach_name, location')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });

  const options: ExAttendanceOption[] = (exRows ?? [])
    .filter((ex) => {
      if (isAdmin || canViewAllReports) return true;
      return Boolean(teacherCtx && ex.coach_teacher_id === teacherCtx.teacherId);
    })
    .map((ex) => ({
      id: ex.id,
      name: ex.name,
      category: ex.category,
      scheduleText: ex.schedule_text,
      coachName: ex.coach_name,
      location: ex.location,
      canRecord: isAdmin || Boolean(teacherCtx && ex.coach_teacher_id === teacherCtx.teacherId),
    }));

  if (profile.role === 'guru' && !canViewAllReports && options.length === 0) {
    redirect('/dashboard/guru');
  }

  if (!activeYear) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Kehadiran Ekstrakurikuler"
          description="Catat kehadiran per pertemuan dan pantau rekap bulanan."
        />
        <EmptyState
          title="Belum ada Tahun Ajaran aktif"
          description="Hubungi admin sekolah untuk mengaktifkan Tahun Ajaran terlebih dahulu."
        />
      </div>
    );
  }

  if (options.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Kehadiran Ekstrakurikuler"
          description="Catat kehadiran per pertemuan dan pantau rekap bulanan."
        />
        <EmptyState
          title="Belum ada ekstrakurikuler aktif"
          description="Tambahkan kegiatan ekstrakurikuler terlebih dahulu di menu Ekskul & Kokurikuler → Ekstrakurikuler."
        />
      </div>
    );
  }

  const selectedEx = options.find((o) => o.id === params.ekskul) ?? options[0];
  const todayIso = jakartaToday();
  const selectedDate =
    params.tanggal && /^\d{4}-\d{2}-\d{2}$/.test(params.tanggal) && params.tanggal <= todayIso
      ? params.tanggal
      : todayIso;
  const month =
    params.bulan && /^\d{4}-\d{2}$/.test(params.bulan) ? params.bulan : jakartaMonth();
  const { start, end } = monthRange(month);
  const initialTab = params.tab === 'rekap' ? 'rekap' : 'catat';

  // Fetch anggota & kehadiran melalui client ber-RLS terlebih dahulu.
  const [{ data: memberRows }, { data: dailyRows }, { data: monthlyRows }] = await Promise.all([
    supabase
      .from('extracurricular_members')
      .select('student_id')
      .eq('extracurricular_id', selectedEx.id)
      .eq('academic_year_id', activeYear.id)
      .eq('is_active', true),
    supabase
      .from('extracurricular_attendances')
      .select('student_id, status, notes')
      .eq('extracurricular_id', selectedEx.id)
      .eq('attendance_date', selectedDate),
    supabase
      .from('extracurricular_attendances')
      .select('student_id, status')
      .eq('extracurricular_id', selectedEx.id)
      .gte('attendance_date', start)
      .lte('attendance_date', end),
  ]);

  const studentIds = (memberRows ?? []).map((m) => m.student_id);
  // Identitas tampilan (NIS, nama, rombel) dibaca lewat service role terbatas hanya pada
  // student_id yang SUDAH lolos RLS extracurricular_members (sama dengan pola kuitansi & teacher-names).
  const studentInfoMap = new Map<
    string,
    { nis: string; name: string; classroomName: string | null }
  >();
  if (studentIds.length > 0) {
    const { data: stRows } = await createAdminClient()
      .from('students')
      .select(
        'id, nis, profiles(name), class_students(status, left_at, classrooms(name, academic_year_id))'
      )
      .in('id', studentIds);
    for (const s of (stRows ?? []) as Array<{
      id: string;
      nis: string;
      profiles: { name: string } | { name: string }[] | null;
      class_students:
        | Array<{
            status: string;
            left_at: string | null;
            classrooms: { name: string; academic_year_id: string } | null;
          }>
        | null;
    }>) {
      const prof = Array.isArray(s.profiles) ? s.profiles[0] : s.profiles;
      const enrollment = (s.class_students ?? []).find(
        (cs) =>
          cs.status === 'active' &&
          cs.left_at === null &&
          cs.classrooms?.academic_year_id === activeYear.id
      );
      studentInfoMap.set(s.id, {
        nis: s.nis,
        name: prof?.name ?? 'Tanpa Nama',
        classroomName: enrollment?.classrooms?.name ?? null,
      });
    }
  }

  const dailyByStudent = new Map(
    (dailyRows ?? []).map((r) => [r.student_id, { status: r.status, notes: r.notes ?? '' }])
  );

  const roster: ExAttendanceRosterRow[] = studentIds
    .map((studentId) => {
      const info = studentInfoMap.get(studentId);
      const daily = dailyByStudent.get(studentId);
      return {
        studentId,
        nis: info?.nis ?? '-',
        name: info?.name ?? 'Tanpa Nama',
        classroomName: info?.classroomName ?? null,
        status:
          daily?.status === 'present' ||
          daily?.status === 'excused' ||
          daily?.status === 'sick' ||
          daily?.status === 'absent'
            ? daily.status
            : null,
        notes: daily?.notes ?? '',
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));

  const recapCounts = new Map<
    string,
    { present: number; excused: number; sick: number; absent: number }
  >();
  for (const row of monthlyRows ?? []) {
    const cur = recapCounts.get(row.student_id) ?? {
      present: 0,
      excused: 0,
      sick: 0,
      absent: 0,
    };
    if (row.status === 'present') cur.present += 1;
    else if (row.status === 'excused') cur.excused += 1;
    else if (row.status === 'sick') cur.sick += 1;
    else if (row.status === 'absent') cur.absent += 1;
    recapCounts.set(row.student_id, cur);
  }

  const recap: ExAttendanceRecapRow[] = roster.map((r) => {
    const c = recapCounts.get(r.studentId) ?? { present: 0, excused: 0, sick: 0, absent: 0 };
    const total = c.present + c.excused + c.sick + c.absent;
    return {
      studentId: r.studentId,
      nis: r.nis,
      name: r.name,
      classroomName: r.classroomName,
      present: c.present,
      excused: c.excused,
      sick: c.sick,
      absent: c.absent,
      rate: total > 0 ? Math.round((c.present / total) * 100) : null,
    };
  });

  return (
    <ExtracurricularAttendanceClient
      key={`${selectedEx.id}:${selectedDate}:${month}`}
      options={options}
      selected={selectedEx}
      academicYearId={activeYear.id}
      academicYearName={activeYear.name}
      selectedDate={selectedDate}
      todayIso={todayIso}
      month={month}
      roster={roster}
      recap={recap}
      school={school}
      isAdmin={isAdmin}
      initialTab={initialTab}
    />
  );
}
