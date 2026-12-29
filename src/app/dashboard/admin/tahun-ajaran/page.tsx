import { requirePermission, requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { TahunAjaranClient, SemesterItem } from './_components/tahun-ajaran-client';
import type {
  TransitionClassroomOption,
  TransitionStudentMember,
} from './_components/period-transition-panel';

export const instant = false;

export default async function AdminTahunAjaranPage() {
  // Admin & super admin selalu boleh; guru hanya bila jabatannya punya permission periode.kelola.
  // Perubahan status aktif & fitur transisi/kenaikan kelas hanya untuk admin & super admin.
  await requireRole(['admin', 'super_admin', 'guru']);
  const { profile } = await requirePermission('periode.kelola');
  const canActivate = profile.role === 'admin' || profile.role === 'super_admin';
  const supabase = await createClient();

  const [
    { data: years },
    { data: semesters },
    classroomsRes,
    membershipsRes,
  ] = await Promise.all([
    supabase.from('academic_years').select('*').order('start_date', { ascending: false }),
    supabase
      .from('semesters')
      .select('*, academic_years(name, is_active)')
      .order('start_date', { ascending: false }),
    canActivate
      ? supabase
          .from('classrooms')
          .select('id, academic_year_id, name, is_active, classes!inner(grade_level)')
          .order('name')
      : Promise.resolve({ data: [] }),
    canActivate
      ? supabase
          .from('class_students')
          .select('classroom_id, student_id, students!inner(nis, profiles!inner(name))')
          .eq('status', 'active')
          .is('left_at', null)
      : Promise.resolve({ data: [] }),
  ]);

  const transitionClassrooms: TransitionClassroomOption[] = (classroomsRes.data ?? []).map((c) => {
    const cls = c.classes as unknown as { grade_level: number };
    return {
      id: c.id as string,
      academic_year_id: c.academic_year_id as string,
      name: c.name as string,
      grade_level: cls?.grade_level ?? 0,
      is_active: Boolean(c.is_active),
    };
  });

  const transitionMemberships: TransitionStudentMember[] = (membershipsRes.data ?? []).map((m) => {
    const stu = m.students as unknown as {
      nis: string;
      profiles: { name: string } | { name: string }[] | null;
    };
    const pr = Array.isArray(stu?.profiles) ? stu.profiles[0] : stu?.profiles;
    return {
      classroom_id: m.classroom_id as string,
      student_id: m.student_id as string,
      nis: stu?.nis ?? '-',
      name: pr?.name ?? '-',
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          Tahun Ajaran & Semester
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          {canActivate
            ? 'Atur kalender akademik sekolah, status periode aktif, serta transisi kenaikan kelas. Tahun ajaran aktif juga dapat dipilih lewat dropdown di header.'
            : 'Lihat kalender akademik dan siapkan draf tahun ajaran atau semester. Perubahan status aktif hanya dapat dilakukan oleh Admin atau Super Admin.'}
        </p>
      </div>

      <TahunAjaranClient
        initialYears={years || []}
        initialSemesters={(semesters as unknown as SemesterItem[]) || []}
        canActivate={canActivate}
        transitionClassrooms={transitionClassrooms}
        transitionMemberships={transitionMemberships}
      />
    </div>
  );
}
