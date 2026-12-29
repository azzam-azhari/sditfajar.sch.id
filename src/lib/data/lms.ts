import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { getActiveAcademicYear, getActiveSemester } from '@/lib/data/reference';
import { getPermissionsForProfile } from '@/lib/supabase/auth-helpers';
import type { Permission } from '@/constants/permissions';

export interface ClassroomRef {
  id: string;
  name: string;
}

export interface SubjectRef {
  id: string;
  name: string;
  code: string | null;
}

export interface TeachingAssignmentRef {
  id: string;
  semester_id: string;
  classroom: ClassroomRef;
  subject: SubjectRef;
}

export interface TeacherContext {
  teacherId: string;
  /** Kode jabatan aktif (unik). */
  positions: string[];
  /** Nama jabatan aktif untuk tampilan. */
  positionNames: string[];
  permissions: Permission[];
  /** Pemegang permission laporan.lihat_semua (mis. Kepala Sekolah): panel & data seluruh sekolah. */
  isPrincipal: boolean;
  assignments: TeachingAssignmentRef[];
  homerooms: ClassroomRef[];
  activeSemesterId: string | null;
}

export interface StudentContext {
  studentId: string;
  name: string;
  nis: string;
  classroom: ClassroomRef | null;
}

export interface ChildRef {
  studentId: string;
  name: string;
  nis: string;
  relationship: string;
  classroom: ClassroomRef | null;
}

type Maybe<T> = T | T[] | null;
function one<T>(value: Maybe<T>): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

/** Semester aktif (di-cache lintas request, lihat lib/data/reference.ts). */
export { getActiveSemester };

export async function getTeacherContext(profileId: string): Promise<TeacherContext | null> {
  const supabase = await createClient();
  const { data: teacher } = await supabase
    .from('teachers')
    .select('id')
    .eq('profile_id', profileId)
    .eq('is_active', true)
    .maybeSingle();
  if (!teacher) return null;

  const [activeYear, activeSemester, { data: positionRows }, { data: assignmentRows }, permissions] = await Promise.all([
    getActiveAcademicYear(),
    getActiveSemester(),
    supabase
      .from('teacher_positions')
      .select('academic_year_id, academic_years(is_active), positions(code, name, is_active)')
      .eq('teacher_id', teacher.id)
      .eq('is_active', true),
    supabase
      .from('teaching_assignments')
      .select('id, semester_id, classrooms(id, name), subjects(id, name, code)')
      .eq('teacher_id', teacher.id),
    getPermissionsForProfile(profileId, 'guru'),
  ]);

  const { data: homeroomRows } = activeYear
    ? await supabase
        .from('classrooms')
        .select('id, name')
        .eq('homeroom_teacher_id', teacher.id)
        .eq('academic_year_id', activeYear.id)
        .order('name')
    : { data: [] };

  // Set: teacher_positions tidak punya unique constraint, baris ganda tidak boleh menggandakan jabatan.
  const positionMap = new Map<string, string>();
  for (const row of positionRows ?? []) {
    if (row.academic_year_id !== null) {
      const year = one(row.academic_years as Maybe<{ is_active: boolean }>);
      if (!year?.is_active) continue;
    }
    const position = one(row.positions as Maybe<{ code: string; name: string; is_active: boolean }>);
    if (position?.is_active) positionMap.set(position.code, position.name);
  }
  const positions = Array.from(positionMap.keys());

  const assignments: TeachingAssignmentRef[] = (assignmentRows ?? [])
    .map((row) => {
      const classroom = one(row.classrooms as Maybe<ClassroomRef>);
      const subject = one(row.subjects as Maybe<SubjectRef>);
      return classroom && subject ? { id: row.id, semester_id: row.semester_id, classroom, subject } : null;
    })
    .filter((row): row is TeachingAssignmentRef => row !== null)
    .filter((row) => Boolean(activeSemester) && row.semester_id === activeSemester!.id)
    .sort((a, b) => `${a.classroom.name}${a.subject.name}`.localeCompare(`${b.classroom.name}${b.subject.name}`));

  return {
    teacherId: teacher.id,
    positions,
    positionNames: Array.from(positionMap.values()),
    permissions,
    isPrincipal: permissions.includes('laporan.lihat_semua'),
    assignments,
    homerooms: (homeroomRows ?? []) as ClassroomRef[],
    activeSemesterId: activeSemester?.id ?? null,
  };
}

export async function getStudentContext(profileId: string): Promise<StudentContext | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('students')
    .select('id, nis, profiles(name), class_students(status, left_at, classrooms(id, name, academic_years(is_active)))')
    .eq('profile_id', profileId)
    .maybeSingle();
  if (!data) return null;
  return mapStudent(data);
}

interface StudentClassroomJoin extends ClassroomRef {
  academic_years?: Maybe<{ is_active: boolean }>;
}

interface StudentRow {
  id: string;
  nis: string;
  profiles: Maybe<{ name: string }>;
  class_students: Maybe<{ status: string; left_at: string | null; classrooms: Maybe<StudentClassroomJoin> }>;
}

function mapStudent(row: StudentRow): StudentContext {
  const memberships = Array.isArray(row.class_students)
    ? row.class_students
    : row.class_students
      ? [row.class_students]
      : [];
  const active = memberships.find((m) => {
    if (m.status !== 'active' || m.left_at) return false;
    const room = one(m.classrooms);
    const year = one(room?.academic_years ?? null);
    return Boolean(room && year?.is_active);
  });
  const room = active ? one(active.classrooms) : null;
  return {
    studentId: row.id,
    nis: row.nis,
    name: one(row.profiles)?.name ?? 'Murid',
    classroom: room ? { id: room.id, name: room.name } : null,
  };
}

export async function getParentChildren(profileId: string): Promise<ChildRef[]> {
  const supabase = await createClient();
  const { data: parent } = await supabase.from('parents').select('id').eq('profile_id', profileId).maybeSingle();
  if (!parent) return [];
  const { data } = await supabase
    .from('parent_students')
    .select(
      'relationship, students(id, nis, profiles(name), class_students(status, left_at, classrooms(id, name, academic_years(is_active))))'
    )
    .eq('parent_id', parent.id);

  return (data ?? [])
    .map((row) => {
      const student = one(row.students as Maybe<StudentRow>);
      if (!student) return null;
      const mapped = mapStudent(student);
      return { ...mapped, relationship: row.relationship } satisfies ChildRef;
    })
    .filter((child): child is ChildRef => child !== null)
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Pilih anak dari query `?anak=`; hanya anak milik wali ini yang dapat dipilih. */
export function resolveSelectedChild(children: ChildRef[], requested: string | undefined): ChildRef | null {
  if (children.length === 0) return null;
  return children.find((child) => child.studentId === requested) ?? children[0];
}

export const ATTENDANCE_LABELS: Record<string, string> = {
  present: 'Hadir',
  late: 'Terlambat',
  excused: 'Izin',
  sick: 'Sakit',
  absent: 'Alpa',
};

export const SUBMISSION_STATUS_LABELS: Record<string, string> = {
  not_submitted: 'Belum mengumpulkan',
  submitted: 'Terkumpul',
  late: 'Terlambat',
  graded: 'Dinilai',
};
