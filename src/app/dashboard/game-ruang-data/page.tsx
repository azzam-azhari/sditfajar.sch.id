import { PageHeader } from '@/components/common/page-header';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { Grade6GameClient } from './_components/grade6-game-client';

export const instant = false;

export default async function GameRuangDataPage() {
  const { profile } = await requireRole(['super_admin', 'admin', 'guru']);

  return (
    <div className="min-w-0 space-y-4 sm:space-y-6">
      <PageHeader
        title="Studio 3D & Data Sekolah Kelas 6"
        description="Game latihan volume & luas permukaan kubus/balok 3D, rata-rata (mean), median, modus, serta peluang roda putar untuk siswa Kelas 6 SD. Cocok dimainkan bersama di kelas maupun lewat proyektor."
        badge="Matematika Fase C · Kelas 6"
        className="pb-4 sm:pb-6"
      />
      <Grade6GameClient teacherName={profile.name} />
    </div>
  );
}
