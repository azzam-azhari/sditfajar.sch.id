import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { isPathInFolder } from '@/lib/supabase/storage';
import { roleHasAllPermissions } from '@/constants/permissions';
import { clampPage, getPaginationRange, parsePage, parsePageSize } from '@/lib/pagination';
import { ACHIEVEMENT_LEVELS, type AchievementLevel } from '@/validations/student-records.schema';
import { PageHeader } from '@/components/common/page-header';
import { EmptyState } from '@/components/common/empty-state';
import { AchievementsClient, type AchievementRow } from './_components/achievements-client';

export const instant = false;

export default async function PrestasiPage(props: {
  searchParams: Promise<{ q?: string; tingkat?: string; page?: string; limit?: string }>;
}) {
  const { user, profile } = await requireRole(['super_admin', 'admin', 'guru', 'murid', 'wali_murid']);
  const params = await props.searchParams;
  const search = (params.q ?? '').trim();
  const level = params.tingkat && Object.hasOwn(ACHIEVEMENT_LEVELS, params.tingkat) ? (params.tingkat as AchievementLevel) : null;
  const page = parsePage(params.page);
  const pageSize = parsePageSize(params.limit);
  const { from, to } = getPaginationRange(page, pageSize);

  const isAdmin = roleHasAllPermissions(profile.role);
  const isStaff = isAdmin || profile.role === 'guru';

  const supabase = await createClient();
  const buildSelectQuery = () => {
    let query = supabase
      .from('student_achievements')
      .select('id, student_name, class_name, title, level, placement, achieved_on, description, photo_path, recorded_by', { count: 'exact' });
    if (search) query = query.ilike('student_name', `%${search.replace(/[\\%_]/g, '\\$&')}%`);
    if (level) query = query.eq('level', level);
    return query;
  };

  const buildCountQuery = () => {
    let query = supabase.from('student_achievements').select('id', { count: 'exact', head: true });
    if (search) query = query.ilike('student_name', `%${search.replace(/[\\%_]/g, '\\$&')}%`);
    if (level) query = query.eq('level', level);
    return query;
  };

  const [initialRes, { data: students }] = await Promise.all([
    buildSelectQuery()
      .order('achieved_on', { ascending: false })
      .order('created_at', { ascending: false })
      .range(from, to),
    isStaff ? supabase.rpc('student_record_options') : Promise.resolve({ data: [] }),
  ]);
  if (initialRes.error && initialRes.error.code !== 'PGRST103') {
    console.error('[Prestasi] Gagal memuat data:', initialRes.error.code, initialRes.error.message);
    return <EmptyState title="Data prestasi belum dapat dimuat" description="Coba muat ulang halaman. Bila berlanjut, hubungi admin sekolah." />;
  }

  let data = initialRes.data ?? [];
  let total = initialRes.count ?? 0;
  let effectivePage = page;

  if (initialRes.error?.code === 'PGRST103') {
    const countRes = await buildCountQuery();
    if (countRes.error) {
      console.error('[Prestasi] Gagal memuat data:', countRes.error.code, countRes.error.message);
      return <EmptyState title="Data prestasi belum dapat dimuat" description="Coba muat ulang halaman. Bila berlanjut, hubungi admin sekolah." />;
    }
    total = countRes.count ?? 0;
    effectivePage = clampPage(page, total, pageSize);
    if (total > 0) {
      const clampedRange = getPaginationRange(effectivePage, pageSize);
      const clampedRes = await buildSelectQuery()
        .order('achieved_on', { ascending: false })
        .order('created_at', { ascending: false })
        .range(clampedRange.from, clampedRange.to);
      if (clampedRes.error) {
        console.error('[Prestasi] Gagal memuat data:', clampedRes.error.code, clampedRes.error.message);
        return <EmptyState title="Data prestasi belum dapat dimuat" description="Coba muat ulang halaman. Bila berlanjut, hubungi admin sekolah." />;
      }
      data = clampedRes.data ?? [];
      total = clampedRes.count ?? total;
    } else {
      data = [];
    }
  } else {
    const clampedPage = clampPage(page, total, pageSize);
    if (total > 0 && page > clampedPage) {
      effectivePage = clampedPage;
      const clampedRange = getPaginationRange(effectivePage, pageSize);
      const clampedRes = await buildSelectQuery()
        .order('achieved_on', { ascending: false })
        .order('created_at', { ascending: false })
        .range(clampedRange.from, clampedRange.to);
      if (clampedRes.error) {
        console.error('[Prestasi] Gagal memuat data:', clampedRes.error.code, clampedRes.error.message);
        return <EmptyState title="Data prestasi belum dapat dimuat" description="Coba muat ulang halaman. Bila berlanjut, hubungi admin sekolah." />;
      }
      data = clampedRes.data ?? [];
      total = clampedRes.count ?? total;
    } else if (total === 0) {
      effectivePage = 1;
    }
  }

  // Bucket privat: tautan foto dibuat untuk baris yang sudah lolos RLS, dan hanya untuk berkas di folder baris itu.
  const paths = data.flatMap((r) => (r.photo_path && isPathInFolder(r.photo_path, r.id) ? [r.photo_path] : []));
  const urls = new Map<string, string>();
  if (paths.length) {
    const { data: signed } = await createAdminClient().storage.from('achievement-photos').createSignedUrls(paths, 3600);
    for (const item of signed ?? []) if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
  }

  const rows: AchievementRow[] = data.map((r) => ({
    id: r.id,
    studentName: r.student_name,
    className: r.class_name,
    title: r.title,
    level: r.level as AchievementLevel,
    placement: r.placement ?? '',
    date: r.achieved_on,
    description: r.description ?? '',
    photoUrl: r.photo_path ? (urls.get(r.photo_path) ?? null) : null,
    canModify: isAdmin || (profile.role === 'guru' && r.recorded_by === user.id),
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Siswa Berprestasi"
        description={isStaff ? 'Catat dan kelola prestasi murid. Guru dapat mengubah atau menghapus catatan yang ia buat.' : 'Prestasi murid-murid SDIT Fajar.'}
      />
      <AchievementsClient
        rows={rows}
        total={total}
        page={effectivePage}
        pageSize={pageSize}
        search={search}
        level={level}
        canCreate={isStaff}
        students={(students ?? []).map((s) => ({ value: s.student_id, label: s.name, hint: [s.nis, s.class_name].filter(Boolean).join(' · ') }))}
      />
    </div>
  );
}
