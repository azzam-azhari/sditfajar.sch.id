import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { getStudentContext } from '@/lib/data/lms';
import { getStudentExtracurricularPortal } from '@/lib/data/extracurricular-portal';
import { jakartaMonth } from '@/lib/date';
import { PageHeader } from '@/components/common/page-header';
import { ExtracurricularMonitoringClient } from '@/components/lms/extracurricular-monitoring-client';

export const instant = false;

export default async function MuridEkstrakurikulerPage() {
  await connection();
  const { user } = await requireRole(['murid']);
  const student = await getStudentContext(user.id);
  if (!student) redirect('/dashboard/murid');

  const portal = await getStudentExtracurricularPortal(student.studentId);
  if (portal.items.length === 0 || !portal.academicYearName) {
    redirect('/dashboard/murid');
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ekstrakurikuler Saya"
        description={`${student.name}${student.classroom ? ` · Kelas ${student.classroom.name}` : ''} · Tahun Ajaran ${portal.academicYearName}`}
      />
      <ExtracurricularMonitoringClient
        academicYearName={portal.academicYearName}
        items={portal.items}
        attendances={portal.attendances}
        currentMonth={jakartaMonth()}
        subjectLabel="Anda"
      />
    </div>
  );
}
