import { createClient } from '@/lib/supabase/server';
import { getSchoolPrintIdentity, requireCooperativeReportViewer } from '@/lib/data/cooperative';
import {
  CooperativeFinanceReportClient,
  type UnifiedLedgerRow,
  type SoldItemStat,
} from './_components/finance-report-client';

export const instant = false;

export default async function KoperasiLaporanPage() {
  await requireCooperativeReportViewer();
  const supabase = await createClient();

  const [{ data: posSales }, { data: mpOrders }, school] = await Promise.all([
    supabase
      .from('cooperative_sales')
      .select(
        'id, sale_number, sale_date, buyer_type, buyer_name, payment_method, total_amount, total_cost, status, cooperative_sale_items(product_id, product_title, product_category, quantity, line_total, line_cost)'
      )
      .eq('status', 'completed')
      .order('sale_date', { ascending: false })
      .limit(500),
    supabase
      .from('marketplace_orders')
      .select(
        'id, order_number, created_at, total_amount, status, parents(profiles(name)), payment_invoices(status), marketplace_order_items(product_id, quantity, unit_price, marketplace_products(title, category, cost_price))'
      )
      .neq('status', 'cancelled')
      .order('created_at', { ascending: false })
      .limit(500),
    getSchoolPrintIdentity(),
  ]);

  const rows: UnifiedLedgerRow[] = [];
  const itemEntries: SoldItemStat[] = [];

  for (const s of posSales ?? []) {
    const totalAmount = Number(s.total_amount ?? 0);
    const totalCost = Number(s.total_cost ?? 0);
    const items = s.cooperative_sale_items ?? [];
    const unitCount = items.reduce((sum, i) => sum + Number(i.quantity ?? 0), 0);

    rows.push({
      id: `pos-${s.id}`,
      refNumber: s.sale_number,
      date: s.sale_date,
      source: 'kasir',
      paymentMethod: s.payment_method,
      customer: s.buyer_name || (s.buyer_type === 'siswa' ? 'Siswa' : s.buyer_type === 'guru' ? 'Guru / Staf' : 'Umum'),
      unitCount,
      revenue: totalAmount,
      cost: totalCost,
      profit: totalAmount - totalCost,
    });

    for (const item of items) {
      itemEntries.push({
        date: s.sale_date,
        source: 'kasir',
        paymentMethod: s.payment_method,
        productId: item.product_id,
        title: item.product_title,
        category: item.product_category || 'lainnya',
        quantity: Number(item.quantity ?? 0),
        revenue: Number(item.line_total ?? 0),
        cost: Number(item.line_cost ?? 0),
      });
    }
  }

  type RawMpOrder = {
    id: string;
    order_number: string | null;
    created_at: string;
    total_amount: number;
    status: string;
    parents: { profiles: { name: string } | null } | { profiles: { name: string } | null }[] | null;
    payment_invoices: { status: string }[] | null;
    marketplace_order_items: {
      product_id: string;
      quantity: number;
      unit_price: number;
      marketplace_products:
        | { title: string; category: string; cost_price: number }
        | { title: string; category: string; cost_price: number }[]
        | null;
    }[];
  };

  for (const o of (mpOrders ?? []) as unknown as RawMpOrder[]) {
    const isPaid = (o.payment_invoices ?? []).some((inv) => inv.status === 'paid');
    if (!isPaid) continue;

    const parentObj = Array.isArray(o.parents) ? o.parents[0] : o.parents;
    const totalAmount = Number(o.total_amount ?? 0);
    let totalCost = 0;
    let unitCount = 0;

    for (const item of o.marketplace_order_items ?? []) {
      const prod = Array.isArray(item.marketplace_products)
        ? item.marketplace_products[0]
        : item.marketplace_products;
      const qty = Number(item.quantity ?? 0);
      const unitCost = Number(prod?.cost_price ?? 0);
      const lineRev = Number(item.unit_price ?? 0) * qty;
      const lineCost = unitCost * qty;
      totalCost += lineCost;
      unitCount += qty;

      itemEntries.push({
        date: o.created_at,
        source: 'marketplace',
        paymentMethod: 'marketplace',
        productId: item.product_id,
        title: prod?.title ?? 'Produk Marketplace',
        category: prod?.category ?? 'lainnya',
        quantity: qty,
        revenue: lineRev,
        cost: lineCost,
      });
    }

    rows.push({
      id: `mp-${o.id}`,
      refNumber: o.order_number ?? o.id.slice(0, 8),
      date: o.created_at,
      source: 'marketplace',
      paymentMethod: 'marketplace',
      customer: parentObj?.profiles?.name ?? 'Wali Murid',
      unitCount,
      revenue: totalAmount,
      cost: totalCost,
      profit: totalAmount - totalCost,
    });
  }

  rows.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return (
    <CooperativeFinanceReportClient
      rows={rows}
      itemEntries={itemEntries}
      school={school}
    />
  );
}
