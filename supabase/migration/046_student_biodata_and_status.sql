-- ==============================================================================
-- 046 - DATA PRIBADI, AKADEMIK & KESEHATAN MURID + STATUS LENGKAP
-- 1. Menambah kolom nama panggilan, status murid (6 opsi), tanggal masuk,
--    asal sekolah sebelumnya, KIP/PIP, hobi, & catatan khusus pada students.
-- 2. Backfill status murid lama dari is_active.
-- 3. Membuat tabel 1:1 student_personal_data untuk data kependudukan, alamat,
--    dan kesehatan (NIK, No. KK, No. Akta, agama, kewarganegaraan, urutan anak,
--    jenis tinggal, transportasi, alamat KK & domisili, golongan darah, tinggi,
--    berat, riwayat kesehatan/alergi, kebutuhan khusus) dengan RLS ketat.
-- 4. Backfill students.address lama ke student_personal_data.domicile_address.
-- Idempotent: aman dijalankan ulang.
-- ==============================================================================

-- 1. Tambah kolom operasional & kesiswaan pada public.students
alter table public.students
  add column if not exists nickname text,
  add column if not exists status text not null default 'aktif',
  add column if not exists enrollment_date date,
  add column if not exists previous_school text,
  add column if not exists has_kip boolean not null default false,
  add column if not exists kip_number text,
  add column if not exists hobby text,
  add column if not exists special_notes text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'chk_students_status' and conrelid = 'public.students'::regclass
  ) then
    alter table public.students
      add constraint chk_students_status
      check (status in ('aktif', 'lulus', 'pindah', 'cuti', 'keluar', 'nonaktif'));
  end if;
end $$;

-- 2. Backfill status murid lama
update public.students
set status = 'nonaktif'
where is_active = false and status = 'aktif';

-- 3. Tabel 1:1 data pribadi, alamat & kesehatan murid (RLS ketat)
create table if not exists public.student_personal_data (
  student_id uuid primary key references public.students(id) on delete cascade,
  nik text check (nik is null or nik ~ '^\d{16}$'),
  kk_number text check (kk_number is null or kk_number ~ '^\d{16}$'),
  birth_certificate_number text,
  religion text check (religion in ('Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu')),
  citizenship text check (citizenship in ('WNI', 'WNA')),
  child_number int check (child_number is null or (child_number >= 1 and child_number <= 20)),
  total_siblings int check (total_siblings is null or (total_siblings >= 0 and total_siblings <= 20)),
  living_with text check (living_with in ('orang_tua', 'wali', 'asrama', 'lainnya')),
  transportation text check (transportation in ('antar_jemput', 'jalan_kaki', 'sepeda', 'angkutan_umum', 'lainnya')),
  kk_address text,
  domicile_address text,
  blood_type text check (blood_type in ('A', 'B', 'AB', 'O', 'tidak_tahu')),
  height_cm int check (height_cm is null or (height_cm >= 50 and height_cm <= 220)),
  weight_kg numeric(5,1) check (weight_kg is null or (weight_kg >= 5 and weight_kg <= 150)),
  medical_history text,
  special_needs text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_student_personal_data_nik_unique
  on public.student_personal_data (nik)
  where nik is not null;

-- Backfill alamat lama dari public.students.address ke domicile_address
insert into public.student_personal_data (student_id, domicile_address)
select id, trim(address)
from public.students
where address is not null and trim(address) <> ''
on conflict (student_id) do nothing;

drop trigger if exists set_student_personal_data_updated_at on public.student_personal_data;
create trigger set_student_personal_data_updated_at
  before update on public.student_personal_data
  for each row execute function public.handle_updated_at();

-- 4. RLS ketat (baca: admin/super admin, murid ybs, wali tertaut, wali kelas aktif; tulis: admin/super admin)
alter table public.student_personal_data enable row level security;

drop policy if exists "Student personal data read" on public.student_personal_data;
create policy "Student personal data read"
  on public.student_personal_data for select
  to authenticated
  using (
    public.is_admin_or_super()
    or exists (
      select 1 from public.students s
      where s.id = student_personal_data.student_id
        and (
          s.profile_id = (select auth.uid())
          or s.id in (
            select ps.student_id from public.parent_students ps
            where ps.parent_id = public.get_current_parent_id()
          )
          or exists (
            select 1 from public.class_students cs
            join public.classrooms c on c.id = cs.classroom_id
            join public.teachers t on t.id = c.homeroom_teacher_id
            where cs.student_id = s.id
              and cs.status = 'active'
              and cs.left_at is null
              and t.profile_id = (select auth.uid())
          )
        )
    )
  );

drop policy if exists "Student personal data admin insert" on public.student_personal_data;
create policy "Student personal data admin insert"
  on public.student_personal_data for insert
  to authenticated
  with check (public.is_admin_or_super());

drop policy if exists "Student personal data admin update" on public.student_personal_data;
create policy "Student personal data admin update"
  on public.student_personal_data for update
  to authenticated
  using (public.is_admin_or_super())
  with check (public.is_admin_or_super());

drop policy if exists "Student personal data admin delete" on public.student_personal_data;
create policy "Student personal data admin delete"
  on public.student_personal_data for delete
  to authenticated
  using (public.is_admin_or_super());
