import { PageHeader } from '@/components/common/page-header';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { Grade4GameClient } from './_components/grade4-game-client';

export const instant = false;

export default async function GameBangunSudutPage() {
  const { profile } = await requireRole(['super_admin', 'admin', 'guru']);

  return (
    <div className="min-w-0 space-y-4 sm:space-y-6">
      <PageHeader
        title="Arsitek & Taman Sekolah Kelas 4"
        description="Game latihan keliling, luas bangun datar, jenis sudut, mengukur busur derajat, dan bangun gabungan untuk siswa Kelas 4 SD. Cocok dimainkan bersama di kelas maupun lewat proyektor."
        badge="Matematika Fase B · Kelas 4"
        className="pb-4 sm:pb-6"
      />
      <Grade4GameClient teacherName={profile.name} />
    </div>
  );
}
