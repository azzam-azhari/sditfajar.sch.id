import { redirect } from 'next/navigation';
import { getPermissionsForProfile, requireRole } from '@/lib/supabase/auth-helpers';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { getActiveAcademicYear } from '@/lib/data/reference';
import {
  getParentChildren,
  getStudentContext,
  getTeacherContext,
  resolveSelectedChild,
} from '@/lib/data/lms';
import { withTeacherNames } from '@/lib/data/teacher-names';
import { EmptyState } from '@/components/common/empty-state';
import { PageHeader } from '@/components/common/page-header';
import { ChildSelector } from '@/components/lms/child-selector';
import type { StudentDutyRow } from '@/actions/duty-schedule.actions';
import {
  StudentDutyClient,
  type DutyClassroomOption,
  type DutyStudentOption,
  type StudentDutyItem,
} from './_components/student-duty-client';

export const instant = false;

interface StudentMetaRow {
  id: string;
  nis: string;
  profiles: { name: string } | { name: string }[] | null;
}

export default async function PiketSiswaPage(props: {
  searchParams: Promise<{ kelas?: string; anak?: string }>;
}) {
  const { user, profile } = await requireRole([
    'super_admin',
    'admin',
    'guru',
    'murid',
    'wali_murid',
  ]);
  const params = await props.searchParams;
  const supabase = await createClient();
  const isAdmin = profile.role === 'admin' || profile.role === 'super_admin';

  const [activeYear, { data: school }, permissions] = await Promise.all([
    getActiveAcademicYear(),
    supabase
      .from('school_settings')
      .select('school_name, npsn, address, phone, email, logo_url')
      .limit(1)
      .maybeSingle(),
    getPermissionsForProfile(profile.id, profile.role),
  ]);

  if (!activeYear) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Jadwal Piket Siswa"
          description="Jadwal piket kebersihan harian per rombel."
        />
        <EmptyState
          title="Belum ada Tahun Ajaran aktif"
          description="Hubungi admin sekolah untuk mengaktifkan Tahun Ajaran terlebih dahulu."
        />
      </div>
    );
  }

  let classrooms: DutyClassroomOption[] = [];
  let selectedClassroom: DutyClassroomOption | null = null;
  let canManage = false;
  let highlightStudentId: string | null = null;
  let parentChildren: { studentId: string; name: string; classroomName: string | null }[] = [];
  let pageTitle = 'Jadwal Piket Siswa';
  let pageEmptyDesc = 'Belum ada rombel pada tahun ajaran aktif.';

  if (isAdmin) {
    const { data: roomRows } = await supabase
      .from('classrooms')
      .select('id, name, homeroom_teacher_id')
      .eq('academic_year_id', activeYear.id)
      .order('name');
    classrooms = (roomRows ?? []).map((r) => ({
      id: r.id,
      name: r.name,
      homeroomTeacherId: r.homeroom_teacher_id,
    }));
    selectedClassroom = classrooms.find((c) => c.id === params.kelas) ?? classrooms[0] ?? null;
    canManage = Boolean(selectedClassroom);
  } else if (profile.role === 'guru') {
    const canViewAll = permissions.includes('laporan.lihat_semua');
    const teacherCtx = await getTeacherContext(user.id);
    const homeroomIds = new Set((teacherCtx?.homerooms ?? []).map((h) => h.id));

    if (canViewAll) {
      const { data: roomRows } = await supabase
        .from('classrooms')
        .select('id, name, homeroom_teacher_id')
        .eq('academic_year_id', activeYear.id)
        .order('name');
      classrooms = (roomRows ?? []).map((r) => ({
        id: r.id,
        name: r.name,
        homeroomTeacherId: r.homeroom_teacher_id,
      }));
      selectedClassroom = classrooms.find((c) => c.id === params.kelas) ?? classrooms[0] ?? null;
      canManage = Boolean(selectedClassroom && homeroomIds.has(selectedClassroom.id));
    } else if (homeroomIds.size > 0) {
      const { data: roomRows } = await supabase
        .from('classrooms')
        .select('id, name, homeroom_teacher_id')
        .eq('academic_year_id', activeYear.id)
        .in('id', [...homeroomIds])
        .order('name');
      classrooms = (roomRows ?? []).map((r) => ({
        id: r.id,
        name: r.name,
        homeroomTeacherId: r.homeroom_teacher_id,
      }));
      selectedClassroom = classrooms.find((c) => c.id === params.kelas) ?? classrooms[0] ?? null;
      canManage = Boolean(selectedClassroom);
    } else {
      redirect('/dashboard/piket/guru');
    }
  } else if (profile.role === 'murid') {
    pageTitle = 'Jadwal Piket Kelas';
    pageEmptyDesc = 'Anda belum terdaftar pada rombel aktif.';
    const student = await getStudentContext(user.id);
    if (student?.classroom) {
      const { data: room } = await supabase
        .from('classrooms')
        .select('id, name, homeroom_teacher_id')
        .eq('id', student.classroom.id)
        .maybeSingle();
      if (room) {
        selectedClassroom = {
          id: room.id,
          name: room.name,
          homeroomTeacherId: room.homeroom_teacher_id,
        };
        classrooms = [selectedClassroom];
      }
      highlightStudentId = student.studentId;
    }
  } else {
    pageTitle = 'Jadwal Piket Kelas Anak';
    pageEmptyDesc = 'Anak Anda belum terdaftar pada rombel aktif.';
    const children = await getParentChildren(user.id);
    parentChildren = children.map((c) => ({
      studentId: c.studentId,
      name: c.name,
      classroomName: c.classroom?.name ?? null,
    }));
    const child = resolveSelectedChild(children, params.anak);
    if (child?.classroom) {
      const { data: room } = await supabase
        .from('classrooms')
        .select('id, name, homeroom_teacher_id')
        .eq('id', child.classroom.id)
        .maybeSingle();
      if (room) {
        selectedClassroom = {
          id: room.id,
          name: room.name,
          homeroomTeacherId: room.homeroom_teacher_id,
        };
        classrooms = [selectedClassroom];
      }
      highlightStudentId = child.studentId;
    } else if (!child) {
      pageEmptyDesc = 'Belum ada anak yang terhubung dengan akun Anda.';
    }
  }

  if (!selectedClassroom) {
    return (
      <div className="space-y-6">
        <PageHeader
          title={pageTitle}
          description={`Tahun Ajaran ${activeYear.name}`}
        >
          {profile.role === 'wali_murid' && parentChildren.length > 0 && (
            <ChildSelector
              childrenList={parentChildren}
              selectedId={params.anak ?? parentChildren[0].studentId}
            />
          )}
        </PageHeader>
        <EmptyState title="Belum ada jadwal piket" description={pageEmptyDesc} />
      </div>
    );
  }

  // Query jadwal lewat client ber-RLS terlebih dahulu.
  const [{ data: dutyRows }, { data: rosterRows }, homeroomEnriched] = await Promise.all([
    supabase
      .from('student_duty_schedules')
      .select(
        'id, academic_year_id, classroom_id, day_of_week, student_id, is_leader, task_label, notes, created_at, updated_at'
      )
      .eq('classroom_id', selectedClassroom.id)
      .order('day_of_week', { ascending: true })
      .order('is_leader', { ascending: false }),
    canManage
      ? supabase
          .from('class_students')
          .select('student_id')
          .eq('classroom_id', selectedClassroom.id)
          .eq('status', 'active')
          .is('left_at', null)
      : Promise.resolve({ data: [] }),
    selectedClassroom.homeroomTeacherId
      ? withTeacherNames([{ teacher_id: selectedClassroom.homeroomTeacherId }])
      : Promise.resolve([]),
  ]);

  const homeroomTeacherName = homeroomEnriched[0]?.teachers?.profiles?.name ?? null;
  const rosterStudentIds = (rosterRows ?? []).map((r) => r.student_id);
  const dutyStudentIds = (dutyRows ?? []).map((r) => r.student_id);
  const allStudentIds = [...new Set([...dutyStudentIds, ...rosterStudentIds])];

  // Ambil HANYA id, nis, dan nama profil untuk student_id yang lolos RLS / anggota rombel terkelola.
  const studentMetaMap = new Map<string, { name: string; nis: string }>();
  if (allStudentIds.length > 0) {
    const { data: metaRows } = await createAdminClient()
      .from('students')
      .select('id, nis, profiles(name)')
      .in('id', allStudentIds);

    for (const row of (metaRows ?? []) as unknown as StudentMetaRow[]) {
      const p = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      studentMetaMap.set(row.id, {
        name: p?.name ?? 'Siswa',
        nis: row.nis,
      });
    }
  }

  const items: StudentDutyItem[] = ((dutyRows ?? []) as StudentDutyRow[]).map((row) => {
    const meta = studentMetaMap.get(row.student_id);
    return {
      ...row,
      studentName: meta?.name ?? 'Siswa',
      nis: meta?.nis ?? '-',
    };
  });

  const rosterStudents: DutyStudentOption[] = [...new Set(rosterStudentIds)]
    .map((id) => {
      const meta = studentMetaMap.get(id);
      return {
        id,
        name: meta?.name ?? 'Siswa',
        nis: meta?.nis ?? '-',
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));

  return (
    <StudentDutyClient
      key={selectedClassroom.id}
      title={pageTitle}
      activeYear={activeYear}
      school={school}
      classrooms={classrooms}
      selectedClassroom={selectedClassroom}
      homeroomTeacherName={homeroomTeacherName}
      initialItems={items}
      rosterStudents={rosterStudents}
      canManage={canManage}
      highlightStudentId={highlightStudentId}
      highlightLabel={profile.role === 'wali_murid' ? 'Anak Saya' : 'Saya'}
      parentChildren={profile.role === 'wali_murid' ? parentChildren : undefined}
    />
  );
}
