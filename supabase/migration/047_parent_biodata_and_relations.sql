-- ==============================================================================
-- 047 - DATA PRIBADI, PEKERJAAN & EKONOMI WALI MURID
-- 1. Menambah kolom gender, workplace (instansi/tempat kerja), & notes pada parents.
-- 2. Membuat tabel 1:1 parent_personal_data untuk data sensitif (NIK, TTL, agama,
--    pendidikan terakhir, rentang penghasilan, No. HP alternatif, alamat KTP &
--    domisili) dengan RLS ketat: hanya admin/super admin & wali pemilik akun.
-- 3. Backfill parents.address lama ke parent_personal_data.domicile_address.
-- Idempotent: aman dijalankan ulang.
-- ==============================================================================

-- 1. Tambah kolom operasional non-sensitif pada public.parents
alter table public.parents
  add column if not exists gender text,
  add column if not exists workplace text,
  add column if not exists notes text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'chk_parents_gender' and conrelid = 'public.parents'::regclass
  ) then
    alter table public.parents
      add constraint chk_parents_gender
      check (gender is null or gender in ('L', 'P'));
  end if;
end $$;

-- 2. Tabel 1:1 data pribadi sensitif wali murid (RLS ketat)
create table if not exists public.parent_personal_data (
  parent_id uuid primary key references public.parents(id) on delete cascade,
  nik text check (nik is null or nik ~ '^\d{16}$'),
  birth_place text,
  birth_date date,
  religion text check (religion in ('Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu')),
  last_education text check (last_education in ('Tidak Sekolah', 'SD', 'SMP', 'SMA/SMK', 'D1-D3', 'D4/S1', 'S2', 'S3')),
  monthly_income text check (monthly_income in ('tidak_berpenghasilan', 'lt_1jt', '1jt_2jt', '2jt_5jt', '5jt_10jt', 'gt_10jt')),
  alternate_phone text,
  ktp_address text,
  domicile_address text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_parent_personal_data_nik_unique
  on public.parent_personal_data (nik)
  where nik is not null;

-- Backfill alamat lama dari public.parents.address ke domicile_address
insert into public.parent_personal_data (parent_id, domicile_address)
select id, trim(address)
from public.parents
where address is not null and trim(address) <> ''
on conflict (parent_id) do nothing;

drop trigger if exists set_parent_personal_data_updated_at on public.parent_personal_data;
create trigger set_parent_personal_data_updated_at
  before update on public.parent_personal_data
  for each row execute function public.handle_updated_at();

-- 3. RLS ketat (baca: admin/super admin & wali pemilik; tulis: admin/super admin)
alter table public.parent_personal_data enable row level security;

drop policy if exists "Parent personal data read" on public.parent_personal_data;
create policy "Parent personal data read"
  on public.parent_personal_data for select
  to authenticated
  using (public.is_admin_or_super() or parent_id = public.get_current_parent_id());

drop policy if exists "Parent personal data admin insert" on public.parent_personal_data;
create policy "Parent personal data admin insert"
  on public.parent_personal_data for insert
  to authenticated
  with check (public.is_admin_or_super());

drop policy if exists "Parent personal data admin update" on public.parent_personal_data;
create policy "Parent personal data admin update"
  on public.parent_personal_data for update
  to authenticated
  using (public.is_admin_or_super())
  with check (public.is_admin_or_super());

drop policy if exists "Parent personal data admin delete" on public.parent_personal_data;
create policy "Parent personal data admin delete"
  on public.parent_personal_data for delete
  to authenticated
  using (public.is_admin_or_super());
