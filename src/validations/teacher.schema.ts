import { z } from 'zod';
import {
  BLOOD_TYPE_VALUES,
  GENDER_VALUES,
  MARITAL_STATUS_VALUES,
  RELIGION_VALUES,
  TEACHER_EDUCATION_VALUES,
  TEACHER_EMPLOYMENT_VALUES,
  TEACHER_STATUS_VALUES,
  parseStrictYMD,
} from '@/constants/teacher';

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

const optionalTrimmedText = (max: number, label: string) =>
  z.preprocess(
    emptyToNull,
    z.string().max(max, `${label} maksimal ${max} karakter`).nullable().optional()
  );

export const updateTeacherPasswordSchema = z.object({
  id: z.string().uuid('Guru tidak valid'),
  password: newPasswordSchema,
});

export type UpdateTeacherPasswordInput = z.infer<typeof updateTeacherPasswordSchema>;

export const updateTeacherSchema = z.object({
  id: z.string().uuid('Guru tidak valid'),
  // Akun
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
  email: z.string().trim().email('Format email tidak valid'),
  // Kosong = password tidak diubah.
  password: z.preprocess(
    (v) => (typeof v === 'string' && v.length === 0 ? null : v),
    newPasswordSchema.nullable().optional()
  ),
  must_change_password: z.boolean(),

  // Nama & gelar
  first_name: z
    .string()
    .trim()
    .min(2, 'Nama depan minimal 2 karakter')
    .max(100, 'Nama depan maksimal 100 karakter'),
  last_name: z
    .string()
    .trim()
    .max(100, 'Nama belakang maksimal 100 karakter')
    .optional()
    .nullable()
    .transform((v) => v ?? ''),
  title_prefix: optionalTrimmedText(30, 'Gelar depan'),
  title_suffix: optionalTrimmedText(30, 'Gelar belakang'),

  // Data pribadi
  gender: z.preprocess(emptyToNull, z.enum(GENDER_VALUES).nullable().optional()),
  nik: z.preprocess(
    emptyToNull,
    z.string().regex(/^\d{16}$/, 'NIK wajib 16 digit angka').nullable().optional()
  ),
  birth_place: optionalTrimmedText(100, 'Tempat lahir'),
  birth_date: optionalPastDateSchema('Tanggal lahir'),
  religion: z.preprocess(emptyToNull, z.enum(RELIGION_VALUES).nullable().optional()),
  marital_status: z.preprocess(emptyToNull, z.enum(MARITAL_STATUS_VALUES).nullable().optional()),
  blood_type: z.preprocess(emptyToNull, z.enum(BLOOD_TYPE_VALUES).nullable().optional()),
  phone: z.preprocess(
    emptyToNull,
    z.string().min(9, 'Nomor WhatsApp/HP minimal 9 karakter').max(25, 'Nomor WhatsApp/HP terlalu panjang').nullable().optional()
  ),
  ktp_address: optionalTrimmedText(500, 'Alamat KTP'),
  domicile_address: optionalTrimmedText(500, 'Alamat domisili'),
  emergency_contact_name: optionalTrimmedText(100, 'Nama kontak darurat'),
  emergency_contact_relation: optionalTrimmedText(50, 'Hubungan kontak darurat'),
  emergency_contact_phone: z.preprocess(
    emptyToNull,
    z.string().min(9, 'Nomor HP kontak darurat minimal 9 karakter').max(25, 'Nomor HP kontak darurat terlalu panjang').nullable().optional()
  ),
  bio: optionalTrimmedText(1000, 'Bio / keterangan'),

  // Kepegawaian
  nuptk: z.string().trim().regex(/^\d{16}$/, 'NUPTK wajib 16 digit angka'),
  status: z.enum(TEACHER_STATUS_VALUES, { message: 'Status guru tidak valid' }),
  employment_type: z.preprocess(emptyToNull, z.enum(TEACHER_EMPLOYMENT_VALUES).nullable().optional()),
  niy: optionalTrimmedText(30, 'NIY / NIGY'),
  join_date: optionalPastDateSchema('Tanggal mulai tugas'),
  last_education: z.preprocess(emptyToNull, z.enum(TEACHER_EDUCATION_VALUES).nullable().optional()),
  education_major: optionalTrimmedText(100, 'Jurusan / prodi'),
  university: optionalTrimmedText(120, 'Perguruan tinggi'),
  specialization: optionalTrimmedText(120, 'Bidang keahlian'),
  is_certified: z.boolean().default(false),
  nrg: optionalTrimmedText(30, 'NRG'),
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
