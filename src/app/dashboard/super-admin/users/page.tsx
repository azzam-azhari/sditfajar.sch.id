import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { Constants } from '@/types/database.types';
import { UserManagementClient } from './_components/user-management-client';
import { parseUserPageSize } from './_components/user-pagination';

export const instant = false;

export default async function SuperAdminUsersPage(props: {
  searchParams: Promise<{ q?: string; role?: string; page?: string; limit?: string }>;
}) {
  await requireRole(['super_admin']);
  const params = await props.searchParams;
  const page = Math.max(1, parseInt(params.page || '1', 10) || 1);
  const pageSize = parseUserPageSize(params.limit);
  const role = Constants.public.Enums.app_role.find((r) => r === params.role);
  // Buang karakter sintaks filter PostgREST sebelum dirangkai ke .or() (pola admin/spmb).
  const search = (params.q ?? '').trim().replace(/[^\p{L}\p{N}\s@.+_-]/gu, '').slice(0, 100);
  const searchFilter = search
    ? [`name.ilike."%${search}%"`, `login_identifier.ilike."%${search}%"`, `email.ilike."%${search}%"`].join(',')
    : null;

  const supabase = await createClient();

  const buildSelectQuery = () => {
    let query = supabase
      .from('profiles')
      .select('id, name, email, login_identifier, role, is_active, must_change_password, created_at', {
        count: 'exact',
      });
    if (role) query = query.eq('role', role);
    if (searchFilter) query = query.or(searchFilter);
    return query;
  };

  const buildCountQuery = () => {
    let query = supabase.from('profiles').select('id', { count: 'exact', head: true });
    if (role) query = query.eq('role', role);
    if (searchFilter) query = query.or(searchFilter);
    return query;
  };

  const from = (page - 1) * pageSize;
  const initialRes = await buildSelectQuery()
    .order('created_at', { ascending: false })
    .range(from, from + pageSize - 1);

  if (initialRes.error && initialRes.error.code !== 'PGRST103') {
    throw new Error(`Gagal memuat data pengguna: ${initialRes.error.message}`);
  }

  let profiles = initialRes.data ?? [];
  let total = initialRes.count ?? 0;
  let effectivePage = page;

  if (initialRes.error?.code === 'PGRST103') {
    const countRes = await buildCountQuery();
    if (countRes.error) {
      throw new Error(`Gagal memuat data pengguna: ${countRes.error.message}`);
    }
    total = countRes.count ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    effectivePage = total === 0 ? 1 : Math.min(page, totalPages);
    if (total > 0) {
      const clampedFrom = (effectivePage - 1) * pageSize;
      const clampedRes = await buildSelectQuery()
        .order('created_at', { ascending: false })
        .range(clampedFrom, clampedFrom + pageSize - 1);
      if (clampedRes.error) {
        throw new Error(`Gagal memuat data pengguna: ${clampedRes.error.message}`);
      }
      profiles = clampedRes.data ?? [];
      total = clampedRes.count ?? total;
    } else {
      profiles = [];
    }
  } else {
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    if (total === 0) {
      effectivePage = 1;
    } else if (page > totalPages) {
      effectivePage = totalPages;
      const clampedFrom = (effectivePage - 1) * pageSize;
      const clampedRes = await buildSelectQuery()
        .order('created_at', { ascending: false })
        .range(clampedFrom, clampedFrom + pageSize - 1);
      if (clampedRes.error) {
        throw new Error(`Gagal memuat data pengguna: ${clampedRes.error.message}`);
      }
      profiles = clampedRes.data ?? [];
      total = clampedRes.count ?? total;
    }
  }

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
        users={profiles}
        total={total}
        page={effectivePage}
        pageSize={pageSize}
        filters={{ q: params.q ?? '', role: role ?? 'all' }}
      />
    </div>
  );
}
