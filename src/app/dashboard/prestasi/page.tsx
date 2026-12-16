import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { isPathInFolder } from '@/lib/supabase/storage';
import { roleHasAllPermissions } from '@/constants/permissions';
import { ACHIEVEMENT_LEVELS, type AchievementLevel } from '@/validations/student-records.schema';
import { PageHeader } from '@/components/common/page-header';
import { EmptyState } from '@/components/common/empty-state';
import { AchievementsClient, type AchievementRow } from './_components/achievements-client';

export const instant = false;

const PAGE_SIZE = 20;

export default async function PrestasiPage(props: {
  searchParams: Promise<{ q?: string; tingkat?: string; page?: string }>;
}) {
  const { user, profile } = await requireRole(['super_admin', 'admin', 'guru', 'murid', 'wali_murid']);
  const params = await props.searchParams;
  const search = (params.q ?? '').trim();
  const level = params.tingkat && Object.hasOwn(ACHIEVEMENT_LEVELS, params.tingkat) ? (params.tingkat as AchievementLevel) : null;
  const page = Math.max(1, parseInt(params.page || '1', 10) || 1);
  const from = (page - 1) * PAGE_SIZE;

  const isAdmin = roleHasAllPermissions(profile.role);
  const isStaff = isAdmin || profile.role === 'guru';

  const supabase = await createClient();
  let query = supabase
    .from('student_achievements')
    .select('id, student_name, class_name, title, level, placement, achieved_on, description, photo_path, recorded_by', { count: 'exact' })
    .order('achieved_on', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, from + PAGE_SIZE - 1);
  if (search) query = query.ilike('student_name', `%${search.replace(/[\\%_]/g, '\\$&')}%`);
  if (level) query = query.eq('level', level);

  const [{ data, count, error }, { data: students }] = await Promise.all([
    query,
    isStaff ? supabase.rpc('student_record_options') : Promise.resolve({ data: [] }),
  ]);
  if (error) {
    console.error('[Prestasi] Gagal memuat data:', error.code, error.message);
    return <EmptyState title="Data prestasi belum dapat dimuat" description="Coba muat ulang halaman. Bila berlanjut, hubungi admin sekolah." />;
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
        total={count ?? 0}
        page={page}
        pageSize={PAGE_SIZE}
        search={search}
        level={level}
        canCreate={isStaff}
        students={(students ?? []).map((s) => ({ value: s.student_id, label: s.name, hint: [s.nis, s.class_name].filter(Boolean).join(' · ') }))}
      />
    </div>
  );
}
