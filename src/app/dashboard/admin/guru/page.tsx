import { requireRole, requirePermission } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import {
  GuruJabatanClient,
  type PermissionOption,
  type PositionItem,
  type TeacherItem,
} from './_components/guru-jabatan-client';

export const instant = false;

export default async function AdminGuruPage() {
  // Admin & super admin selalu boleh; guru hanya bila jabatannya punya permission jabatan.kelola.
  await requireRole(['admin', 'super_admin', 'guru']);
  await requirePermission('jabatan.kelola');
  const supabase = await createClient();

  const [
    { data: teachers },
    { data: positions },
    { data: permissions },
    { data: classrooms },
    { data: academicYears },
  ] = await Promise.all([
    supabase
      .from('teachers')
      .select(`
        id,
        nuptk,
        bio,
        is_active,
        profiles ( name, email, phone ),
        teacher_positions (
          id,
          is_active,
          positions ( id, name, is_active ),
          classrooms ( name ),
          academic_years ( name )
        )
      `)
      .order('created_at', { ascending: false }),
    supabase
      .from('positions')
      .select('id, code, name, category, description, is_active, position_permissions ( permission_code )')
      .order('name'),
    supabase.from('permissions').select('code, name, description').order('sort_order'),
    supabase.from('classrooms').select('id, name').eq('is_active', true).order('name'),
    supabase.from('academic_years').select('id, name, is_active').order('start_date', { ascending: false }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          Data Tenaga Pendidik & Guru
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Daftar seluruh asatidz dan pendidik kurikulum Islam terpadu SDIT Fajar, beserta jabatan dan hak aksesnya.
        </p>
      </div>

      <GuruJabatanClient
        teachers={(teachers as unknown as TeacherItem[]) ?? []}
        positions={(positions as unknown as PositionItem[]) ?? []}
        permissions={(permissions as PermissionOption[] | null) ?? []}
        classrooms={classrooms ?? []}
        academicYears={academicYears ?? []}
      />
    </div>
  );
}
