import { describe, expect, it } from 'vitest';
import {
  cooperativeProductSchema,
  createCooperativeSaleSchema,
  voidCooperativeSaleSchema,
} from './cooperative.schema';

const SAMPLE_ID = '11111111-1111-4111-8111-111111111111';

describe('cooperative.schema', () => {
  it('validates cooperative product with defaults and normalizes product_code', () => {
    const parsed = cooperativeProductSchema.parse({
      product_code: '  atk-001 ',
      title: 'Pensil 2B',
      price: 2500,
    });

    expect(parsed.product_code).toBe('ATK-001');
    expect(parsed.category).toBe('lainnya');
    expect(parsed.unit).toBe('pcs');
    expect(parsed.cost_price).toBe(0);
    expect(parsed.min_stock).toBe(5);
    expect(parsed.is_active).toBe(true);
    expect(parsed.is_published).toBe(false);
    expect(parsed.product_type).toBe('physical');
  });

  it('allows low snack prices (>= 100) and rejects negative cost/stock', () => {
    expect(
      cooperativeProductSchema.safeParse({
        title: 'Air Mineral',
        price: 500,
        cost_price: 300,
        category: 'makanan_minuman',
        unit: 'botol',
        stock: 20,
      }).success
    ).toBe(true);

    expect(
      cooperativeProductSchema.safeParse({
        title: 'Barang Gratis',
        price: 50,
      }).success
    ).toBe(false);

    expect(
      cooperativeProductSchema.safeParse({
        title: 'Barang Minus',
        price: 1000,
        cost_price: -100,
      }).success
    ).toBe(false);
  });

  it('validates POS sale payload and rejects empty cart', () => {
    const empty = createCooperativeSaleSchema.safeParse({
      items: [],
      payment_method: 'tunai',
      amount_paid: 0,
    });
    expect(empty.success).toBe(false);

    const valid = createCooperativeSaleSchema.parse({
      items: [{ product_id: SAMPLE_ID, quantity: 3 }],
      payment_method: 'qris',
      amount_paid: 15000,
      buyer_type: 'siswa',
      buyer_name: '  Azzam  ',
    });
    expect(valid.buyer_name).toBe('Azzam');
    expect(valid.discount_amount).toBe(0);
  });

  it('rejects unsupported payment methods (e.g. disabled emoney)', () => {
    const res = createCooperativeSaleSchema.safeParse({
      items: [{ product_id: SAMPLE_ID, quantity: 1 }],
      payment_method: 'emoney',
      amount_paid: 5000,
    });
    expect(res.success).toBe(false);
  });

  it('validates void sale payload', () => {
    const res = voidCooperativeSaleSchema.parse({
      sale_id: SAMPLE_ID,
      reason: '  Salah input qty  ',
    });
    expect(res.reason).toBe('Salah input qty');
  });
});
