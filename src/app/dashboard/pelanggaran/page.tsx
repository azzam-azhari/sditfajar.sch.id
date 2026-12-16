import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { roleHasAllPermissions } from '@/constants/permissions';
import { VIOLATION_CATEGORIES, type ViolationCategory } from '@/validations/student-records.schema';
import { PageHeader } from '@/components/common/page-header';
import { EmptyState } from '@/components/common/empty-state';
import { ViolationsClient, type RecapRow, type ViolationRow } from './_components/violations-client';

export const instant = false;

const PAGE_SIZE = 20;

export default async function PelanggaranPage(props: {
  searchParams: Promise<{ q?: string; kategori?: string; page?: string }>;
}) {
  const { user, profile } = await requireRole(['super_admin', 'admin', 'guru', 'murid', 'wali_murid']);
  const params = await props.searchParams;
  const search = (params.q ?? '').trim();
  const category = params.kategori && Object.hasOwn(VIOLATION_CATEGORIES, params.kategori) ? (params.kategori as ViolationCategory) : null;
  const page = Math.max(1, parseInt(params.page || '1', 10) || 1);
  const from = (page - 1) * PAGE_SIZE;

  const isAdmin = roleHasAllPermissions(profile.role);
  const isStaff = isAdmin || profile.role === 'guru';

  // Baris yang terlihat dibatasi RLS (migration 042): murid hanya miliknya, wali hanya anaknya.
  const supabase = await createClient();
  let query = supabase
    .from('student_violations')
    .select('id, student_name, class_name, category, points, occurred_on, description, action_taken, recorded_by', { count: 'exact' })
    .order('occurred_on', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, from + PAGE_SIZE - 1);
  if (search) query = query.ilike('student_name', `%${search.replace(/[\\%_]/g, '\\$&')}%`);
  if (category) query = query.eq('category', category);

  // Rekap poin dihitung per tahun ajaran aktif; tanpa tahun ajaran aktif, semua catatan.
  const { data: year } = await supabase
    .from('academic_years')
    .select('name, start_date, end_date')
    .eq('is_active', true)
    .maybeSingle();

  const [{ data, count, error }, { data: recapRows, error: recapError }, { data: students }] = await Promise.all([
    query,
    supabase.rpc('student_violation_recap', { p_from: year?.start_date ?? '1900-01-01', p_to: year?.end_date ?? '2999-12-31' }),
    isStaff ? supabase.rpc('student_record_options') : Promise.resolve({ data: [] }),
  ]);
  if (error || recapError) {
    const cause = error ?? recapError;
    console.error('[Pelanggaran] Gagal memuat data:', cause?.code, cause?.message);
    return <EmptyState title="Data pelanggaran belum dapat dimuat" description="Coba muat ulang halaman. Bila berlanjut, hubungi admin sekolah." />;
  }

  const rows: ViolationRow[] = (data ?? []).map((r) => ({
    id: r.id,
    studentName: r.student_name,
    className: r.class_name,
    category: r.category as ViolationCategory,
    points: r.points,
    date: r.occurred_on,
    description: r.description,
    actionTaken: r.action_taken ?? '',
    canModify: isAdmin || (profile.role === 'guru' && r.recorded_by === user.id),
  }));

  const recap: RecapRow[] = (recapRows ?? []).map((r) => ({
    studentId: r.student_id,
    studentName: r.student_name,
    className: r.class_name,
    incidents: r.incidents,
    points: r.total_points,
  }));

  const title = profile.role === 'wali_murid' ? 'Pelanggaran Anak' : profile.role === 'murid' ? 'Pelanggaran Saya' : 'Pelanggaran Siswa';

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={
          isStaff
            ? 'Catat pelanggaran murid beserta poinnya. Guru dapat mengubah atau menghapus catatan yang ia buat.'
            : 'Catatan pelanggaran dan total poin (hanya lihat).'
        }
      />
      <ViolationsClient
        rows={rows}
        total={count ?? 0}
        page={page}
        pageSize={PAGE_SIZE}
        search={search}
        category={category}
        canCreate={isStaff}
        recap={recap}
        periodLabel={year ? `Tahun ajaran ${year.name}` : 'Semua periode'}
        students={(students ?? []).map((s) => ({ value: s.student_id, label: s.name, hint: [s.nis, s.class_name].filter(Boolean).join(' · ') }))}
      />
    </div>
  );
}
