-- ==============================================================================
-- 060 - EKSTRAKURIKULER & KOKURIKULER (TERHUBUNG KE /ekstrakurikuler + ABSENSI)
-- Membuat tabel extracurriculars (publik bila aktif & show_on_public),
-- extracurricular_members (anggota murid per tahun ajaran), dan
-- extracurricular_attendances (kehadiran harian + rekap bulanan).
-- Termasuk seed awal 7 ekstrakurikuler dari halaman publik /ekstrakurikuler.
-- Aman dijalankan ulang (idempotent). Rollback: lihat blok di akhir file.
-- ==============================================================================

-- 1. Tabel public.extracurriculars
create table if not exists public.extracurriculars (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(slug) <= 100),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  category text not null default 'Lainnya' check (
    category in (
      'Wajib',
      'Olahraga Sunnah',
      'Olahraga Prestasi',
      'Sains & Teknologi',
      'Seni Islami',
      'Kesehatan & Sosial',
      'Bahasa Asing',
      'Keagamaan',
      'Keterampilan',
      'Lainnya'
    )
  ),
  icon_key text not null default 'sparkles' check (
    icon_key in (
      'compass',
      'target',
      'cpu',
      'trophy',
      'pen-tool',
      'heart-pulse',
      'languages',
      'book-open',
      'music',
      'palette',
      'sparkles',
      'dumbbell',
      'tent',
      'shield'
    )
  ),
  schedule_text text not null check (char_length(btrim(schedule_text)) between 2 and 120),
  target_grades text not null check (char_length(btrim(target_grades)) between 2 and 80),
  description text not null check (char_length(btrim(description)) between 10 and 1000),
  cover_url text check (cover_url is null or char_length(btrim(cover_url)) <= 500),
  cover_path text check (
    cover_path is null
    or (
      cover_path not like '%..%'
      and cover_path not like '%//%'
      and char_length(cover_path) <= 300
    )
  ),
  cover_alt text check (cover_alt is null or char_length(btrim(cover_alt)) <= 200),
  cover_position text check (cover_position is null or char_length(btrim(cover_position)) <= 40),
  coach_teacher_id uuid references public.teachers(id) on delete set null,
  coach_name text check (coach_name is null or char_length(btrim(coach_name)) <= 120),
  facility_id uuid references public.school_facilities(id) on delete set null,
  location text check (location is null or char_length(btrim(location)) <= 150),
  quota integer check (quota is null or (quota between 1 and 500)),
  sort_order integer not null default 0 check (sort_order between 0 and 9999),
  is_active boolean not null default true,
  show_on_public boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_extracurriculars_public_order
  on public.extracurriculars (is_active, show_on_public, sort_order, name);
create index if not exists idx_extracurriculars_coach_teacher_id
  on public.extracurriculars (coach_teacher_id);
create index if not exists idx_extracurriculars_facility_id
  on public.extracurriculars (facility_id);
create index if not exists idx_extracurriculars_created_by
  on public.extracurriculars (created_by);
create index if not exists idx_extracurriculars_updated_by
  on public.extracurriculars (updated_by);

drop trigger if exists set_extracurriculars_updated_at on public.extracurriculars;
create trigger set_extracurriculars_updated_at
  before update on public.extracurriculars
  for each row execute function public.handle_updated_at();

create or replace function public.enforce_extracurriculars_integrity()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_facility_name text;
begin
  -- Izinkan FK ON DELETE SET NULL saat profil, guru, atau fasilitas dihapus.
  if tg_op = 'UPDATE'
     and (
       (old.created_by is not null and new.created_by is null)
       or (old.updated_by is not null and new.updated_by is null)
       or (old.coach_teacher_id is not null and new.coach_teacher_id is null)
       or (old.facility_id is not null and new.facility_id is null)
     )
     and (to_jsonb(new) - 'created_by' - 'updated_by' - 'coach_teacher_id' - 'facility_id' - 'updated_at')
       = (to_jsonb(old) - 'created_by' - 'updated_by' - 'coach_teacher_id' - 'facility_id' - 'updated_at') then
    return new;
  end if;

  new.slug := lower(btrim(new.slug));
  new.name := btrim(new.name);
  new.schedule_text := btrim(new.schedule_text);
  new.target_grades := btrim(new.target_grades);
  new.description := btrim(new.description);
  new.cover_url := nullif(btrim(new.cover_url), '');
  new.cover_path := nullif(btrim(new.cover_path), '');
  new.cover_alt := nullif(btrim(new.cover_alt), '');
  new.cover_position := nullif(btrim(new.cover_position), '');
  new.coach_name := nullif(btrim(new.coach_name), '');
  new.location := nullif(btrim(new.location), '');

  if new.cover_path is not null then
    if left(new.cover_path, length('extracurriculars/' || new.id::text || '/'))
         <> 'extracurriculars/' || new.id::text || '/'
       or new.cover_path like '%..%'
       or new.cover_path like '%//%' then
      raise exception 'Path foto ekstrakurikuler tidak valid.' using errcode = 'P0001';
    end if;
  end if;

  if new.facility_id is not null then
    select f.name into v_facility_name
    from public.school_facilities f
    where f.id = new.facility_id;

    if not found then
      raise exception 'Lokasi sarana prasarana tidak ditemukan.' using errcode = 'P0001';
    end if;

    new.location := v_facility_name;
  end if;

  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.created_by := auth.uid();
      new.updated_by := auth.uid();
    end if;
    return new;
  end if;

  new.created_by := old.created_by;
  if auth.uid() is not null then
    new.updated_by := auth.uid();
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_extracurriculars_integrity() from public, anon, authenticated;

drop trigger if exists enforce_extracurriculars_integrity on public.extracurriculars;
create trigger enforce_extracurriculars_integrity
  before insert or update on public.extracurriculars
  for each row execute function public.enforce_extracurriculars_integrity();

create or replace function public.sync_facility_name_to_extracurriculars()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if new.name is distinct from old.name then
    update public.extracurriculars
    set location = new.name
    where facility_id = new.id;
  end if;

  return null;
end;
$$;

revoke all on function public.sync_facility_name_to_extracurriculars() from public, anon, authenticated;

drop trigger if exists sync_facility_name_to_extracurriculars on public.school_facilities;
create trigger sync_facility_name_to_extracurriculars
  after update of name on public.school_facilities
  for each row execute function public.sync_facility_name_to_extracurriculars();

alter table public.extracurriculars enable row level security;

revoke all on public.extracurriculars from public;
grant select on public.extracurriculars to anon, authenticated;
grant insert, update, delete on public.extracurriculars to authenticated;

drop policy if exists "Extracurriculars anon select" on public.extracurriculars;
create policy "Extracurriculars anon select"
  on public.extracurriculars for select
  to anon
  using (is_active = true and show_on_public = true);

drop policy if exists "Extracurriculars authenticated select" on public.extracurriculars;
create policy "Extracurriculars authenticated select"
  on public.extracurriculars for select
  to authenticated
  using (is_active = true or (select public.is_admin_or_super()));

drop policy if exists "Extracurriculars admin insert" on public.extracurriculars;
create policy "Extracurriculars admin insert"
  on public.extracurriculars for insert
  to authenticated
  with check ((select public.is_admin_or_super()));

drop policy if exists "Extracurriculars admin update" on public.extracurriculars;
create policy "Extracurriculars admin update"
  on public.extracurriculars for update
  to authenticated
  using ((select public.is_admin_or_super()))
  with check ((select public.is_admin_or_super()));

drop policy if exists "Extracurriculars admin delete" on public.extracurriculars;
create policy "Extracurriculars admin delete"
  on public.extracurriculars for delete
  to authenticated
  using ((select public.is_admin_or_super()));

-- 2. Tabel public.extracurricular_members
create table if not exists public.extracurricular_members (
  id uuid primary key default gen_random_uuid(),
  extracurricular_id uuid not null references public.extracurriculars(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  academic_year_id uuid not null references public.academic_years(id) on delete cascade,
  joined_at date not null default ((now() at time zone 'Asia/Jakarta')::date),
  is_active boolean not null default true,
  notes text check (notes is null or char_length(btrim(notes)) <= 300),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (extracurricular_id, student_id, academic_year_id)
);

create index if not exists idx_ex_members_ex_year
  on public.extracurricular_members (extracurricular_id, academic_year_id);
create index if not exists idx_ex_members_student
  on public.extracurricular_members (student_id);
create index if not exists idx_ex_members_year
  on public.extracurricular_members (academic_year_id);
create index if not exists idx_ex_members_created_by
  on public.extracurricular_members (created_by);

drop trigger if exists set_extracurricular_members_updated_at on public.extracurricular_members;
create trigger set_extracurricular_members_updated_at
  before update on public.extracurricular_members
  for each row execute function public.handle_updated_at();

alter table public.extracurricular_members enable row level security;

revoke all on public.extracurricular_members from public, anon;
grant select, insert, update, delete on public.extracurricular_members to authenticated;

drop policy if exists "Extracurricular members select" on public.extracurricular_members;
create policy "Extracurricular members select"
  on public.extracurricular_members for select
  to authenticated
  using (
    (select public.is_admin_or_super())
    or (select public.has_permission('laporan.lihat_semua'))
    or exists (
      select 1 from public.extracurriculars e
      where e.id = extracurricular_id
        and e.coach_teacher_id = (select public.current_teacher_id())
    )
    or student_id = (select public.get_current_student_id())
    or exists (
      select 1 from public.parent_students ps
      where ps.student_id = extracurricular_members.student_id
        and ps.parent_id = (select public.get_current_parent_id())
    )
  );

drop policy if exists "Extracurricular members admin insert" on public.extracurricular_members;
create policy "Extracurricular members admin insert"
  on public.extracurricular_members for insert
  to authenticated
  with check ((select public.is_admin_or_super()));

drop policy if exists "Extracurricular members admin update" on public.extracurricular_members;
create policy "Extracurricular members admin update"
  on public.extracurricular_members for update
  to authenticated
  using ((select public.is_admin_or_super()))
  with check ((select public.is_admin_or_super()));

drop policy if exists "Extracurricular members admin delete" on public.extracurricular_members;
create policy "Extracurricular members admin delete"
  on public.extracurricular_members for delete
  to authenticated
  using ((select public.is_admin_or_super()));

-- 3. Tabel public.extracurricular_attendances
create table if not exists public.extracurricular_attendances (
  id uuid primary key default gen_random_uuid(),
  extracurricular_id uuid not null references public.extracurriculars(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  academic_year_id uuid not null references public.academic_years(id) on delete cascade,
  attendance_date date not null,
  status public.attendance_status not null check (status in ('present', 'excused', 'sick', 'absent')),
  notes text check (notes is null or char_length(btrim(notes)) <= 300),
  recorded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (extracurricular_id, student_id, attendance_date)
);

create index if not exists idx_ex_att_ex_date
  on public.extracurricular_attendances (extracurricular_id, attendance_date desc);
create index if not exists idx_ex_att_student_date
  on public.extracurricular_attendances (student_id, attendance_date desc);
create index if not exists idx_ex_att_year
  on public.extracurricular_attendances (academic_year_id);
create index if not exists idx_ex_att_recorded_by
  on public.extracurricular_attendances (recorded_by);

drop trigger if exists set_extracurricular_attendances_updated_at on public.extracurricular_attendances;
create trigger set_extracurricular_attendances_updated_at
  before update on public.extracurricular_attendances
  for each row execute function public.handle_updated_at();

create or replace function public.enforce_extracurricular_attendance_integrity()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  -- Izinkan FK ON DELETE SET NULL saat profil pencatat dihapus.
  if tg_op = 'UPDATE'
     and old.recorded_by is not null
     and new.recorded_by is null
     and (to_jsonb(new) - 'recorded_by' - 'updated_at')
       = (to_jsonb(old) - 'recorded_by' - 'updated_at') then
    return new;
  end if;

  if new.attendance_date > (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'Tanggal kehadiran ekstrakurikuler tidak boleh di masa depan.'
      using errcode = 'P0001';
  end if;

  if not exists (
    select 1
    from public.extracurricular_members m
    where m.extracurricular_id = new.extracurricular_id
      and m.student_id = new.student_id
      and m.academic_year_id = new.academic_year_id
      and m.is_active = true
  ) then
    raise exception 'Murid bukan anggota aktif ekstrakurikuler pada tahun ajaran ini.'
      using errcode = 'P0001';
  end if;

  new.notes := nullif(btrim(new.notes), '');
  if auth.uid() is not null then
    new.recorded_by := auth.uid();
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_extracurricular_attendance_integrity() from public, anon, authenticated;

drop trigger if exists enforce_extracurricular_attendance_integrity on public.extracurricular_attendances;
create trigger enforce_extracurricular_attendance_integrity
  before insert or update on public.extracurricular_attendances
  for each row execute function public.enforce_extracurricular_attendance_integrity();

alter table public.extracurricular_attendances enable row level security;

revoke all on public.extracurricular_attendances from public, anon;
grant select, insert, update, delete on public.extracurricular_attendances to authenticated;

drop policy if exists "Extracurricular attendances select" on public.extracurricular_attendances;
create policy "Extracurricular attendances select"
  on public.extracurricular_attendances for select
  to authenticated
  using (
    (select public.is_admin_or_super())
    or (select public.has_permission('laporan.lihat_semua'))
    or exists (
      select 1 from public.extracurriculars e
      where e.id = extracurricular_id
        and e.coach_teacher_id = (select public.current_teacher_id())
    )
    or student_id = (select public.get_current_student_id())
    or exists (
      select 1 from public.parent_students ps
      where ps.student_id = extracurricular_attendances.student_id
        and ps.parent_id = (select public.get_current_parent_id())
    )
  );

drop policy if exists "Extracurricular attendances write insert" on public.extracurricular_attendances;
create policy "Extracurricular attendances write insert"
  on public.extracurricular_attendances for insert
  to authenticated
  with check (
    (select public.is_admin_or_super())
    or exists (
      select 1 from public.extracurriculars e
      where e.id = extracurricular_id
        and e.is_active = true
        and e.coach_teacher_id = (select public.current_teacher_id())
    )
  );

drop policy if exists "Extracurricular attendances write update" on public.extracurricular_attendances;
create policy "Extracurricular attendances write update"
  on public.extracurricular_attendances for update
  to authenticated
  using (
    (select public.is_admin_or_super())
    or exists (
      select 1 from public.extracurriculars e
      where e.id = extracurricular_id
        and e.is_active = true
        and e.coach_teacher_id = (select public.current_teacher_id())
    )
  )
  with check (
    (select public.is_admin_or_super())
    or exists (
      select 1 from public.extracurriculars e
      where e.id = extracurricular_id
        and e.is_active = true
        and e.coach_teacher_id = (select public.current_teacher_id())
    )
  );

drop policy if exists "Extracurricular attendances write delete" on public.extracurricular_attendances;
create policy "Extracurricular attendances write delete"
  on public.extracurricular_attendances for delete
  to authenticated
  using (
    (select public.is_admin_or_super())
    or exists (
      select 1 from public.extracurriculars e
      where e.id = extracurricular_id
        and e.is_active = true
        and e.coach_teacher_id = (select public.current_teacher_id())
    )
  );

-- 4. Seed 7 ekstrakurikuler awal dari halaman publik /ekstrakurikuler
insert into public.extracurriculars (
  slug, name, category, icon_key, schedule_text, target_grades,
  description, cover_url, cover_alt, cover_position, sort_order, is_active, show_on_public
)
values
  (
    'pramuka-sit',
    'Pramuka SIT (Satuan Komunitas)',
    'Wajib',
    'compass',
    'Jumat, 13.30 – 15.00 WIB',
    'Kelas 1 – 6',
    'Membina kedisiplinan, ketangkasan fisik, kemandirian berkemah, dan jiwa tolong-menolong berlandaskan Dasa Darma Pramuka SIT.',
    'https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?w=960&q=70&auto=format&fit=crop',
    'Pemandangan hutan dari dalam tenda perkemahan',
    null,
    1,
    true,
    true
  ),
  (
    'panahan-sunnah',
    'Panahan Sunnah (Archery)',
    'Olahraga Sunnah',
    'target',
    'Sabtu, 08.00 – 10.00 WIB',
    'Kelas 3 – 6',
    'Melatih fokus konsentrasi, kekuatan fisik, kesabaran, dan ketenangan jiwa sesuai sunnah olahraga yang dianjurkan Rasulullah SAW.',
    'https://images.unsplash.com/photo-1510925758641-869d353cecc7?w=960&q=70&auto=format&fit=crop',
    'Pemanah menarik busur ke arah papan target',
    '50% 62%',
    2,
    true,
    true
  ),
  (
    'robotic-koding-dasar',
    'Robotic & Koding Dasar',
    'Sains & Teknologi',
    'cpu',
    'Sabtu, 10.00 – 11.30 WIB',
    'Kelas 4 – 6',
    'Mengenalkan logika algoritma pemrograman visual (Scratch/Blockly) dan merakit robotika cerdas pengikut garis (Line Follower).',
    'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?w=960&q=70&auto=format&fit=crop',
    'Robot humanoid putih dengan layar tablet',
    null,
    3,
    true,
    true
  ),
  (
    'futsal-murid',
    'Futsal Murid',
    'Olahraga Prestasi',
    'trophy',
    'Selasa & Kamis, 16.00 – 17.30 WIB',
    'Kelas 3 – 6',
    'Melatih kekompakan tim, ketahanan fisik, sportivitas islami, dan persiapan turnamen olahraga antar sekolah se-Jabodetabek.',
    'https://images.unsplash.com/photo-1606925797300-0b35e9d1794e?w=960&q=70&auto=format&fit=crop',
    'Pemain menendang bola di lapangan futsal berjaring',
    null,
    4,
    true,
    true
  ),
  (
    'khat-kaligrafi-al-quran',
    'Khat & Kaligrafi Al-Qur''an',
    'Seni Islami',
    'pen-tool',
    'Rabu, 15.30 – 17.00 WIB',
    'Kelas 2 – 6',
    'Mengasah keindahan tulisan tangan Arab dengan kaidah Khat Naskhi dan Riq''ah, melatih kehalusan budi pekerti dan ketelitian.',
    'https://images.unsplash.com/photo-1585036156171-384164a8c675?w=960&q=70&auto=format&fit=crop',
    'Halaman mushaf Al-Qur''an dengan tulisan Arab yang terbuka',
    null,
    5,
    true,
    true
  ),
  (
    'dokter-kecil-uks',
    'Dokter Kecil (UKS)',
    'Kesehatan & Sosial',
    'heart-pulse',
    'Senin, 15.30 – 16.30 WIB',
    'Kelas 4 – 5',
    'Pelatihan pertolongan pertama pada kecelakaan (P3K), pola hidup bersih dan sehat (PHBS), serta duta kesehatan lingkungan kelas.',
    'https://images.unsplash.com/photo-1576091160550-2173dba999ef?w=960&q=70&auto=format&fit=crop',
    'Stetoskop di atas meja kerja tenaga kesehatan',
    null,
    6,
    true,
    true
  ),
  (
    'english-arabic-young-club',
    'English & Arabic Young Club',
    'Bahasa Asing',
    'languages',
    'Kamis, 15.30 – 16.45 WIB',
    'Kelas 3 – 6',
    'Permainan peran (role play), storytelling kisah nabi dalam bahasa Inggris/Arab, dan pembiasaan percakapan sehari-hari murid.',
    'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=960&q=70&auto=format&fit=crop',
    'Tumpukan buku, apel, dan balok huruf A B C di meja kelas',
    null,
    7,
    true,
    true
  )
on conflict (slug) do nothing;

-- ==============================================================================
-- ROLLBACK (jalankan manual bila perlu)
-- ------------------------------------------------------------------------------
--   drop trigger if exists sync_facility_name_to_extracurriculars on public.school_facilities;
--   drop function if exists public.sync_facility_name_to_extracurriculars();
--   drop table if exists public.extracurricular_attendances;
--   drop table if exists public.extracurricular_members;
--   drop table if exists public.extracurriculars;
--   drop function if exists public.enforce_extracurricular_attendance_integrity();
--   drop function if exists public.enforce_extracurriculars_integrity();
-- ==============================================================================
