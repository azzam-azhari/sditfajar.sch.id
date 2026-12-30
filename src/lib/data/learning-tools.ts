import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { getActiveAcademicYear } from '@/lib/data/reference';
import { getTeacherContext } from '@/lib/data/lms';
import type { UserRole } from '@/constants/auth';
import type {
  LearningToolClassroom,
  LearningToolGender,
  LearningToolStudent,
} from '@/lib/learning-tools';
import type { SchoolPrintIdentity } from '@/app/dashboard/admin/sarana-prasarana/_components/facility-print-report';

type Maybe<T> = T | T[] | null;

function one<T>(value: Maybe<T>): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

function normalizeGender(value: string | null | undefined): LearningToolGender {
  if (!value) return null;
  const cleaned = value.trim().toUpperCase();
  if (cleaned === 'L' || cleaned === 'LAKI-LAKI' || cleaned === 'LAKI LAKI' || cleaned === 'M') {
    return 'L';
  }
  if (cleaned === 'P' || cleaned === 'PEREMPUAN' || cleaned === 'F') {
    return 'P';
  }
  return null;
}

export interface LearningToolsPageData {
  activeYear: { id: string; name: string } | null;
  classrooms: LearningToolClassroom[];
  school: SchoolPrintIdentity | null;
}

/**
 * Memuat daftar rombel aktif beserta metadata tampil siswa (id, nama, panggilan, NIS, gender)
 * untuk alat pembelajaran kelas (Spin Wheel & Pengacak Siswa).
 * Hanya dipanggil dari halaman yang sudah dilindungi `requireRole(['super_admin', 'admin', 'guru'])`.
 */
export async function getLearningToolClassrooms(
  profileId: string,
  role: UserRole
): Promise<LearningToolsPageData> {
  const activeYear = await getActiveAcademicYear();
  const admin = createAdminClient();

  const [schoolRes, teacherCtx] = await Promise.all([
    admin
      .from('school_settings')
      .select('school_name, npsn, address, phone, email, logo_url')
      .limit(1)
      .maybeSingle(),
    role === 'guru' ? getTeacherContext(profileId) : Promise.resolve(null),
  ]);

  const school: SchoolPrintIdentity | null = schoolRes.data ?? null;

  if (!activeYear) {
    return { activeYear: null, classrooms: [], school };
  }

  const { data: classroomRows } = await admin
    .from('classrooms')
    .select('id, name')
    .eq('academic_year_id', activeYear.id)
    .eq('is_active', true)
    .order('name');

  const activeClassrooms = classroomRows ?? [];
  if (activeClassrooms.length === 0) {
    return {
      activeYear: { id: activeYear.id, name: activeYear.name },
      classrooms: [],
      school,
    };
  }

  const myClassIds = new Set<string>();
  if (teacherCtx) {
    for (const room of teacherCtx.homerooms) myClassIds.add(room.id);
    for (const assign of teacherCtx.assignments) myClassIds.add(assign.classroom.id);
  }

  const classroomIds = activeClassrooms.map((c) => c.id);
  const { data: memberRows } = await admin
    .from('class_students')
    .select('classroom_id, student_id')
    .in('classroom_id', classroomIds)
    .eq('status', 'active')
    .is('left_at', null);

  const uniqueStudentIds = Array.from(
    new Set((memberRows ?? []).map((row) => row.student_id))
  );

  const studentById = new Map<string, LearningToolStudent>();
  if (uniqueStudentIds.length > 0) {
    const { data: studentRows } = await admin
      .from('students')
      .select('id, nis, nickname, gender, is_active, profiles(name)')
      .in('id', uniqueStudentIds);

    for (const row of studentRows ?? []) {
      if (!row.is_active) continue;
      const profile = one(row.profiles as Maybe<{ name: string }>);
      const name = profile?.name?.trim();
      if (!name) continue;
      studentById.set(row.id, {
        id: row.id,
        name,
        nickname: row.nickname?.trim() || null,
        nis: row.nis,
        gender: normalizeGender(row.gender),
      });
    }
  }

  const studentsByClassroom = new Map<string, LearningToolStudent[]>();
  for (const row of memberRows ?? []) {
    const student = studentById.get(row.student_id);
    if (!student) continue;
    const list = studentsByClassroom.get(row.classroom_id) ?? [];
    if (!list.some((item) => item.id === student.id)) {
      list.push(student);
    }
    studentsByClassroom.set(row.classroom_id, list);
  }

  const classrooms: LearningToolClassroom[] = activeClassrooms
    .map((room) => ({
      id: room.id,
      name: room.name,
      isMyClass: myClassIds.has(room.id),
      students: (studentsByClassroom.get(room.id) ?? []).sort((a, b) =>
        a.name.localeCompare(b.name, 'id')
      ),
    }))
    .sort((a, b) => {
      if (a.isMyClass !== b.isMyClass) return a.isMyClass ? -1 : 1;
      return a.name.localeCompare(b.name, 'id');
    });

  return {
    activeYear: { id: activeYear.id, name: activeYear.name },
    classrooms,
    school,
  };
}
