import { z } from 'zod';

export const INVENTORY_CATEGORIES = [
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
  'lainnya',
] as const;

export type InventoryCategory = (typeof INVENTORY_CATEGORIES)[number];

export const INVENTORY_CATEGORY_LABELS: Record<InventoryCategory, string> = {
  mebel: 'Mebel',
  elektronik: 'Elektronik',
  komputer_it: 'Komputer & IT',
  alat_peraga: 'Alat Peraga / Pembelajaran',
  olahraga: 'Alat Olahraga',
  buku_perpustakaan: 'Buku & Perpustakaan',
  ibadah: 'Perlengkapan Ibadah',
  kesehatan_uks: 'Peralatan UKS',
  kebersihan: 'Alat Kebersihan',
  atk: 'ATK & Perlengkapan Kantor',
  kendaraan: 'Kendaraan',
  lainnya: 'Lainnya',
};

export const INVENTORY_UNITS = [
  'unit',
  'buah',
  'set',
  'pasang',
  'eksemplar',
  'lusin',
  'rim',
  'paket',
  'meter',
  'lainnya',
] as const;

export type InventoryUnit = (typeof INVENTORY_UNITS)[number];

export const INVENTORY_UNIT_LABELS: Record<InventoryUnit, string> = {
  unit: 'Unit',
  buah: 'Buah',
  set: 'Set',
  pasang: 'Pasang',
  eksemplar: 'Eksemplar',
  lusin: 'Lusin',
  rim: 'Rim',
  paket: 'Paket',
  meter: 'Meter',
  lainnya: 'Lainnya',
};

export const INVENTORY_CONDITIONS = [
  'baik',
  'rusak_ringan',
  'rusak_sedang',
  'rusak_berat',
] as const;

export type InventoryCondition = (typeof INVENTORY_CONDITIONS)[number];

export const INVENTORY_CONDITION_LABELS: Record<InventoryCondition, string> = {
  baik: 'Baik',
  rusak_ringan: 'Rusak Ringan',
  rusak_sedang: 'Rusak Sedang',
  rusak_berat: 'Rusak Berat',
};

export const INVENTORY_FUNDING_SOURCES = [
  'bos',
  'yayasan',
  'komite',
  'hibah',
  'bantuan_pemerintah',
  'mandiri',
  'lainnya',
] as const;

export type InventoryFundingSource = (typeof INVENTORY_FUNDING_SOURCES)[number];

export const INVENTORY_FUNDING_SOURCE_LABELS: Record<InventoryFundingSource, string> = {
  bos: 'Dana BOS',
  yayasan: 'Yayasan',
  komite: 'Komite / Orang Tua',
  hibah: 'Hibah / Wakaf',
  bantuan_pemerintah: 'Bantuan Pemerintah',
  mandiri: 'Dana Mandiri Sekolah',
  lainnya: 'Lainnya',
};

const optionalNullableText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .nullable()
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null));

const dateString = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal perolehan harus YYYY-MM-DD.');

function hasAtMostTwoDecimals(value: number): boolean {
  const normalized = value.toFixed(10).replace(/0+$/, '').replace(/\.$/, '');
  const parts = normalized.split('.');
  return parts.length === 1 || parts[1].length <= 2;
}

export const inventorySchema = z.object({
  item_code: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((value) => {
      if (!value || value.length === 0) return null;
      return value.toUpperCase();
    })
    .refine(
      (value) => value === null || /^[A-Z0-9][A-Z0-9._-]{1,29}$/.test(value),
      'Kode barang hanya boleh huruf besar, angka, titik, garis bawah, atau tanda hubung (2–30 karakter).'
    ),
  name: z
    .string()
    .trim()
    .min(2, 'Nama barang minimal 2 karakter.')
    .max(150, 'Nama barang maksimal 150 karakter.'),
  category: z.enum(INVENTORY_CATEGORIES, { message: 'Kategori barang tidak valid.' }),
  brand: optionalNullableText(100, 'Merk/Brand maksimal 100 karakter.'),
  quantity: z
    .number({ message: 'Jumlah harus berupa angka.' })
    .int('Jumlah harus berupa bilangan bulat.')
    .min(1, 'Jumlah minimal 1.')
    .max(1000000, 'Jumlah maksimal 1.000.000.'),
  unit: z.enum(INVENTORY_UNITS, { message: 'Satuan tidak valid.' }),
  condition: z.enum(INVENTORY_CONDITIONS, { message: 'Kondisi tidak valid.' }),
  acquisition_date: z
    .union([dateString, z.literal('')])
    .nullable()
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null)),
  unit_price: z
    .number({ message: 'Harga perolehan harus berupa angka.' })
    .finite('Harga perolehan tidak valid.')
    .min(0, 'Harga perolehan tidak boleh negatif.')
    .max(100000000000, 'Harga perolehan melebihi batas.')
    .refine(hasAtMostTwoDecimals, 'Harga maksimal 2 angka di belakang koma.')
    .optional()
    .default(0),
  funding_source: z
    .union([z.enum(INVENTORY_FUNDING_SOURCES, { message: 'Sumber dana tidak valid.' }), z.literal('')])
    .nullable()
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null)),
  facility_id: z
    .guid('Lokasi sarana prasarana tidak valid.')
    .nullable()
    .optional()
    .transform((value) => value ?? null),
  location: optionalNullableText(150, 'Lokasi maksimal 150 karakter.'),
  description: optionalNullableText(1000, 'Keterangan maksimal 1000 karakter.'),
});

export type InventoryInput = z.input<typeof inventorySchema>;
export type InventoryParsed = z.output<typeof inventorySchema>;
