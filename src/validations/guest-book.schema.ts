import { z } from 'zod';

export const GUEST_CATEGORIES = [
  'orang_tua',
  'dinas',
  'yayasan',
  'vendor',
  'masyarakat',
] as const;
export type GuestCategory = (typeof GUEST_CATEGORIES)[number];

export const GUEST_CATEGORY_LABELS: Record<GuestCategory, string> = {
  orang_tua: 'Orang Tua / Wali',
  dinas: 'Dinas / Pemerintah',
  yayasan: 'Yayasan / Mitra',
  vendor: 'Vendor / Kurir',
  masyarakat: 'Tamu Umum',
};

export const GUEST_IDENTITY_TYPES = [
  'ktp',
  'sim',
  'kartu_pegawai',
  'lainnya',
] as const;
export type GuestIdentityType = (typeof GUEST_IDENTITY_TYPES)[number];

export const GUEST_IDENTITY_TYPE_LABELS: Record<GuestIdentityType, string> = {
  ktp: 'KTP',
  sim: 'SIM',
  kartu_pegawai: 'Kartu Pegawai',
  lainnya: 'Lainnya',
};

export const GUEST_STATUSES = ['visiting', 'completed'] as const;
export type GuestStatus = (typeof GUEST_STATUSES)[number];

export const GUEST_STATUS_LABELS: Record<GuestStatus, string> = {
  visiting: 'Sedang Berkunjung',
  completed: 'Selesai',
};

const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const optionalTrimmedText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} maksimal ${max} karakter.`)
    .optional()
    .nullable()
    .transform((value) => (value && value.length > 0 ? value : null));

const optionalTime = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((value) => (value && value.length > 0 ? value : null))
  .refine((value) => value === null || TIME_REGEX.test(value), {
    message: 'Format jam harus HH:MM (contoh: 09:30).',
  });

const optionalTeacherId = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((value) => (value && value.length > 0 ? value : null))
  .refine((value) => value === null || z.guid().safeParse(value).success, {
    message: 'ID guru tujuan tidak valid.',
  });

const optionalIdentityType = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((value) => (value && value.length > 0 ? value : null))
  .refine(
    (value): value is GuestIdentityType | null =>
      value === null || (GUEST_IDENTITY_TYPES as readonly string[]).includes(value),
    { message: 'Jenis identitas tidak valid.' }
  );

export const guestBookSchema = z
  .object({
    visit_date: z
      .string()
      .trim()
      .regex(DATE_REGEX, 'Tanggal kunjungan harus berformat YYYY-MM-DD.'),
    check_in_time: z
      .string()
      .trim()
      .regex(TIME_REGEX, 'Jam masuk harus berformat HH:MM (contoh: 08:15).'),
    check_out_time: optionalTime,
    visitor_name: z
      .string()
      .trim()
      .min(2, 'Nama tamu minimal 2 karakter.')
      .max(120, 'Nama tamu maksimal 120 karakter.'),
    visitor_category: z.enum(GUEST_CATEGORIES, 'Kategori tamu tidak valid.'),
    institution: optionalTrimmedText(150, 'Asal instansi / alamat'),
    phone: optionalTrimmedText(30, 'Nomor HP / WhatsApp'),
    visitor_count: z.coerce
      .number()
      .int('Jumlah tamu harus bilangan bulat.')
      .min(1, 'Jumlah tamu minimal 1 orang.')
      .max(100, 'Jumlah tamu maksimal 100 orang.'),
    purpose: z
      .string()
      .trim()
      .min(3, 'Keperluan kunjungan minimal 3 karakter.')
      .max(300, 'Keperluan kunjungan maksimal 300 karakter.'),
    host_teacher_id: optionalTeacherId,
    host_name: z
      .string()
      .trim()
      .min(2, 'Nama pihak / bagian yang dituju minimal 2 karakter.')
      .max(120, 'Nama pihak / bagian yang dituju maksimal 120 karakter.'),
    identity_type: optionalIdentityType,
    identity_note: optionalTrimmedText(60, 'Nomor kartu / keterangan identitas'),
    status: z.enum(GUEST_STATUSES).default('visiting'),
    notes: optionalTrimmedText(500, 'Catatan petugas'),
  })
  .superRefine((data, ctx) => {
    if (data.check_out_time && data.check_out_time < data.check_in_time) {
      ctx.addIssue({
        code: 'custom',
        path: ['check_out_time'],
        message: 'Jam keluar tidak boleh lebih awal dari jam masuk.',
      });
    }
  })
  .transform((data) => ({
    ...data,
    status: data.check_out_time ? ('completed' as GuestStatus) : data.status,
    check_out_time: data.status === 'visiting' && !data.check_out_time ? null : data.check_out_time,
  }));

export const checkOutGuestSchema = z.object({
  check_out_time: z
    .string()
    .trim()
    .regex(TIME_REGEX, 'Format jam keluar harus HH:MM (contoh: 10:15).'),
});

export type GuestBookInput = z.input<typeof guestBookSchema>;
export type GuestBookParsed = z.output<typeof guestBookSchema>;
export type CheckOutGuestInput = z.input<typeof checkOutGuestSchema>;
