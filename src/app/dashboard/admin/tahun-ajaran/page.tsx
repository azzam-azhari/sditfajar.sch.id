import { requirePermission, requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { TahunAjaranClient, SemesterItem } from './_components/tahun-ajaran-client';

export const instant = false;

export default async function AdminTahunAjaranPage() {
  // Admin & super admin selalu boleh; guru hanya bila jabatannya punya permission periode.kelola.
  await requireRole(['admin', 'super_admin', 'guru']);
  await requirePermission('periode.kelola');
  const supabase = await createClient();

  const [
    { data: years },
    { data: semesters },
  ] = await Promise.all([
    supabase.from('academic_years').select('*').order('start_date', { ascending: false }),
    supabase.from('semesters').select('*, academic_years(name)').order('start_date', { ascending: false }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          Tahun Ajaran & Semester
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Atur kalender akademik sekolah. Tahun ajaran aktif dapat dipilih lewat dropdown di header atau tombol Aktifkan pada tabel.
        </p>
      </div>

      <TahunAjaranClient
        initialYears={years || []}
        initialSemesters={(semesters as unknown as SemesterItem[]) || []}
      />
    </div>
  );
}
