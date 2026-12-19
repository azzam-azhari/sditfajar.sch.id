export {
  GENDER_OPTIONS,
  GENDER_VALUES,
  RELIGION_VALUES,
  calculateAge,
  extractImagesStoragePath,
  parseStrictYMD,
  type Religion,
  type TeacherGender as ParentGender,
} from '@/constants/teacher';

export const PARENT_RELATIONSHIPS = ['Ayah', 'Ibu', 'Wali', 'Orang Tua'] as const;
export type ParentRelationship = (typeof PARENT_RELATIONSHIPS)[number];

export const PARENT_EDUCATION_VALUES = [
  'Tidak Sekolah',
  'SD',
  'SMP',
  'SMA/SMK',
  'D1-D3',
  'D4/S1',
  'S2',
  'S3',
] as const;
export type ParentEducation = (typeof PARENT_EDUCATION_VALUES)[number];

export const MONTHLY_INCOME_VALUES = [
  'tidak_berpenghasilan',
  'lt_1jt',
  '1jt_2jt',
  '2jt_5jt',
  '5jt_10jt',
  'gt_10jt',
] as const;
export type MonthlyIncome = (typeof MONTHLY_INCOME_VALUES)[number];

export const MONTHLY_INCOME_OPTIONS: { value: MonthlyIncome; label: string }[] = [
  { value: 'tidak_berpenghasilan', label: 'Tidak Berpenghasilan' },
  { value: 'lt_1jt', label: '< Rp 1 Juta' },
  { value: '1jt_2jt', label: 'Rp 1 – 2 Juta' },
  { value: '2jt_5jt', label: 'Rp 2 – 5 Juta' },
  { value: '5jt_10jt', label: 'Rp 5 – 10 Juta' },
  { value: 'gt_10jt', label: '> Rp 10 Juta' },
];

/** Bentuk saran username wali huruf kecil (a-z0-9._-, 3–30 karakter) dari nama atau nomor HP. */
export function suggestParentUsername(fullName: string, phone?: string | null): string {
  const sanitize = (raw: string) =>
    raw
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9._-]+/g, '.')
      .replace(/\.{2,}/g, '.')
      .replace(/^[._-]+|[._-]+$/g, '');

  const words = fullName.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  const fromName = sanitize(words.join('.'));
  if (fromName.length >= 3) return fromName.slice(0, 30);

  const fromPhone = sanitize(phone ?? '');
  if (fromPhone.length >= 3) return fromPhone.slice(0, 30);

  return fromName || fromPhone || 'wali';
}
