import { requireRole, requirePermission } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { getActiveAcademicYear } from '@/lib/data/reference';
import { GuruClient, type ClassroomOption, type PositionOption, type TeacherItem } from './_components/guru-client';

export const instant = false;

export default async function AdminGuruPage() {
  // Admin & super admin selalu boleh; guru hanya bila jabatannya punya permission jabatan.kelola.
  const { profile } = await requireRole(['admin', 'super_admin', 'guru']);
  await requirePermission('jabatan.kelola');
  const canManageAccounts = profile.role === 'admin' || profile.role === 'super_admin';
  const supabase = await createClient();
  const activeYear = await getActiveAcademicYear();

  const [{ data: teachers }, { data: positions }, classroomsRes] = await Promise.all([
    supabase
      .from('teachers')
      .select(`
        id,
        profile_id,
        first_name,
        last_name,
        title_prefix,
        title_suffix,
        gender,
        nuptk,
        status,
        employment_type,
        niy,
        join_date,
        last_education,
        education_major,
        university,
        specialization,
        is_certified,
        nrg,
        bio,
        is_active,
        profiles ( name, email, login_identifier, phone, avatar_url, must_change_password ),
        teacher_personal_data (
          nik,
          birth_place,
          birth_date,
          religion,
          marital_status,
          blood_type,
          ktp_address,
          domicile_address,
          emergency_contact_name,
          emergency_contact_relation,
          emergency_contact_phone
        ),
        teacher_positions (
          id,
          is_active,
          positions ( id, code, name, is_active, position_permissions ( permission_code ) ),
          classrooms ( name ),
          academic_years ( name )
        )
      `)
      .order('created_at', { ascending: false }),
    supabase.from('positions').select('id, code, name').eq('is_active', true).order('name'),
    activeYear
      ? supabase
          .from('classrooms')
          .select('id, name, academic_year_id, homeroom_teacher_id, academic_years ( name ), teachers ( profiles ( name ) )')
          .eq('is_active', true)
          .eq('academic_year_id', activeYear.id)
          .order('name')
      : Promise.resolve({ data: [] }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground">Data Tenaga Pendidik & Guru</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Pusat data seluruh asatidz dan pendidik SDIT Fajar: akun, biodata, status, dan jabatan.
        </p>
      </div>

      <GuruClient
        teachers={(teachers as unknown as TeacherItem[]) ?? []}
        positions={(positions as PositionOption[] | null) ?? []}
        classrooms={(classroomsRes.data as unknown as ClassroomOption[]) ?? []}
        activeYear={activeYear ? { id: activeYear.id, name: activeYear.name } : null}
        canManageAccounts={canManageAccounts}
      />
    </div>
  );
}
