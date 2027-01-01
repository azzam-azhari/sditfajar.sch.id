import { requireRole } from '@/lib/supabase/auth-helpers';
import { getStudentContext } from '@/lib/data/lms';
import { getTahsinRecords } from '@/lib/data/tahfidz';
import { PageHeader } from '@/components/common/page-header';
import { EmptyState } from '@/components/common/empty-state';
import { TahsinStudentView } from '@/components/lms/tahsin-student-view';

export const instant = false;

export default async function MuridTahsinPage() {
  const { user } = await requireRole(['murid']);
  const student = await getStudentContext(user.id);
  if (!student) {
    return (
      <EmptyState
        title="Data siswa belum terhubung"
        description="Hubungi admin sekolah."
      />
    );
  }
  const tahsin = await getTahsinRecords([student.studentId]);
  return (
    <div className="space-y-5">
      <PageHeader
        title="Tahsin Saya"
        description="Progres dan riwayat setoran tahsin Anda."
      />
      <TahsinStudentView records={tahsin} />
    </div>
  );
}
