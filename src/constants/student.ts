export {
  BLOOD_TYPE_OPTIONS,
  BLOOD_TYPE_VALUES,
  GENDER_OPTIONS,
  GENDER_VALUES,
  RELIGION_VALUES,
  calculateAge,
  extractImagesStoragePath,
  parseStrictYMD,
  type BloodType,
  type Religion,
  type TeacherGender as StudentGender,
} from '@/constants/teacher';

export const STUDENT_STATUS_VALUES = [
  'aktif',
  'lulus',
  'pindah',
  'cuti',
  'keluar',
  'nonaktif',
] as const;

export type StudentStatus = (typeof STUDENT_STATUS_VALUES)[number];

export interface StudentStatusMeta {
  label: string;
  shortLabel: string;
  badgeClass: string;
  dotClass: string;
}

export const STUDENT_STATUS_META: Record<StudentStatus, StudentStatusMeta> = {
  aktif: {
    label: 'Aktif Belajar',
    shortLabel: 'Aktif',
    badgeClass: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
    dotClass: 'bg-emerald-500',
  },
  lulus: {
    label: 'Lulus',
    shortLabel: 'Lulus',
    badgeClass: 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-400',
    dotClass: 'bg-sky-500',
  },
  pindah: {
    label: 'Pindah / Mutasi',
    shortLabel: 'Pindah',
    badgeClass: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400',
    dotClass: 'bg-amber-500',
  },
  cuti: {
    label: 'Cuti',
    shortLabel: 'Cuti',
    badgeClass: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400',
    dotClass: 'bg-amber-500',
  },
  keluar: {
    label: 'Mengundurkan Diri',
    shortLabel: 'Keluar',
    badgeClass: 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-400',
    dotClass: 'bg-rose-500',
  },
  nonaktif: {
    label: 'Nonaktif',
    shortLabel: 'Nonaktif',
    badgeClass: 'border-border bg-muted/40 text-muted-foreground',
    dotClass: 'bg-muted-foreground',
  },
};

export function resolveStudentStatus(status: string | null | undefined, isActive: boolean): StudentStatus {
  if (status && (STUDENT_STATUS_VALUES as readonly string[]).includes(status)) {
    return status as StudentStatus;
  }
  return isActive ? 'aktif' : 'nonaktif';
}

export const CITIZENSHIP_VALUES = ['WNI', 'WNA'] as const;
export type Citizenship = (typeof CITIZENSHIP_VALUES)[number];

export const LIVING_WITH_VALUES = ['orang_tua', 'wali', 'asrama', 'lainnya'] as const;
export type LivingWith = (typeof LIVING_WITH_VALUES)[number];

export const LIVING_WITH_OPTIONS: { value: LivingWith; label: string }[] = [
  { value: 'orang_tua', label: 'Bersama Orang Tua' },
  { value: 'wali', label: 'Bersama Wali' },
  { value: 'asrama', label: 'Asrama / Pesantren' },
  { value: 'lainnya', label: 'Lainnya' },
];

export const TRANSPORTATION_VALUES = [
  'antar_jemput',
  'jalan_kaki',
  'sepeda',
  'angkutan_umum',
  'lainnya',
] as const;
export type Transportation = (typeof TRANSPORTATION_VALUES)[number];

export const TRANSPORTATION_OPTIONS: { value: Transportation; label: string }[] = [
  { value: 'antar_jemput', label: 'Antar Jemput Orang Tua' },
  { value: 'jalan_kaki', label: 'Jalan Kaki' },
  { value: 'sepeda', label: 'Sepeda' },
  { value: 'angkutan_umum', label: 'Angkutan Umum / Jemputan' },
  { value: 'lainnya', label: 'Lainnya' },
];

/** Bentuk saran username murid huruf kecil (a-z0-9._-, 3–30 karakter) dari nama lengkap atau NIS. */
export function suggestStudentUsername(fullName: string, nis?: string | null): string {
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

  const fromNis = sanitize(nis ?? '');
  if (fromNis.length >= 3) return fromNis.slice(0, 30);

  return fromName || fromNis || 'murid';
}
