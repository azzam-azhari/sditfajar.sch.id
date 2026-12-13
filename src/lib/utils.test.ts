import { describe, expect, it } from 'vitest';
import { semesterTermLabel } from './utils';

describe('semesterTermLabel', () => {
  it.each([
    ['Semester 1', 'Ganjil'],
    ['Semester 2', 'Genap'],
    ['Semester Ganjil', 'Ganjil'],
    ['semester genap', 'Genap'],
    ['Semester II', 'Genap'],
    ['Semester I', 'Ganjil'],
    ['Triwulan', null],
    [null, null],
  ])('%s -> %s', (name, expected) => {
    expect(semesterTermLabel(name)).toBe(expected);
  });
});
