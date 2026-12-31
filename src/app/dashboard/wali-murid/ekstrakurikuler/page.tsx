import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { getParentChildren } from '@/lib/data/lms';
import {
  getEnrolledStudentIdsForActiveYear,
  getStudentExtracurricularPortal,
} from '@/lib/data/extracurricular-portal';
import { jakartaMonth } from '@/lib/date';
import { PageHeader } from '@/components/common/page-header';
import { EmptyState } from '@/components/common/empty-state';
import { ChildSelector } from '@/components/lms/child-selector';
import { ExtracurricularMonitoringClient } from '@/components/lms/extracurricular-monitoring-client';

export const instant = false;

export default async function WaliMuridEkstrakurikulerPage(props: {
  searchParams: Promise<{ anak?: string }>;
}) {
  await connection();
  const { anak } = await props.searchParams;
  const { user } = await requireRole(['wali_murid']);
  const childrenList = await getParentChildren(user.id);
  if (childrenList.length === 0) redirect('/dashboard/wali-murid');

  const enrolledChildIds = await getEnrolledStudentIdsForActiveYear(
    childrenList.map((c) => c.studentId)
  );
  if (enrolledChildIds.size === 0) redirect('/dashboard/wali-murid');

  const selectedChild =
    childrenList.find((c) => c.studentId === anak) ??
    childrenList.find((c) => enrolledChildIds.has(c.studentId)) ??
    childrenList[0];

  const portal = await getStudentExtracurricularPortal(selectedChild.studentId);
  const subtitleYear = portal.academicYearName ? ` · Tahun Ajaran ${portal.academicYearName}` : '';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ekstrakurikuler Anak"
        description={`${selectedChild.name}${selectedChild.classroom ? ` · Kelas ${selectedChild.classroom.name}` : ''}${subtitleYear}`}
      >
        <ChildSelector
          childrenList={childrenList.map((c) => ({
            studentId: c.studentId,
            name: c.name,
            classroomName: c.classroom?.name ?? null,
          }))}
          selectedId={selectedChild.studentId}
        />
      </PageHeader>

      {portal.items.length === 0 || !portal.academicYearName ? (
        <EmptyState
          title={`${selectedChild.name} belum terdaftar ekstrakurikuler`}
          description="Pilih anak lain di pemilih atas atau hubungi admin sekolah untuk pendaftaran ekstrakurikuler."
        />
      ) : (
        <ExtracurricularMonitoringClient
          academicYearName={portal.academicYearName}
          items={portal.items}
          attendances={portal.attendances}
          currentMonth={jakartaMonth()}
          subjectLabel={selectedChild.name}
        />
      )}
    </div>
  );
}
