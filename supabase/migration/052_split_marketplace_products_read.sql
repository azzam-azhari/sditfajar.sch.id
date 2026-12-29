-- 052 - Pisahkan policy SELECT marketplace_products (anon vs authenticated)
-- Mencegah error "permission denied for function is_admin_or_super" saat /marketplace
-- diakses/di-prerender sebagai anon setelah pencabutan grant PUBLIC/anon di migrasi 051.
drop policy if exists "Marketplace products public read" on public.marketplace_products;
drop policy if exists "Marketplace products anon read" on public.marketplace_products;
drop policy if exists "Marketplace products authenticated read" on public.marketplace_products;

create policy "Marketplace products anon read"
  on public.marketplace_products for select
  to anon
  using (is_published = true);

create policy "Marketplace products authenticated read"
  on public.marketplace_products for select
  to authenticated
  using (
    is_published = true
    or (select public.is_admin_or_super())
  );
