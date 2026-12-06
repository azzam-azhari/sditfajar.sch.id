import { requireRole } from '@/lib/supabase/auth-helpers';
import { getStudentContext } from '@/lib/data/lms';
import { getTahfidzRecords, getTahsinRecords, getTilawahRecords } from '@/lib/data/tahfidz';
import { PageHeader } from '@/components/common/page-header';
import { EmptyState } from '@/components/common/empty-state';
import { QuranProgressView } from '@/components/lms/quran-progress';

export const instant = false;

export default async function MuridTahfidzPage() {
  const { user } = await requireRole(['murid']);
  const student = await getStudentContext(user.id);
  if (!student) return <EmptyState title="Data murid belum terhubung" description="Hubungi admin sekolah." />;
  const ids = [student.studentId];
  const [tahfidz, tahsin, tilawah] = await Promise.all([getTahfidzRecords(ids), getTahsinRecords(ids), getTilawahRecords(ids)]);
  return (
    <div className="space-y-6">
      <PageHeader title="Hafalan Qur'an Saya" description="Progres dan riwayat bacaan, tahsin, dan hafalan yang dicatat ustadz/ustadzah." />
      <QuranProgressView tilawah={tilawah} tahsin={tahsin} tahfidz={tahfidz} />
    </div>
  );
}
