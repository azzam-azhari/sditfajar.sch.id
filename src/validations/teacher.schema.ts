import { z } from 'zod';

export const updateTeacherSchema = z.object({
  id: z.string().uuid('Guru tidak valid'),
  name: z.string().trim().min(3, 'Nama lengkap minimal 3 karakter'),
  email: z.string().trim().email('Format email tidak valid'),
  // Kosong = password tidak diubah.
  password: z
    .string()
    .optional()
    .nullable()
    .refine((v) => !v || v.length >= 8, 'Password baru minimal 8 karakter'),
  must_change_password: z.boolean(),
  nuptk: z.string().trim().regex(/^\d{16}$/, 'NUPTK wajib 16 digit angka'),
  phone: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine((v) => !v || v.length >= 9, 'Nomor WhatsApp/HP minimal 9 karakter'),
  bio: z.string().trim().optional().nullable(),
  is_active: z.boolean(),
});

export type UpdateTeacherInput = z.infer<typeof updateTeacherSchema>;

export const createTeacherSchema = z.object({
  name: z.string().trim().min(3, 'Nama lengkap minimal 3 karakter'),
  email: z.string().trim().email('Format email tidak valid'),
  phone: z.string().trim().optional().nullable(),
  nuptk: z.string().trim().regex(/^\d{16}$/, 'NUPTK wajib 16 digit angka'),
  bio: z.string().trim().optional().nullable(),
});

export type CreateTeacherInput = z.infer<typeof createTeacherSchema>;
