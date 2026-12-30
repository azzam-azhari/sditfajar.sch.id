import { PageHeader } from '@/components/common/page-header';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { Grade3GameClient } from './_components/grade3-game-client';

export const instant = false;

export default async function GamePerkalianPecahanPage() {
  const { profile } = await requireRole(['super_admin', 'admin', 'guru']);

  return (
    <div className="min-w-0 space-y-4 sm:space-y-6">
      <PageHeader
        title="Kebun & Dapur Berbagi Kelas 3"
        description="Game latihan perkalian, pembagian adil, dan pecahan visual (pizza & batang pecahan) untuk siswa Kelas 3 SD. Cocok dimainkan bersama di kelas maupun lewat proyektor."
        badge="Matematika Fase B · Kelas 3"
        className="pb-4 sm:pb-6"
      />
      <Grade3GameClient teacherName={profile.name} />
    </div>
  );
}
