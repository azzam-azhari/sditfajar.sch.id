import { z } from 'zod';

export const studentCsvRowSchema = z.object({
  nis: z.string().min(4, 'NIS minimal 4 digit angka').regex(/^\d+$/, 'NIS harus berupa angka'),
  name: z.string().min(3, 'Nama siswa minimal 3 karakter'),
  gender: z.enum(['L', 'P'], { message: 'Jenis kelamin harus L atau P' }),
  birth_place: z.string().min(2, 'Tempat lahir wajib diisi'),
  birth_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal lahir YYYY-MM-DD'),
  address: z.string().optional().nullable().default(''),
  classroom_name: z.string().optional().nullable().default(''),
});

export const teacherCsvRowSchema = z.object({
  name: z.string().min(3, 'Nama lengkap guru minimal 3 karakter'),
  email: z.string().email('Format email tidak valid'),
  phone: z.string().min(9, 'Nomor WhatsApp/HP minimal 9 karakter'),
  nuptk: z.string().trim().regex(/^\d{16}$/, 'NUPTK wajib 16 digit angka'),
});

/**
 * Wali murid. Tanpa student_nis = akun wali saja (anak ditautkan manual di dashboard);
 * dengan student_nis, relationship wajib dan anak langsung ditautkan (CSV super admin).
 */
export const parentCsvRowSchema = z
  .object({
    parent_name: z.string().min(3, 'Nama orang tua minimal 3 karakter'),
    phone: z.string().min(9, 'Nomor WhatsApp minimal 9 karakter'),
    email: z.string().email('Format email tidak valid').optional().nullable().or(z.literal('')),
    occupation: z.string().max(100, 'Pekerjaan maksimal 100 karakter').optional().nullable(),
    address: z.string().max(300, 'Alamat maksimal 300 karakter').optional().nullable(),
    relationship: z.enum(['Ayah', 'Ibu', 'Wali'], { message: 'Hubungan harus Ayah, Ibu, atau Wali' }).optional().or(z.literal('')),
    student_nis: z.string().optional().nullable(),
  })
  .superRefine((row, ctx) => {
    const linking = Boolean(row.student_nis?.trim());
    if (linking && row.student_nis!.trim().length < 4) {
      ctx.addIssue({ code: 'custom', path: ['student_nis'], message: 'NIS siswa terkait minimal 4 karakter' });
    }
    if (linking && !row.relationship) {
      ctx.addIssue({ code: 'custom', path: ['relationship'], message: 'Hubungan wajib diisi bila NIS siswa diisi' });
    }
  });

export type StudentCsvRow = z.infer<typeof studentCsvRowSchema>;
export type TeacherCsvRow = z.infer<typeof teacherCsvRowSchema>;
export type ParentCsvRow = z.infer<typeof parentCsvRowSchema>;
