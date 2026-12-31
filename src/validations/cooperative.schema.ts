import { z } from 'zod';

const uuid = z.guid('Referensi data tidak valid.');

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((value) => (value ? value : null));

export const COOPERATIVE_CATEGORIES = [
  'alat_tulis',
  'buku_modul',
  'seragam_atribut',
  'makanan_minuman',
  'perlengkapan',
  'lainnya',
] as const;

export type CooperativeCategory = (typeof COOPERATIVE_CATEGORIES)[number];

export const COOPERATIVE_CATEGORY_LABELS: Record<CooperativeCategory, string> = {
  alat_tulis: 'Alat Tulis',
  buku_modul: 'Buku & Modul',
  seragam_atribut: 'Seragam & Atribut',
  makanan_minuman: 'Makanan & Minuman',
  perlengkapan: 'Perlengkapan',
  lainnya: 'Lainnya',
};

export const COOPERATIVE_UNITS = [
  'pcs',
  'pack',
  'lusin',
  'buku',
  'set',
  'botol',
  'unit',
  'lainnya',
] as const;

export type CooperativeUnit = (typeof COOPERATIVE_UNITS)[number];

export const COOPERATIVE_UNIT_LABELS: Record<CooperativeUnit, string> = {
  pcs: 'Pcs',
  pack: 'Pack',
  lusin: 'Lusin',
  buku: 'Buku',
  set: 'Set',
  botol: 'Botol',
  unit: 'Unit',
  lainnya: 'Lainnya',
};

export const COOPERATIVE_PAYMENT_METHODS = ['tunai', 'transfer', 'qris'] as const;

export type CooperativePaymentMethod = (typeof COOPERATIVE_PAYMENT_METHODS)[number];

export const COOPERATIVE_PAYMENT_LABELS: Record<CooperativePaymentMethod, string> = {
  tunai: 'Tunai',
  transfer: 'Transfer',
  qris: 'QRIS',
};

export const COOPERATIVE_BUYER_TYPES = ['umum', 'siswa', 'guru'] as const;

export type CooperativeBuyerType = (typeof COOPERATIVE_BUYER_TYPES)[number];

export const COOPERATIVE_BUYER_LABELS: Record<CooperativeBuyerType, string> = {
  umum: 'Umum',
  siswa: 'Siswa',
  guru: 'Guru / Staf',
};

export const cooperativeProductSchema = z.object({
  product_code: z
    .string()
    .trim()
    .max(32, 'Kode produk maksimal 32 karakter.')
    .nullable()
    .optional()
    .transform((v) => (v ? v.toUpperCase() : null)),
  title: z.string().trim().min(2, 'Nama produk minimal 2 karakter.').max(160),
  description: optionalText(5000),
  category: z.enum(COOPERATIVE_CATEGORIES).default('lainnya'),
  unit: z.enum(COOPERATIVE_UNITS).default('pcs'),
  cost_price: z
    .number()
    .int('Harga beli dalam rupiah bulat.')
    .min(0, 'Harga beli tidak boleh negatif.')
    .max(100_000_000)
    .default(0),
  price: z
    .number()
    .int('Harga jual dalam rupiah bulat.')
    .min(100, 'Harga jual minimal Rp100.')
    .max(100_000_000),
  product_type: z.enum(['physical', 'digital']).default('physical'),
  stock: z
    .number()
    .int('Stok harus bilangan bulat.')
    .min(0, 'Stok tidak boleh negatif.')
    .max(100_000)
    .nullable()
    .optional()
    .transform((v) => (v === undefined ? null : v)),
  min_stock: z
    .number()
    .int('Stok minimum harus bilangan bulat.')
    .min(0, 'Stok minimum tidak boleh negatif.')
    .max(100_000)
    .default(5),
  is_active: z.boolean().default(true),
  is_published: z.boolean().default(false),
});

export const cooperativeProductUpdateSchema = z
  .object({ id: uuid, remove_file: z.boolean().default(false) })
  .and(cooperativeProductSchema);

export const createCooperativeSaleSchema = z.object({
  items: z
    .array(
      z.object({
        product_id: uuid,
        quantity: z
          .number()
          .int('Jumlah harus bilangan bulat.')
          .min(1, 'Jumlah minimal 1.')
          .max(1000, 'Jumlah maksimal 1.000 per item.'),
      })
    )
    .min(1, 'Keranjang belanja masih kosong.')
    .max(100, 'Maksimal 100 item dalam satu transaksi.'),
  payment_method: z.enum(COOPERATIVE_PAYMENT_METHODS),
  amount_paid: z
    .number()
    .min(0, 'Uang diterima tidak boleh negatif.')
    .max(100_000_000)
    .default(0),
  buyer_type: z.enum(COOPERATIVE_BUYER_TYPES).default('umum'),
  buyer_name: optionalText(120),
  student_id: uuid.nullable().optional(),
  teacher_id: uuid.nullable().optional(),
  discount_amount: z
    .number()
    .int('Diskon dalam rupiah bulat.')
    .min(0, 'Diskon tidak boleh negatif.')
    .max(100_000_000)
    .default(0),
  notes: optionalText(500),
});

export const voidCooperativeSaleSchema = z.object({
  sale_id: uuid,
  reason: optionalText(300),
});

export type CooperativeProductInput = z.input<typeof cooperativeProductSchema>;
export type CooperativeProductUpdateInput = z.input<typeof cooperativeProductUpdateSchema>;
export type CreateCooperativeSaleInput = z.input<typeof createCooperativeSaleSchema>;
export type VoidCooperativeSaleInput = z.input<typeof voidCooperativeSaleSchema>;
