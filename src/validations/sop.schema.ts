import { z } from 'zod';

export const SOP_CATEGORIES = [
  'kepemimpinan',
  'akademik',
  'kesiswaan',
  'kepegawaian',
  'keuangan',
  'sarpras',
  'humas_spmb',
  'tahfidz',
  'keadaan_darurat',
] as const;

export type SopCategory = (typeof SOP_CATEGORIES)[number];

export const SOP_CATEGORY_LABELS: Record<SopCategory, string> = {
  kepemimpinan: 'Kepemimpinan & Manajemen',
  akademik: 'Akademik & Kurikulum',
  kesiswaan: 'Kesiswaan & Pembinaan',
  kepegawaian: 'SDM & Kepegawaian',
  keuangan: 'Keuangan & Administrasi',
  sarpras: 'Sarana Prasarana & K3',
  humas_spmb: 'Humas, Wali Murid & SPMB',
  tahfidz: "Tahsin & Tahfidz Al-Qur'an",
  keadaan_darurat: 'Keadaan Darurat & Keamanan',
};

export const SOP_STATUSES = ['active', 'draft', 'archived'] as const;

export type SopStatus = (typeof SOP_STATUSES)[number];

export const SOP_STATUS_LABELS: Record<SopStatus, string> = {
  active: 'Berlaku',
  draft: 'Draf',
  archived: 'Diarsipkan',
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
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD.');

export const sopSchema = z
  .object({
    code: z
      .string()
      .trim()
      .transform((value) => value.toUpperCase())
      .pipe(
        z
          .string()
          .regex(
            /^[A-Z0-9][A-Z0-9._-]{1,29}$/,
            'Kode SOP hanya boleh huruf besar, angka, titik, garis bawah, atau tanda hubung (2–30 karakter).'
          )
      ),
    title: z
      .string()
      .trim()
      .min(3, 'Judul SOP minimal 3 karakter.')
      .max(180, 'Judul SOP maksimal 180 karakter.'),
    category: z.enum(SOP_CATEGORIES, { message: 'Bidang SOP tidak valid.' }),
    summary: optionalNullableText(500, 'Tujuan & ruang lingkup maksimal 500 karakter.'),
    legal_basis: optionalNullableText(500, 'Dasar hukum/acuan maksimal 500 karakter.'),
    responsible_party: optionalNullableText(150, 'Penanggung jawab maksimal 150 karakter.'),
    content: z
      .string()
      .trim()
      .min(10, 'Isi prosedur minimal 10 karakter.')
      .max(20000, 'Isi prosedur maksimal 20.000 karakter.'),
    version: z
      .string()
      .trim()
      .min(1, 'Versi wajib diisi.')
      .max(20, 'Versi maksimal 20 karakter.'),
    effective_date: dateString,
    review_date: z
      .union([dateString, z.literal('')])
      .nullable()
      .optional()
      .transform((value) => (value && value.length > 0 ? value : null)),
    status: z.enum(SOP_STATUSES, { message: 'Status SOP tidak valid.' }),
  })
  .refine((data) => !data.review_date || data.review_date >= data.effective_date, {
    message: 'Tanggal tinjau ulang tidak boleh sebelum tanggal berlaku.',
    path: ['review_date'],
  });

export type SopInput = z.input<typeof sopSchema>;
export type SopParsed = z.output<typeof sopSchema>;
