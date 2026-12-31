import { UsersRound } from 'lucide-react';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { getLearningToolClassrooms } from '@/lib/data/learning-tools';
import { EmptyState } from '@/components/common/empty-state';
import { PairRandomizerClient } from './_components/pair-randomizer-client';

export const instant = false;

export default async function PilihPasanganPage() {
  const { user, profile } = await requireRole(['super_admin', 'admin', 'guru']);
  const { activeYear, classrooms, school } = await getLearningToolClassrooms(
    user.id,
    profile.role
  );

  if (!activeYear) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Pilih Pasangan Random</h1>
          <p className="text-sm text-muted-foreground">
            Pasangkan siswa secara acak berdasarkan jenis kelamin
          </p>
        </div>
        <EmptyState
          icon={<UsersRound className="h-6 w-6" />}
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
          <h1 className="text-2xl font-bold tracking-tight">Pilih Pasangan Random</h1>
          <p className="text-sm text-muted-foreground">
            Pasangkan siswa secara acak berdasarkan jenis kelamin · Tahun Ajaran {activeYear.name}
          </p>
        </div>
        <EmptyState
          icon={<UsersRound className="h-6 w-6" />}
          title="Belum ada rombel aktif"
          description="Tambahkan rombel dan data siswa pada tahun ajaran aktif untuk menggunakan Pilih Pasangan Random."
        />
      </div>
    );
  }

  return (
    <PairRandomizerClient
      classrooms={classrooms}
      academicYearName={activeYear.name}
      school={school}
    />
  );
}
