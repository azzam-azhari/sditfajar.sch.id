import { z } from 'zod';
import {
  BLOOD_TYPE_VALUES,
  GENDER_VALUES,
  MARITAL_STATUS_VALUES,
  RELIGION_VALUES,
  TEACHER_EDUCATION_VALUES,
  TEACHER_EMPLOYMENT_VALUES,
  TEACHER_STATUS_VALUES,
  composeTeacherFullName,
  parseStrictYMD,
  splitFullName,
} from '@/constants/teacher';
import {
  CITIZENSHIP_VALUES,
  LIVING_WITH_VALUES,
  STUDENT_STATUS_VALUES,
  TRANSPORTATION_VALUES,
} from '@/constants/student';
import {
  MONTHLY_INCOME_VALUES,
  PARENT_EDUCATION_VALUES,
  PARENT_RELATIONSHIPS,
} from '@/constants/parent';

/**
 * Skema validasi import massal (Excel .xlsx & CSV) v2.0 untuk Murid, Guru, dan Wali Murid.
 * Memuat seluruh kolom biodata lengkap (tabel utama + *_personal_data) serta tetap
 * kompatibel mundur (backward-compatible) dengan berkas CSV versi 1.0.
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

const requiredPastDateSchema = (label: string) =>
  z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, `Format ${label} YYYY-MM-DD`)
    .refine((v) => parseStrictYMD(v) !== null, `${label} tidak valid`)
    .refine((v) => v <= todayYMD(), `${label} tidak boleh di masa depan`);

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

const optionalNikSchema = z.preprocess(
  emptyToNull,
  z.string().regex(/^\d{16}$/, 'NIK wajib 16 digit angka').nullable().optional()
);

const optionalUsernameSchema = z.preprocess(
  (v) => {
    if (typeof v !== 'string') return v;
    const trimmed = v.trim().toLowerCase();
    return trimmed.length === 0 ? null : trimmed;
  },
  z
    .string()
    .min(3, 'Username minimal 3 karakter')
    .max(30, 'Username maksimal 30 karakter')
    .regex(
      /^[a-z0-9._-]+$/,
      'Username hanya boleh huruf kecil, angka, titik (.), garis bawah (_), atau strip (-)'
    )
    .nullable()
    .optional()
);

const TRUE_TOKENS = new Set(['ya', 'y', 'yes', 'true', '1']);
const FALSE_TOKENS = new Set(['tidak', 't', 'no', 'false', '0']);

const optionalBooleanFlag = (defaultValue: boolean, label: string) =>
  z.preprocess((v) => {
    if (v === undefined || v === null) return defaultValue;
    if (typeof v === 'boolean') return v;
    if (typeof v === 'number') {
      if (v === 1) return true;
      if (v === 0) return false;
      return v;
    }
    if (typeof v === 'string') {
      const token = v.trim().toLowerCase();
      if (!token) return defaultValue;
      if (TRUE_TOKENS.has(token)) return true;
      if (FALSE_TOKENS.has(token)) return false;
      return v;
    }
    return v;
  }, z.boolean({ message: `${label} harus diisi ya atau tidak` }));

const optionalEnum = <T extends readonly [string, ...string[]]>(
  values: T,
  label: string
) =>
  z.preprocess(
    emptyToNull,
    z
      .enum(values, {
        message: `${label} harus salah satu dari: ${values.join(', ')}`,
      })
      .nullable()
      .optional()
  );

export const studentCsvRowSchema = z
  .object({
    // Wajib
    nis: z
      .string()
      .trim()
      .min(4, 'NIS minimal 4 digit angka')
      .max(30, 'NIS maksimal 30 digit')
      .regex(/^\d+$/, 'NIS harus berupa angka'),
    name: z
      .string()
      .trim()
      .min(3, 'Nama siswa minimal 3 karakter')
      .max(120, 'Nama siswa maksimal 120 karakter'),
    gender: z.enum(GENDER_VALUES, { message: 'Jenis kelamin harus L atau P' }),
    birth_place: z
      .string()
      .trim()
      .min(2, 'Tempat lahir wajib diisi')
      .max(100, 'Tempat lahir maksimal 100 karakter'),
    birth_date: requiredPastDateSchema('tanggal lahir'),

    // Opsional - Akun & Identitas
    nisn: z.preprocess(
      emptyToNull,
      z.string().regex(/^\d{10}$/, 'NISN wajib 10 digit angka').nullable().optional()
    ),
    nickname: optionalTrimmedText(50, 'Nama panggilan'),
    username: optionalUsernameSchema,
    nik: optionalNikSchema,
    kk_number: z.preprocess(
      emptyToNull,
      z.string().regex(/^\d{16}$/, 'Nomor KK wajib 16 digit angka').nullable().optional()
    ),
    birth_certificate_number: optionalTrimmedText(60, 'Nomor akta lahir'),
    religion: optionalEnum(RELIGION_VALUES, 'Agama'),
    citizenship: optionalEnum(CITIZENSHIP_VALUES, 'Kewarganegaraan'),
    child_number: optionalIntRange(1, 20, 'Anak ke-'),
    total_siblings: optionalIntRange(0, 20, 'Jumlah saudara kandung'),
    living_with: optionalEnum(LIVING_WITH_VALUES, 'Jenis tinggal'),
    transportation: optionalEnum(TRANSPORTATION_VALUES, 'Moda transportasi'),
    kk_address: optionalTrimmedText(500, 'Alamat KK'),
    domicile_address: optionalTrimmedText(500, 'Alamat domisili'),
    address: optionalTrimmedText(500, 'Alamat'), // fallback v1.0

    // Opsional - Akademik & Kesiswaan
    classroom_name: optionalTrimmedText(100, 'Nama rombel'),
    status: z.preprocess(
      (v) => (typeof v === 'string' && v.trim() === '' ? 'aktif' : v ?? 'aktif'),
      z.enum(STUDENT_STATUS_VALUES, {
        message: `Status murid harus salah satu dari: ${STUDENT_STATUS_VALUES.join(', ')}`,
      })
    ),
    enrollment_date: optionalPastDateSchema('Tanggal masuk'),
    previous_school: optionalTrimmedText(120, 'Sekolah asal'),
    has_kip: optionalBooleanFlag(false, 'Status KIP/PIP'),
    kip_number: optionalTrimmedText(40, 'Nomor KIP/PIP'),

    // Opsional - Kesehatan & Minat
    blood_type: optionalEnum(BLOOD_TYPE_VALUES, 'Golongan darah'),
    height_cm: optionalIntRange(50, 220, 'Tinggi badan'),
    weight_kg: optionalNumRange(5, 150, 'Berat badan'),
    medical_history: optionalTrimmedText(500, 'Riwayat kesehatan'),
    special_needs: optionalTrimmedText(200, 'Kebutuhan khusus'),
    hobby: optionalTrimmedText(200, 'Hobi / minat'),
    special_notes: optionalTrimmedText(1000, 'Catatan khusus'),
  })
  .transform((row) => {
    const domicile = row.domicile_address ?? row.address ?? null;
    return {
      ...row,
      domicile_address: domicile,
      address: domicile ?? row.kk_address ?? '',
      kip_number: row.has_kip ? row.kip_number ?? null : null,
      classroom_name: row.classroom_name ?? '',
    };
  });

export const teacherCsvRowSchema = z
  .object({
    // Wajib (first_name ATAU legacy name diperiksa di superRefine)
    nuptk: z.string().trim().regex(/^\d{16}$/, 'NUPTK wajib 16 digit angka'),
    first_name: optionalTrimmedText(100, 'Nama depan'),
    last_name: optionalTrimmedText(100, 'Nama belakang'),
    name: optionalTrimmedText(150, 'Nama lengkap'), // fallback v1.0
    title_prefix: optionalTrimmedText(30, 'Gelar depan'),
    title_suffix: optionalTrimmedText(30, 'Gelar belakang'),
    email: z.string().trim().toLowerCase().email('Format email tidak valid'),
    username: optionalUsernameSchema,
    phone: z
      .string()
      .trim()
      .min(9, 'Nomor WhatsApp/HP minimal 9 karakter')
      .max(25, 'Nomor WhatsApp/HP terlalu panjang'),

    // Opsional - Data Pribadi
    gender: optionalEnum(GENDER_VALUES, 'Jenis kelamin'),
    nik: optionalNikSchema,
    birth_place: optionalTrimmedText(100, 'Tempat lahir'),
    birth_date: optionalPastDateSchema('Tanggal lahir'),
    religion: optionalEnum(RELIGION_VALUES, 'Agama'),
    marital_status: optionalEnum(MARITAL_STATUS_VALUES, 'Status pernikahan'),
    blood_type: optionalEnum(BLOOD_TYPE_VALUES, 'Golongan darah'),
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

    // Opsional - Kepegawaian & Pendidikan
    status: z.preprocess(
      (v) => (typeof v === 'string' && v.trim() === '' ? 'aktif' : v ?? 'aktif'),
      z.enum(TEACHER_STATUS_VALUES, {
        message: `Status guru harus salah satu dari: ${TEACHER_STATUS_VALUES.join(', ')}`,
      })
    ),
    employment_type: optionalEnum(TEACHER_EMPLOYMENT_VALUES, 'Jenis kepegawaian'),
    niy: optionalTrimmedText(30, 'NIY / NIGY'),
    join_date: optionalPastDateSchema('Tanggal mulai tugas'),
    last_education: optionalEnum(TEACHER_EDUCATION_VALUES, 'Pendidikan terakhir'),
    education_major: optionalTrimmedText(100, 'Jurusan / prodi'),
    university: optionalTrimmedText(120, 'Perguruan tinggi'),
    specialization: optionalTrimmedText(120, 'Bidang keahlian'),
    is_certified: optionalBooleanFlag(false, 'Status sertifikasi'),
    nrg: optionalTrimmedText(30, 'NRG'),
    bio: optionalTrimmedText(1000, 'Bio / keterangan'),
  })
  .superRefine((row, ctx) => {
    const hasFirst = Boolean(row.first_name && row.first_name.length >= 2);
    const hasLegacyName = Boolean(row.name && row.name.length >= 3);
    if (!hasFirst && !hasLegacyName) {
      if (row.first_name && row.first_name.length < 2) {
        ctx.addIssue({
          code: 'custom',
          path: ['first_name'],
          message: 'Nama depan guru minimal 2 karakter',
        });
      } else {
        ctx.addIssue({
          code: 'custom',
          path: ['first_name'],
          message: 'Nama depan (first_name) atau nama lengkap (name) wajib diisi',
        });
      }
    }
  })
  .transform((row) => {
    const usingFirstName = Boolean(row.first_name && row.first_name.length >= 2);
    const fallbackParts = splitFullName(row.name ?? '');
    const firstName = usingFirstName ? row.first_name! : fallbackParts.firstName;
    const lastName = usingFirstName ? (row.last_name ?? '') : fallbackParts.lastName;
    const fullName = usingFirstName
      ? composeTeacherFullName({
          firstName,
          lastName,
          titlePrefix: row.title_prefix,
          titleSuffix: row.title_suffix,
        })
      : (row.name ?? firstName);

    return {
      ...row,
      first_name: firstName,
      last_name: lastName,
      name: fullName,
      nrg: row.is_certified ? row.nrg ?? null : null,
    };
  });

/**
 * Wali murid v2.0. Tanpa student_nis = akun wali saja (anak ditautkan manual di dashboard);
 * dengan student_nis, relationship wajib dan anak langsung ditautkan.
 */
export const parentCsvRowSchema = z
  .object({
    // Wajib
    parent_name: z
      .string()
      .trim()
      .min(3, 'Nama orang tua minimal 3 karakter')
      .max(120, 'Nama orang tua maksimal 120 karakter'),
    phone: z
      .string()
      .trim()
      .min(9, 'Nomor WhatsApp minimal 9 karakter')
      .max(20, 'Nomor WhatsApp terlalu panjang'),

    // Opsional - Akun & Data Pribadi
    username: optionalUsernameSchema,
    email: z.preprocess(
      emptyToNull,
      z.string().toLowerCase().email('Format email tidak valid').nullable().optional()
    ),
    gender: optionalEnum(GENDER_VALUES, 'Jenis kelamin'),
    nik: optionalNikSchema,
    birth_place: optionalTrimmedText(100, 'Tempat lahir'),
    birth_date: optionalPastDateSchema('Tanggal lahir'),
    religion: optionalEnum(RELIGION_VALUES, 'Agama'),
    last_education: optionalEnum(PARENT_EDUCATION_VALUES, 'Pendidikan terakhir'),
    alternate_phone: z.preprocess(
      emptyToNull,
      z
        .string()
        .min(9, 'Nomor HP alternatif minimal 9 karakter')
        .max(20, 'Nomor HP alternatif terlalu panjang')
        .nullable()
        .optional()
    ),
    ktp_address: optionalTrimmedText(500, 'Alamat KTP'),
    domicile_address: optionalTrimmedText(500, 'Alamat domisili'),
    address: optionalTrimmedText(500, 'Alamat'), // fallback v1.0

    // Opsional - Pekerjaan & Ekonomi
    occupation: optionalTrimmedText(100, 'Pekerjaan'),
    workplace: optionalTrimmedText(120, 'Instansi / tempat kerja'),
    monthly_income: optionalEnum(MONTHLY_INCOME_VALUES, 'Penghasilan bulanan'),
    notes: optionalTrimmedText(1000, 'Catatan admin'),

    // Opsional - Tautan Anak
    student_nis: optionalTrimmedText(30, 'NIS siswa'),
    relationship: optionalEnum(PARENT_RELATIONSHIPS, 'Hubungan dengan siswa'),
    is_primary: optionalBooleanFlag(true, 'Status Wali Utama'),
  })
  .superRefine((row, ctx) => {
    const linking = Boolean(row.student_nis?.trim());
    if (linking && row.student_nis!.trim().length < 4) {
      ctx.addIssue({
        code: 'custom',
        path: ['student_nis'],
        message: 'NIS siswa terkait minimal 4 karakter',
      });
    }
    if (linking && !row.relationship) {
      ctx.addIssue({
        code: 'custom',
        path: ['relationship'],
        message: 'Hubungan wajib diisi bila NIS siswa diisi',
      });
    }
  })
  .transform((row) => {
    const domicile = row.domicile_address ?? row.address ?? null;
    return {
      ...row,
      domicile_address: domicile,
      address: domicile ?? row.ktp_address ?? null,
    };
  });

export type StudentCsvRow = z.infer<typeof studentCsvRowSchema>;
export type TeacherCsvRow = z.infer<typeof teacherCsvRowSchema>;
export type ParentCsvRow = z.infer<typeof parentCsvRowSchema>;
