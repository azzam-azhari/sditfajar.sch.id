import { z } from 'zod';
import {
  BLOOD_TYPE_VALUES,
  GENDER_VALUES,
  MARITAL_STATUS_VALUES,
  RELIGION_VALUES,
  TEACHER_EDUCATION_VALUES,
  parseStrictYMD,
} from '@/constants/teacher';
import { TRANSPORTATION_VALUES } from '@/constants/student';
import { MONTHLY_INCOME_VALUES, PARENT_EDUCATION_VALUES } from '@/constants/parent';

/**
 * Skema validasi self-service halaman Profil (/dashboard/profil) untuk seluruh 5 role.
 * Kolom administratif/SK/keamanan sistem sengaja tidak disertakan di skema ini
 * agar tidak dapat diubah sendiri oleh pengguna meskipun request dimodifikasi.
 */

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
  z.preprocess(
    (v) => {
      if (v === '' || v === null || v === undefined) return null;
      if (typeof v === 'string') {
        const trimmed = v.trim();
        if (!trimmed) return null;
        return Number(trimmed);
      }
      return v;
    },
    z
      .number({ message: `${label} harus berupa angka` })
      .int(`${label} harus bilangan bulat`)
      .min(min, `${label} minimal ${min}`)
      .max(max, `${label} maksimal ${max}`)
      .nullable()
      .optional()
  );

const optionalNumRange = (min: number, max: number, label: string) =>
  z.preprocess(
    (v) => {
      if (v === '' || v === null || v === undefined) return null;
      if (typeof v === 'string') {
        const trimmed = v.trim().replace(',', '.');
        if (!trimmed) return null;
        return Number(trimmed);
      }
      return v;
    },
    z
      .number({ message: `${label} harus berupa angka` })
      .min(min, `${label} minimal ${min}`)
      .max(max, `${label} maksimal ${max}`)
      .nullable()
      .optional()
  );

export const updateAdminProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, 'Nama lengkap minimal 3 karakter')
    .max(120, 'Nama lengkap maksimal 120 karakter'),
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
  email: z.string().trim().toLowerCase().email('Format email tidak valid'),
  phone: z.preprocess(
    emptyToNull,
    z
      .string()
      .min(9, 'Nomor WhatsApp/HP minimal 9 karakter')
      .max(25, 'Nomor WhatsApp/HP terlalu panjang')
      .nullable()
      .optional()
  ),
});

export type UpdateAdminProfileInput = z.input<typeof updateAdminProfileSchema>;

export const updateTeacherProfileSchema = z.object({
  title_prefix: optionalTrimmedText(30, 'Gelar depan'),
  title_suffix: optionalTrimmedText(30, 'Gelar belakang'),
  gender: z.preprocess(emptyToNull, z.enum(GENDER_VALUES).nullable().optional()),
  phone: z.preprocess(
    emptyToNull,
    z
      .string()
      .min(9, 'Nomor WhatsApp/HP minimal 9 karakter')
      .max(25, 'Nomor WhatsApp/HP terlalu panjang')
      .nullable()
      .optional()
  ),
  bio: optionalTrimmedText(1000, 'Bio / keterangan'),
  nik: z.preprocess(
    emptyToNull,
    z.string().regex(/^\d{16}$/, 'NIK wajib 16 digit angka').nullable().optional()
  ),
  birth_place: optionalTrimmedText(100, 'Tempat lahir'),
  birth_date: optionalPastDateSchema('Tanggal lahir'),
  religion: z.preprocess(emptyToNull, z.enum(RELIGION_VALUES).nullable().optional()),
  marital_status: z.preprocess(emptyToNull, z.enum(MARITAL_STATUS_VALUES).nullable().optional()),
  blood_type: z.preprocess(emptyToNull, z.enum(BLOOD_TYPE_VALUES).nullable().optional()),
  ktp_address: optionalTrimmedText(500, 'Alamat KTP'),
  domicile_address: optionalTrimmedText(500, 'Alamat domisili'),
  emergency_contact_name: optionalTrimmedText(100, 'Nama kontak darurat'),
  emergency_contact_relation: optionalTrimmedText(50, 'Hubungan kontak darurat'),
  emergency_contact_phone: z.preprocess(
    emptyToNull,
    z
      .string()
      .min(9, 'Nomor HP kontak darurat minimal 9 karakter')
      .max(25, 'Nomor HP kontak darurat terlalu panjang')
      .nullable()
      .optional()
  ),
  last_education: z.preprocess(emptyToNull, z.enum(TEACHER_EDUCATION_VALUES).nullable().optional()),
  education_major: optionalTrimmedText(100, 'Jurusan / prodi'),
  university: optionalTrimmedText(120, 'Perguruan tinggi'),
  specialization: optionalTrimmedText(120, 'Bidang keahlian'),
});

export type UpdateTeacherProfileInput = z.input<typeof updateTeacherProfileSchema>;

export const updateParentProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, 'Nama lengkap minimal 3 karakter')
    .max(120, 'Nama lengkap maksimal 120 karakter'),
  gender: z.preprocess(emptyToNull, z.enum(GENDER_VALUES).nullable().optional()),
  nik: z.preprocess(
    emptyToNull,
    z.string().regex(/^\d{16}$/, 'NIK wajib 16 digit angka').nullable().optional()
  ),
  birth_place: optionalTrimmedText(100, 'Tempat lahir'),
  birth_date: optionalPastDateSchema('Tanggal lahir'),
  religion: z.preprocess(emptyToNull, z.enum(RELIGION_VALUES).nullable().optional()),
  last_education: z.preprocess(emptyToNull, z.enum(PARENT_EDUCATION_VALUES).nullable().optional()),
  phone: z
    .string()
    .trim()
    .min(9, 'Nomor WhatsApp/HP minimal 9 karakter')
    .max(20, 'Nomor WhatsApp/HP terlalu panjang'),
  alternate_phone: z.preprocess(
    emptyToNull,
    z
      .string()
      .min(9, 'Nomor HP alternatif minimal 9 karakter')
      .max(20, 'Nomor HP alternatif terlalu panjang')
      .nullable()
      .optional()
  ),
  email: z.preprocess(
    emptyToNull,
    z.string().toLowerCase().email('Format email tidak valid').nullable().optional()
  ),
  ktp_address: optionalTrimmedText(500, 'Alamat KTP'),
  domicile_address: optionalTrimmedText(500, 'Alamat domisili'),
  occupation: optionalTrimmedText(100, 'Pekerjaan'),
  workplace: optionalTrimmedText(120, 'Instansi / tempat kerja'),
  monthly_income: z.preprocess(emptyToNull, z.enum(MONTHLY_INCOME_VALUES).nullable().optional()),
});

export type UpdateParentProfileInput = z.input<typeof updateParentProfileSchema>;

export const updateStudentProfileSchema = z.object({
  nickname: optionalTrimmedText(50, 'Nama panggilan'),
  hobby: optionalTrimmedText(200, 'Hobi / minat'),
  transportation: z.preprocess(emptyToNull, z.enum(TRANSPORTATION_VALUES).nullable().optional()),
  height_cm: optionalIntRange(50, 220, 'Tinggi badan'),
  weight_kg: optionalNumRange(5, 150, 'Berat badan'),
});

export type UpdateStudentProfileInput = z.input<typeof updateStudentProfileSchema>;
