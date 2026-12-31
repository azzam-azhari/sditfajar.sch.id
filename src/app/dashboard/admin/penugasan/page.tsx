import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { PenugasanClient, type AssignmentItem, type SemesterSummary } from './_components/penugasan-client';

export const instant = false;

export default async function AdminPenugasanPage() {
  await requireRole(['admin', 'super_admin']);
  const supabase = await createClient();

  const [
    { data: activeSemesterRow },
    { data: allSemesters },
    { data: teachers },
    { data: subjects },
    { data: classrooms },
  ] = await Promise.all([
    supabase
      .from('semesters')
      .select('id, name, academic_years!inner(name, is_active)')
      .eq('is_active', true)
      .eq('academic_years.is_active', true)
      .limit(1)
      .maybeSingle(),
    supabase
      .from('semesters')
      .select('id, name, academic_years(name)')
      .order('start_date', { ascending: false }),
    supabase.from('teachers').select('id, nuptk, profiles(name)').eq('is_active', true),
    supabase.from('subjects').select('id, name, code, grade_level').eq('is_active', true).order('name'),
    supabase
      .from('classrooms')
      .select('id, name, classes!inner(grade_level), academic_years!inner(is_active)')
      .eq('is_active', true)
      .eq('academic_years.is_active', true)
      .order('name'),
  ]);

  const activeYearObj = activeSemesterRow
    ? (Array.isArray(activeSemesterRow.academic_years)
        ? activeSemesterRow.academic_years[0]
        : activeSemesterRow.academic_years)
    : null;

  const activeSemester: SemesterSummary | null = activeSemesterRow
    ? {
        id: activeSemesterRow.id as string,
        name: activeSemesterRow.name as string,
        academicYearName: (activeYearObj as { name?: string } | null)?.name ?? null,
      }
    : null;

  const { data: assignments } = activeSemester
    ? await supabase
        .from('teaching_assignments')
        .select(`
          id,
          created_at,
          semester_id,
          teachers (
            id,
            nuptk,
            profiles (
              name
            )
          ),
          subjects (
            id,
            name,
            code
          ),
          classrooms (
            id,
            name
          ),
          semesters (
            id,
            name,
            academic_years (
              name,
              is_active
            )
          )
        `)
        .eq('semester_id', activeSemester.id)
        .order('created_at', { ascending: false })
    : { data: [] };

  const sourceSemesters: SemesterSummary[] = ((allSemesters ?? []) as unknown as {
    id: string;
    name: string;
    academic_years?: { name?: string } | { name?: string }[] | null;
  }[])
    .filter((s) => s.id !== activeSemester?.id)
    .map((s) => {
      const yearObj = Array.isArray(s.academic_years) ? s.academic_years[0] : s.academic_years;
      return {
        id: s.id,
        name: s.name,
        academicYearName: yearObj?.name ?? null,
      };
    });

  const classroomOptions = (classrooms ?? []).map((c) => ({
    id: c.id as string,
    name: c.name as string,
    grade_level: (c.classes as unknown as { grade_level: number }).grade_level,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          Penugasan Mengajar Guru (Teaching Assignments)
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Tentukan guru pengampu untuk setiap mata pelajaran dan rombongan belajar pada semester aktif.
        </p>
      </div>

      <PenugasanClient
        initialAssignments={(assignments as unknown as AssignmentItem[]) || []}
        teachers={(teachers as unknown as { id: string; nuptk: string; profiles?: { name: string } }[]) || []}
        subjects={subjects || []}
        classrooms={classroomOptions}
        activeSemester={activeSemester}
        sourceSemesters={sourceSemesters}
      />
    </div>
  );
}
