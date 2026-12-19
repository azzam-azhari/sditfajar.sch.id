import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import {
  WaliMuridClient,
  type ParentItem,
  type StudentOption,
} from './_components/wali-murid-client';

export const instant = false;

const PAGE_SIZE = 20;
const STATUS_FILTERS = ['all', 'active', 'inactive', 'unlinked'] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number];

export default async function AdminWaliMuridPage(props: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  await requireRole(['admin', 'super_admin']);
  const params = await props.searchParams;
  const page = Math.max(1, parseInt(params.page || '1', 10) || 1);
  const statusFilter: StatusFilter = (STATUS_FILTERS as readonly string[]).includes(params.status ?? '')
    ? (params.status as StatusFilter)
    : 'all';
  // Buang karakter sintaks filter PostgREST sebelum dirangkai ke .or() (pola admin/siswa).
  const search = (params.q ?? '').trim().replace(/[^\p{L}\p{N}\s@.+_-]/gu, '').slice(0, 100);
  const supabase = await createClient();

  // Cari profil wali yang cocok untuk pencarian dan/atau filter aktif/nonaktif.
  let matchedProfileIds: string[] | null = null;
  if (search || statusFilter === 'active' || statusFilter === 'inactive') {
    let profileQuery = supabase.from('profiles').select('id').eq('role', 'wali_murid');
    if (statusFilter === 'active') profileQuery = profileQuery.eq('is_active', true);
    if (statusFilter === 'inactive') profileQuery = profileQuery.eq('is_active', false);
    if (search) {
      profileQuery = profileQuery.or(
        [
          `name.ilike."%${search}%"`,
          `phone.ilike."%${search}%"`,
          `login_identifier.ilike."%${search}%"`,
          `email.ilike."%${search}%"`,
        ].join(',')
      );
    }
    const { data: matchedProfiles } = await profileQuery.limit(500);
    matchedProfileIds = (matchedProfiles ?? []).map((p) => p.id);
  }

  // Untuk filter "Belum Punya Anak", ambil daftar parent_id yang sudah memiliki tautan anak.
  let linkedParentIds: string[] = [];
  if (statusFilter === 'unlinked') {
    const { data: links } = await supabase.from('parent_students').select('parent_id');
    linkedParentIds = [...new Set((links ?? []).map((l) => l.parent_id))];
  }

  let parentQuery = supabase
    .from('parents')
    .select(
      `id,
       profile_id,
       gender,
       occupation,
       workplace,
       address,
       notes,
       created_at,
       profiles (
         name,
         phone,
         email,
         login_identifier,
         avatar_url,
         is_active,
         must_change_password
       ),
       parent_personal_data (
         nik,
         birth_place,
         birth_date,
         religion,
         last_education,
         monthly_income,
         alternate_phone,
         ktp_address,
         domicile_address
       ),
       parent_students (
         id,
         relationship,
         is_primary,
         students (
           id,
           nis,
           status,
           is_active,
           profiles ( name ),
           class_students ( status, left_at, classrooms ( name ) )
         )
       )`,
      { count: 'exact' }
    );

  if (matchedProfileIds) parentQuery = parentQuery.in('profile_id', matchedProfileIds);
  if (statusFilter === 'unlinked' && linkedParentIds.length > 0) {
    parentQuery = parentQuery.not('id', 'in', `(${linkedParentIds.join(',')})`);
  }

  const from = (page - 1) * PAGE_SIZE;
  const emptyProfileMatch = matchedProfileIds !== null && matchedProfileIds.length === 0;

  const [{ data: parents, count, error }, { data: studentRows }] = await Promise.all([
    emptyProfileMatch
      ? Promise.resolve({ data: [], count: 0, error: null })
      : parentQuery.order('created_at', { ascending: false }).range(from, from + PAGE_SIZE - 1),
    // Daftar murid aktif untuk pencarian tautan anak di tab "Anak / Murid".
    supabase
      .from('students')
      .select('id, nis, profiles(name), class_students(status, left_at, classrooms(name))')
      .eq('is_active', true),
  ]);

  if (error) throw new Error(`Gagal memuat data wali murid: ${error.message}`);

  type StudentRow = {
    id: string;
    nis: string;
    profiles: { name: string } | { name: string }[] | null;
    class_students:
      | { status: string; left_at: string | null; classrooms: { name: string } | { name: string }[] | null }[]
      | null;
  };
  const first = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? v[0] ?? null : v ?? null);
  const students: StudentOption[] = ((studentRows ?? []) as unknown as StudentRow[])
    .map((row) => ({
      id: row.id,
      nis: row.nis,
      name: first(row.profiles)?.name ?? 'Tanpa Nama',
      className:
        first((row.class_students ?? []).find((c) => c.status === 'active' && !c.left_at)?.classrooms)?.name ?? null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          Data Wali Murid & Relasi Siswa
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Pusat data orang tua/wali murid: biodata, pekerjaan, akun login, dan relasi anak yang terhubung dua arah dengan Data Murid.
        </p>
      </div>

      <WaliMuridClient
        parents={(parents as unknown as ParentItem[]) ?? []}
        students={students}
        total={count ?? 0}
        page={page}
        pageSize={PAGE_SIZE}
        filters={{ q: params.q ?? '', status: statusFilter }}
      />
    </div>
  );
}
