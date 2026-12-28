import { PageHeader } from '@/components/common/page-header';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { ClockCanteenGameClient } from './_components/clock-canteen-game-client';

export const instant = false;

export default async function GameJamKantinPage() {
  const { profile } = await requireRole(['super_admin', 'admin', 'guru']);

  return (
    <div className="min-w-0 space-y-4 sm:space-y-6">
      <PageHeader
        title="Jam & Kantin Kejujuran Kelas 2"
        description="Game latihan membaca jam analog, lama waktu, menghitung uang Rupiah, serta belanja & kembalian di Kantin Kejujuran untuk siswa Kelas 2 SD."
        badge="Matematika Fase A · Kelas 2"
        className="pb-4 sm:pb-6"
      />
      <ClockCanteenGameClient teacherName={profile.name} />
    </div>
  );
}
