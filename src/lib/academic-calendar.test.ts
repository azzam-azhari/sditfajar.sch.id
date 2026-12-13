import { describe, expect, it } from 'vitest';
import { academicStartYear, semesterName, semesterSchedule } from './academic-calendar';

describe('academic-calendar', () => {
  it('Ganjil 2026/2027: 13 Juli – 23 Desember 2026', () => {
    expect(semesterSchedule('Ganjil', 2026)).toEqual({ start_date: '2026-07-13', end_date: '2026-12-23' });
  });
  it('Genap 2026/2027: 11 Januari – 25 Juni 2027', () => {
    expect(semesterSchedule('Genap', 2026)).toEqual({ start_date: '2027-01-11', end_date: '2027-06-25' });
  });
  it('tahun awal dari nama tahun ajaran, fallback ke tanggal mulai', () => {
    expect(academicStartYear('2026/2027', '2020-01-01')).toBe(2026);
    expect(academicStartYear(' 2027 / 2028', '2020-01-01')).toBe(2027);
    expect(academicStartYear('TA Baru', '2028-07-01')).toBe(2028);
  });
  it('nama semester', () => {
    expect(semesterName('Genap')).toBe('Semester Genap');
  });
});
