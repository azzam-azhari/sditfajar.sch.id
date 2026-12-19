-- ==============================================================================
-- 045 - DATA PRIBADI & KEPEGAWAIAN GURU + STATUS LENGKAP
-- 1. Menambah kolom nama depan/belakang, gelar, jenis kelamin, status lengkap,
--    status kepegawaian, NIY, TMT, pendidikan, keahlian, & sertifikasi pada teachers.
-- 2. Backfill status dan pemecahan nama depan/belakang dari profiles.name.
-- 3. Membuat tabel 1:1 teacher_personal_data untuk data pribadi sensitif
--    (NIK, TTL, agama, status pernikahan, golongan darah, alamat KTP & domisili,
--    kontak darurat) dengan RLS ketat: hanya admin, super admin, & guru ybs.
--    (public.teachers dapat dibaca seluruh user authenticated untuk jadwal.)
-- Idempotent: aman dijalankan ulang.
-- ==============================================================================

-- 1. Tambah kolom operasional & profil kepegawaian pada public.teachers
alter table public.teachers
  add column if not exists first_name text,
  add column if not exists last_name text,
  add column if not exists title_prefix text,
  add column if not exists title_suffix text,
  add column if not exists gender text,
  add column if not exists status text not null default 'aktif',
  add column if not exists employment_type text,
  add column if not exists niy text,
  add column if not exists join_date date,
  add column if not exists last_education text,
  add column if not exists education_major text,
  add column if not exists university text,
  add column if not exists specialization text,
  add column if not exists is_certified boolean not null default false,
  add column if not exists nrg text;

-- Constraint CHECK idempotent pada public.teachers
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'chk_teachers_gender' and conrelid = 'public.teachers'::regclass
  ) then
    alter table public.teachers
      add constraint chk_teachers_gender
      check (gender is null or gender in ('L', 'P'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'chk_teachers_status' and conrelid = 'public.teachers'::regclass
  ) then
    alter table public.teachers
      add constraint chk_teachers_status
      check (status in ('aktif', 'cuti', 'tugas_belajar', 'mutasi', 'pensiun', 'mengundurkan_diri', 'nonaktif'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'chk_teachers_employment_type' and conrelid = 'public.teachers'::regclass
  ) then
    alter table public.teachers
      add constraint chk_teachers_employment_type
      check (employment_type is null or employment_type in ('gty', 'gtt', 'pns', 'pppk', 'kontrak', 'tendik'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'chk_teachers_last_education' and conrelid = 'public.teachers'::regclass
  ) then
    alter table public.teachers
      add constraint chk_teachers_last_education
      check (last_education is null or last_education in ('SMA/MA', 'D3', 'D4/S1', 'S2', 'S3'));
  end if;
end $$;

create unique index if not exists idx_teachers_niy_unique
  on public.teachers (niy)
  where niy is not null;

-- 2. Backfill data guru lama
update public.teachers
set status = 'nonaktif'
where is_active = false and status = 'aktif';

update public.teachers t
set
  first_name = split_part(trim(p.name), ' ', 1),
  last_name = case
    when position(' ' in trim(p.name)) > 0
      then coalesce(nullif(trim(substring(trim(p.name) from position(' ' in trim(p.name)) + 1)), ''), '')
    else ''
  end
from public.profiles p
where p.id = t.profile_id
  and t.first_name is null;

-- 3. Tabel 1:1 data pribadi sensitif guru (terpisah dari public.teachers demi RLS ketat)
create table if not exists public.teacher_personal_data (
  teacher_id uuid primary key references public.teachers(id) on delete cascade,
  nik text check (nik is null or nik ~ '^\d{16}$'),
  birth_place text,
  birth_date date,
  religion text check (religion in ('Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu')),
  marital_status text check (marital_status in ('belum_menikah', 'menikah', 'cerai_hidup', 'cerai_mati')),
  blood_type text check (blood_type in ('A', 'B', 'AB', 'O', 'tidak_tahu')),
  ktp_address text,
  domicile_address text,
  emergency_contact_name text,
  emergency_contact_relation text,
  emergency_contact_phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_teacher_personal_data_nik_unique
  on public.teacher_personal_data (nik)
  where nik is not null;

drop trigger if exists set_teacher_personal_data_updated_at on public.teacher_personal_data;
create trigger set_teacher_personal_data_updated_at
  before update on public.teacher_personal_data
  for each row execute function public.handle_updated_at();

-- 4. RLS ketat (hanya admin/super admin & guru pemilik data; terpisah per operasi sesuai 033)
alter table public.teacher_personal_data enable row level security;

drop policy if exists "Teacher personal data read" on public.teacher_personal_data;
create policy "Teacher personal data read"
  on public.teacher_personal_data for select
  to authenticated
  using (public.is_admin_or_super() or teacher_id = public.current_teacher_id());

drop policy if exists "Teacher personal data admin insert" on public.teacher_personal_data;
create policy "Teacher personal data admin insert"
  on public.teacher_personal_data for insert
  to authenticated
  with check (public.is_admin_or_super());

drop policy if exists "Teacher personal data admin update" on public.teacher_personal_data;
create policy "Teacher personal data admin update"
  on public.teacher_personal_data for update
  to authenticated
  using (public.is_admin_or_super())
  with check (public.is_admin_or_super());

drop policy if exists "Teacher personal data admin delete" on public.teacher_personal_data;
create policy "Teacher personal data admin delete"
  on public.teacher_personal_data for delete
  to authenticated
  using (public.is_admin_or_super());
