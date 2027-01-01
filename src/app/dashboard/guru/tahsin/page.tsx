import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { getActiveAcademicYear } from '@/lib/data/reference';
import { getTeacherContext } from '@/lib/data/lms';
import {
  getActiveTahsinLinks,
  getLatestQuranRecords,
  type TahsinRecordView,
} from '@/lib/data/tahfidz';
import { jakartaToday } from '@/lib/date';
import { PageHeader } from '@/components/common/page-header';
import { EmptyState } from '@/components/common/empty-state';
import {
  TahsinSimpleClient,
  type TahsinCandidateOption,
  type TahsinStudentRow,
} from './_components/tahsin-client';

export const instant = false;

type MemberRow = {
  student_id: string;
  classroom_id: string;
  classrooms: { name: string } | null;
  students: { nis: string; profiles: { name: string } | null } | null;
};

export default async function GuruTahsinPage() {
  const { user } = await requireRole(['guru']);
  const ctx = await getTeacherContext(user.id);
  if (!ctx) {
    return (
      <EmptyState
        title="Profil guru belum terhubung"
        description="Hubungi admin sekolah untuk menautkan akun guru Anda."
      />
    );
  }

  const isCoordinator = ctx.permissions.includes('tahfidz.koordinator');
  const isTahsinTeacher = ctx.permissions.includes('tahsin.pengajar');
  const homeroomIds = new Set(ctx.homerooms.map((h) => h.id));

  const loadAll = isCoordinator || isTahsinTeacher;
  const supabase = await createClient();
  const activeYear = await getActiveAcademicYear();

  let memberQuery = supabase
    .from('class_students')
    .select(
      'student_id, classroom_id, classrooms!inner(name, academic_year_id), students(nis, profiles(name))'
    )
    .eq('status', 'active')
    .is('left_at', null)
    .eq(
      'classrooms.academic_year_id',
      activeYear?.id ?? '00000000-0000-0000-0000-000000000000'
    );

  if (!loadAll) {
    memberQuery = memberQuery.in(
      'classroom_id',
      homeroomIds.size ? [...homeroomIds] : ['00000000-0000-0000-0000-000000000000']
    );
  }

  const [links, { data: members }] = await Promise.all([
    loadAll ? getActiveTahsinLinks() : Promise.resolve([]),
    memberQuery,
  ]);

  const myLinks = links.filter((l) => l.teacher_id === ctx.teacherId);
  const myLinkByStudent = new Map(myLinks.map((l) => [l.student_id, l.id]));
  const heldBy = new Map(links.map((l) => [l.student_id, l.teacherName]));

  // Deduplikasi siswa aktif
  const studentMap = new Map<
    string,
    { studentId: string; name: string; nis: string; classroom: string; classroomId: string }
  >();
  for (const m of (members ?? []) as unknown as MemberRow[]) {
    if (!studentMap.has(m.student_id)) {
      studentMap.set(m.student_id, {
        studentId: m.student_id,
        name: m.students?.profiles?.name ?? '-',
        nis: m.students?.nis ?? '-',
        classroom: m.classrooms?.name ?? '-',
        classroomId: m.classroom_id,
      });
    }
  }
  const allStudents = Array.from(studentMap.values()).sort((a, b) =>
    a.name.localeCompare(b.name, 'id-ID')
  );

  const visibleIds = isCoordinator
    ? allStudents.map((s) => s.studentId)
    : isTahsinTeacher
      ? Array.from(myLinkByStudent.keys())
      : allStudents.map((s) => s.studentId);

  const latestMap = visibleIds.length
    ? (await getLatestQuranRecords(visibleIds)).tahsin
    : new Map<string, TahsinRecordView>();

  const toRow = (
    s: { studentId: string; name: string; nis: string; classroom: string },
    linkId: string | null
  ): TahsinStudentRow => ({
    studentId: s.studentId,
    name: s.name,
    nis: s.nis,
    classroom: s.classroom,
    linkId,
    coachName: heldBy.get(s.studentId) ?? null,
    lastRecord: latestMap.get(s.studentId) ?? null,
  });

  const allRows: TahsinStudentRow[] = isCoordinator
    ? allStudents.map((s) => toRow(s, myLinkByStudent.get(s.studentId) ?? null))
    : [];

  const myRows: TahsinStudentRow[] = isTahsinTeacher
    ? allStudents
        .filter((s) => myLinkByStudent.has(s.studentId))
        .map((s) => toRow(s, myLinkByStudent.get(s.studentId) ?? null))
    : !isCoordinator
      ? allStudents.map((s) => toRow(s, null))
      : [];

  const candidates: TahsinCandidateOption[] = isTahsinTeacher
    ? allStudents
        .filter((s) => !myLinkByStudent.has(s.studentId))
        .map((s) => ({
          studentId: s.studentId,
          name: s.name,
          nis: s.nis,
          classroom: s.classroom,
          heldBy: heldBy.get(s.studentId) ?? null,
        }))
    : [];

  if (!isCoordinator && !isTahsinTeacher && myRows.length === 0) {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Tahsin"
          description="Pantau dan catat progres tahsin siswa."
        />
        <EmptyState
          title="Belum ada siswa yang dapat Anda akses"
          description="Anda belum ditetapkan sebagai Pengampu Tahsin, Koordinator Tahsin, atau Wali Kelas."
        />
      </div>
    );
  }

  const description = isCoordinator
    ? 'Pantau, catat, dan ubah data tahsin seluruh siswa.'
    : isTahsinTeacher
      ? 'Daftar siswa tahsin pilihan Anda. Catat dan ubah progres langsung dari tabel.'
      : 'Pantau progres tahsin siswa di kelas binaan Anda.';

  return (
    <div className="space-y-4">
      <PageHeader title="Tahsin" description={description} />
      <TahsinSimpleClient
        currentUserId={user.id}
        today={jakartaToday()}
        isCoordinator={isCoordinator}
        isTahsinTeacher={isTahsinTeacher}
        allRows={allRows}
        myRows={myRows}
        candidates={candidates}
      />
    </div>
  );
}
