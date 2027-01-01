-- ==============================================================================
-- 070 - JABATAN TENAGA USAHA (TU) & BUKU TAMU SEKOLAH
-- Menambahkan permission 'buku_tamu.kelola', jabatan default 'tenaga_usaha'
-- (Tenaga Usaha (TU)), serta tabel public.school_guest_books dengan RLS ketat
-- (kelola = buku_tamu.kelola, baca & cetak = laporan.lihat_semua).
-- Aman dijalankan ulang (idempotent). Rollback: lihat blok di akhir file.
-- ==============================================================================

-- 1. Tambah permission buku_tamu.kelola
insert into public.permissions (code, name, description, sort_order) values
  (
    'buku_tamu.kelola',
    'Kelola Buku Tamu',
    'Mencatat, mengubah, menandai selesai kunjungan, mencetak, dan menghapus data buku tamu sekolah.',
    14
  )
on conflict (code) do update
  set name = excluded.name,
      description = excluded.description,
      sort_order = excluded.sort_order;

-- 2. Tambah jabatan Tenaga Usaha (TU) & berikan hak akses default buku_tamu.kelola
insert into public.positions (code, name, category, description, is_active) values
  (
    'tenaga_usaha',
    'Tenaga Usaha (TU)',
    'administrasi',
    'Pengelola layanan administrasi sekolah dan buku tamu.',
    true
  )
on conflict (code) do update
  set name = excluded.name,
      category = excluded.category,
      description = excluded.description,
      is_active = true;

insert into public.position_permissions (position_id, permission_code)
select p.id, 'buku_tamu.kelola'
from public.positions p
where p.code = 'tenaga_usaha'
on conflict do nothing;

-- 3. Tabel public.school_guest_books
create table if not exists public.school_guest_books (
  id uuid primary key default gen_random_uuid(),
  visit_date date not null default ((now() at time zone 'Asia/Jakarta')::date),
  check_in_time time not null,
  check_out_time time check (check_out_time is null or check_out_time >= check_in_time),
  visitor_name text not null check (char_length(btrim(visitor_name)) between 2 and 120),
  visitor_category text not null default 'orang_tua' check (
    visitor_category in ('orang_tua', 'dinas', 'yayasan', 'vendor', 'masyarakat')
  ),
  institution text check (institution is null or char_length(btrim(institution)) <= 150),
  phone text check (phone is null or char_length(btrim(phone)) <= 30),
  visitor_count integer not null default 1 check (visitor_count between 1 and 100),
  purpose text not null check (char_length(btrim(purpose)) between 3 and 300),
  host_teacher_id uuid references public.teachers(id) on delete set null,
  host_name text not null check (char_length(btrim(host_name)) between 2 and 120),
  identity_type text check (
    identity_type is null
    or identity_type in ('ktp', 'sim', 'kartu_pegawai', 'lainnya')
  ),
  identity_note text check (identity_note is null or char_length(btrim(identity_note)) <= 60),
  status text not null default 'visiting' check (status in ('visiting', 'completed')),
  notes text check (notes is null or char_length(btrim(notes)) <= 500),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_school_guest_books_visit_date_status
  on public.school_guest_books (visit_date desc, status);
create index if not exists idx_school_guest_books_category
  on public.school_guest_books (visitor_category);
create index if not exists idx_school_guest_books_host_teacher_id
  on public.school_guest_books (host_teacher_id);
create index if not exists idx_school_guest_books_created_by
  on public.school_guest_books (created_by);
create index if not exists idx_school_guest_books_updated_by
  on public.school_guest_books (updated_by);

drop trigger if exists set_school_guest_books_updated_at on public.school_guest_books;
create trigger set_school_guest_books_updated_at
  before update on public.school_guest_books
  for each row execute function public.handle_updated_at();

create or replace function public.enforce_school_guest_books_integrity()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  -- Izinkan FK ON DELETE SET NULL saat profil/guru dihapus.
  if tg_op = 'UPDATE'
     and (
       (old.created_by is not null and new.created_by is null)
       or (old.updated_by is not null and new.updated_by is null)
       or (old.host_teacher_id is not null and new.host_teacher_id is null)
     )
     and (to_jsonb(new) - 'created_by' - 'updated_by' - 'host_teacher_id' - 'updated_at')
       = (to_jsonb(old) - 'created_by' - 'updated_by' - 'host_teacher_id' - 'updated_at') then
    return new;
  end if;

  new.visitor_name := btrim(new.visitor_name);
  new.purpose := btrim(new.purpose);
  new.host_name := btrim(new.host_name);
  new.institution := nullif(btrim(new.institution), '');
  new.phone := nullif(btrim(new.phone), '');
  new.identity_note := nullif(btrim(new.identity_note), '');
  new.notes := nullif(btrim(new.notes), '');

  if new.check_out_time is not null then
    new.status := 'completed';
  elsif new.status = 'visiting' then
    new.check_out_time := null;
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

revoke all on function public.enforce_school_guest_books_integrity() from public, anon, authenticated;

drop trigger if exists enforce_school_guest_books_integrity on public.school_guest_books;
create trigger enforce_school_guest_books_integrity
  before insert or update on public.school_guest_books
  for each row execute function public.enforce_school_guest_books_integrity();

-- 4. RLS & hak akses
alter table public.school_guest_books enable row level security;

revoke all on public.school_guest_books from public, anon;
grant select, insert, update, delete on public.school_guest_books to authenticated;

drop policy if exists "School guest books select" on public.school_guest_books;
create policy "School guest books select"
  on public.school_guest_books for select
  to authenticated
  using (
    (select public.has_permission('buku_tamu.kelola'))
    or (select public.has_permission('laporan.lihat_semua'))
  );

drop policy if exists "School guest books manage insert" on public.school_guest_books;
create policy "School guest books manage insert"
  on public.school_guest_books for insert
  to authenticated
  with check ((select public.has_permission('buku_tamu.kelola')));

drop policy if exists "School guest books manage update" on public.school_guest_books;
create policy "School guest books manage update"
  on public.school_guest_books for update
  to authenticated
  using ((select public.has_permission('buku_tamu.kelola')))
  with check ((select public.has_permission('buku_tamu.kelola')));

drop policy if exists "School guest books manage delete" on public.school_guest_books;
create policy "School guest books manage delete"
  on public.school_guest_books for delete
  to authenticated
  using ((select public.has_permission('buku_tamu.kelola')));

-- ==============================================================================
-- ROLLBACK (jalankan manual bila perlu)
-- ------------------------------------------------------------------------------
--   drop trigger if exists enforce_school_guest_books_integrity on public.school_guest_books;
--   drop trigger if exists set_school_guest_books_updated_at on public.school_guest_books;
--   drop function if exists public.enforce_school_guest_books_integrity();
--   drop table if exists public.school_guest_books;
--   delete from public.position_permissions where permission_code = 'buku_tamu.kelola';
--   delete from public.positions where code = 'tenaga_usaha';
--   delete from public.permissions where code = 'buku_tamu.kelola';
-- ==============================================================================
