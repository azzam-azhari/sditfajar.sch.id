import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { PenugasanClient, AssignmentItem } from './_components/penugasan-client';

export const instant = false;

export default async function AdminPenugasanPage() {
  await requireRole(['admin', 'super_admin']);
  const supabase = await createClient();

  const [
    { data: assignments },
    { data: teachers },
    { data: subjects },
    { data: classrooms },
    { data: activeSemesters },
    { data: allSemesters },
  ] = await Promise.all([
    supabase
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
      .order('created_at', { ascending: false }),

    supabase.from('teachers').select('id, nuptk, profiles(name)').eq('is_active', true),
    supabase.from('subjects').select('id, name, code, grade_level').eq('is_active', true).order('name'),
    supabase
      .from('classrooms')
      .select('id, name, classes!inner(grade_level), academic_years!inner(is_active)')
      .eq('is_active', true)
      .eq('academic_years.is_active', true)
      .order('name'),
    supabase
      .from('semesters')
      .select('id, name, academic_years!inner(name, is_active)')
      .eq('is_active', true)
      .eq('academic_years.is_active', true),
    supabase
      .from('semesters')
      .select('id, name, is_active, academic_years(name, is_active)')
      .order('start_date', { ascending: false }),
  ]);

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
        semesters={(activeSemesters as unknown as { id: string; name: string; academic_years?: { name: string } }[]) || []}
        allSemesters={
          (allSemesters as unknown as {
            id: string;
            name: string;
            is_active: boolean;
            academic_years?: { name: string; is_active?: boolean };
          }[]) || []
        }
      />
    </div>
  );
}
