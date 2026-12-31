import { z } from 'zod';

export const MANAGEMENT_MEMBER_CATEGORIES = ['leader', 'teacher'] as const;
export type ManagementMemberCategory = (typeof MANAGEMENT_MEMBER_CATEGORIES)[number];

function isSafePhotoUrl(value: string): boolean {
  if (value === '') return true;
  if (value.startsWith('/') && !value.startsWith('//')) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const managementPageSettingsSchema = z.object({
  page_badge: z
    .string()
    .trim()
    .min(2, 'Label badge minimal 2 karakter.')
    .max(60, 'Label badge maksimal 60 karakter.'),
  page_title: z
    .string()
    .trim()
    .min(3, 'Judul halaman minimal 3 karakter.')
    .max(120, 'Judul halaman maksimal 120 karakter.'),
  page_description: z
    .string()
    .trim()
    .min(10, 'Deskripsi halaman minimal 10 karakter.')
    .max(500, 'Deskripsi halaman maksimal 500 karakter.'),
  leaders_eyebrow: z
    .string()
    .trim()
    .min(2, 'Label kecil bagian pimpinan minimal 2 karakter.')
    .max(80, 'Label kecil bagian pimpinan maksimal 80 karakter.'),
  leaders_title: z
    .string()
    .trim()
    .min(3, 'Judul bagian pimpinan minimal 3 karakter.')
    .max(120, 'Judul bagian pimpinan maksimal 120 karakter.'),
  teachers_eyebrow: z
    .string()
    .trim()
    .min(2, 'Label kecil bagian dewan guru minimal 2 karakter.')
    .max(80, 'Label kecil bagian dewan guru maksimal 80 karakter.'),
  teachers_title: z
    .string()
    .trim()
    .min(3, 'Judul bagian dewan guru minimal 3 karakter.')
    .max(120, 'Judul bagian dewan guru maksimal 120 karakter.'),
  teachers_subtitle: z
    .string()
    .trim()
    .max(300, 'Subjudul bagian dewan guru maksimal 300 karakter.')
    .optional()
    .default(''),
  commitment_title: z
    .string()
    .trim()
    .min(3, 'Judul komitmen pendidik minimal 3 karakter.')
    .max(120, 'Judul komitmen pendidik maksimal 120 karakter.'),
  commitment_description: z
    .string()
    .trim()
    .min(10, 'Deskripsi komitmen pendidik minimal 10 karakter.')
    .max(1500, 'Deskripsi komitmen pendidik maksimal 1500 karakter.'),
});

export type ManagementPageSettingsInput = z.infer<typeof managementPageSettingsSchema>;

export const managementMemberSchema = z.object({
  category: z.enum(MANAGEMENT_MEMBER_CATEGORIES, {
    message: 'Kategori anggota tidak valid.',
  }),
  name: z
    .string()
    .trim()
    .min(2, 'Nama minimal 2 karakter.')
    .max(150, 'Nama maksimal 150 karakter.'),
  role_title: z
    .string()
    .trim()
    .min(2, 'Jabatan / peran minimal 2 karakter.')
    .max(150, 'Jabatan / peran maksimal 150 karakter.'),
  education: z
    .string()
    .trim()
    .max(300, 'Riwayat pendidikan maksimal 300 karakter.')
    .optional()
    .default('')
    .transform((value) => (value === '' ? null : value)),
  description: z
    .string()
    .trim()
    .max(1000, 'Deskripsi maksimal 1000 karakter.')
    .optional()
    .default('')
    .transform((value) => (value === '' ? null : value)),
  sort_order: z.coerce
    .number({ message: 'Urutan harus berupa angka.' })
    .int('Urutan harus berupa bilangan bulat.')
    .min(0, 'Urutan minimal 0.')
    .max(9999, 'Urutan maksimal 9999.')
    .default(0),
  is_active: z.boolean().default(true),
  preset_photo_url: z
    .string()
    .trim()
    .max(500, 'URL foto maksimal 500 karakter.')
    .optional()
    .default('')
    .refine(isSafePhotoUrl, 'URL foto harus berupa path relatif (/) atau tautan HTTPS yang valid.')
    .transform((value) => (value === '' ? null : value)),
});

export type ManagementMemberInput = z.input<typeof managementMemberSchema>;
export type ManagementMemberParsed = z.output<typeof managementMemberSchema>;
