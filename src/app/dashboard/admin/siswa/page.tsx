import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { clampPage, getPaginationRange, parsePage, parsePageSize } from '@/lib/pagination';
import { SiswaClient, StudentItem } from './_components/siswa-client';

export const instant = false;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUS_FILTERS = ['all', 'active', 'inactive'] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number];

export default async function AdminSiswaPage(props: {
  searchParams: Promise<{ q?: string; kelas?: string; status?: string; page?: string; limit?: string }>;
}) {
  await requireRole(['admin', 'super_admin']);
  const params = await props.searchParams;
  const page = parsePage(params.page);
  const pageSize = parsePageSize(params.limit);
  const classId = UUID_RE.test(params.kelas ?? '') ? params.kelas! : 'all';
  const statusFilter: StatusFilter = (STATUS_FILTERS as readonly string[]).includes(params.status ?? '')
    ? (params.status as StatusFilter)
    : 'all';
  // Buang karakter sintaks filter PostgREST sebelum dirangkai ke .or() (pola admin/spmb).
  const search = (params.q ?? '').trim().replace(/[^\p{L}\p{N}\s@._+-]/gu, '').slice(0, 100);

  const supabase = await createClient();

  // Pencarian nama & username ada di tabel profiles: cari profil murid yang cocok lebih dulu.
  const matchedProfileIds = search
    ? ((
        await supabase
          .from('profiles')
          .select('id')
          .eq('role', 'murid')
          .or([`name.ilike."%${search}%"`, `login_identifier.ilike."%${search}%"`].join(','))
          .limit(200)
      ).data ?? []).map((p) => p.id)
    : [];

  // Filter rombel memakai inner join agar hanya murid di rombel itu yang terhitung.
  const buildQuery = (headOnly = false) => {
    let query = supabase
      .from('students')
      .select(
        headOnly
          ? `id, class_students${classId !== 'all' ? '!inner' : ''} ( status, left_at, classroom_id )`
          : `id,
       profile_id,
       nis,
       nisn,
       nickname,
       gender,
       birth_place,
       birth_date,
       address,
       status,
       enrollment_date,
       previous_school,
       has_kip,
       kip_number,
       hobby,
       special_notes,
       is_active,
       created_at,
       profiles ( name, email, login_identifier, avatar_url, must_change_password ),
       student_personal_data (
         nik,
         kk_number,
         birth_certificate_number,
         religion,
         citizenship,
         child_number,
         total_siblings,
         living_with,
         transportation,
         kk_address,
         domicile_address,
         blood_type,
         height_cm,
         weight_kg,
         medical_history,
         special_needs
       ),
       class_students${classId !== 'all' ? '!inner' : ''} ( status, classrooms ( id, name ) ),
       parent_students (
         relationship,
         is_primary,
         parents ( id, profiles ( name, phone ) )
       )`,
        headOnly ? { count: 'exact', head: true } : { count: 'exact' }
      );
    // Hanya keanggotaan rombel yang masih aktif (riwayat pindah rombel tidak ikut tampil).
    query = query.eq('class_students.status', 'active').is('class_students.left_at', null);
    if (classId !== 'all') query = query.eq('class_students.classroom_id', classId);
    if (statusFilter === 'active') query = query.eq('is_active', true);
    if (statusFilter === 'inactive') query = query.eq('is_active', false);
    if (search) {
      const filters = [
        `nis.ilike."%${search}%"`,
        `nisn.ilike."%${search}%"`,
        `nickname.ilike."%${search}%"`,
      ];
      if (matchedProfileIds.length) filters.push(`profile_id.in.(${matchedProfileIds.join(',')})`);
      query = query.or(filters.join(','));
    }
    return query;
  };

  const { from, to } = getPaginationRange(page, pageSize);
  const { data: activeYear } = await supabase
    .from('academic_years')
    .select('id')
    .eq('is_active', true)
    .limit(1)
    .maybeSingle();

  let classroomQuery = supabase.from('classrooms').select('id, name').eq('is_active', true);
  if (activeYear?.id) {
    classroomQuery = classroomQuery.eq('academic_year_id', activeYear.id);
  }

  const [initialRes, { data: yearClassrooms }] = await Promise.all([
    buildQuery().order('nis').range(from, to),
    classroomQuery.order('name'),
  ]);
  if (initialRes.error && initialRes.error.code !== 'PGRST103') {
    throw new Error(`Gagal memuat data murid: ${initialRes.error.message}`);
  }

  let students = initialRes.data ?? [];
  let total = initialRes.count ?? 0;
  let effectivePage = page;

  if (initialRes.error?.code === 'PGRST103') {
    const countRes = await buildQuery(true);
    if (countRes.error) throw new Error(`Gagal memuat data murid: ${countRes.error.message}`);
    total = countRes.count ?? 0;
    effectivePage = clampPage(page, total, pageSize);
    if (total > 0) {
      const clampedRange = getPaginationRange(effectivePage, pageSize);
      const clampedRes = await buildQuery().order('nis').range(clampedRange.from, clampedRange.to);
      if (clampedRes.error) throw new Error(`Gagal memuat data murid: ${clampedRes.error.message}`);
      students = clampedRes.data ?? [];
      total = clampedRes.count ?? total;
    } else {
      students = [];
    }
  } else {
    const clampedPage = clampPage(page, total, pageSize);
    if (total > 0 && page > clampedPage) {
      effectivePage = clampedPage;
      const clampedRange = getPaginationRange(effectivePage, pageSize);
      const clampedRes = await buildQuery().order('nis').range(clampedRange.from, clampedRange.to);
      if (clampedRes.error) throw new Error(`Gagal memuat data murid: ${clampedRes.error.message}`);
      students = clampedRes.data ?? [];
      total = clampedRes.count ?? total;
    } else if (total === 0) {
      effectivePage = 1;
    }
  }

  let classrooms = yearClassrooms ?? [];
  if (activeYear?.id && classrooms.length === 0) {
    const { data: fallbackClassrooms } = await supabase
      .from('classrooms')
      .select('id, name')
      .eq('is_active', true)
      .order('name');
    classrooms = fallbackClassrooms ?? [];
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          Data Pokok Peserta Didik (Murid)
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Daftar seluruh murid sekolah: biodata, akun, rombel binaan, kesehatan, dan status kesiswaan.
        </p>
      </div>

      <SiswaClient
        students={students as unknown as StudentItem[]}
        classrooms={classrooms}
        total={total}
        page={effectivePage}
        pageSize={pageSize}
        filters={{ q: params.q ?? '', kelas: classId, status: statusFilter }}
      />
    </div>
  );
}
