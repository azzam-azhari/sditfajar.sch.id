import { describe, expect, it } from 'vitest';
import {
  filterSubjectsForClassroom,
  isSubjectAllowedForGrade,
  type ClassroomOption,
  type SubjectOption,
} from './penugasan-helpers';

const subjects: SubjectOption[] = [
  { id: 's-all', name: 'Tahfidz & Tahsin', code: 'TQ', grade_level: null },
  { id: 's-1', name: 'Tematik Kelas 1', code: 'TM-1', grade_level: 1 },
  { id: 's-3a', name: 'IPAS Kelas 3', code: 'IPAS-3', grade_level: 3 },
  { id: 's-3b', name: 'Matematika Kelas 3', code: 'MTK-3', grade_level: 3 },
  { id: 's-6', name: 'Ujian Praktik Kelas 6', code: 'UP-6', grade_level: 6 },
];

const classroom1A: ClassroomOption = { id: 'c-1a', name: '1-A Abu Bakar', grade_level: 1 };
const classroom3B: ClassroomOption = { id: 'c-3b', name: '3-B Umar', grade_level: 3 };
const classroom4A: ClassroomOption = { id: 'c-4a', name: '4-A Utsman', grade_level: 4 };

describe('isSubjectAllowedForGrade', () => {
  it('mengembalikan true jika tingkat kelas mapel sama dengan rombel', () => {
    expect(isSubjectAllowedForGrade(3, 3)).toBe(true);
  });

  it('mengembalikan true jika mapel berlaku untuk semua tingkat (null)', () => {
    expect(isSubjectAllowedForGrade(null, 1)).toBe(true);
    expect(isSubjectAllowedForGrade(null, 6)).toBe(true);
  });

  it('mengembalikan false jika tingkat kelas mapel berbeda dengan rombel', () => {
    expect(isSubjectAllowedForGrade(1, 3)).toBe(false);
    expect(isSubjectAllowedForGrade(6, 4)).toBe(false);
  });
});

describe('filterSubjectsForClassroom', () => {
  it('mengembalikan array kosong jika rombel belum dipilih', () => {
    expect(filterSubjectsForClassroom(subjects, undefined)).toEqual([]);
  });

  it('hanya menampilkan mapel sesuai tingkat rombel ditambah mapel semua tingkat', () => {
    const for1A = filterSubjectsForClassroom(subjects, classroom1A);
    expect(for1A.map((s) => s.id)).toEqual(['s-all', 's-1']);

    const for3B = filterSubjectsForClassroom(subjects, classroom3B);
    expect(for3B.map((s) => s.id)).toEqual(['s-all', 's-3a', 's-3b']);
  });

  it('mengecualikan mapel dari tingkat kelas lain', () => {
    const for4A = filterSubjectsForClassroom(subjects, classroom4A);
    expect(for4A.map((s) => s.id)).toEqual(['s-all']);
  });

  it('mengembalikan array kosong jika tidak ada mapel yang cocok', () => {
    const onlyGrade6 = subjects.filter((s) => s.grade_level === 6);
    expect(filterSubjectsForClassroom(onlyGrade6, classroom4A)).toEqual([]);
  });
});
