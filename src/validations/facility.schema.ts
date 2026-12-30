import { z } from 'zod';

export const FACILITY_CATEGORIES = [
  'ruang_kelas',
  'ruang_guru',
  'ruang_kepala_sekolah',
  'ruang_tata_usaha',
  'perpustakaan',
  'laboratorium',
  'mushola',
  'uks',
  'kantin',
  'toilet',
  'lapangan',
  'gudang',
  'parkir',
  'lainnya',
] as const;

export type FacilityCategory = (typeof FACILITY_CATEGORIES)[number];

export const FACILITY_CATEGORY_LABELS: Record<FacilityCategory, string> = {
  ruang_kelas: 'Ruang Kelas',
  ruang_guru: 'Ruang Guru',
  ruang_kepala_sekolah: 'Ruang Kepala Sekolah',
  ruang_tata_usaha: 'Ruang Tata Usaha',
  perpustakaan: 'Perpustakaan',
  laboratorium: 'Laboratorium',
  mushola: 'Mushola / Masjid',
  uks: 'UKS',
  kantin: 'Kantin',
  toilet: 'Toilet / Sanitasi',
  lapangan: 'Lapangan / Olahraga',
  gudang: 'Gudang',
  parkir: 'Parkir',
  lainnya: 'Lainnya',
};

export const FACILITY_CONDITIONS = [
  'baik',
  'rusak_ringan',
  'rusak_sedang',
  'rusak_berat',
] as const;

export type FacilityCondition = (typeof FACILITY_CONDITIONS)[number];

export const FACILITY_CONDITION_LABELS: Record<FacilityCondition, string> = {
  baik: 'Baik',
  rusak_ringan: 'Rusak Ringan',
  rusak_sedang: 'Rusak Sedang',
  rusak_berat: 'Rusak Berat',
};

const optionalNullableText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .nullable()
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null));

function hasAtMostTwoDecimals(value: number): boolean {
  const normalized = value.toFixed(10).replace(/0+$/, '').replace(/\.$/, '');
  const parts = normalized.split('.');
  return parts.length === 1 || parts[1].length <= 2;
}

export const facilitySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Nama sarana/prasarana minimal 2 karakter.')
    .max(150, 'Nama sarana/prasarana maksimal 150 karakter.'),
  category: z.enum(FACILITY_CATEGORIES, { message: 'Kategori tidak valid.' }),
  condition: z.enum(FACILITY_CONDITIONS, { message: 'Kondisi tidak valid.' }),
  area_m2: z
    .number({ message: 'Luas harus berupa angka.' })
    .finite('Luas tidak valid.')
    .positive('Luas harus lebih dari 0.')
    .max(100000, 'Luas maksimal 100.000 m².')
    .refine(hasAtMostTwoDecimals, 'Luas maksimal 2 angka di belakang koma.')
    .nullable()
    .optional()
    .transform((value) => (value === undefined ? null : value)),
  capacity: optionalNullableText(100, 'Kapasitas maksimal 100 karakter.'),
  location: optionalNullableText(150, 'Lokasi maksimal 150 karakter.'),
  description: optionalNullableText(1000, 'Keterangan maksimal 1000 karakter.'),
});

export type FacilityInput = z.input<typeof facilitySchema>;
export type FacilityParsed = z.output<typeof facilitySchema>;
