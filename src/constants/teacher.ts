export const TEACHER_STATUS_VALUES = [
  'aktif',
  'cuti',
  'tugas_belajar',
  'mutasi',
  'pensiun',
  'mengundurkan_diri',
  'nonaktif',
] as const;

export type TeacherStatus = (typeof TEACHER_STATUS_VALUES)[number];

export interface TeacherStatusMeta {
  label: string;
  shortLabel: string;
  badgeClass: string;
  textClass: string;
  dotClass: string;
  filterGroup: 'active' | 'leave' | 'inactive';
}

export const TEACHER_STATUS_META: Record<TeacherStatus, TeacherStatusMeta> = {
  aktif: {
    label: 'Aktif Mengajar',
    shortLabel: 'Aktif',
    badgeClass: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
    textClass: 'text-emerald-600 dark:text-emerald-400',
    dotClass: 'bg-emerald-500',
    filterGroup: 'active',
  },
  cuti: {
    label: 'Cuti',
    shortLabel: 'Cuti',
    badgeClass: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400',
    textClass: 'text-amber-600 dark:text-amber-400',
    dotClass: 'bg-amber-500',
    filterGroup: 'leave',
  },
  tugas_belajar: {
    label: 'Tugas Belajar',
    shortLabel: 'Tugas Belajar',
    badgeClass: 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-400',
    textClass: 'text-sky-600 dark:text-sky-400',
    dotClass: 'bg-sky-500',
    filterGroup: 'leave',
  },
  mutasi: {
    label: 'Mutasi / Pindah',
    shortLabel: 'Mutasi',
    badgeClass: 'border-slate-500/40 bg-slate-500/10 text-slate-700 dark:text-slate-300',
    textClass: 'text-slate-600 dark:text-slate-400',
    dotClass: 'bg-slate-400',
    filterGroup: 'inactive',
  },
  pensiun: {
    label: 'Pensiun',
    shortLabel: 'Pensiun',
    badgeClass: 'border-slate-500/40 bg-slate-500/10 text-slate-700 dark:text-slate-300',
    textClass: 'text-slate-600 dark:text-slate-400',
    dotClass: 'bg-slate-400',
    filterGroup: 'inactive',
  },
  mengundurkan_diri: {
    label: 'Mengundurkan Diri',
    shortLabel: 'Resign',
    badgeClass: 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-400',
    textClass: 'text-rose-600 dark:text-rose-400',
    dotClass: 'bg-rose-500',
    filterGroup: 'inactive',
  },
  nonaktif: {
    label: 'Nonaktif',
    shortLabel: 'Nonaktif',
    badgeClass: 'border-border bg-muted/40 text-muted-foreground',
    textClass: 'text-muted-foreground',
    dotClass: 'bg-muted-foreground',
    filterGroup: 'inactive',
  },
};

export function resolveTeacherStatus(status: string | null | undefined, isActive: boolean): TeacherStatus {
  if (status && (TEACHER_STATUS_VALUES as readonly string[]).includes(status)) {
    return status as TeacherStatus;
  }
  return isActive ? 'aktif' : 'nonaktif';
}

export const TEACHER_EMPLOYMENT_VALUES = ['gty', 'gtt', 'pns', 'pppk', 'kontrak', 'tendik'] as const;
export type TeacherEmploymentType = (typeof TEACHER_EMPLOYMENT_VALUES)[number];

export const TEACHER_EMPLOYMENT_OPTIONS: { value: TeacherEmploymentType; label: string }[] = [
  { value: 'gty', label: 'GTY (Guru Tetap Yayasan)' },
  { value: 'gtt', label: 'GTT (Guru Tidak Tetap / Honorer)' },
  { value: 'pns', label: 'PNS' },
  { value: 'pppk', label: 'PPPK' },
  { value: 'kontrak', label: 'Kontrak / Magang' },
  { value: 'tendik', label: 'Tenaga Kependidikan (Tendik)' },
];

export const TEACHER_EDUCATION_VALUES = ['SMA/MA', 'D3', 'D4/S1', 'S2', 'S3'] as const;
export type TeacherEducation = (typeof TEACHER_EDUCATION_VALUES)[number];

export const RELIGION_VALUES = ['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu'] as const;
export type Religion = (typeof RELIGION_VALUES)[number];

export const MARITAL_STATUS_VALUES = ['belum_menikah', 'menikah', 'cerai_hidup', 'cerai_mati'] as const;
export type MaritalStatus = (typeof MARITAL_STATUS_VALUES)[number];

export const MARITAL_STATUS_OPTIONS: { value: MaritalStatus; label: string }[] = [
  { value: 'belum_menikah', label: 'Belum Menikah' },
  { value: 'menikah', label: 'Menikah' },
  { value: 'cerai_hidup', label: 'Cerai Hidup' },
  { value: 'cerai_mati', label: 'Cerai Mati' },
];

export const BLOOD_TYPE_VALUES = ['A', 'B', 'AB', 'O', 'tidak_tahu'] as const;
export type BloodType = (typeof BLOOD_TYPE_VALUES)[number];

export const BLOOD_TYPE_OPTIONS: { value: BloodType; label: string }[] = [
  { value: 'A', label: 'A' },
  { value: 'B', label: 'B' },
  { value: 'AB', label: 'AB' },
  { value: 'O', label: 'O' },
  { value: 'tidak_tahu', label: 'Tidak Tahu' },
];

export const GENDER_VALUES = ['L', 'P'] as const;
export type TeacherGender = (typeof GENDER_VALUES)[number];

export const GENDER_OPTIONS: { value: TeacherGender; label: string }[] = [
  { value: 'L', label: 'Laki-laki' },
  { value: 'P', label: 'Perempuan' },
];

export interface DateSpanResult {
  years: number;
  months: number;
  label: string;
}

/** Validasi ketat string tanggal YYYY-MM-DD (menolak tanggal tidak valid seperti 2025-02-30). */
export function parseStrictYMD(dateStr: string | null | undefined): { year: number; month: number; day: number } | null {
  if (!dateStr) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(year, month - 1, day);
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getFullYear() !== year ||
    dt.getMonth() !== month - 1 ||
    dt.getDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

/** Hitung rentang tahun & bulan dari tanggal YYYY-MM-DD hingga referenceDate (default hari ini lokal). */
export function calculateDateSpan(
  dateStr: string | null | undefined,
  referenceDate: Date = new Date()
): DateSpanResult | null {
  const start = parseStrictYMD(dateStr);
  if (!start) return null;

  const refYear = referenceDate.getFullYear();
  const refMonth = referenceDate.getMonth() + 1;
  const refDay = referenceDate.getDate();

  if (
    start.year > refYear ||
    (start.year === refYear && start.month > refMonth) ||
    (start.year === refYear && start.month === refMonth && start.day > refDay)
  ) {
    return null;
  }

  let years = refYear - start.year;
  let months = refMonth - start.month;
  if (refDay < start.day) {
    months -= 1;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  let label: string;
  if (years > 0 && months > 0) label = `${years} tahun ${months} bulan`;
  else if (years > 0) label = `${years} tahun`;
  else if (months > 0) label = `${months} bulan`;
  else label = '< 1 bulan';

  return { years, months, label };
}

export const calculateAge = calculateDateSpan;
export const calculateTenure = calculateDateSpan;

export function composeTeacherFullName(parts: {
  firstName: string;
  lastName?: string | null;
  titlePrefix?: string | null;
  titleSuffix?: string | null;
}): string {
  const base = [parts.titlePrefix, parts.firstName, parts.lastName]
    .map((v) => v?.trim() ?? '')
    .filter(Boolean)
    .join(' ');
  const suffix = parts.titleSuffix?.trim() ?? '';
  if (!suffix) return base;
  if (!base) return suffix;
  return suffix.startsWith(',') ? `${base}${suffix}` : `${base}, ${suffix}`;
}

export function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const clean = fullName.trim().replace(/\s+/g, ' ');
  if (!clean) return { firstName: '', lastName: '' };
  const idx = clean.indexOf(' ');
  if (idx === -1) return { firstName: clean, lastName: '' };
  return {
    firstName: clean.slice(0, idx),
    lastName: clean.slice(idx + 1).trim(),
  };
}

export function suggestUsername(
  firstName: string,
  lastName?: string | null,
  email?: string | null
): string {
  const sanitize = (raw: string) =>
    raw
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9._-]+/g, '.')
      .replace(/\.{2,}/g, '.')
      .replace(/^[._-]+|[._-]+$/g, '');

  const fromName = sanitize([firstName, lastName ?? ''].filter(Boolean).join('.'));
  if (fromName.length >= 3) return fromName.slice(0, 30);

  const localPart = email?.split('@')[0] ?? '';
  const fromEmail = sanitize(localPart);
  if (fromEmail.length >= 3) return fromEmail.slice(0, 30);

  return fromName || fromEmail || 'guru';
}

const IMAGES_PUBLIC_MARKER = '/storage/v1/object/public/images/';

/** Ambil object path di bucket publik `images` dari public URL Supabase Storage (aman dari query/hash/traversal). */
export function extractImagesStoragePath(publicUrl: string | null | undefined): string | null {
  if (!publicUrl) return null;
  const idx = publicUrl.indexOf(IMAGES_PUBLIC_MARKER);
  if (idx === -1) return null;
  const rawAfter = publicUrl.slice(idx + IMAGES_PUBLIC_MARKER.length).split(/[?#]/)[0];
  if (!rawAfter) return null;
  let decoded: string;
  try {
    decoded = decodeURIComponent(rawAfter);
  } catch {
    return null;
  }
  const clean = decoded.replace(/^\/+/, '');
  if (!clean) return null;
  if (clean.split('/').some((seg) => seg === '' || seg === '.' || seg === '..')) return null;
  return clean;
}
