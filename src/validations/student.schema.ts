import { z } from 'zod';
import {
  BLOOD_TYPE_VALUES,
  CITIZENSHIP_VALUES,
  GENDER_VALUES,
  LIVING_WITH_VALUES,
  RELIGION_VALUES,
  STUDENT_STATUS_VALUES,
  TRANSPORTATION_VALUES,
  parseStrictYMD,
} from '@/constants/student';

const uuid = z.guid('Referensi data tidak valid.');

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

const optionalIntRange = (min: number, max: number, label: string) =>
  z.preprocess((v) => {
    if (v === '' || v === null || v === undefined) return null;
    if (typeof v === 'string') {
      const trimmed = v.trim();
      if (!trimmed) return null;
      return Number(trimmed);
    }
    return v;
  }, z.number({ message: `${label} harus berupa angka` }).int(`${label} harus bilangan bulat`).min(min, `${label} minimal ${min}`).max(max, `${label} maksimal ${max}`).nullable().optional());

const optionalNumRange = (min: number, max: number, label: string) =>
  z.preprocess((v) => {
    if (v === '' || v === null || v === undefined) return null;
    if (typeof v === 'string') {
      const trimmed = v.trim().replace(',', '.');
      if (!trimmed) return null;
      return Number(trimmed);
    }
    return v;
  }, z.number({ message: `${label} harus berupa angka` }).min(min, `${label} minimal ${min}`).max(max, `${label} maksimal ${max}`).nullable().optional());

export const createStudentSchema = z.object({
  name: z.string().trim().min(3, 'Nama lengkap minimal 3 karakter').max(120, 'Nama lengkap maksimal 120 karakter'),
  nis: z.string().trim().min(4, 'NIS minimal 4 karakter').max(30, 'NIS maksimal 30 karakter'),
  nisn: z.preprocess(
    emptyToNull,
    z.string().regex(/^\d{10}$/, 'NISN wajib 10 digit angka').nullable().optional()
  ),
  gender: z.enum(GENDER_VALUES, { message: 'Jenis kelamin wajib dipilih' }),
  birth_place: z.string().trim().min(2, 'Tempat lahir wajib diisi').max(100, 'Tempat lahir maksimal 100 karakter'),
  birth_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal lahir YYYY-MM-DD')
    .refine((v) => parseStrictYMD(v) !== null, 'Tanggal lahir tidak valid')
    .refine((v) => v <= todayYMD(), 'Tanggal lahir tidak boleh di masa depan'),
  address: optionalTrimmedText(500, 'Alamat'),
  classroom_id: uuid.nullable().optional(),
});

export const updateStudentPasswordSchema = z.object({
  id: uuid,
  password: newPasswordSchema,
});

export type UpdateStudentPasswordInput = z.infer<typeof updateStudentPasswordSchema>;

export const updateStudentSchema = z.object({
  id: uuid,

  // Identitas & Pribadi
  name: z.string().trim().min(3, 'Nama lengkap minimal 3 karakter').max(120, 'Nama lengkap maksimal 120 karakter'),
  nickname: optionalTrimmedText(50, 'Nama panggilan'),
  gender: z.enum(GENDER_VALUES, { message: 'Jenis kelamin wajib dipilih' }),
  nik: z.preprocess(
    emptyToNull,
    z.string().regex(/^\d{16}$/, 'NIK wajib 16 digit angka').nullable().optional()
  ),
  kk_number: z.preprocess(
    emptyToNull,
    z.string().regex(/^\d{16}$/, 'Nomor KK wajib 16 digit angka').nullable().optional()
  ),
  birth_certificate_number: optionalTrimmedText(60, 'Nomor akta lahir'),
  birth_place: z.string().trim().min(2, 'Tempat lahir wajib diisi').max(100, 'Tempat lahir maksimal 100 karakter'),
  birth_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal lahir YYYY-MM-DD')
    .refine((v) => parseStrictYMD(v) !== null, 'Tanggal lahir tidak valid')
    .refine((v) => v <= todayYMD(), 'Tanggal lahir tidak boleh di masa depan'),
  religion: z.preprocess(emptyToNull, z.enum(RELIGION_VALUES).nullable().optional()),
  citizenship: z.preprocess(emptyToNull, z.enum(CITIZENSHIP_VALUES).nullable().optional()),
  child_number: optionalIntRange(1, 20, 'Anak ke-'),
  total_siblings: optionalIntRange(0, 20, 'Jumlah saudara kandung'),
  living_with: z.preprocess(emptyToNull, z.enum(LIVING_WITH_VALUES).nullable().optional()),
  transportation: z.preprocess(emptyToNull, z.enum(TRANSPORTATION_VALUES).nullable().optional()),
  kk_address: optionalTrimmedText(500, 'Alamat KK'),
  domicile_address: optionalTrimmedText(500, 'Alamat domisili'),

  // Akademik & Kesiswaan
  nis: z.string().trim().min(4, 'NIS minimal 4 karakter').max(30, 'NIS maksimal 30 karakter'),
  nisn: z.preprocess(
    emptyToNull,
    z.string().regex(/^\d{10}$/, 'NISN wajib 10 digit angka').nullable().optional()
  ),
  status: z.enum(STUDENT_STATUS_VALUES, { message: 'Status murid tidak valid' }),
  classroom_id: uuid.nullable().optional(),
  enrollment_date: optionalPastDateSchema('Tanggal masuk'),
  previous_school: optionalTrimmedText(120, 'Asal sekolah'),
  has_kip: z.boolean().default(false),
  kip_number: optionalTrimmedText(40, 'Nomor KIP/PIP'),

  // Kesehatan & Minat
  blood_type: z.preprocess(emptyToNull, z.enum(BLOOD_TYPE_VALUES).nullable().optional()),
  height_cm: optionalIntRange(50, 220, 'Tinggi badan'),
  weight_kg: optionalNumRange(5, 150, 'Berat badan'),
  medical_history: optionalTrimmedText(500, 'Riwayat kesehatan'),
  special_needs: optionalTrimmedText(200, 'Kebutuhan khusus'),
  hobby: optionalTrimmedText(200, 'Hobi / minat'),
  special_notes: optionalTrimmedText(1000, 'Catatan khusus'),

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
  password: z.preprocess(
    (v) => (typeof v === 'string' && v.length === 0 ? null : v),
    newPasswordSchema.nullable().optional()
  ),
  must_change_password: z.boolean().default(false),
});

export type CreateStudentInput = z.input<typeof createStudentSchema>;
export type UpdateStudentInput = z.input<typeof updateStudentSchema>;
