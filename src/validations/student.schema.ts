import { z } from 'zod';

const uuid = z.guid('Referensi data tidak valid.');

const biodata = {
  name: z.string().trim().min(3, 'Nama lengkap minimal 3 karakter'),
  nis: z.string().trim().min(4, 'NIS minimal 4 karakter'),
  nisn: z.string().trim().optional().nullable(),
  gender: z.enum(['L', 'P'], { message: 'Jenis kelamin wajib dipilih' }),
  birth_place: z.string().trim().min(2, 'Tempat lahir wajib diisi'),
  birth_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal lahir YYYY-MM-DD'),
  address: z.string().trim().optional().nullable(),
  classroom_id: uuid.nullable().optional(),
};

export const createStudentSchema = z.object(biodata);

export const updateStudentSchema = z.object({
  id: uuid,
  ...biodata,
  is_active: z.boolean(),
});

export type CreateStudentInput = z.input<typeof createStudentSchema>;
export type UpdateStudentInput = z.input<typeof updateStudentSchema>;
