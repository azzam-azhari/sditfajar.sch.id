import { z } from 'zod';

export const EXTRACURRICULAR_CATEGORIES = [
  'Wajib',
  'Olahraga Sunnah',
  'Olahraga Prestasi',
  'Sains & Teknologi',
  'Seni Islami',
  'Kesehatan & Sosial',
  'Bahasa Asing',
  'Keagamaan',
  'Keterampilan',
  'Lainnya',
] as const;

export type ExtracurricularCategory = (typeof EXTRACURRICULAR_CATEGORIES)[number];

export const EXTRACURRICULAR_ICON_KEYS = [
  'compass',
  'target',
  'cpu',
  'trophy',
  'pen-tool',
  'heart-pulse',
  'languages',
  'book-open',
  'music',
  'palette',
  'sparkles',
  'dumbbell',
  'tent',
  'shield',
] as const;

export type ExtracurricularIconKey = (typeof EXTRACURRICULAR_ICON_KEYS)[number];

export const EXTRACURRICULAR_ICON_LABELS: Record<ExtracurricularIconKey, string> = {
  compass: 'Kompas (Pramuka)',
  target: 'Target (Panahan)',
  cpu: 'Chip / Robotik',
  trophy: 'Piala / Olahraga',
  'pen-tool': 'Pena / Kaligrafi',
  'heart-pulse': 'Kesehatan / UKS',
  languages: 'Bahasa Asing',
  'book-open': 'Buku / Literasi',
  music: 'Nasyid / Seni Suara',
  palette: 'Seni & Lukis',
  sparkles: 'Bintang / Umum',
  dumbbell: 'Kebugaran / Bela Diri',
  tent: 'Perkemahan',
  shield: 'Kepemimpinan',
};

export const EXTRACURRICULAR_ATTENDANCE_STATUSES = [
  'present',
  'excused',
  'sick',
  'absent',
] as const;

export type ExtracurricularAttendanceStatus =
  (typeof EXTRACURRICULAR_ATTENDANCE_STATUSES)[number];

export const EXTRACURRICULAR_ATTENDANCE_LABELS: Record<
  ExtracurricularAttendanceStatus,
  string
> = {
  present: 'Hadir',
  excused: 'Izin',
  sick: 'Sakit',
  absent: 'Alpa',
};

const optionalNullableText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .nullable()
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null));

export const extracurricularSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Nama ekstrakurikuler minimal 2 karakter.')
    .max(120, 'Nama ekstrakurikuler maksimal 120 karakter.'),
  category: z.enum(EXTRACURRICULAR_CATEGORIES, { message: 'Kategori tidak valid.' }),
  icon_key: z.enum(EXTRACURRICULAR_ICON_KEYS, { message: 'Ikon tidak valid.' }),
  schedule_text: z
    .string()
    .trim()
    .min(2, 'Jadwal kegiatan minimal 2 karakter.')
    .max(120, 'Jadwal kegiatan maksimal 120 karakter.'),
  target_grades: z
    .string()
    .trim()
    .min(2, 'Sasaran kelas minimal 2 karakter.')
    .max(80, 'Sasaran kelas maksimal 80 karakter.'),
  description: z
    .string()
    .trim()
    .min(10, 'Deskripsi minimal 10 karakter.')
    .max(1000, 'Deskripsi maksimal 1000 karakter.'),
  coach_teacher_id: z
    .guid('Guru pembina tidak valid.')
    .nullable()
    .optional()
    .transform((value) => value ?? null),
  coach_name: optionalNullableText(120, 'Nama pembina maksimal 120 karakter.'),
  facility_id: z
    .guid('Lokasi sarana prasarana tidak valid.')
    .nullable()
    .optional()
    .transform((value) => value ?? null),
  location: optionalNullableText(150, 'Lokasi maksimal 150 karakter.'),
  quota: z
    .number({ message: 'Kuota harus berupa angka.' })
    .int('Kuota harus berupa bilangan bulat.')
    .min(1, 'Kuota minimal 1.')
    .max(500, 'Kuota maksimal 500.')
    .nullable()
    .optional()
    .transform((value) => value ?? null),
  sort_order: z
    .number({ message: 'Urutan tampil harus berupa angka.' })
    .int('Urutan tampil harus berupa bilangan bulat.')
    .min(0, 'Urutan minimal 0.')
    .max(9999, 'Urutan maksimal 9999.')
    .optional()
    .default(0),
  is_active: z.boolean().default(true),
  show_on_public: z.boolean().default(true),
  cover_alt: optionalNullableText(200, 'Teks alternatif foto maksimal 200 karakter.'),
  cover_position: optionalNullableText(40, 'Posisi fokus foto maksimal 40 karakter.'),
});

export type ExtracurricularInput = z.input<typeof extracurricularSchema>;
export type ExtracurricularParsed = z.output<typeof extracurricularSchema>;

export const addExtracurricularMembersSchema = z.object({
  extracurricular_id: z.guid('ID ekstrakurikuler tidak valid.'),
  academic_year_id: z.guid('ID tahun ajaran tidak valid.').optional(),
  student_ids: z
    .array(z.guid('ID murid tidak valid.'))
    .min(1, 'Pilih minimal satu murid.')
    .max(200, 'Maksimal 200 murid sekaligus.'),
});

export type AddExtracurricularMembersInput = z.input<typeof addExtracurricularMembersSchema>;

export const saveExtracurricularAttendanceSchema = z.object({
  extracurricular_id: z.guid('ID ekstrakurikuler tidak valid.'),
  academic_year_id: z.guid('ID tahun ajaran tidak valid.').optional(),
  attendance_date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD.'),
  records: z
    .array(
      z.object({
        student_id: z.guid('ID murid tidak valid.'),
        status: z.enum(EXTRACURRICULAR_ATTENDANCE_STATUSES, {
          message: 'Status kehadiran tidak valid.',
        }),
        notes: optionalNullableText(300, 'Catatan maksimal 300 karakter.'),
      })
    )
    .min(1, 'Tidak ada data kehadiran untuk disimpan.')
    .max(500, 'Terlalu banyak baris kehadiran sekaligus.'),
});

export type SaveExtracurricularAttendanceInput = z.input<
  typeof saveExtracurricularAttendanceSchema
>;
