import { requireRole, requirePermission } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { JabatanClient, type PermissionOption, type PositionItem } from './_components/jabatan-client';

export const instant = false;

export default async function AdminJabatanPage() {
  // Admin & super admin selalu boleh; guru hanya bila jabatannya punya permission jabatan.kelola.
  await requireRole(['admin', 'super_admin', 'guru']);
  const { profile } = await requirePermission('jabatan.kelola');
  // Hak akses jabatan hanya diatur super admin (lihat position.actions.ts & migrasi 031).
  const canManagePermissions = profile.role === 'super_admin';
  const supabase = await createClient();

  const [{ data: positions }, { data: permissions }, { data: holders }] = await Promise.all([
    supabase
      .from('positions')
      .select('id, code, name, category, description, is_active, position_permissions ( permission_code )')
      .order('name'),
    canManagePermissions
      ? supabase.from('permissions').select('code, name, description').order('sort_order')
      : Promise.resolve({ data: [] }),
    supabase.from('teacher_positions').select('position_id, teachers!inner ( id )').eq('is_active', true),
  ]);

  // Hitung guru unik per jabatan (satu guru bisa memegang jabatan sama di beberapa rombel/tahun).
  const holderSets = new Map<string, Set<string>>();
  for (const row of holders ?? []) {
    const teacher = Array.isArray(row.teachers) ? row.teachers[0] : row.teachers;
    if (!teacher) continue;
    const set = holderSets.get(row.position_id) ?? new Set<string>();
    set.add(teacher.id);
    holderSets.set(row.position_id, set);
  }
  const holderCounts = Object.fromEntries([...holderSets].map(([id, set]) => [id, set.size]));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground">Jabatan</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          {canManagePermissions
            ? 'Jabatan tambahan untuk guru beserta hak aksesnya. Satu guru boleh memegang lebih dari satu jabatan.'
            : 'Jabatan tambahan untuk guru. Satu guru boleh memegang lebih dari satu jabatan. Hak akses jabatan diatur oleh super admin.'}
        </p>
      </div>

      <JabatanClient
        positions={(positions as unknown as PositionItem[]) ?? []}
        permissions={(permissions as PermissionOption[] | null) ?? []}
        holderCounts={holderCounts}
        canManagePermissions={canManagePermissions}
      />
    </div>
  );
}
