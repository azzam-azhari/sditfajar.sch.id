import Link from 'next/link';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { getTeacherContext } from '@/lib/data/lms';
import { PageHeader } from '@/components/common/page-header';
import { EmptyState } from '@/components/common/empty-state';
import { Button } from '@/components/ui/button';
import { MateriClient, type MaterialItem } from './_components/materi-client';

export const instant = false;

export default async function GuruMateriPage(props: { searchParams: Promise<{ arsip?: string }> }) {
  const { user } = await requireRole(['guru']);
  const ctx = await getTeacherContext(user.id);
  if (!ctx) {
    return <EmptyState title="Profil guru belum terhubung" description="Hubungi admin sekolah." />;
  }

  const { arsip } = await props.searchParams;
  const showArchive = arsip === '1';

  const supabase = await createClient();
  let data: unknown[] = [];
  if (showArchive || ctx.activeSemesterId) {
    let query = supabase
      .from('materials')
      .select(
        'id, title, description, content, external_url, file_path, status, published_at, created_at, classroom_id, subject_id, semester_id, classrooms(name), subjects(name)'
      )
      .eq('teacher_id', ctx.teacherId)
      .order('created_at', { ascending: false });
    if (!showArchive && ctx.activeSemesterId) {
      query = query.eq('semester_id', ctx.activeSemesterId);
    }
    const res = await query;
    data = res.data ?? [];
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Materi Pembelajaran"
        description={
          showArchive
            ? 'Menampilkan seluruh materi termasuk arsip semester sebelumnya.'
            : 'Bagikan modul, panduan, atau video untuk kelas yang Anda ampu pada semester aktif.'
        }
      >
        <Button asChild variant="outline" size="sm" className="h-8 text-xs">
          <Link href={showArchive ? '/dashboard/guru/materi' : '/dashboard/guru/materi?arsip=1'}>
            {showArchive ? 'Semester Aktif Saja' : 'Lihat Arsip Semester Lalu'}
          </Link>
        </Button>
      </PageHeader>
      <MateriClient
        initialMaterials={data as MaterialItem[]}
        assignments={ctx.assignments}
      />
    </div>
  );
}
