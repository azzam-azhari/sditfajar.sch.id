-- ==============================================================================
-- 065 - KONTEN HALAMAN PROFIL MANAJEMEN (/profil/manajemen)
-- Menyimpan teks pengaturan halaman dan daftar dinamis Pimpinan Sekolah serta
-- Dewan Guru agar dapat dikustomisasi oleh Admin & Super Admin.
-- Termasuk seed awal sesuai konten statis sebelumnya.
-- Aman dijalankan ulang (idempotent).
-- ==============================================================================

-- 1. Tabel public.management_page_settings (singleton 'main')
create table if not exists public.management_page_settings (
  id uuid primary key default gen_random_uuid(),
  singleton_key text not null unique default 'main' check (singleton_key = 'main'),
  page_badge text not null check (char_length(btrim(page_badge)) between 2 and 60),
  page_title text not null check (char_length(btrim(page_title)) between 3 and 120),
  page_description text not null check (char_length(btrim(page_description)) between 10 and 500),
  leaders_eyebrow text not null check (char_length(btrim(leaders_eyebrow)) between 2 and 80),
  leaders_title text not null check (char_length(btrim(leaders_title)) between 3 and 120),
  teachers_eyebrow text not null check (char_length(btrim(teachers_eyebrow)) between 2 and 80),
  teachers_title text not null check (char_length(btrim(teachers_title)) between 3 and 120),
  teachers_subtitle text not null default '' check (char_length(btrim(teachers_subtitle)) <= 300),
  commitment_title text not null check (char_length(btrim(commitment_title)) between 3 and 120),
  commitment_description text not null check (char_length(btrim(commitment_description)) between 10 and 1500),
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_management_page_settings_updated_by
  on public.management_page_settings (updated_by);

drop trigger if exists set_management_page_settings_updated_at on public.management_page_settings;
create trigger set_management_page_settings_updated_at
  before update on public.management_page_settings
  for each row execute function public.handle_updated_at();

-- 2. Tabel public.management_members (pimpinan & dewan guru)
create table if not exists public.management_members (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('leader', 'teacher')),
  name text not null check (char_length(btrim(name)) between 2 and 150),
  role_title text not null check (char_length(btrim(role_title)) between 2 and 150),
  education text check (education is null or char_length(btrim(education)) <= 300),
  description text check (description is null or char_length(btrim(description)) <= 1000),
  photo_url text check (photo_url is null or char_length(btrim(photo_url)) <= 500),
  photo_path text check (
    photo_path is null
    or (
      photo_path not like '%..%'
      and photo_path not like '%//%'
      and char_length(photo_path) <= 300
    )
  ),
  sort_order integer not null default 0 check (sort_order between 0 and 9999),
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_management_members_public_order
  on public.management_members (category, is_active, sort_order, created_at);
create index if not exists idx_management_members_created_by
  on public.management_members (created_by);
create index if not exists idx_management_members_updated_by
  on public.management_members (updated_by);

drop trigger if exists set_management_members_updated_at on public.management_members;
create trigger set_management_members_updated_at
  before update on public.management_members
  for each row execute function public.handle_updated_at();

create or replace function public.enforce_management_members_integrity()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  -- Izinkan FK ON DELETE SET NULL saat profil pembuat/pengubah dihapus.
  if tg_op = 'UPDATE'
     and (
       (old.created_by is not null and new.created_by is null)
       or (old.updated_by is not null and new.updated_by is null)
     )
     and (to_jsonb(new) - 'created_by' - 'updated_by' - 'updated_at')
       = (to_jsonb(old) - 'created_by' - 'updated_by' - 'updated_at') then
    return new;
  end if;

  new.name := btrim(new.name);
  new.role_title := btrim(new.role_title);
  new.education := nullif(btrim(new.education), '');
  new.description := nullif(btrim(new.description), '');
  new.photo_url := nullif(btrim(new.photo_url), '');
  new.photo_path := nullif(btrim(new.photo_path), '');

  return new;
end;
$$;

drop trigger if exists enforce_management_members_integrity_trg on public.management_members;
create trigger enforce_management_members_integrity_trg
  before insert or update on public.management_members
  for each row execute function public.enforce_management_members_integrity();

-- 3. RLS & Grants
alter table public.management_page_settings enable row level security;
alter table public.management_members enable row level security;

grant select on public.management_page_settings, public.management_members to anon, authenticated;
grant insert, update, delete on public.management_page_settings, public.management_members to authenticated;

drop policy if exists "Management page settings public read" on public.management_page_settings;
create policy "Management page settings public read"
  on public.management_page_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "Management page settings admin insert" on public.management_page_settings;
create policy "Management page settings admin insert"
  on public.management_page_settings for insert
  to authenticated
  with check ((select public.is_admin_or_super()));

drop policy if exists "Management page settings admin update" on public.management_page_settings;
create policy "Management page settings admin update"
  on public.management_page_settings for update
  to authenticated
  using ((select public.is_admin_or_super()))
  with check ((select public.is_admin_or_super()));

drop policy if exists "Management page settings admin delete" on public.management_page_settings;
create policy "Management page settings admin delete"
  on public.management_page_settings for delete
  to authenticated
  using ((select public.is_admin_or_super()));

drop policy if exists "Management members anon read active" on public.management_members;
create policy "Management members anon read active"
  on public.management_members for select
  to anon
  using (is_active = true);

drop policy if exists "Management members auth read" on public.management_members;
create policy "Management members auth read"
  on public.management_members for select
  to authenticated
  using (is_active = true or (select public.is_admin_or_super()));

drop policy if exists "Management members admin insert" on public.management_members;
create policy "Management members admin insert"
  on public.management_members for insert
  to authenticated
  with check ((select public.is_admin_or_super()));

drop policy if exists "Management members admin update" on public.management_members;
create policy "Management members admin update"
  on public.management_members for update
  to authenticated
  using ((select public.is_admin_or_super()))
  with check ((select public.is_admin_or_super()));

drop policy if exists "Management members admin delete" on public.management_members;
create policy "Management members admin delete"
  on public.management_members for delete
  to authenticated
  using ((select public.is_admin_or_super()));

-- 4. Seed awal (idempotent) sesuai konten statis /profil/manajemen sebelumnya
insert into public.management_page_settings (
  singleton_key,
  page_badge,
  page_title,
  page_description,
  leaders_eyebrow,
  leaders_title,
  teachers_eyebrow,
  teachers_title,
  teachers_subtitle,
  commitment_title,
  commitment_description
)
values (
  'main',
  'Struktur Organisasi',
  'Manajemen Sekolah',
  'Mengenal figur-figur pendidik profesional, amanah, dan berdedikasi yang membimbing murid SDIT Fajar setiap hari.',
  'Jajaran Pimpinan',
  'Pimpinan Sekolah & Koordinator',
  'Pendidik & Tenaga Kependidikan',
  'Dewan Guru & Wali Kelas',
  'Didukung oleh 34 guru berkompeten dengan dedikasi tinggi pada pendidikan islami.',
  'Standar Kualifikasi Tenaga Pendidik',
  $$Seluruh guru di SDIT Fajar wajib melalui proses seleksi ketat meliputi: kelancaran membaca Al-Qur'an bertajwid, komitmen aqidah shahihah, kompetensi pedagogik sarjana pendidikan linier, serta sertifikasi berkala pembinaan karakter Islam terpadu.$$
)
on conflict (singleton_key) do nothing;

do $$
begin
  if not exists (select 1 from public.management_members) then
    insert into public.management_members (
      category,
      name,
      role_title,
      education,
      description,
      photo_url,
      photo_path,
      sort_order,
      is_active
    )
    values
      (
        'leader',
        'Ummi Nining Juningsih S.Pd.',
        'Kepala Sekolah',
        'S1 Universitas Al-Azhar Kairo (Syariah) • S2 Manajemen Pendidikan Islam',
        'Berpengalaman lebih dari 15 tahun dalam manajemen pendidikan Islam terpadu dan pembinaan generasi muda.',
        '/foto-guru/kepala%20sekolah.jpg',
        null,
        1,
        true
      ),
      (
        'leader',
        'Ustadzah Fatimah Azzahra, S.Pd., M.Si.',
        'Wakil Kepala Sekolah Bidang Kurikulum',
        'S1 Pendidikan Guru SD (UPI) • S2 Evaluasi Pendidikan (UNJ)',
        'Mendesain integrasi Kurikulum Merdeka berwawasan tauhid dan modul ajar terpadu tingkat sekolah dasar.',
        '/foto-guru/kepala%20sekolah.jpg',
        null,
        2,
        true
      ),
      (
        'leader',
        'Ustadz Ahmad Fauzan, S.Sos.I.',
        'Wakil Kepala Sekolah Bidang Kesiswaan',
        'S1 Komunikasi Penyiaran Islam (UIN Syarif Hidayatullah Jakarta)',
        'Memimpin pembinaan karakter murid, kepanduan Pramuka SIT, dan kegiatan ekstrakurikuler sekolah.',
        '/foto-guru/kepala%20sekolah.jpg',
        null,
        3,
        true
      ),
      (
        'leader',
        'Ustadz Hafizh Al-Bantani, Al-Hafizh',
        'Koordinator Tahfidz Al-Qur''an',
        'Kulliyatul Qur''an • Sanad Hafalan Qira''at ''Ashim riwayat Hafsh',
        'Membimbing dan mengawal standarisasi bacaan tahsin serta target hafalan 3 Juz murid SDIT Fajar.',
        '/foto-guru/kepala%20sekolah.jpg',
        null,
        4,
        true
      ),
      (
        'teacher',
        'Ustadzah Nurul Hidayah, S.Pd.',
        'Wali Kelas 1 & Guru Tematik',
        null,
        null,
        null,
        null,
        1,
        true
      ),
      (
        'teacher',
        'Ustadz Dedi Kurniawan, S.Si.',
        'Guru Sains & Pembina Robotic',
        null,
        null,
        null,
        null,
        2,
        true
      ),
      (
        'teacher',
        'Ustadzah Siti Aisyah, S.Hum.',
        'Guru Bahasa Arab & Tahsin',
        null,
        null,
        null,
        null,
        3,
        true
      ),
      (
        'teacher',
        'Ustadz Zulfikar, S.Pd.',
        'Guru Pendidikan Jasmani & Pembina Panahan',
        null,
        null,
        null,
        null,
        4,
        true
      ),
      (
        'teacher',
        'Ustadzah Rina Maryana, S.Pd.',
        'Wali Kelas 3 & Guru Matematika',
        null,
        null,
        null,
        null,
        5,
        true
      ),
      (
        'teacher',
        'Ustadz Salman Al-Farisi, S.Kom.',
        'Laboratorium Komputer & Operator Sistem',
        null,
        null,
        null,
        null,
        6,
        true
      );
  end if;
end $$;

notify pgrst, 'reload schema';
