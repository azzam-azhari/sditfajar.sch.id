import * as React from 'react';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { getParentChildren, resolveSelectedChild, type ChildRef } from '@/lib/data/lms';
import { PageHeader } from '@/components/common/page-header';
import { EmptyState } from '@/components/common/empty-state';
import { ChildSelector } from '@/components/lms/child-selector';
import { SectionSkeleton } from '@/components/common/section-skeleton';

type RenderChild = (child: ChildRef) => Promise<React.ReactNode> | React.ReactNode;

async function ChildContent({ child, render }: { child: ChildRef; render: RenderChild }) {
  return <>{await render(child)}</>;
}

/** Kerangka halaman wali murid: memuat anak terhubung dan pemilih anak (`?anak=`). */
export async function ChildPage({
  anak,
  title,
  description,
  children,
}: {
  anak: string | undefined;
  title: string;
  description: string;
  children: RenderChild;
}) {
  const { user } = await requireRole(['wali_murid']);
  const list = await getParentChildren(user.id);
  const child = resolveSelectedChild(list, anak);
  if (!child) {
    return <EmptyState title="Belum ada anak terhubung" description="Hubungi admin sekolah untuk menautkan data anak ke akun Anda." />;
  }
  return (
    <div className="space-y-6">
      <PageHeader title={title} description={`${child.name}${child.classroom ? ` · kelas ${child.classroom.name}` : ''} · ${description}`}>
        <ChildSelector
          childrenList={list.map((c) => ({ studentId: c.studentId, name: c.name, classroomName: c.classroom?.name ?? null }))}
          selectedId={child.studentId}
        />
      </PageHeader>
      {/* Judul dan pemilih anak tampil dulu; isi halaman menyusul begitu datanya siap. */}
      <React.Suspense key={child.studentId} fallback={<SectionSkeleton />}>
        <ChildContent child={child} render={children} />
      </React.Suspense>
    </div>
  );
}
