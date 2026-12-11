import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { Constants } from '@/types/database.types';
import { UserManagementClient } from './_components/user-management-client';

export const instant = false;

const PAGE_SIZE = 20;

export default async function SuperAdminUsersPage(props: {
  searchParams: Promise<{ q?: string; role?: string; page?: string }>;
}) {
  await requireRole(['super_admin']);
  const params = await props.searchParams;
  const page = Math.max(1, parseInt(params.page || '1', 10) || 1);
  const role = Constants.public.Enums.app_role.find((r) => r === params.role);
  // Buang karakter sintaks filter PostgREST sebelum dirangkai ke .or() (pola admin/spmb).
  const search = (params.q ?? '').trim().replace(/[^\p{L}\p{N}\s@.+_-]/gu, '').slice(0, 100);

  const supabase = await createClient();
  let query = supabase
    .from('profiles')
    .select('id, name, email, login_identifier, role, is_active, must_change_password, created_at', {
      count: 'exact',
    });
  if (role) query = query.eq('role', role);
  if (search) {
    query = query.or(
      [`name.ilike."%${search}%"`, `login_identifier.ilike."%${search}%"`, `email.ilike."%${search}%"`].join(',')
    );
  }

  const from = (page - 1) * PAGE_SIZE;
  const { data: profiles, count, error } = await query
    .order('created_at', { ascending: false })
    .range(from, from + PAGE_SIZE - 1);
  if (error) throw new Error(`Gagal memuat data pengguna: ${error.message}`);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          Manajemen Seluruh Pengguna
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Kontrol akses, status keaktifan, dan reset kredensial untuk seluruh akun 5 role resmi sekolah.
        </p>
      </div>

      <UserManagementClient
        users={profiles ?? []}
        total={count ?? 0}
        page={page}
        pageSize={PAGE_SIZE}
        filters={{ q: params.q ?? '', role: role ?? 'all' }}
      />
    </div>
  );
}
