import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { getActiveAcademicYear } from '@/lib/data/reference';
import type { ExtracurricularRow } from '@/actions/extracurricular.actions';
import type { FacilityCategory } from '@/validations/facility.schema';
import type {
  ExtracurricularCategory,
  ExtracurricularIconKey,
} from '@/validations/extracurricular.schema';
import {
  EkstrakurikulerClient,
  type ExFacilityOption,
  type ExMemberItem,
  type ExStudentOption,
  type ExTeacherOption,
} from './_components/ekstrakurikuler-client';

export const instant = false;

export default async function AdminEkstrakurikulerPage() {
  await requireRole(['admin', 'super_admin']);
  const supabase = await createClient();
  const activeYear = await getActiveAcademicYear();

  const [
    { data: exRows },
    { data: teacherRows },
    { data: facilityRows },
    { data: studentRows },
    { data: memberRows },
  ] = await Promise.all([
    supabase
      .from('extracurriculars')
      .select(
        'id, slug, name, category, icon_key, schedule_text, target_grades, description, cover_url, cover_path, cover_alt, cover_position, coach_teacher_id, coach_name, facility_id, location, quota, sort_order, is_active, show_on_public, created_at, updated_at'
      )
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true }),
    supabase
      .from('teachers')
      .select('id, nuptk, profiles(name)')
      .eq('is_active', true),
    supabase
      .from('school_facilities')
      .select('id, name, category, location')
      .order('name', { ascending: true }),
    supabase
      .from('students')
      .select(
        'id, nis, profiles(name), class_students(status, left_at, classrooms(name, academic_year_id))'
      )
      .eq('is_active', true),
    activeYear
      ? supabase
          .from('extracurricular_members')
          .select('id, extracurricular_id, student_id, joined_at, is_active')
          .eq('academic_year_id', activeYear.id)
          .eq('is_active', true)
      : Promise.resolve({ data: [] }),
  ]);

  const items: ExtracurricularRow[] = (exRows ?? []).map((r) => ({
    ...r,
    category: r.category as ExtracurricularCategory,
    icon_key: r.icon_key as ExtracurricularIconKey,
  }));

  const teachers: ExTeacherOption[] = (
    (teacherRows ?? []) as Array<{
      id: string;
      nuptk: string | null;
      profiles: { name: string } | { name: string }[] | null;
    }>
  )
    .map((t) => {
      const profile = Array.isArray(t.profiles) ? t.profiles[0] : t.profiles;
      return { id: t.id, name: profile?.name ?? 'Tanpa Nama', nuptk: t.nuptk };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));

  const facilities: ExFacilityOption[] = (facilityRows ?? []).map((f) => ({
    id: f.id,
    name: f.name,
    category: f.category as FacilityCategory,
    location: f.location,
  }));

  const studentById = new Map<string, ExStudentOption>();
  const students: ExStudentOption[] = (
    (studentRows ?? []) as Array<{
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
    }>
  )
    .map((s) => {
      const profile = Array.isArray(s.profiles) ? s.profiles[0] : s.profiles;
      const activeEnrollment = (s.class_students ?? []).find(
        (cs) =>
          cs.status === 'active' &&
          cs.left_at === null &&
          (!activeYear || cs.classrooms?.academic_year_id === activeYear.id)
      );
      const opt: ExStudentOption = {
        id: s.id,
        nis: s.nis,
        name: profile?.name ?? 'Tanpa Nama',
        classroomName: activeEnrollment?.classrooms?.name ?? null,
      };
      studentById.set(opt.id, opt);
      return opt;
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));

  const members: ExMemberItem[] = (memberRows ?? [])
    .map((m) => {
      const st = studentById.get(m.student_id);
      return {
        id: m.id,
        extracurricular_id: m.extracurricular_id,
        student_id: m.student_id,
        studentName: st?.name ?? 'Murid Nonaktif',
        nis: st?.nis ?? '-',
        classroomName: st?.classroomName ?? null,
        joined_at: m.joined_at,
      };
    })
    .sort((a, b) => a.studentName.localeCompare(b.studentName, 'id'));

  return (
    <EkstrakurikulerClient
      initialItems={items}
      initialMembers={members}
      teachers={teachers}
      facilities={facilities}
      students={students}
      activeYear={activeYear ? { id: activeYear.id, name: activeYear.name } : null}
    />
  );
}
