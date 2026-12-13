import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { SiswaClient, StudentItem } from './_components/siswa-client';

export const instant = false;

const PAGE_SIZE = 20;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdminSiswaPage(props: {
  searchParams: Promise<{ q?: string; kelas?: string; page?: string }>;
}) {
  await requireRole(['admin', 'super_admin']);
  const params = await props.searchParams;
  const page = Math.max(1, parseInt(params.page || '1', 10) || 1);
  const classId = UUID_RE.test(params.kelas ?? '') ? params.kelas! : 'all';
  // Buang karakter sintaks filter PostgREST sebelum dirangkai ke .or() (pola admin/spmb).
  const search = (params.q ?? '').trim().replace(/[^\p{L}\p{N}\s@.+-]/gu, '').slice(0, 100);

  const supabase = await createClient();

  // Pencarian nama ada di tabel profiles: cari profil murid yang cocok lebih dulu.
  const matchedProfileIds = search
    ? ((
        await supabase.from('profiles').select('id').eq('role', 'murid').ilike('name', `%${search}%`).limit(200)
      ).data ?? []).map((p) => p.id)
    : [];

  // Filter rombel memakai inner join agar hanya murid di rombel itu yang terhitung.
  let query = supabase
    .from('students')
    .select(
      `id, nis, nisn, gender, birth_place, birth_date, address, is_active, created_at,
       profiles ( name, email ),
       class_students${classId !== 'all' ? '!inner' : ''} ( status, classrooms ( id, name ) )`,
      { count: 'exact' }
    );
  // Hanya keanggotaan rombel yang masih aktif (riwayat pindah rombel tidak ikut tampil).
  query = query.eq('class_students.status', 'active').is('class_students.left_at', null);
  if (classId !== 'all') query = query.eq('class_students.classroom_id', classId);
  if (search) {
    const filters = [`nis.ilike."%${search}%"`, `nisn.ilike."%${search}%"`];
    if (matchedProfileIds.length) filters.push(`profile_id.in.(${matchedProfileIds.join(',')})`);
    query = query.or(filters.join(','));
  }

  const from = (page - 1) * PAGE_SIZE;
  const [{ data: students, count, error }, { data: classrooms }] = await Promise.all([
    query.order('nis').range(from, from + PAGE_SIZE - 1),
    supabase.from('classrooms').select('id, name').eq('is_active', true).order('name'),
  ]);
  if (error) throw new Error(`Gagal memuat data murid: ${error.message}`);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          Data Pokok Peserta Didik (Murid)
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Daftar seluruh murid aktif sekolah, nomor induk siswa (NIS), biodata lahir, dan rombel binaan.
        </p>
      </div>

      <SiswaClient
        students={(students as unknown as StudentItem[]) ?? []}
        classrooms={classrooms ?? []}
        total={count ?? 0}
        page={page}
        pageSize={PAGE_SIZE}
        filters={{ q: params.q ?? '', kelas: classId }}
      />
    </div>
  );
}
