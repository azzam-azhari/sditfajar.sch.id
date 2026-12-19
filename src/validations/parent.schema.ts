import { z } from 'zod';
import {
  GENDER_VALUES,
  MONTHLY_INCOME_VALUES,
  PARENT_EDUCATION_VALUES,
  PARENT_RELATIONSHIPS,
  RELIGION_VALUES,
  parseStrictYMD,
} from '@/constants/parent';

export { PARENT_RELATIONSHIPS };

const newPasswordSchema = z
  .string()
  .min(8, 'Password baru minimal 8 karakter')
  .max(72, 'Password baru maksimal 72 karakter')
  .refine((v) => v.trim().length > 0, 'Password baru tidak boleh hanya spasi')
  .refine((v) => v === v.trim(), 'Password baru tidak boleh diawali atau diakhiri spasi');

const emptyToNull = (v: unknown) => {
  if (typeof v !== 'string') return v;
  const trimmed = v.trim();
  return trimmed.length === 0 ? null : trimmed;
};

function todayYMD(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const optionalTrimmedText = (max: number, label: string) =>
  z.preprocess(
    emptyToNull,
    z.string().max(max, `${label} maksimal ${max} karakter`).nullable().optional()
  );

const optionalPastDateSchema = (label: string) =>
  z.preprocess(
    emptyToNull,
    z
      .string()
      .refine((v) => parseStrictYMD(v) !== null, `${label} tidak valid (format YYYY-MM-DD)`)
      .refine((v) => v <= todayYMD(), `${label} tidak boleh di masa depan`)
      .nullable()
      .optional()
  );

/** Tautkan satu murid ke akun wali murid (satu wali boleh punya banyak anak). */
export const linkParentStudentSchema = z.object({
  parent_id: z.guid('Wali murid tidak valid.'),
  student_id: z.guid('Pilih murid yang akan ditautkan.'),
  relationship: z.enum(PARENT_RELATIONSHIPS, { message: 'Pilih hubungan dengan murid.' }),
  is_primary: z.boolean().optional().default(false),
});

export type LinkParentStudentInput = z.input<typeof linkParentStudentSchema>;

export const updateParentStudentLinkSchema = z.object({
  id: z.guid('Data tautan tidak valid.'),
  relationship: z.enum(PARENT_RELATIONSHIPS, { message: 'Pilih hubungan dengan murid.' }),
  is_primary: z.boolean(),
});

export type UpdateParentStudentLinkInput = z.infer<typeof updateParentStudentLinkSchema>;

export const updateParentPasswordSchema = z.object({
  id: z.guid('Wali murid tidak valid.'),
  password: newPasswordSchema,
});

export type UpdateParentPasswordInput = z.infer<typeof updateParentPasswordSchema>;

const parentFields = {
  name: z.string().trim().min(3, 'Nama wali minimal 3 karakter').max(120, 'Nama wali maksimal 120 karakter'),
  // Nomor HP/WhatsApp = ID login wali.
  phone: z.string().trim().min(9, 'Nomor WhatsApp/HP minimal 9 karakter').max(20, 'Nomor WhatsApp/HP terlalu panjang'),
  // Kosong = email sintetis dari nomor HP.
  email: z.preprocess(
    emptyToNull,
    z.string().email('Format email tidak valid').nullable().optional()
  ),
  occupation: optionalTrimmedText(100, 'Pekerjaan'),
  address: optionalTrimmedText(500, 'Alamat'),
};

export const createParentSchema = z.object(parentFields);
export type CreateParentInput = z.input<typeof createParentSchema>;

export const updateParentSchema = z.object({
  id: z.guid('Wali murid tidak valid.'),
  // Identitas & Pribadi
  name: z.string().trim().min(3, 'Nama wali minimal 3 karakter').max(120, 'Nama wali maksimal 120 karakter'),
  gender: z.preprocess(emptyToNull, z.enum(GENDER_VALUES).nullable().optional()),
  nik: z.preprocess(
    emptyToNull,
    z.string().regex(/^\d{16}$/, 'NIK wajib 16 digit angka').nullable().optional()
  ),
  birth_place: optionalTrimmedText(100, 'Tempat lahir'),
  birth_date: optionalPastDateSchema('Tanggal lahir'),
  religion: z.preprocess(emptyToNull, z.enum(RELIGION_VALUES).nullable().optional()),
  last_education: z.preprocess(emptyToNull, z.enum(PARENT_EDUCATION_VALUES).nullable().optional()),
  phone: z.string().trim().min(9, 'Nomor WhatsApp/HP minimal 9 karakter').max(20, 'Nomor WhatsApp/HP terlalu panjang'),
  alternate_phone: z.preprocess(
    emptyToNull,
    z.string().min(9, 'Nomor HP alternatif minimal 9 karakter').max(20, 'Nomor HP alternatif terlalu panjang').nullable().optional()
  ),
  ktp_address: optionalTrimmedText(500, 'Alamat KTP'),
  domicile_address: optionalTrimmedText(500, 'Alamat domisili'),

  // Pekerjaan & Ekonomi
  occupation: optionalTrimmedText(100, 'Pekerjaan'),
  workplace: optionalTrimmedText(120, 'Instansi / tempat kerja'),
  monthly_income: z.preprocess(emptyToNull, z.enum(MONTHLY_INCOME_VALUES).nullable().optional()),
  notes: optionalTrimmedText(1000, 'Catatan admin'),

  // Akun & Password
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Username minimal 3 karakter')
    .max(30, 'Username maksimal 30 karakter')
    .regex(
      /^[a-z0-9._-]+$/,
      'Username hanya boleh huruf kecil, angka, titik (.), garis bawah (_), atau strip (-)'
    ),
  email: z.preprocess(
    emptyToNull,
    z.string().email('Format email tidak valid').nullable().optional()
  ),
  password: z.preprocess(
    (v) => (typeof v === 'string' && v.length === 0 ? null : v),
    newPasswordSchema.nullable().optional()
  ),
  must_change_password: z.boolean().default(false),
  is_active: z.boolean(),
});

export type UpdateParentInput = z.input<typeof updateParentSchema>;
