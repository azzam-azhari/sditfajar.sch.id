import { describe, expect, it } from 'vitest';
import {
  NONE_TEACHER,
  buildTeacherSelectOptions,
  findSameYearHomeroomClassroom,
  type HomeroomClassroomRef,
  type TeacherOption,
} from './rombel-helpers';

const YEAR_2026 = '2026-year-id';
const YEAR_2025 = '2025-year-id';

const classrooms: HomeroomClassroomRef[] = [
  {
    id: 'c-1a-2026',
    name: '1-A Abu Bakar',
    academic_year_id: YEAR_2026,
    homeroom_teacher_id: 't-conflict',
    academic_years: { name: '2026/2027' },
  },
  {
    id: 'c-1b-2026',
    name: '1-B Umar',
    academic_year_id: YEAR_2026,
    homeroom_teacher_id: 't-current',
    academic_years: { name: '2026/2027' },
  },
  {
    id: 'c-2a-2025',
    name: '2-A Utsman',
    academic_year_id: YEAR_2025,
    homeroom_teacher_id: 't-other-year',
    academic_years: { name: '2025/2026' },
  },
];

const teachers: TeacherOption[] = [
  { id: 't-conflict', name: 'Ustadz Ahmad', nuptk: '1234567890123456', is_active: true },
  { id: 't-current', name: 'Ustadzah Fatimah', nuptk: '2345678901234567', is_active: true },
  { id: 't-other-year', name: 'Ustadz Bilal', nuptk: '3456789012345678', is_active: true },
  { id: 't-free', name: 'Ustadzah Aisyah', nuptk: null, is_active: true },
  { id: 't-inactive', name: 'Ustadz Lama', nuptk: '4567890123456789', is_active: false },
];

describe('findSameYearHomeroomClassroom', () => {
  it('mendeteksi bentrok jika guru sudah wali rombel lain pada tahun ajaran sama', () => {
    const found = findSameYearHomeroomClassroom(classrooms, 't-conflict', YEAR_2026, 'c-1b-2026');
    expect(found?.id).toBe('c-1a-2026');
  });

  it('mengabaikan rombel yang sedang diedit', () => {
    const found = findSameYearHomeroomClassroom(classrooms, 't-current', YEAR_2026, 'c-1b-2026');
    expect(found).toBeNull();
  });

  it('mengembalikan null jika guru hanya menjadi wali di tahun ajaran berbeda', () => {
    const found = findSameYearHomeroomClassroom(classrooms, 't-other-year', YEAR_2026, 'c-1b-2026');
    expect(found).toBeNull();
  });
});

describe('buildTeacherSelectOptions', () => {
  const options = buildTeacherSelectOptions(teachers, classrooms, YEAR_2026, 'c-1b-2026');

  it('menempatkan opsi Belum ditetapkan di urutan pertama', () => {
    expect(options[0]).toEqual({
      value: NONE_TEACHER,
      label: 'Belum ditetapkan',
      hint: 'Kosongkan wali kelas untuk rombel ini',
    });
  });

  it('memberi badge peringatan dan keterangan rombel pada guru bentrok di TA sama', () => {
    const opt = options.find((o) => o.value === 't-conflict');
    expect(opt?.badge).toBe('Sudah punya rombel');
    expect(opt?.badgeVariant).toBe('warning');
    expect(opt?.hint).toContain('1234567890123456');
    expect(opt?.hint).toContain('1-A Abu Bakar (2026/2027)');
  });

  it('memberi badge Saat ini untuk wali rombel yang sedang diedit', () => {
    const opt = options.find((o) => o.value === 't-current');
    expect(opt?.badge).toBe('Saat ini');
    expect(opt?.badgeVariant).toBe('muted');
    expect(opt?.hint).toContain('Wali kelas rombel ini saat ini');
  });

  it('menampilkan keterangan informatif netral untuk guru wali di TA lain', () => {
    const opt = options.find((o) => o.value === 't-other-year');
    expect(opt?.badge).toBe('Wali TA lain');
    expect(opt?.badgeVariant).toBe('muted');
    expect(opt?.hint).toContain('Wali 2-A Utsman (2025/2026)');
  });

  it('menampilkan Belum memiliki rombel tanpa badge peringatan untuk guru kosong', () => {
    const opt = options.find((o) => o.value === 't-free');
    expect(opt?.badge).toBeUndefined();
    expect(opt?.hint).toBe('Belum memiliki rombel');
  });

  it('menambahkan akhiran (Nonaktif) untuk guru nonaktif', () => {
    const opt = options.find((o) => o.value === 't-inactive');
    expect(opt?.label).toBe('Ustadz Lama (Nonaktif)');
  });
});
