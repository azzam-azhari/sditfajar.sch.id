import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { MapelClient } from './_components/mapel-client';

export const instant = false;

export default async function AdminMapelPage() {
  await requireRole(['admin', 'super_admin']);
  const supabase = await createClient();

  const [{ data: subjects }, { data: classrooms }] = await Promise.all([
    supabase.from('subjects').select('*').order('name'),
    // Opsi filter = rombel aktif di tahun ajaran aktif, sama seperti halaman Rombel & Kelas.
    supabase
      .from('classrooms')
      .select('id, name, classes!inner(grade_level), academic_years!inner(is_active)')
      .eq('academic_years.is_active', true)
      .eq('is_active', true)
      .order('name'),
  ]);

  const rombelOptions = (classrooms ?? []).map((c) => ({
    id: c.id as string,
    name: c.name as string,
    grade_level: (c.classes as unknown as { grade_level: number }).grade_level,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          Master Mata Pelajaran Kurikulum Islam Terpadu
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Kelola daftar mata pelajaran kurikulum nasional dan kekhasan Islam terpadu (Tahfidz, PAI, Bahasa Arab, Sains, dll).
        </p>
      </div>

      <MapelClient initialSubjects={subjects || []} rombels={rombelOptions} />
    </div>
  );
}
