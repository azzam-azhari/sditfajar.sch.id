import { z } from 'zod';
import { getSurah, TAHFIDZ_PREDICATES, TAHSIN_LEVELS } from '@/constants/quran';
import { USER_ROLES } from '@/constants/auth';

const uuid = z.guid('Referensi data tidak valid.');
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((value) => (value ? value : null));

// ============================================================================
// PENGUMUMAN
// ============================================================================

export const announcementSchema = z
  .object({
    title: z.string().trim().min(3, 'Judul minimal 3 karakter.').max(160),
    content: z.string().trim().min(3, 'Isi pengumuman wajib diisi.').max(10000),
    target_type: z.enum(['all', 'role', 'class', 'student']),
    target_role: z.enum(USER_ROLES).nullable().optional(),
    classroom_id: uuid.nullable().optional(),
    student_id: uuid.nullable().optional(),
    status: z.enum(['draft', 'published', 'archived']),
  })
  .superRefine((value, ctx) => {
    if (value.target_type === 'role' && !value.target_role) {
      ctx.addIssue({ code: 'custom', path: ['target_role'], message: 'Pilih peran tujuan.' });
    }
    if (value.target_type === 'class' && !value.classroom_id) {
      ctx.addIssue({ code: 'custom', path: ['classroom_id'], message: 'Pilih kelas tujuan.' });
    }
    if (value.target_type === 'student' && !value.student_id) {
      ctx.addIssue({ code: 'custom', path: ['student_id'], message: 'Pilih murid tujuan.' });
    }
  });

export const announcementUpdateSchema = z.object({ id: uuid }).and(announcementSchema);

// ============================================================================
// TAHFIDZ & TAHSIN
// ============================================================================

const score = z
  .number()
  .int('Nilai harus bilangan bulat.')
  .min(0, 'Nilai minimal 0.')
  .max(100, 'Nilai maksimal 100.')
  .nullable()
  .optional()
  .transform((v) => (v === undefined ? null : v));

/** Nilai per aspek setoran (tajwid, makhraj, kelancaran), opsional. */
const scoreFields = {
  score_tajwid: score,
  score_makhraj: score,
  score_kelancaran: score,
};

const recordDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal tidak valid.');

export const tahfidzRecordSchema = z
  .object({
    ...scoreFields,
    student_id: uuid,
    surah_number: z.number().int().min(1, 'Surah tidak valid.').max(114, 'Surah tidak valid.'),
    ayat_start: z.number().int().min(1, 'Ayat mulai minimal 1.'),
    ayat_end: z.number().int().min(1, 'Ayat selesai minimal 1.'),
    pages: z
      .number()
      .min(0, 'Jumlah halaman tidak boleh negatif.')
      .max(604, 'Jumlah halaman tidak valid.')
      .nullable()
      .optional()
      .transform((v) => (v === undefined ? null : v)),
    predicate: z.enum(TAHFIDZ_PREDICATES),
    record_date: recordDate,
    notes: optionalText(1000),
  })
  .refine((v) => v.ayat_end >= v.ayat_start, { message: 'Ayat selesai harus ≥ ayat mulai.', path: ['ayat_end'] });

export const tahfidzUpdateSchema = z.object({ id: uuid }).and(tahfidzRecordSchema);

export const tahsinRecordSchema = z
  .object({
    ...scoreFields,
    student_id: uuid,
    level: z.enum(TAHSIN_LEVELS, 'Jilid tidak valid.'),
    page_start: z.number().int().min(1, 'Halaman mulai minimal 1.').max(700, 'Halaman tidak valid.'),
    page_end: z.number().int().min(1, 'Halaman selesai minimal 1.').max(700, 'Halaman tidak valid.'),
    predicate: z.enum(TAHFIDZ_PREDICATES),
    record_date: recordDate,
    notes: optionalText(1000),
  })
  .refine((v) => v.page_end >= v.page_start, { message: 'Halaman selesai harus ≥ halaman mulai.', path: ['page_end'] });

export const tahsinUpdateSchema = z.object({ id: uuid }).and(tahsinRecordSchema);

export type TahsinRecordInput = z.input<typeof tahsinRecordSchema>;
export type TahsinUpdateInput = z.input<typeof tahsinUpdateSchema>;

const surahNumber = z.number().int().min(1, 'Surah tidak valid.').max(114, 'Surah tidak valid.');
const ayatNumber = z.number().int().min(1, 'Ayat minimal 1.');

/** Bacaan Al-Qur'an (tilawah): rentang surah+ayat, boleh lintas surah. */
export const tilawahRecordSchema = z
  .object({
    ...scoreFields,
    student_id: uuid,
    surah_start: surahNumber,
    ayat_start: ayatNumber,
    surah_end: surahNumber,
    ayat_end: ayatNumber,
    predicate: z.enum(TAHFIDZ_PREDICATES),
    record_date: recordDate,
    notes: optionalText(1000),
  })
  .refine((v) => v.ayat_start <= (getSurah(v.surah_start)?.ayat ?? 0), {
    message: 'Ayat mulai melebihi jumlah ayat surah.',
    path: ['ayat_start'],
  })
  .refine((v) => v.ayat_end <= (getSurah(v.surah_end)?.ayat ?? 0), {
    message: 'Ayat selesai melebihi jumlah ayat surah.',
    path: ['ayat_end'],
  })
  .refine((v) => v.surah_end > v.surah_start || (v.surah_end === v.surah_start && v.ayat_end >= v.ayat_start), {
    message: 'Akhir bacaan tidak boleh sebelum awal bacaan.',
    path: ['ayat_end'],
  });

export const tilawahUpdateSchema = z.object({ id: uuid }).and(tilawahRecordSchema);

export type TilawahRecordInput = z.input<typeof tilawahRecordSchema>;
export type TilawahUpdateInput = z.input<typeof tilawahUpdateSchema>;

export const tahsinStudentSchema = z.object({
  student_id: uuid,
  replace: z.boolean().default(false),
});

// ============================================================================
// MARKETPLACE
// ============================================================================

export const productSchema = z
  .object({
    product_code: z
      .string()
      .trim()
      .max(32, 'Kode produk maksimal 32 karakter.')
      .nullable()
      .optional()
      .transform((v) => (v ? v.toUpperCase() : null)),
    title: z.string().trim().min(2, 'Nama produk minimal 2 karakter.').max(160),
    description: optionalText(5000),
    category: z
      .enum(['alat_tulis', 'buku_modul', 'seragam_atribut', 'makanan_minuman', 'perlengkapan', 'lainnya'])
      .optional()
      .default('lainnya'),
    unit: z
      .enum(['pcs', 'pack', 'lusin', 'buku', 'set', 'botol', 'unit', 'lainnya'])
      .optional()
      .default('pcs'),
    cost_price: z
      .number()
      .int('Harga beli dalam rupiah bulat.')
      .min(0, 'Harga beli tidak boleh negatif.')
      .max(100_000_000)
      .optional()
      .default(0),
    price: z.number().int('Harga dalam rupiah bulat.').min(100, 'Harga minimal Rp100.').max(100_000_000),
    product_type: z.enum(['physical', 'digital']),
    stock: z
      .number()
      .int()
      .min(0, 'Stok tidak boleh negatif.')
      .max(100000)
      .nullable()
      .optional()
      .transform((v) => (v === undefined ? null : v)),
    min_stock: z
      .number()
      .int()
      .min(0, 'Stok minimum tidak boleh negatif.')
      .max(100000)
      .optional()
      .default(5),
    is_active: z.boolean().optional().default(true),
    is_published: z.boolean(),
  });

export const productUpdateSchema = z.object({ id: uuid, remove_file: z.boolean().default(false) }).and(productSchema);

export const checkoutSchema = z.object({
  student_id: uuid,
  items: z
    .array(z.object({ product_id: uuid, quantity: z.number().int().min(1).max(100) }))
    .min(1, 'Keranjang masih kosong.')
    .max(50),
});

export type AnnouncementInput = z.input<typeof announcementSchema>;
export type AnnouncementUpdateInput = z.input<typeof announcementUpdateSchema>;
export type TahfidzRecordInput = z.input<typeof tahfidzRecordSchema>;
export type TahfidzUpdateInput = z.input<typeof tahfidzUpdateSchema>;
export type ProductInput = z.input<typeof productSchema>;
export type ProductUpdateInput = z.input<typeof productUpdateSchema>;
export type CheckoutInput = z.input<typeof checkoutSchema>;
