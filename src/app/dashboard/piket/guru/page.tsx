import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { getActiveAcademicYear } from '@/lib/data/reference';
import { getTeacherContext } from '@/lib/data/lms';
import { withTeacherNames } from '@/lib/data/teacher-names';
import { EmptyState } from '@/components/common/empty-state';
import { PageHeader } from '@/components/common/page-header';
import type { TeacherDutyRow } from '@/actions/duty-schedule.actions';
import type { TeacherDutyShift } from '@/validations/duty-schedule.schema';
import {
  TeacherDutyClient,
  type DutyTeacherOption,
  type TeacherDutyItem,
} from './_components/teacher-duty-client';

export const instant = false;

export default async function PiketGuruPage() {
  const { user, profile } = await requireRole(['super_admin', 'admin', 'guru']);
  const isAdmin = profile.role === 'admin' || profile.role === 'super_admin';
  const supabase = await createClient();

  const [activeYear, { data: school }, teacherCtx] = await Promise.all([
    getActiveAcademicYear(),
    supabase
      .from('school_settings')
      .select('school_name, npsn, address, phone, email, logo_url')
      .limit(1)
      .maybeSingle(),
    profile.role === 'guru' ? getTeacherContext(user.id) : Promise.resolve(null),
  ]);

  if (!activeYear) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Jadwal Piket Guru"
          description="Kelola jadwal piket guru harian."
        />
        <EmptyState
          title="Belum ada Tahun Ajaran aktif"
          description="Aktifkan Tahun Ajaran terlebih dahulu pada menu Data Master → Tahun Ajaran & Periode."
        />
      </div>
    );
  }

  const [{ data: dutyRows }, { data: teacherRows }] = await Promise.all([
    supabase
      .from('teacher_duty_schedules')
      .select(
        'id, academic_year_id, day_of_week, teacher_id, shift, start_time, end_time, role_label, duty_area, notes, created_at, updated_at'
      )
      .eq('academic_year_id', activeYear.id)
      .order('day_of_week', { ascending: true })
      .order('start_time', { ascending: true, nullsFirst: true }),
    isAdmin
      ? supabase
          .from('teachers')
          .select('id, nuptk, profiles(name)')
          .eq('is_active', true)
      : Promise.resolve({ data: [] }),
  ]);

  const enriched = await withTeacherNames(
    ((dutyRows ?? []) as {
      id: string;
      academic_year_id: string;
      day_of_week: number;
      teacher_id: string;
      shift: string;
      start_time: string | null;
      end_time: string | null;
      role_label: string | null;
      duty_area: string | null;
      notes: string | null;
      created_at: string;
      updated_at: string;
    }[]).map((row) => ({ ...row, shift: row.shift as TeacherDutyShift }))
  );

  const items: TeacherDutyItem[] = enriched.map((row) => ({
    id: row.id,
    academic_year_id: row.academic_year_id,
    day_of_week: row.day_of_week,
    teacher_id: row.teacher_id,
    shift: row.shift,
    start_time: row.start_time,
    end_time: row.end_time,
    role_label: row.role_label,
    duty_area: row.duty_area,
    notes: row.notes,
    created_at: row.created_at,
    updated_at: row.updated_at,
    teacherName: row.teachers?.profiles?.name ?? 'Guru',
  })) satisfies (TeacherDutyRow & { teacherName: string })[];

  const teachers: DutyTeacherOption[] = (
    (teacherRows ?? []) as unknown as {
      id: string;
      nuptk: string | null;
      profiles: { name: string } | { name: string }[] | null;
    }[]
  )
    .map((t) => {
      const p = Array.isArray(t.profiles) ? t.profiles[0] : t.profiles;
      return {
        id: t.id,
        name: p?.name ?? 'Guru',
        nuptk: t.nuptk,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));

  return (
    <TeacherDutyClient
      initialItems={items}
      teachers={teachers}
      activeYear={activeYear}
      school={school}
      canManage={isAdmin}
      currentTeacherId={teacherCtx?.teacherId ?? null}
    />
  );
}
