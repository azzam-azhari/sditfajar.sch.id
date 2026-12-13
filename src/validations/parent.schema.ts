import { z } from 'zod';

export const PARENT_RELATIONSHIPS = ['Ayah', 'Ibu', 'Wali', 'Orang Tua'] as const;

/** Tautkan satu murid ke akun wali murid (satu wali boleh punya banyak anak). */
export const linkParentStudentSchema = z.object({
  parent_id: z.guid('Wali murid tidak valid.'),
  student_id: z.guid('Pilih murid yang akan ditautkan.'),
  relationship: z.enum(PARENT_RELATIONSHIPS, { message: 'Pilih hubungan dengan murid.' }),
});

export type LinkParentStudentInput = z.infer<typeof linkParentStudentSchema>;

const parentFields = {
  name: z.string().trim().min(3, 'Nama wali minimal 3 karakter'),
  // Nomor HP/WhatsApp = ID login wali.
  phone: z.string().trim().min(9, 'Nomor WhatsApp/HP minimal 9 karakter').max(20, 'Nomor WhatsApp/HP terlalu panjang'),
  // Kosong = email sintetis dari nomor HP.
  email: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine((v) => !v || z.string().email().safeParse(v).success, 'Format email tidak valid'),
  occupation: z.string().trim().max(100, 'Pekerjaan maksimal 100 karakter').optional().nullable(),
  address: z.string().trim().max(300, 'Alamat maksimal 300 karakter').optional().nullable(),
};

export const createParentSchema = z.object(parentFields);
export type CreateParentInput = z.infer<typeof createParentSchema>;

export const updateParentSchema = z.object({
  id: z.guid('Wali murid tidak valid.'),
  ...parentFields,
  is_active: z.boolean(),
});
export type UpdateParentInput = z.infer<typeof updateParentSchema>;
