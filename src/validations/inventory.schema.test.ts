import { describe, expect, it } from 'vitest';
import {
  INVENTORY_CATEGORIES,
  INVENTORY_CONDITIONS,
  INVENTORY_FUNDING_SOURCES,
  INVENTORY_UNITS,
  inventorySchema,
} from './inventory.schema';

const UUID = '3f2b8c1e-5d4a-4c3b-9a2e-1f0d7c6b5a49';

const minimal = {
  name: '  Meja Siswa Kayu  ',
  category: 'mebel' as const,
  quantity: 30,
  unit: 'unit' as const,
  condition: 'baik' as const,
};

describe('inventorySchema', () => {
  it('menerima payload minimal dan menormalisasi field opsional yang kosong/diabaikan', () => {
    const parsed = inventorySchema.safeParse(minimal);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({
        item_code: null,
        name: 'Meja Siswa Kayu',
        category: 'mebel',
        brand: null,
        quantity: 30,
        unit: 'unit',
        condition: 'baik',
        acquisition_date: null,
        unit_price: 0,
        funding_source: null,
        facility_id: null,
        location: null,
        description: null,
      });
    }
  });

  it('menerima payload lengkap dan mengubah item_code menjadi huruf besar', () => {
    const parsed = inventorySchema.safeParse({
      ...minimal,
      item_code: '  inv-001  ',
      brand: 'Olympic',
      acquisition_date: '2026-07-15',
      unit_price: 350000.5,
      funding_source: 'bos',
      facility_id: UUID,
      location: 'Ruang Kelas 1-A',
      description: 'Pengadaan semester ganjil.',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.item_code).toBe('INV-001');
      expect(parsed.data.brand).toBe('Olympic');
      expect(parsed.data.unit_price).toBe(350000.5);
      expect(parsed.data.funding_source).toBe('bos');
      expect(parsed.data.facility_id).toBe(UUID);
    }
  });

  it('menerima semua enum kategori, satuan, kondisi, dan sumber dana', () => {
    for (const category of INVENTORY_CATEGORIES) {
      expect(inventorySchema.safeParse({ ...minimal, category }).success).toBe(true);
    }
    for (const unit of INVENTORY_UNITS) {
      expect(inventorySchema.safeParse({ ...minimal, unit }).success).toBe(true);
    }
    for (const condition of INVENTORY_CONDITIONS) {
      expect(inventorySchema.safeParse({ ...minimal, condition }).success).toBe(true);
    }
    for (const funding_source of INVENTORY_FUNDING_SOURCES) {
      expect(inventorySchema.safeParse({ ...minimal, funding_source }).success).toBe(true);
    }
  });

  it('menormalisasi string kosong menjadi null pada field opsional', () => {
    const parsed = inventorySchema.safeParse({
      ...minimal,
      item_code: '   ',
      brand: '',
      acquisition_date: '',
      funding_source: '',
      location: '  ',
      description: '',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.item_code).toBeNull();
      expect(parsed.data.brand).toBeNull();
      expect(parsed.data.acquisition_date).toBeNull();
      expect(parsed.data.funding_source).toBeNull();
      expect(parsed.data.location).toBeNull();
      expect(parsed.data.description).toBeNull();
    }
  });

  it('menolak kode barang, jumlah, harga, tanggal, dan facility_id yang tidak valid', () => {
    expect(inventorySchema.safeParse({ ...minimal, item_code: 'INV 001' }).success).toBe(false);
    expect(inventorySchema.safeParse({ ...minimal, item_code: 'A' }).success).toBe(false);
    expect(inventorySchema.safeParse({ ...minimal, quantity: 0 }).success).toBe(false);
    expect(inventorySchema.safeParse({ ...minimal, quantity: 1.5 }).success).toBe(false);
    expect(inventorySchema.safeParse({ ...minimal, unit_price: -100 }).success).toBe(false);
    expect(inventorySchema.safeParse({ ...minimal, unit_price: 100.123 }).success).toBe(false);
    expect(inventorySchema.safeParse({ ...minimal, acquisition_date: '15-07-2026' }).success).toBe(false);
    expect(inventorySchema.safeParse({ ...minimal, facility_id: 'bukan-uuid' }).success).toBe(false);
  });
});
