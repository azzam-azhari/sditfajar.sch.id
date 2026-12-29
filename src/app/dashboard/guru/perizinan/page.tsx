import { requireRole, getPermissionsForProfile } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { getTeacherContext } from '@/lib/data/lms';
import { clampPage, getPaginationRange, parsePage, parsePageSize } from '@/lib/pagination';
import { PageHeader } from '@/components/common/page-header';
import { EmptyState } from '@/components/common/empty-state';
import { LEAVE_CATEGORIES, LEAVE_STATUSES } from '@/validations/leave.schema';
import { LeaveClient, type LeaveItem, type TeacherOption } from './_components/leave-client';

export const instant = false;

type LeaveRow = Omit<LeaveItem, 'teacherName' | 'substituteName' | 'reviewerName'> & {
  teacher: { profiles: { name: string } | null } | null;
  substitute: { profiles: { name: string } | null } | null;
  reviewer: { name: string } | null;
};

export default async function PerizinanPage(props: {
  searchParams: Promise<{ q?: string; status?: string; kategori?: string; page?: string; limit?: string }>;
}) {
  const { user, profile } = await requireRole(['guru']);
  const ctx = await getTeacherContext(user.id);
  if (!ctx) return <EmptyState title="Profil guru belum terhubung" description="Hubungi admin sekolah." />;

  const permissions = await getPermissionsForProfile(profile.id, profile.role);
  const canApprove = permissions.includes('perizinan.setujui');

  const params = await props.searchParams;
  const status = (LEAVE_STATUSES as readonly string[]).includes(params.status ?? '') ? params.status! : 'all';
  const category = (LEAVE_CATEGORIES as readonly string[]).includes(params.kategori ?? '') ? params.kategori! : 'all';
  const page = parsePage(params.page);
  const pageSize = parsePageSize(params.limit);
  // Buang karakter sintaks filter PostgREST sebelum dirangkai ke .or() (pola admin/spmb).
  const search = (params.q ?? '').trim().replace(/[^\p{L}\p{N}\s@.+-]/gu, '');

  const supabase = await createClient();

  // Penyetuju juga bisa mencari berdasarkan nama guru.
  let matchedTeacherIds: string[] = [];
  if (search && canApprove) {
    const { data } = await supabase.from('teachers').select('id, profiles!inner(name)').ilike('profiles.name', `%${search}%`);
    matchedTeacherIds = (data ?? []).map((t) => t.id);
  }

  const buildQuery = (headOnly = false) => {
    let query = supabase
      .from('teacher_leave_requests')
      .select(
        headOnly
          ? 'id'
          : `id, teacher_id, category, reason, start_date, end_date, time_zone, status, review_note, reviewed_at, created_at,
       teacher:teachers!teacher_leave_requests_teacher_id_fkey ( profiles ( name ) ),
       substitute:teachers!teacher_leave_requests_substitute_teacher_id_fkey ( profiles ( name ) ),
       reviewer:profiles!teacher_leave_requests_reviewed_by_fkey ( name )`,
        headOnly ? { count: 'exact', head: true } : { count: 'exact' }
      );
    // RLS sudah membatasi guru biasa ke datanya sendiri; filter eksplisit menjaga tampilan tetap konsisten.
    if (!canApprove) query = query.eq('teacher_id', ctx.teacherId);
    if (status !== 'all') query = query.eq('status', status);
    if (category !== 'all') query = query.eq('category', category);
    if (search) {
      const filters = [`reason.ilike."%${search}%"`];
      if (matchedTeacherIds.length) filters.push(`teacher_id.in.(${matchedTeacherIds.join(',')})`);
      query = query.or(filters.join(','));
    }
    return query;
  };

  const { from, to } = getPaginationRange(page, pageSize);
  const countStatus = (s: string) => {
    let q = supabase.from('teacher_leave_requests').select('id', { count: 'exact', head: true }).eq('status', s);
    if (!canApprove) q = q.eq('teacher_id', ctx.teacherId);
    return q;
  };

  const [initialRes, pending, approved, rejected, { data: teachers }] = await Promise.all([
    buildQuery().order('created_at', { ascending: false }).range(from, to),
    countStatus('pending'),
    countStatus('approved'),
    countStatus('rejected'),
    supabase.from('teachers').select('id, nuptk, profiles ( name )').eq('is_active', true).neq('id', ctx.teacherId),
  ]);

  if (initialRes.error && initialRes.error.code !== 'PGRST103') {
    return (
      <EmptyState
        title="Data perizinan belum tersedia"
        description="Pastikan migrasi 014_teacher_leave_requests.sql sudah dijalankan di Supabase."
      />
    );
  }

  let rows = initialRes.data ?? [];
  let total = initialRes.count ?? 0;
  let effectivePage = page;

  if (initialRes.error?.code === 'PGRST103') {
    const countRes = await buildQuery(true);
    if (countRes.error) {
      return (
        <EmptyState
          title="Data perizinan belum tersedia"
          description="Pastikan migrasi 014_teacher_leave_requests.sql sudah dijalankan di Supabase."
        />
      );
    }
    total = countRes.count ?? 0;
    effectivePage = clampPage(page, total, pageSize);
    if (total > 0) {
      const clampedRange = getPaginationRange(effectivePage, pageSize);
      const clampedRes = await buildQuery()
        .order('created_at', { ascending: false })
        .range(clampedRange.from, clampedRange.to);
      rows = clampedRes.data ?? [];
      total = clampedRes.count ?? total;
    } else {
      rows = [];
    }
  } else {
    const clampedPage = clampPage(page, total, pageSize);
    if (total > 0 && page > clampedPage) {
      effectivePage = clampedPage;
      const clampedRange = getPaginationRange(effectivePage, pageSize);
      const clampedRes = await buildQuery()
        .order('created_at', { ascending: false })
        .range(clampedRange.from, clampedRange.to);
      rows = clampedRes.data ?? [];
      total = clampedRes.count ?? total;
    } else if (total === 0) {
      effectivePage = 1;
    }
  }

  const items: LeaveItem[] = (rows as unknown as LeaveRow[]).map(({ teacher, substitute, reviewer, ...r }) => ({
    ...r,
    teacherName: teacher?.profiles?.name ?? '-',
    substituteName: substitute?.profiles?.name ?? '-',
    reviewerName: reviewer?.name ?? null,
  }));

  const teacherOptions: TeacherOption[] = ((teachers ?? []) as unknown as { id: string; nuptk: string; profiles: { name: string } | null }[])
    .map((t) => ({ value: t.id, label: t.profiles?.name ?? `Guru (${t.nuptk})`, hint: `NUPTK ${t.nuptk}` }))
    .sort((a, b) => a.label.localeCompare(b.label, 'id'));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Perizinan"
        description={
          canApprove
            ? 'Pengajuan izin, cuti, dan sakit seluruh guru. Terima atau tolak pengajuan yang menunggu persetujuan.'
            : 'Ajukan izin, cuti, atau sakit beserta guru pengganti dan bukti pendukung. Pengajuan diproses oleh kepala sekolah.'
        }
      />
      <LeaveClient
        items={items}
        total={total}
        page={effectivePage}
        pageSize={pageSize}
        canApprove={canApprove}
        currentTeacherId={ctx.teacherId}
        teacherOptions={teacherOptions}
        summary={{ pending: pending.count ?? 0, approved: approved.count ?? 0, rejected: rejected.count ?? 0 }}
        filters={{ q: params.q ?? '', status, category }}
      />
    </div>
  );
}
