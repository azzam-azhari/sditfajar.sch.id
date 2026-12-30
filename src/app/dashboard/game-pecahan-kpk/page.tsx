import { PageHeader } from '@/components/common/page-header';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { Grade5GameClient } from './_components/grade5-game-client';

export const instant = false;

export default async function GamePecahanKpkPage() {
  const { profile } = await requireRole(['super_admin', 'admin', 'guru']);

  return (
    <div className="min-w-0 space-y-4 sm:space-y-6">
      <PageHeader
        title="Dapur & Koperasi Cermat Kelas 5"
        description="Game latihan KPK, FPB, pecahan senilai & beda penyebut, desimal, serta persen koperasi untuk siswa Kelas 5 SD. Cocok dimainkan bersama di kelas maupun lewat proyektor."
        badge="Matematika Fase C · Kelas 5"
        className="pb-4 sm:pb-6"
      />
      <Grade5GameClient teacherName={profile.name} />
    </div>
  );
}
