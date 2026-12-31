import { createClient } from '@/lib/supabase/server';
import { getSchoolPrintIdentity, requireCooperativeManager } from '@/lib/data/cooperative';
import {
  PosSalesClient,
  type PosProduct,
  type CooperativeSaleRow,
} from './_components/pos-sales-client';

export const instant = false;

export default async function KoperasiPenjualanPage() {
  await requireCooperativeManager();
  const supabase = await createClient();

  const [{ data: products }, { data: sales }] = await Promise.all([
    supabase
      .from('marketplace_products')
      .select('id, product_code, title, category, unit, price, cost_price, product_type, stock, min_stock, cover_url, is_active')
      .eq('is_active', true)
      .order('title', { ascending: true }),
    supabase
      .from('cooperative_sales')
      .select(
        'id, sale_number, sale_date, buyer_type, buyer_name, payment_method, subtotal, discount_amount, total_amount, total_cost, amount_paid, change_amount, status, notes, void_reason, voided_at, cashier_id, profiles:cashier_id(name), cooperative_sale_items(id, product_id, product_title, product_category, quantity, unit_price, unit_cost, line_total, line_cost)'
      )
      .order('sale_date', { ascending: false })
      .limit(300),
  ]);

  const school = await getSchoolPrintIdentity();

  const normalizedProducts: PosProduct[] = ((products ?? []) as unknown as PosProduct[]).map(
    (p) => ({
      ...p,
      price: Number(p.price ?? 0),
      cost_price: Number(p.cost_price ?? 0),
      min_stock: Number(p.min_stock ?? 5),
    })
  );

  type RawSale = Omit<CooperativeSaleRow, 'cashier_name'> & {
    profiles: { name: string } | { name: string }[] | null;
  };

  const normalizedSales: CooperativeSaleRow[] = ((sales ?? []) as unknown as RawSale[]).map(
    (s) => {
      const cashier = Array.isArray(s.profiles) ? s.profiles[0] : s.profiles;
      return {
        id: s.id,
        sale_number: s.sale_number,
        sale_date: s.sale_date,
        buyer_type: s.buyer_type,
        buyer_name: s.buyer_name,
        payment_method: s.payment_method,
        subtotal: Number(s.subtotal ?? 0),
        discount_amount: Number(s.discount_amount ?? 0),
        total_amount: Number(s.total_amount ?? 0),
        total_cost: Number(s.total_cost ?? 0),
        amount_paid: Number(s.amount_paid ?? 0),
        change_amount: Number(s.change_amount ?? 0),
        status: s.status,
        notes: s.notes,
        void_reason: s.void_reason,
        voided_at: s.voided_at,
        cashier_id: s.cashier_id,
        cashier_name: cashier?.name ?? '-',
        cooperative_sale_items: (s.cooperative_sale_items ?? []).map((item) => ({
          ...item,
          unit_price: Number(item.unit_price ?? 0),
          unit_cost: Number(item.unit_cost ?? 0),
          line_total: Number(item.line_total ?? 0),
          line_cost: Number(item.line_cost ?? 0),
        })),
      };
    }
  );

  return (
    <PosSalesClient
      products={normalizedProducts}
      sales={normalizedSales}
      school={school}
    />
  );
}
