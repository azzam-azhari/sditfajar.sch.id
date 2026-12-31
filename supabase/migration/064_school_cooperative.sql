-- ==============================================================================
-- 064 - KOPERASI SEKOLAH (MANAJEMEN STOK, PENJUALAN KASIR & LAPORAN KEUANGAN)
-- 1. Memperluas tabel public.marketplace_products sebagai master produk Koperasi
--    & Marketplace (6 produk & 5 pesanan lama tetap utuh):
--    - product_code, category, unit, cost_price, min_stock, is_active.
--    - is_published tetap menjadi toggle "Tampilkan di Marketplace Beranda Publik".
-- 2. Memperbarui RLS marketplace_products, marketplace_orders, dan
--    marketplace_order_items serta RPC create/cancel_marketplace_order agar:
--    - Admin, Super Admin & Guru Bendahara (keuangan.verifikasi) kelola penuh.
--    - Kepala Sekolah (laporan.lihat_semua) baca read-only untuk Laporan Keuangan.
--    - Publik/anon & wali murid hanya melihat produk is_active = true AND is_published = true.
-- 3. Membuat tabel cooperative_sales & cooperative_sale_items (RLS ketat,
--    penulisan hanya lewat RPC atomik create_cooperative_sale & void_cooperative_sale).
-- Aman dijalankan ulang (idempotent).
-- ==============================================================================

-- 1. PERLUASAN public.marketplace_products
alter table public.marketplace_products
  add column if not exists product_code text,
  add column if not exists category text not null default 'lainnya',
  add column if not exists unit text not null default 'pcs',
  add column if not exists cost_price numeric not null default 0,
  add column if not exists min_stock integer not null default 5,
  add column if not exists is_active boolean not null default true;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'chk_marketplace_product_code_len'
  ) then
    alter table public.marketplace_products
      add constraint chk_marketplace_product_code_len
      check (product_code is null or char_length(product_code) <= 32);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'chk_marketplace_category'
  ) then
    alter table public.marketplace_products
      add constraint chk_marketplace_category
      check (category in ('alat_tulis', 'buku_modul', 'seragam_atribut', 'makanan_minuman', 'perlengkapan', 'lainnya'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'chk_marketplace_unit'
  ) then
    alter table public.marketplace_products
      add constraint chk_marketplace_unit
      check (unit in ('pcs', 'pack', 'lusin', 'buku', 'set', 'botol', 'unit', 'lainnya'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'chk_marketplace_cost_price'
  ) then
    alter table public.marketplace_products
      add constraint chk_marketplace_cost_price
      check (cost_price >= 0);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'chk_marketplace_min_stock'
  ) then
    alter table public.marketplace_products
      add constraint chk_marketplace_min_stock
      check (min_stock >= 0);
  end if;
end $$;

create unique index if not exists uq_marketplace_products_code
  on public.marketplace_products (upper(product_code))
  where product_code is not null;

create index if not exists idx_marketplace_products_active_cat
  on public.marketplace_products (is_active, category);

-- Trigger normalisasi & proteksi integritas (SECURITY INVOKER)
create or replace function public.enforce_marketplace_products_integrity()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.product_code := upper(nullif(btrim(new.product_code), ''));
  new.title := btrim(new.title);
  new.description := nullif(btrim(new.description), '');
  if tg_op = 'UPDATE' then
    new.created_by := old.created_by;
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_marketplace_products_integrity() from public, anon, authenticated;

drop trigger if exists trg_marketplace_products_integrity on public.marketplace_products;
create trigger trg_marketplace_products_integrity
  before insert or update on public.marketplace_products
  for each row execute function public.enforce_marketplace_products_integrity();

-- 2. PERBARUI RLS marketplace_products, marketplace_orders & marketplace_order_items
drop policy if exists "Marketplace products public read" on public.marketplace_products;
drop policy if exists "Marketplace products anon read" on public.marketplace_products;
drop policy if exists "Marketplace products authenticated read" on public.marketplace_products;
drop policy if exists "Marketplace products admin write" on public.marketplace_products;
drop policy if exists "Marketplace products admin write insert" on public.marketplace_products;
drop policy if exists "Marketplace products admin write update" on public.marketplace_products;
drop policy if exists "Marketplace products admin write delete" on public.marketplace_products;

create policy "Marketplace products anon read"
  on public.marketplace_products for select
  to anon
  using (is_published = true and is_active = true);

create policy "Marketplace products authenticated read"
  on public.marketplace_products for select
  to authenticated
  using (
    (is_published = true and is_active = true)
    or (select public.is_admin_or_super())
    or (select public.has_permission('keuangan.verifikasi'))
    or (select public.has_permission('laporan.lihat_semua'))
  );

create policy "Marketplace products admin write insert"
  on public.marketplace_products for insert
  to authenticated
  with check (
    (select public.is_admin_or_super())
    or (select public.has_permission('keuangan.verifikasi'))
  );

create policy "Marketplace products admin write update"
  on public.marketplace_products for update
  to authenticated
  using (
    (select public.is_admin_or_super())
    or (select public.has_permission('keuangan.verifikasi'))
  )
  with check (
    (select public.is_admin_or_super())
    or (select public.has_permission('keuangan.verifikasi'))
  );

create policy "Marketplace products admin write delete"
  on public.marketplace_products for delete
  to authenticated
  using (
    (select public.is_admin_or_super())
    or (select public.has_permission('keuangan.verifikasi'))
  );

drop policy if exists "Marketplace orders read" on public.marketplace_orders;
drop policy if exists "Marketplace orders admin update" on public.marketplace_orders;

create policy "Marketplace orders read"
  on public.marketplace_orders for select
  to authenticated
  using (
    (select public.is_admin_or_super())
    or (select public.has_permission('keuangan.verifikasi'))
    or (select public.has_permission('laporan.lihat_semua'))
    or exists (
      select 1 from public.parents p
      where p.id = marketplace_orders.parent_id
        and p.profile_id = (select auth.uid())
    )
  );

create policy "Marketplace orders admin update"
  on public.marketplace_orders for update
  to authenticated
  using (
    (select public.is_admin_or_super())
    or (select public.has_permission('keuangan.verifikasi'))
  )
  with check (
    (select public.is_admin_or_super())
    or (select public.has_permission('keuangan.verifikasi'))
  );

drop policy if exists "Marketplace order items read" on public.marketplace_order_items;

create policy "Marketplace order items read"
  on public.marketplace_order_items for select
  to authenticated
  using (
    (select public.is_admin_or_super())
    or (select public.has_permission('keuangan.verifikasi'))
    or (select public.has_permission('laporan.lihat_semua'))
    or exists (
      select 1 from public.marketplace_orders o
      join public.parents p on p.id = o.parent_id
      where o.id = marketplace_order_items.order_id
        and p.profile_id = (select auth.uid())
    )
  );

-- Perbarui RPC create_marketplace_order (wajib is_active = true & is_published = true)
create or replace function public.create_marketplace_order(p_student_id uuid, p_items jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_parent_id uuid;
  v_order_id uuid;
  v_year_id uuid;
  v_total numeric := 0;
  v_item jsonb;
  v_product public.marketplace_products%rowtype;
  v_qty int;
  v_number text;
begin
  if public.current_user_role() is distinct from 'wali_murid' then
    raise exception 'Hanya wali murid yang dapat melakukan pemesanan.';
  end if;
  select p.id into v_parent_id from public.parents p where p.profile_id = auth.uid();
  if v_parent_id is null then raise exception 'Data wali murid tidak ditemukan.'; end if;
  if not exists (select 1 from public.parent_students ps where ps.parent_id = v_parent_id and ps.student_id = p_student_id) then
    raise exception 'Murid yang dipilih bukan anak Anda.';
  end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then raise exception 'Keranjang masih kosong.'; end if;
  select id into v_year_id from public.academic_years where is_active = true limit 1;
  if v_year_id is null then raise exception 'Belum ada tahun ajaran aktif.'; end if;

  v_number := 'MP-' || to_char(now() at time zone 'Asia/Jakarta', 'YYYYMMDD') || '-' || nextval('public.seq_marketplace_order_number');
  insert into public.marketplace_orders (parent_id, student_id, status, total_amount, order_number)
  values (v_parent_id, p_student_id, 'pending_payment', 0, v_number)
  returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := (v_item->>'quantity')::int;
    if v_qty is null or v_qty < 1 or v_qty > 100 then raise exception 'Jumlah barang tidak valid.'; end if;
    select * into v_product from public.marketplace_products
      where id = (v_item->>'product_id')::uuid
        and is_published = true
        and is_active = true
      for update;
    if not found then raise exception 'Produk tidak tersedia.'; end if;
    if v_product.product_type = 'digital' then
      v_qty := 1;
    elsif v_product.stock is not null then
      if v_product.stock < v_qty then
        raise exception 'Stok "%" tidak mencukupi (tersisa %).', v_product.title, v_product.stock;
      end if;
      update public.marketplace_products set stock = stock - v_qty where id = v_product.id;
    end if;
    insert into public.marketplace_order_items (order_id, product_id, quantity, unit_price)
    values (v_order_id, v_product.id, v_qty, v_product.price);
    v_total := v_total + v_product.price * v_qty;
  end loop;

  if v_total <= 0 then raise exception 'Total pesanan harus lebih dari 0.'; end if;
  update public.marketplace_orders set total_amount = v_total where id = v_order_id;

  insert into public.payment_invoices (student_id, parent_id, marketplace_order_id, academic_year_id, type, title, amount, due_date, status, created_by)
  values (p_student_id, v_parent_id, v_order_id, v_year_id, 'marketplace', 'Pesanan Marketplace ' || v_number, v_total,
          ((now() at time zone 'Asia/Jakarta')::date + 3), 'unpaid', auth.uid());

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (auth.uid(), 'create_marketplace_order', 'marketplace_orders', v_order_id,
          jsonb_build_object('order_number', v_number, 'total', v_total));
  return v_order_id;
end;
$$;

revoke all on function public.create_marketplace_order(uuid, jsonb) from public, anon;
grant execute on function public.create_marketplace_order(uuid, jsonb) to authenticated;

-- Perbarui RPC cancel_marketplace_order (izinkan Guru Bendahara / keuangan.verifikasi)
create or replace function public.cancel_marketplace_order(p_order_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_order public.marketplace_orders%rowtype;
begin
  select o.* into v_order from public.marketplace_orders o
    join public.parents p on p.id = o.parent_id
    where o.id = p_order_id
      and (
        p.profile_id = auth.uid()
        or public.is_admin_or_super()
        or public.has_permission('keuangan.verifikasi')
      )
    for update of o;
  if not found then raise exception 'Pesanan tidak ditemukan.'; end if;
  if v_order.status <> 'pending_payment' then raise exception 'Pesanan ini tidak dapat dibatalkan.'; end if;
  if exists (select 1 from public.payment_invoices i where i.marketplace_order_id = p_order_id and i.status = 'paid') then
    raise exception 'Pesanan yang sudah lunas tidak dapat dibatalkan.';
  end if;
  update public.marketplace_products mp set stock = mp.stock + oi.quantity
    from public.marketplace_order_items oi
    where oi.order_id = p_order_id and oi.product_id = mp.id and mp.stock is not null and mp.product_type = 'physical';
  update public.marketplace_orders set status = 'cancelled' where id = p_order_id;
  update public.payment_invoices set status = 'cancelled' where marketplace_order_id = p_order_id and status <> 'paid';
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (auth.uid(), 'cancel_marketplace_order', 'marketplace_orders', p_order_id, '{}'::jsonb);
end;
$$;

revoke all on function public.cancel_marketplace_order(uuid) from public, anon;
grant execute on function public.cancel_marketplace_order(uuid) to authenticated;

-- 3. TABEL PENJUALAN KASIR KOPERASI
create sequence if not exists public.seq_cooperative_sale_number start with 1001;

create table if not exists public.cooperative_sales (
  id uuid primary key default gen_random_uuid(),
  sale_number text not null unique,
  sale_date timestamptz not null default now(),
  buyer_type text not null default 'umum' check (buyer_type in ('umum', 'siswa', 'guru')),
  buyer_name text check (buyer_name is null or char_length(buyer_name) <= 120),
  student_id uuid references public.students(id) on delete set null,
  teacher_id uuid references public.teachers(id) on delete set null,
  payment_method text not null default 'tunai' check (payment_method in ('tunai', 'transfer', 'qris')),
  subtotal numeric not null default 0 check (subtotal >= 0),
  discount_amount numeric not null default 0 check (discount_amount >= 0),
  total_amount numeric not null default 0 check (total_amount >= 0),
  total_cost numeric not null default 0 check (total_cost >= 0),
  amount_paid numeric not null default 0 check (amount_paid >= 0),
  change_amount numeric not null default 0 check (change_amount >= 0),
  status text not null default 'completed' check (status in ('completed', 'voided')),
  notes text check (notes is null or char_length(notes) <= 500),
  void_reason text check (void_reason is null or char_length(void_reason) <= 300),
  voided_at timestamptz,
  voided_by uuid references public.profiles(id) on delete set null,
  cashier_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.cooperative_sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.cooperative_sales(id) on delete cascade,
  product_id uuid not null references public.marketplace_products(id) on delete restrict,
  product_title text not null,
  product_category text not null default 'lainnya',
  quantity integer not null check (quantity > 0),
  unit_price numeric not null check (unit_price >= 0),
  unit_cost numeric not null default 0 check (unit_cost >= 0),
  line_total numeric not null check (line_total >= 0),
  line_cost numeric not null default 0 check (line_cost >= 0),
  created_at timestamptz not null default now()
);

-- Covering indexes untuk seluruh FK dan filter utama
create index if not exists idx_coop_sales_date_status on public.cooperative_sales (sale_date desc, status);
create index if not exists idx_coop_sales_payment on public.cooperative_sales (payment_method);
create index if not exists idx_coop_sales_student on public.cooperative_sales (student_id);
create index if not exists idx_coop_sales_teacher on public.cooperative_sales (teacher_id);
create index if not exists idx_coop_sales_cashier on public.cooperative_sales (cashier_id);
create index if not exists idx_coop_sales_voided_by on public.cooperative_sales (voided_by);
create index if not exists idx_coop_sale_items_sale on public.cooperative_sale_items (sale_id);
create index if not exists idx_coop_sale_items_product on public.cooperative_sale_items (product_id);

drop trigger if exists set_cooperative_sales_updated_at on public.cooperative_sales;
create trigger set_cooperative_sales_updated_at
  before update on public.cooperative_sales
  for each row execute function public.handle_updated_at();

alter table public.cooperative_sales enable row level security;
alter table public.cooperative_sale_items enable row level security;

revoke all on table public.cooperative_sales from public, anon;
revoke all on table public.cooperative_sale_items from public, anon;
grant select on table public.cooperative_sales to authenticated;
grant select on table public.cooperative_sale_items to authenticated;

drop policy if exists "Cooperative sales read" on public.cooperative_sales;
create policy "Cooperative sales read"
  on public.cooperative_sales for select
  to authenticated
  using (
    (select public.is_admin_or_super())
    or (select public.has_permission('keuangan.verifikasi'))
    or (select public.has_permission('laporan.lihat_semua'))
  );

drop policy if exists "Cooperative sale items read" on public.cooperative_sale_items;
create policy "Cooperative sale items read"
  on public.cooperative_sale_items for select
  to authenticated
  using (
    (select public.is_admin_or_super())
    or (select public.has_permission('keuangan.verifikasi'))
    or (select public.has_permission('laporan.lihat_semua'))
  );

-- 4. RPC ATOMIK KASIR KOPERASI
create or replace function public.create_cooperative_sale(
  p_items jsonb,
  p_payment_method text,
  p_amount_paid numeric,
  p_buyer_type text default 'umum',
  p_buyer_name text default null,
  p_student_id uuid default null,
  p_teacher_id uuid default null,
  p_discount_amount numeric default 0,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sale_id uuid;
  v_sale_number text;
  v_item jsonb;
  v_product public.marketplace_products%rowtype;
  v_qty integer;
  v_subtotal numeric := 0;
  v_total_cost numeric := 0;
  v_discount numeric := greatest(0, coalesce(p_discount_amount, 0));
  v_total numeric := 0;
  v_paid numeric := 0;
  v_change numeric := 0;
  v_buyer_name text := nullif(btrim(p_buyer_name), '');
  v_notes text := nullif(btrim(p_notes), '');
begin
  if not (public.is_admin_or_super() or public.has_permission('keuangan.verifikasi')) then
    raise exception 'Anda tidak memiliki izin untuk mencatat penjualan koperasi.'
      using errcode = '42501';
  end if;

  if p_payment_method not in ('tunai', 'transfer', 'qris') then
    raise exception 'Metode pembayaran tidak valid.';
  end if;

  if p_buyer_type not in ('umum', 'siswa', 'guru') then
    raise exception 'Kategori pembeli tidak valid.';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Keranjang belanja masih kosong.';
  end if;

  v_sale_number := 'KOP-' || to_char(now() at time zone 'Asia/Jakarta', 'YYYYMMDD') || '-' || nextval('public.seq_cooperative_sale_number');

  insert into public.cooperative_sales (
    sale_number,
    buyer_type,
    buyer_name,
    student_id,
    teacher_id,
    payment_method,
    subtotal,
    discount_amount,
    total_amount,
    total_cost,
    amount_paid,
    change_amount,
    status,
    notes,
    cashier_id
  ) values (
    v_sale_number,
    p_buyer_type,
    v_buyer_name,
    case when p_buyer_type = 'siswa' then p_student_id else null end,
    case when p_buyer_type = 'guru' then p_teacher_id else null end,
    p_payment_method,
    0,
    v_discount,
    0,
    0,
    0,
    0,
    'completed',
    v_notes,
    auth.uid()
  ) returning id into v_sale_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := (v_item->>'quantity')::integer;
    if v_qty is null or v_qty < 1 or v_qty > 1000 then
      raise exception 'Jumlah barang tidak valid.';
    end if;

    select * into v_product
    from public.marketplace_products
    where id = (v_item->>'product_id')::uuid
    for update;

    if not found then
      raise exception 'Produk tidak ditemukan.';
    end if;

    if not v_product.is_active then
      raise exception 'Produk "%" sedang nonaktif.', v_product.title;
    end if;

    if v_product.product_type = 'physical' and v_product.stock is not null then
      if v_product.stock < v_qty then
        raise exception 'Stok "%" tidak mencukupi (tersisa %).', v_product.title, v_product.stock;
      end if;
      update public.marketplace_products
      set stock = stock - v_qty
      where id = v_product.id;
    end if;

    insert into public.cooperative_sale_items (
      sale_id,
      product_id,
      product_title,
      product_category,
      quantity,
      unit_price,
      unit_cost,
      line_total,
      line_cost
    ) values (
      v_sale_id,
      v_product.id,
      v_product.title,
      v_product.category,
      v_qty,
      v_product.price,
      v_product.cost_price,
      v_product.price * v_qty,
      v_product.cost_price * v_qty
    );

    v_subtotal := v_subtotal + (v_product.price * v_qty);
    v_total_cost := v_total_cost + (v_product.cost_price * v_qty);
  end loop;

  if v_discount > v_subtotal then
    raise exception 'Diskon tidak boleh melebihi subtotal transaksi.';
  end if;

  v_total := greatest(0, v_subtotal - v_discount);

  if p_payment_method = 'tunai' then
    v_paid := coalesce(p_amount_paid, 0);
    if v_paid < v_total then
      raise exception 'Uang diterima kurang dari total pembayaran.';
    end if;
    v_change := v_paid - v_total;
  else
    v_paid := v_total;
    v_change := 0;
  end if;

  update public.cooperative_sales
  set subtotal = v_subtotal,
      discount_amount = v_discount,
      total_amount = v_total,
      total_cost = v_total_cost,
      amount_paid = v_paid,
      change_amount = v_change
  where id = v_sale_id;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    auth.uid(),
    'create_cooperative_sale',
    'cooperative_sales',
    v_sale_id,
    jsonb_build_object(
      'sale_number', v_sale_number,
      'payment_method', p_payment_method,
      'total_amount', v_total,
      'discount_amount', v_discount
    )
  );

  return jsonb_build_object(
    'id', v_sale_id,
    'sale_number', v_sale_number,
    'total_amount', v_total,
    'change_amount', v_change
  );
end;
$$;

revoke all on function public.create_cooperative_sale(jsonb, text, numeric, text, text, uuid, uuid, numeric, text) from public, anon;
grant execute on function public.create_cooperative_sale(jsonb, text, numeric, text, text, uuid, uuid, numeric, text) to authenticated;

create or replace function public.void_cooperative_sale(
  p_sale_id uuid,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sale public.cooperative_sales%rowtype;
  v_reason text := nullif(btrim(p_reason), '');
begin
  if not (public.is_admin_or_super() or public.has_permission('keuangan.verifikasi')) then
    raise exception 'Anda tidak memiliki izin untuk membatalkan transaksi koperasi.'
      using errcode = '42501';
  end if;

  select * into v_sale
  from public.cooperative_sales
  where id = p_sale_id
  for update;

  if not found then
    raise exception 'Transaksi tidak ditemukan.';
  end if;

  if v_sale.status <> 'completed' then
    raise exception 'Transaksi ini sudah dibatalkan.';
  end if;

  update public.marketplace_products mp
  set stock = mp.stock + si.quantity
  from public.cooperative_sale_items si
  where si.sale_id = p_sale_id
    and si.product_id = mp.id
    and mp.product_type = 'physical'
    and mp.stock is not null;

  update public.cooperative_sales
  set status = 'voided',
      void_reason = v_reason,
      voided_at = now(),
      voided_by = auth.uid()
  where id = p_sale_id;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    auth.uid(),
    'void_cooperative_sale',
    'cooperative_sales',
    p_sale_id,
    jsonb_build_object('sale_number', v_sale.sale_number, 'reason', v_reason)
  );
end;
$$;

revoke all on function public.void_cooperative_sale(uuid, text) from public, anon;
grant execute on function public.void_cooperative_sale(uuid, text) to authenticated;

notify pgrst, 'reload schema';
