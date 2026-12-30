import { Disc3 } from 'lucide-react';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { getLearningToolClassrooms } from '@/lib/data/learning-tools';
import { EmptyState } from '@/components/common/empty-state';
import { SpinWheelClient } from './_components/spin-wheel-client';

export const instant = false;

export default async function SpinWheelPage() {
  const { user, profile } = await requireRole(['super_admin', 'admin', 'guru']);
  const { activeYear, classrooms } = await getLearningToolClassrooms(
    user.id,
    profile.role
  );

  if (!activeYear) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Spin Wheel</h1>
          <p className="text-sm text-muted-foreground">
            Pilih siswa secara acak dengan roda berputar
          </p>
        </div>
        <EmptyState
          icon={<Disc3 className="h-6 w-6" />}
          title="Belum ada tahun ajaran aktif"
          description="Aktifkan tahun ajaran terlebih dahulu di menu Data Master agar daftar kelas dan siswa dapat dimuat."
        />
      </div>
    );
  }

  if (classrooms.length === 0) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Spin Wheel</h1>
          <p className="text-sm text-muted-foreground">
            Pilih siswa secara acak dengan roda berputar · Tahun Ajaran {activeYear.name}
          </p>
        </div>
        <EmptyState
          icon={<Disc3 className="h-6 w-6" />}
          title="Belum ada rombel aktif"
          description="Tambahkan rombel dan data siswa pada tahun ajaran aktif untuk menggunakan Spin Wheel."
        />
      </div>
    );
  }

  return (
    <SpinWheelClient
      classrooms={classrooms}
      academicYearName={activeYear.name}
    />
  );
}
