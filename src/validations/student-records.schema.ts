import { z } from 'zod';
import { jakartaToday } from '@/lib/date';

const uuid = z.guid('Referensi data tidak valid.');

export const ACHIEVEMENT_LEVELS = {
  sekolah: 'Sekolah',
  kecamatan: 'Kecamatan',
  kabupaten: 'Kabupaten/Kota',
  provinsi: 'Provinsi',
  nasional: 'Nasional',
  internasional: 'Internasional',
} as const;
export type AchievementLevel = keyof typeof ACHIEVEMENT_LEVELS;

export const VIOLATION_CATEGORIES = {
  ringan: 'Ringan',
  sedang: 'Sedang',
  berat: 'Berat',
} as const;
export type ViolationCategory = keyof typeof VIOLATION_CATEGORIES;

const pastDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal wajib diisi.')
  .refine((value) => value <= jakartaToday(), 'Tanggal tidak boleh di masa depan.');

const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .nullable()
    .optional()
    .transform((value) => (value ? value : null));

const achievementFields = {
  title: z.string().trim().min(1, 'Nama prestasi wajib diisi.').max(150, 'Nama prestasi maksimal 150 karakter.'),
  level: z.enum(Object.keys(ACHIEVEMENT_LEVELS) as [AchievementLevel, ...AchievementLevel[]], 'Tingkat prestasi tidak valid.'),
  placement: optionalText(60, 'Peringkat maksimal 60 karakter.'),
  achieved_on: pastDate,
  description: optionalText(500, 'Keterangan maksimal 500 karakter.'),
};

const violationFields = {
  category: z.enum(Object.keys(VIOLATION_CATEGORIES) as [ViolationCategory, ...ViolationCategory[]], 'Kategori tidak valid.'),
  points: z
    .number('Poin wajib diisi.')
    .int('Poin harus bilangan bulat.')
    .min(1, 'Poin minimal 1.')
    .max(100, 'Poin maksimal 100.'),
  occurred_on: pastDate,
  description: z.string().trim().min(1, 'Uraian pelanggaran wajib diisi.').max(500, 'Uraian maksimal 500 karakter.'),
  action_taken: optionalText(500, 'Tindak lanjut maksimal 500 karakter.'),
};

/** Murid tidak dapat diganti setelah dicatat (dijaga trigger database juga), jadi skema update tanpa student_id. */
export const achievementSchema = z.object({ student_id: uuid, ...achievementFields });
export const achievementUpdateSchema = z.object({ id: uuid, ...achievementFields });
export const violationSchema = z.object({ student_id: uuid, ...violationFields });
export const violationUpdateSchema = z.object({ id: uuid, ...violationFields });

export type AchievementInput = z.input<typeof achievementSchema>;
export type AchievementUpdateInput = z.input<typeof achievementUpdateSchema>;
export type ViolationInput = z.input<typeof violationSchema>;
export type ViolationUpdateInput = z.input<typeof violationUpdateSchema>;
