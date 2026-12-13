import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { ZebraDataTable, ZebraColumn } from '@/components/common/zebra-data-table';
import { TablePagination } from '@/components/common/table-pagination';
import { TableSearch } from '@/components/common/table-search';
import { Badge } from '@/components/ui/badge';
import { LinkChildDialog, type StudentOption } from './_components/link-child-dialog';
import { UnlinkChildButton } from './_components/unlink-child-button';
import { ParentRowActions } from './_components/parent-row-actions';
import { ParentToolbar } from './_components/parent-toolbar';

interface ParentItem {
  id: string;
  occupation: string | null;
  address: string | null;
  created_at: string;
  profiles?: {
    name: string;
    phone: string | null;
    email: string | null;
    login_identifier: string;
    is_active: boolean;
  };
  parent_students?: {
    id: string;
    relationship: string;
    students?: {
      id: string;
      nis: string;
      profiles?: {
        name: string;
      };
    };
  }[];
}

export const instant = false;

const PAGE_SIZE = 20;

export default async function AdminWaliMuridPage(props: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requireRole(['admin', 'super_admin']);
  const params = await props.searchParams;
  const page = Math.max(1, parseInt(params.page || '1', 10) || 1);
  // Buang karakter sintaks filter PostgREST sebelum dirangkai ke .or() (pola admin/spmb).
  const search = (params.q ?? '').trim().replace(/[^\p{L}\p{N}\s@.+_-]/gu, '').slice(0, 100);
  const supabase = await createClient();

  // Nama & nomor WhatsApp ada di profiles: cari profil wali yang cocok lebih dulu (pola admin/siswa).
  const matchedProfileIds = search
    ? ((
        await supabase
          .from('profiles')
          .select('id')
          .eq('role', 'wali_murid')
          .or([`name.ilike."%${search}%"`, `phone.ilike."%${search}%"`, `login_identifier.ilike."%${search}%"`].join(','))
          .limit(200)
      ).data ?? []).map((p) => p.id)
    : null;

  let parentQuery = supabase
    .from('parents')
    .select(`
      id,
      occupation,
      address,
      created_at,
      profiles (
        name,
        phone,
        email,
        login_identifier,
        is_active
      ),
      parent_students (
        id,
        relationship,
        students (
          id,
          nis,
          profiles (
            name
          )
        )
      )
    `, { count: 'exact' });
  if (matchedProfileIds) parentQuery = parentQuery.in('profile_id', matchedProfileIds);
  const from = (page - 1) * PAGE_SIZE;

  const [{ data: parents, count, error }, { data: studentRows }] = await Promise.all([
    matchedProfileIds && matchedProfileIds.length === 0
      ? Promise.resolve({ data: [], count: 0, error: null })
      : parentQuery.order('created_at', { ascending: false }).range(from, from + PAGE_SIZE - 1),
    // Daftar murid aktif untuk dialog "Tautkan Anak".
    supabase
      .from('students')
      .select('id, nis, profiles(name), class_students(status, classrooms(name))')
      .eq('is_active', true),
  ]);

  if (error) throw new Error(`Gagal memuat data wali murid: ${error.message}`);

  type StudentRow = {
    id: string;
    nis: string;
    profiles: { name: string } | { name: string }[] | null;
    class_students: { status: string; classrooms: { name: string } | { name: string }[] | null }[] | null;
  };
  const first = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? v[0] ?? null : v ?? null);
  const students: StudentOption[] = ((studentRows ?? []) as unknown as StudentRow[])
    .map((row) => ({
      id: row.id,
      nis: row.nis,
      name: first(row.profiles)?.name ?? 'Tanpa Nama',
      className: first((row.class_students ?? []).find((c) => c.status === 'active')?.classrooms)?.name ?? null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const columns: ZebraColumn<ParentItem>[] = [
    {
      header: 'Nama Orang Tua / Wali',
      cardSlot: 'title',
      cell: (item) => (
        <div>
          <span className="font-semibold text-xs text-foreground block">
            {item.profiles?.name || 'Tanpa Nama'}
          </span>
          <span className="text-[10px] text-muted-foreground font-mono">
            {item.occupation ? `Pekerjaan: ${item.occupation}` : '-'}
          </span>
        </div>
      ),
    },
    {
      header: 'No. WhatsApp (Login ID)',
      isMono: true,
      cardSlot: 'full',
      cell: (item) => (
        <span className="font-mono text-xs font-semibold text-emerald-600">
          {item.profiles?.phone || item.profiles?.login_identifier}
        </span>
      ),
    },
    {
      header: 'Anak / Murid Terhubung',
      cardSlot: 'full',
      cell: (item) => {
        const relations = item.parent_students ?? [];
        const parentName = item.profiles?.name || 'Tanpa Nama';
        return (
          <div className="space-y-1.5">
            {relations.length > 0 ? (
              relations.map((rel) => (
                <div key={rel.id} className="flex flex-wrap items-center gap-1.5 text-xs">
                  <Badge variant="outline" className="border-primary/40 text-primary font-mono text-[10px]">
                    {rel.relationship}
                  </Badge>
                  <span className="font-medium text-foreground">
                    {rel.students?.profiles?.name}
                  </span>
                  <span className="text-[11px] text-muted-foreground font-mono">
                    ({rel.students?.nis})
                  </span>
                  <UnlinkChildButton
                    linkId={rel.id}
                    childName={rel.students?.profiles?.name ?? 'Murid'}
                    parentName={parentName}
                  />
                </div>
              ))
            ) : (
              <span className="text-xs text-muted-foreground italic block">Belum ada anak terhubung</span>
            )}
            <LinkChildDialog
              parentId={item.id}
              parentName={parentName}
              students={students}
              linkedStudentIds={relations.map((rel) => rel.students?.id).filter((id): id is string => Boolean(id))}
            />
          </div>
        );
      },
    },
    {
      header: 'Alamat Domisili',
      cardSlot: 'full',
      cell: (item) => (
        // Dipotong hanya di tabel (lg+); di kartu alamat tampil utuh.
        <span className="text-xs text-muted-foreground block lg:truncate lg:max-w-xs">
          {item.address || '-'}
        </span>
      ),
    },
    {
      header: 'Status',
      cell: (item) =>
        item.profiles?.is_active === false ? (
          <Badge variant="outline" className="text-[10px] text-muted-foreground">Nonaktif</Badge>
        ) : (
          <Badge variant="secondary" className="text-[10px]">Aktif</Badge>
        ),
    },
    {
      header: 'Aksi',
      align: 'right',
      cell: (item) => (
        <ParentRowActions
          childCount={(item.parent_students ?? []).length}
          parent={{
            id: item.id,
            name: item.profiles?.name ?? '',
            phone: item.profiles?.phone || item.profiles?.login_identifier || '',
            // Email internal (dibuat otomatis dari nomor HP) ditampilkan kosong di form.
            email: item.profiles?.email?.endsWith('@wali.sdit-fajar.sch.id') ? '' : (item.profiles?.email ?? ''),
            occupation: item.occupation ?? '',
            address: item.address ?? '',
            is_active: item.profiles?.is_active ?? true,
          }}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          Data Wali Murid & Relasi Siswa
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Daftar seluruh wali murid terdaftar yang memiliki hak akses terhadap pemantauan akademik dan pembayaran tagihan anak.
        </p>
      </div>

      <div className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <TableSearch defaultValue={params.q ?? ''} placeholder="Cari nama atau nomor WhatsApp wali..." />
          <ParentToolbar />
        </div>
        <ZebraDataTable
          data={(parents as unknown as ParentItem[]) || []}
          columns={columns}
          keyExtractor={(item) => item.id}
          mobileCards
          emptyText={search ? 'Tidak ada wali murid yang cocok dengan pencarian.' : 'Belum ada data wali murid terdaftar.'}
        />
        <TablePagination page={page} pageSize={PAGE_SIZE} total={count ?? 0} />
      </div>
    </div>
  );
}
