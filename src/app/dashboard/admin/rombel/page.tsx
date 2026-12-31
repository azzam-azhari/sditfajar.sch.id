import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { getActiveAcademicYear } from '@/lib/data/reference';
import { RombelClient, ClassroomItem } from './_components/rombel-client';
import type { TeacherOption } from './_components/rombel-helpers';

export const instant = false;

export default async function AdminRombelPage() {
  await requireRole(['admin', 'super_admin']);
  const supabase = await createClient();
  const activeYear = await getActiveAcademicYear();

  const [
    classroomsRes,
    { data: classes },
    { data: teachers },
    { data: facilities },
  ] = await Promise.all([
    activeYear
      ? supabase
          .from('classrooms')
          .select(`
            id,
            name,
            is_active,
            created_at,
            class_id,
            academic_year_id,
            homeroom_teacher_id,
            facility_id,
            classes (
              id,
              name,
              grade_level
            ),
            academic_years (
              id,
              name
            ),
            school_facilities (
              id,
              name,
              location,
              capacity
            ),
            teachers (
              id,
              nuptk,
              profiles (
                name
              )
            )
          `)
          .eq('academic_year_id', activeYear.id)
          .order('name')
      : Promise.resolve({ data: [] }),

    supabase.from('classes').select('id, name, grade_level').order('grade_level'),
    supabase.from('teachers').select('id, nuptk, is_active, profiles ( name )'),
    supabase
      .from('school_facilities')
      .select('id, name, location, capacity, condition')
      .eq('category', 'ruang_kelas')
      .order('name'),
  ]);

  const classroomRows = (classroomsRes.data as unknown as ClassroomItem[]) || [];
  const assignedIds = new Set(
    classroomRows.map((c) => c.homeroom_teacher_id).filter((id): id is string => Boolean(id))
  );

  const teacherOptions: TeacherOption[] = ((teachers ?? []) as Array<{
    id: string;
    nuptk: string | null;
    is_active: boolean | null;
    profiles: { name: string } | { name: string }[] | null;
  }>)
    .filter((t) => Boolean(t.is_active) || assignedIds.has(t.id))
    .map((t) => {
      const profile = Array.isArray(t.profiles) ? t.profiles[0] : t.profiles;
      return {
        id: t.id,
        name: profile?.name || 'Tanpa Nama',
        nuptk: t.nuptk ?? null,
        is_active: Boolean(t.is_active),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          Rombongan Belajar (Rombel) & Wali Kelas
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Kelola rombel kelas pada tahun ajaran aktif, kapasitas murid, dan penetapan guru pembina / wali kelas.
        </p>
      </div>

      <RombelClient
        initialClassrooms={classroomRows}
        classes={classes || []}
        activeYear={activeYear ? { id: activeYear.id, name: activeYear.name } : null}
        teachers={teacherOptions}
        facilities={facilities || []}
      />
    </div>
  );
}
