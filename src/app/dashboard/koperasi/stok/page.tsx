import { createClient } from '@/lib/supabase/server';
import { clampPage, getPaginationRange, parsePage, parsePageSize } from '@/lib/pagination';
import { getSchoolPrintIdentity, requireCooperativeManager } from '@/lib/data/cooperative';
import {
  CooperativeStockClient,
  type CooperativeProductRow,
  type MarketplaceOrderRow,
} from './_components/stock-client';

export const instant = false;

export default async function KoperasiStokPage(props: {
  searchParams: Promise<{ page?: string; limit?: string }>;
}) {
  const { profile } = await requireCooperativeManager();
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

  const [{ data: products }, initialOrderRes, school] = await Promise.all([
    supabase
      .from('marketplace_products')
      .select(
        'id, product_code, title, description, category, unit, cost_price, price, product_type, stock, min_stock, is_active, is_published, cover_url, file_path, created_at'
      )
      .order('created_at', { ascending: false }),
    buildOrderQuery().order('created_at', { ascending: false }).range(from, to),
    getSchoolPrintIdentity(),
  ]);

  if (initialOrderRes.error && initialOrderRes.error.code !== 'PGRST103') {
    throw new Error(`Gagal memuat pesanan marketplace: ${initialOrderRes.error.message}`);
  }

  let orders = initialOrderRes.data ?? [];
  let orderTotal = initialOrderRes.count ?? 0;
  let effectivePage = page;

  if (initialOrderRes.error?.code === 'PGRST103') {
    const countRes = await buildOrderQuery(true);
    if (countRes.error) {
      throw new Error(`Gagal memuat pesanan marketplace: ${countRes.error.message}`);
    }
    orderTotal = countRes.count ?? 0;
    effectivePage = clampPage(page, orderTotal, pageSize);
    if (orderTotal > 0) {
      const clampedRange = getPaginationRange(effectivePage, pageSize);
      const clampedRes = await buildOrderQuery()
        .order('created_at', { ascending: false })
        .range(clampedRange.from, clampedRange.to);
      if (clampedRes.error) {
        throw new Error(`Gagal memuat pesanan marketplace: ${clampedRes.error.message}`);
      }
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
      if (clampedRes.error) {
        throw new Error(`Gagal memuat pesanan marketplace: ${clampedRes.error.message}`);
      }
      orders = clampedRes.data ?? [];
      orderTotal = clampedRes.count ?? orderTotal;
    } else if (orderTotal === 0) {
      effectivePage = 1;
    }
  }

  const normalizedProducts: CooperativeProductRow[] = (
    (products ?? []) as unknown as CooperativeProductRow[]
  ).map((p) => ({
    ...p,
    cost_price: Number(p.cost_price ?? 0),
    price: Number(p.price ?? 0),
    min_stock: Number(p.min_stock ?? 5),
  }));

  const normalizedOrders: MarketplaceOrderRow[] = (
    orders as unknown as MarketplaceOrderRow[]
  ).map((o) => ({
    ...o,
    total_amount: Number(o.total_amount ?? 0),
  }));

  const invoiceBaseHref =
    profile.role === 'guru' ? '/dashboard/guru/keuangan' : '/dashboard/admin/tagihan';

  return (
    <CooperativeStockClient
      products={normalizedProducts}
      orders={normalizedOrders}
      orderPage={{ page: effectivePage, pageSize, total: orderTotal }}
      invoiceBaseHref={invoiceBaseHref}
      school={school}
    />
  );
}
