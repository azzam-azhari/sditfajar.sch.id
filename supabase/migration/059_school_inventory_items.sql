-- ==============================================================================
-- 059 - INVENTARIS BARANG & ASET SEKOLAH
-- Menyimpan data inventaris barang sekolah (kode barang opsional unik, nama,
-- kategori, merk, jumlah, satuan, kondisi, tanggal perolehan, harga per unit,
-- sumber dana, tautan opsional ke school_facilities, lokasi, dan keterangan).
-- Hanya Admin & Super Admin yang dapat membaca maupun mengelola data ini.
-- Aman dijalankan ulang (idempotent). Rollback: lihat blok di akhir file.
-- ==============================================================================

create table if not exists public.school_inventory_items (
  id uuid primary key default gen_random_uuid(),
  item_code text check (item_code is null or item_code ~ '^[A-Z0-9][A-Z0-9._-]{1,29}$'),
  name text not null check (char_length(btrim(name)) between 2 and 150),
  category text not null default 'mebel' check (
    category in (
      'mebel',
      'elektronik',
      'komputer_it',
      'alat_peraga',
      'olahraga',
      'buku_perpustakaan',
      'ibadah',
      'kesehatan_uks',
      'kebersihan',
      'atk',
      'kendaraan',
      'lainnya'
    )
  ),
  brand text check (brand is null or char_length(btrim(brand)) <= 100),
  quantity integer not null default 1 check (quantity between 1 and 1000000),
  unit text not null default 'unit' check (
    unit in (
      'unit',
      'buah',
      'set',
      'pasang',
      'eksemplar',
      'lusin',
      'rim',
      'paket',
      'meter',
      'lainnya'
    )
  ),
  condition text not null default 'baik' check (
    condition in ('baik', 'rusak_ringan', 'rusak_sedang', 'rusak_berat')
  ),
  acquisition_date date,
  unit_price numeric(14, 2) not null default 0 check (unit_price >= 0 and unit_price <= 100000000000),
  funding_source text check (
    funding_source is null
    or funding_source in (
      'bos',
      'yayasan',
      'komite',
      'hibah',
      'bantuan_pemerintah',
      'mandiri',
      'lainnya'
    )
  ),
  facility_id uuid references public.school_facilities(id) on delete set null,
  location text check (location is null or char_length(btrim(location)) <= 150),
  description text check (description is null or char_length(btrim(description)) <= 1000),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists uq_school_inventory_items_code
  on public.school_inventory_items (item_code)
  where item_code is not null;

create index if not exists idx_school_inventory_items_category_condition
  on public.school_inventory_items (category, condition);
create index if not exists idx_school_inventory_items_facility_id
  on public.school_inventory_items (facility_id);
create index if not exists idx_school_inventory_items_created_by
  on public.school_inventory_items (created_by);
create index if not exists idx_school_inventory_items_updated_by
  on public.school_inventory_items (updated_by);

drop trigger if exists set_school_inventory_items_updated_at on public.school_inventory_items;
create trigger set_school_inventory_items_updated_at
  before update on public.school_inventory_items
  for each row execute function public.handle_updated_at();

create or replace function public.enforce_school_inventory_items_integrity()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_facility_name text;
begin
  -- Izinkan FK ON DELETE SET NULL saat profil atau fasilitas dihapus.
  if tg_op = 'UPDATE'
     and (
       (old.created_by is not null and new.created_by is null)
       or (old.updated_by is not null and new.updated_by is null)
       or (old.facility_id is not null and new.facility_id is null)
     )
     and (to_jsonb(new) - 'created_by' - 'updated_by' - 'facility_id' - 'updated_at')
       = (to_jsonb(old) - 'created_by' - 'updated_by' - 'facility_id' - 'updated_at') then
    return new;
  end if;

  new.item_code := nullif(upper(btrim(new.item_code)), '');
  new.name := btrim(new.name);
  new.brand := nullif(btrim(new.brand), '');
  new.location := nullif(btrim(new.location), '');
  new.description := nullif(btrim(new.description), '');
  new.funding_source := nullif(btrim(new.funding_source), '');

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

revoke all on function public.enforce_school_inventory_items_integrity() from public, anon, authenticated;

drop trigger if exists enforce_school_inventory_items_integrity on public.school_inventory_items;
create trigger enforce_school_inventory_items_integrity
  before insert or update on public.school_inventory_items
  for each row execute function public.enforce_school_inventory_items_integrity();

create or replace function public.sync_facility_name_to_inventory()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if new.name is distinct from old.name then
    update public.school_inventory_items
    set location = new.name
    where facility_id = new.id;
  end if;

  return null;
end;
$$;

revoke all on function public.sync_facility_name_to_inventory() from public, anon, authenticated;

drop trigger if exists sync_facility_name_to_inventory on public.school_facilities;
create trigger sync_facility_name_to_inventory
  after update of name on public.school_facilities
  for each row execute function public.sync_facility_name_to_inventory();

alter table public.school_inventory_items enable row level security;

revoke all on public.school_inventory_items from public, anon;
grant select, insert, update, delete on public.school_inventory_items to authenticated;

drop policy if exists "School inventory admin select" on public.school_inventory_items;
create policy "School inventory admin select"
  on public.school_inventory_items for select
  to authenticated
  using ((select public.is_admin_or_super()));

drop policy if exists "School inventory admin insert" on public.school_inventory_items;
create policy "School inventory admin insert"
  on public.school_inventory_items for insert
  to authenticated
  with check ((select public.is_admin_or_super()));

drop policy if exists "School inventory admin update" on public.school_inventory_items;
create policy "School inventory admin update"
  on public.school_inventory_items for update
  to authenticated
  using ((select public.is_admin_or_super()))
  with check ((select public.is_admin_or_super()));

drop policy if exists "School inventory admin delete" on public.school_inventory_items;
create policy "School inventory admin delete"
  on public.school_inventory_items for delete
  to authenticated
  using ((select public.is_admin_or_super()));

-- ==============================================================================
-- ROLLBACK (jalankan manual bila perlu)
-- ------------------------------------------------------------------------------
--   drop trigger if exists sync_facility_name_to_inventory on public.school_facilities;
--   drop function if exists public.sync_facility_name_to_inventory();
--   drop trigger if exists enforce_school_inventory_items_integrity on public.school_inventory_items;
--   drop trigger if exists set_school_inventory_items_updated_at on public.school_inventory_items;
--   drop function if exists public.enforce_school_inventory_items_integrity();
--   drop table if exists public.school_inventory_items;
-- ==============================================================================
