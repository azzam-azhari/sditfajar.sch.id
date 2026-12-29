import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { getParentChildren, getStudentContext, getTeacherContext, resolveSelectedChild } from '@/lib/data/lms';
import { getAnnouncements } from '@/lib/data/student-overview';
import { clampPage, getPaginationRange, parsePage, parsePageSize } from '@/lib/pagination';
import { PageHeader } from '@/components/common/page-header';
import { ChildSelector } from '@/components/lms/child-selector';
import { AnnouncementList } from '@/components/lms/student-views';
import { AnnouncementManager, type AnnouncementRow } from './_components/announcement-manager';

export const instant = false;

export default async function PengumumanPage(props: { searchParams: Promise<{ anak?: string; page?: string; limit?: string }> }) {
  const { user, profile } = await requireRole(['super_admin', 'admin', 'guru', 'murid', 'wali_murid']);
  const { anak, page: pageParam, limit: limitParam } = await props.searchParams;
  const supabase = await createClient();

  let isManager = profile.role === 'super_admin' || profile.role === 'admin';
  if (profile.role === 'guru') {
    const ctx = await getTeacherContext(user.id);
    isManager = Boolean(ctx?.permissions.includes('pengumuman.kelola'));
  }

  if (isManager) {
    const page = parsePage(pageParam);
    const pageSize = parsePageSize(limitParam);
    const { from, to } = getPaginationRange(page, pageSize);
    const buildQuery = (headOnly = false) =>
      supabase
        .from('announcements')
        .select(
          headOnly
            ? 'id'
            : 'id, title, content, target_type, target_role, classroom_id, student_id, status, published_at, created_at, created_by, classrooms(name), students(nis, profiles(name)), profiles(name)',
          headOnly ? { count: 'exact', head: true } : { count: 'exact' }
        );

    const [initialRes, { data: classrooms }, { data: students }] = await Promise.all([
      buildQuery().order('created_at', { ascending: false }).range(from, to),
      supabase
        .from('classrooms')
        .select('id, name, academic_years!inner(is_active)')
        .eq('academic_years.is_active', true)
        .order('name'),
      supabase.from('students').select('id, nis, profiles(name)').eq('is_active', true).order('nis'),
    ]);
    if (initialRes.error && initialRes.error.code !== 'PGRST103') {
      throw new Error(`Gagal memuat pengumuman: ${initialRes.error.message}`);
    }

    let rows = initialRes.data ?? [];
    let total = initialRes.count ?? 0;
    let effectivePage = page;

    if (initialRes.error?.code === 'PGRST103') {
      const countRes = await buildQuery(true);
      if (countRes.error) throw new Error(`Gagal memuat pengumuman: ${countRes.error.message}`);
      total = countRes.count ?? 0;
      effectivePage = clampPage(page, total, pageSize);
      if (total > 0) {
        const clampedRange = getPaginationRange(effectivePage, pageSize);
        const clampedRes = await buildQuery()
          .order('created_at', { ascending: false })
          .range(clampedRange.from, clampedRange.to);
        if (clampedRes.error) throw new Error(`Gagal memuat pengumuman: ${clampedRes.error.message}`);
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
        if (clampedRes.error) throw new Error(`Gagal memuat pengumuman: ${clampedRes.error.message}`);
        rows = clampedRes.data ?? [];
        total = clampedRes.count ?? total;
      } else if (total === 0) {
        effectivePage = 1;
      }
    }

    return (
      <div className="space-y-6">
        <PageHeader
          title="Pengumuman Sekolah"
          description="Buat pengumuman untuk seluruh warga sekolah, peran tertentu, satu kelas, atau satu murid (beserta wali muridnya). Draf tidak terlihat oleh penerima."
        />
        <AnnouncementManager
          currentUserId={user.id}
          canManageAll={profile.role === 'super_admin' || profile.role === 'admin'}
          rows={rows as unknown as AnnouncementRow[]}
          pagination={{ page: effectivePage, pageSize, total }}
          classrooms={(classrooms ?? []).map((c) => ({ id: c.id as string, name: c.name as string }))}
          students={((students ?? []) as unknown as { id: string; nis: string; profiles: { name: string } | null }[]).map((s) => ({
            id: s.id,
            label: `${s.profiles?.name ?? '-'} (${s.nis})`,
          }))}
        />
      </div>
    );
  }

  // Penerima: murid, wali (per anak), guru biasa.
  if (profile.role === 'wali_murid') {
    const children = await getParentChildren(user.id);
    const child = resolveSelectedChild(children, anak);
    const items = child
      ? await getAnnouncements(50, { studentId: child.studentId, classroomId: child.classroom?.id ?? null })
      : await getAnnouncements(50);
    return (
      <div className="space-y-6">
        <PageHeader
          title="Pengumuman"
          description={child ? `Pengumuman sekolah untuk ${child.name}${child.classroom ? ` · kelas ${child.classroom.name}` : ''}.` : 'Pengumuman sekolah.'}
        >
          {child && (
            <ChildSelector
              childrenList={children.map((c) => ({ studentId: c.studentId, name: c.name, classroomName: c.classroom?.name ?? null }))}
              selectedId={child.studentId}
            />
          )}
        </PageHeader>
        <AnnouncementList items={items} />
      </div>
    );
  }

  if (profile.role === 'murid') {
    const student = await getStudentContext(user.id);
    const items = student
      ? await getAnnouncements(50, { studentId: student.studentId, classroomId: student.classroom?.id ?? null })
      : [];
    return (
      <div className="space-y-6">
        <PageHeader title="Pengumuman" description="Pengumuman sekolah untuk Anda dan kelas Anda." />
        <AnnouncementList items={items} />
      </div>
    );
  }

  const items = await getAnnouncements(50);
  return (
    <div className="space-y-6">
      <PageHeader title="Pengumuman" description="Pengumuman sekolah yang ditujukan kepada Anda dan kelas binaan Anda." />
      <AnnouncementList items={items} />
    </div>
  );
}
