import { requireRole } from '@/lib/supabase/auth-helpers';
import { PageHeader } from '@/components/common/page-header';
import { MathGameClient } from './_components/math-game-client';

export const instant = false;

export default async function GameMatematikaPage() {
  const { profile } = await requireRole(['super_admin', 'admin', 'guru']);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hitung Cepat Matematika Kelas 1"
        description="Game latihan penjumlahan dan pengurangan interaktif untuk siswa Kelas 1 SD. Cocok dimainkan bersama di kelas maupun lewat proyektor."
        badge="Matematika Fase A"
      />
      <MathGameClient teacherName={profile.name} />
    </div>
  );
}
