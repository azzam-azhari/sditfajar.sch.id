-- ==============================================================================
-- 056 - DATA SARANA PRASARANA SEKOLAH
-- Menyimpan inventaris ruang/bangunan/sarana & prasarana sekolah beserta kondisi,
-- luas area (m2), kapasitas, lokasi, dan keterangan. Hanya Admin & Super Admin
-- yang dapat membaca maupun mengelola data ini.
-- Aman dijalankan ulang (idempotent). Rollback: lihat blok di akhir file.
-- ==============================================================================

create table if not exists public.school_facilities (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 150),
  category text not null default 'ruang_kelas' check (
    category in (
      'ruang_kelas',
      'ruang_guru',
      'ruang_kepala_sekolah',
      'ruang_tata_usaha',
      'perpustakaan',
      'laboratorium',
      'mushola',
      'uks',
      'kantin',
      'toilet',
      'lapangan',
      'gudang',
      'parkir',
      'lainnya'
    )
  ),
  condition text not null default 'baik' check (
    condition in ('baik', 'rusak_ringan', 'rusak_sedang', 'rusak_berat')
  ),
  area_m2 numeric(10, 2) check (area_m2 is null or (area_m2 > 0 and area_m2 <= 100000)),
  capacity text check (capacity is null or char_length(btrim(capacity)) between 1 and 100),
  location text check (location is null or char_length(btrim(location)) between 1 and 150),
  description text check (description is null or char_length(btrim(description)) <= 1000),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_school_facilities_category_condition
  on public.school_facilities (category, condition);
create index if not exists idx_school_facilities_created_by
  on public.school_facilities (created_by);
create index if not exists idx_school_facilities_updated_by
  on public.school_facilities (updated_by);

drop trigger if exists set_school_facilities_updated_at on public.school_facilities;
create trigger set_school_facilities_updated_at
  before update on public.school_facilities
  for each row execute function public.handle_updated_at();

create or replace function public.enforce_school_facilities_integrity()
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
  new.capacity := nullif(btrim(new.capacity), '');
  new.location := nullif(btrim(new.location), '');
  new.description := nullif(btrim(new.description), '');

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

revoke all on function public.enforce_school_facilities_integrity() from public, anon, authenticated;

drop trigger if exists enforce_school_facilities_integrity on public.school_facilities;
create trigger enforce_school_facilities_integrity
  before insert or update on public.school_facilities
  for each row execute function public.enforce_school_facilities_integrity();

alter table public.school_facilities enable row level security;

revoke all on public.school_facilities from public, anon;
grant select, insert, update, delete on public.school_facilities to authenticated;

drop policy if exists "School facilities admin select" on public.school_facilities;
create policy "School facilities admin select"
  on public.school_facilities for select
  to authenticated
  using ((select public.is_admin_or_super()));

drop policy if exists "School facilities admin insert" on public.school_facilities;
create policy "School facilities admin insert"
  on public.school_facilities for insert
  to authenticated
  with check ((select public.is_admin_or_super()));

drop policy if exists "School facilities admin update" on public.school_facilities;
create policy "School facilities admin update"
  on public.school_facilities for update
  to authenticated
  using ((select public.is_admin_or_super()))
  with check ((select public.is_admin_or_super()));

drop policy if exists "School facilities admin delete" on public.school_facilities;
create policy "School facilities admin delete"
  on public.school_facilities for delete
  to authenticated
  using ((select public.is_admin_or_super()));

-- ==============================================================================
-- ROLLBACK (jalankan manual bila perlu)
-- ------------------------------------------------------------------------------
--   drop trigger if exists enforce_school_facilities_integrity on public.school_facilities;
--   drop trigger if exists set_school_facilities_updated_at on public.school_facilities;
--   drop function if exists public.enforce_school_facilities_integrity();
--   drop table if exists public.school_facilities;
-- ==============================================================================
