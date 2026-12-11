import { z } from 'zod';
import { PERMISSIONS } from '@/constants/permissions';

/** Kategori jabatan (kolom positions.category). */
export const POSITION_CATEGORIES = ['pimpinan', 'administrasi', 'akademik', 'penunjang', 'khas_sdit', 'lainnya'] as const;

export const POSITION_CATEGORY_LABELS: Record<(typeof POSITION_CATEGORIES)[number], string> = {
  pimpinan: 'Pimpinan',
  administrasi: 'Administrasi',
  akademik: 'Akademik',
  penunjang: 'Penunjang',
  khas_sdit: 'Khas SDIT',
  lainnya: 'Lainnya',
};

const positionFields = {
  name: z.string().trim().min(2, 'Nama jabatan minimal 2 karakter.').max(80, 'Nama jabatan maksimal 80 karakter.'),
  category: z.enum(POSITION_CATEGORIES, 'Kategori jabatan tidak valid.'),
  description: z.string().trim().max(300, 'Deskripsi maksimal 300 karakter.').optional().nullable(),
  is_active: z.boolean(),
  /** Hanya super admin yang boleh mengirim ini; bila tidak dikirim, hak akses jabatan tidak diubah. */
  permissions: z.array(z.enum(PERMISSIONS, 'Hak akses tidak dikenal.')).max(PERMISSIONS.length).optional(),
};

export const createPositionSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3, 'Kode jabatan minimal 3 karakter.')
    .max(40, 'Kode jabatan maksimal 40 karakter.')
    .regex(/^[a-z][a-z0-9_]*$/, 'Kode jabatan hanya huruf kecil, angka, dan garis bawah (contoh: operator_sekolah).'),
  ...positionFields,
});

/** Kode jabatan tidak bisa diubah setelah dibuat. */
export const updatePositionSchema = z.object({
  id: z.guid('ID jabatan tidak valid.'),
  ...positionFields,
});

export const assignTeacherPositionSchema = z.object({
  teacher_id: z.guid('ID guru tidak valid.'),
  position_id: z.guid('ID jabatan tidak valid.'),
  classroom_id: z.guid('ID rombel tidak valid.').optional().nullable(),
  academic_year_id: z.guid('ID tahun ajaran tidak valid.').optional().nullable(),
});

export type CreatePositionInput = z.input<typeof createPositionSchema>;
export type UpdatePositionInput = z.input<typeof updatePositionSchema>;
export type AssignTeacherPositionInput = z.input<typeof assignTeacherPositionSchema>;
