import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { clampPage, getPaginationRange, parsePage, parsePageSize } from '@/lib/pagination';
import { PageHeader } from '@/components/common/page-header';
import { MarketplaceAdmin, type ProductRow, type OrderRow } from './_components/marketplace-admin';

export const instant = false;

export default async function MarketplaceAdminPage(props: { searchParams: Promise<{ page?: string; limit?: string }> }) {
  await requireRole(['admin', 'super_admin']);
  const params = await props.searchParams;
  const page = parsePage(params.page);
  const pageSize = parsePageSize(params.limit);
  const { from, to } = getPaginationRange(page, pageSize);
  const supabase = await createClient();

  const buildOrderQuery = (headOnly = false) =>
    supabase
      .from('marketplace_orders')
      .select(
        headOnly
          ? 'id'
          : 'id, order_number, status, total_amount, created_at, fulfilled_at, parents(profiles(name)), students(nis, profiles(name)), marketplace_order_items(quantity, unit_price, marketplace_products(title, product_type)), payment_invoices(status, due_date, invoice_number, payment_proofs(status))',
        headOnly ? { count: 'exact', head: true } : { count: 'exact' }
      );

  // Katalog kecil dan diedit sekaligus; pesanan terus bertambah sehingga dimuat per halaman.
  const [{ data: products }, initialOrderRes] = await Promise.all([
    supabase
      .from('marketplace_products')
      .select('id, title, description, price, product_type, stock, is_published, cover_url, file_path, created_at')
      .order('created_at', { ascending: false }),
    buildOrderQuery().order('created_at', { ascending: false }).range(from, to),
  ]);
  if (initialOrderRes.error && initialOrderRes.error.code !== 'PGRST103') {
    throw new Error(`Gagal memuat pesanan: ${initialOrderRes.error.message}`);
  }

  let orders = initialOrderRes.data ?? [];
  let orderTotal = initialOrderRes.count ?? 0;
  let effectivePage = page;

  if (initialOrderRes.error?.code === 'PGRST103') {
    const countRes = await buildOrderQuery(true);
    if (countRes.error) throw new Error(`Gagal memuat pesanan: ${countRes.error.message}`);
    orderTotal = countRes.count ?? 0;
    effectivePage = clampPage(page, orderTotal, pageSize);
    if (orderTotal > 0) {
      const clampedRange = getPaginationRange(effectivePage, pageSize);
      const clampedRes = await buildOrderQuery()
        .order('created_at', { ascending: false })
        .range(clampedRange.from, clampedRange.to);
      if (clampedRes.error) throw new Error(`Gagal memuat pesanan: ${clampedRes.error.message}`);
      orders = clampedRes.data ?? [];
      orderTotal = clampedRes.count ?? orderTotal;
    } else {
      orders = [];
    }
  } else {
    const clampedPage = clampPage(page, orderTotal, pageSize);
    if (orderTotal > 0 && page > clampedPage) {
      effectivePage = clampedPage;
      const clampedRange = getPaginationRange(effectivePage, pageSize);
      const clampedRes = await buildOrderQuery()
        .order('created_at', { ascending: false })
        .range(clampedRange.from, clampedRange.to);
      if (clampedRes.error) throw new Error(`Gagal memuat pesanan: ${clampedRes.error.message}`);
      orders = clampedRes.data ?? [];
      orderTotal = clampedRes.count ?? orderTotal;
    } else if (orderTotal === 0) {
      effectivePage = 1;
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Marketplace Sekolah"
        description="Kelola katalog buku, modul digital, dan perlengkapan. Pesanan dibuat wali murid; barang fisik diserahkan di sekolah setelah tagihan lunas, berkas digital terbuka otomatis setelah lunas."
      />
      <MarketplaceAdmin
        products={((products ?? []) as unknown as ProductRow[]).map((p) => ({ ...p, price: Number(p.price) }))}
        orders={(orders as unknown as OrderRow[]).map((o) => ({ ...o, total_amount: Number(o.total_amount) }))}
        orderPage={{ page: effectivePage, pageSize, total: orderTotal }}
      />
    </div>
  );
}
