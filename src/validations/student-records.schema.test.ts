import { describe, expect, it } from 'vitest';
import { achievementSchema, violationSchema } from './student-records.schema';
import { jakartaToday, addDays } from '@/lib/date';

const student_id = '11111111-1111-4111-8111-111111111111';
const tomorrow = addDays(jakartaToday(), 1);

describe('achievementSchema', () => {
  const base = { student_id, title: 'Lomba Pidato', level: 'provinsi', achieved_on: jakartaToday() };

  it('menerima data minimal dan mengosongkan kolom opsional jadi null', () => {
    expect(achievementSchema.parse({ ...base, placement: '  ' })).toEqual({
      ...base,
      placement: null,
      description: null,
    });
  });
  it.each([
    { title: '   ' },
    { title: 'x'.repeat(151) },
    { level: 'galaksi' },
    { achieved_on: tomorrow },
    { achieved_on: '' },
  ])('menolak %o', (patch) => {
    expect(achievementSchema.safeParse({ ...base, ...patch }).success).toBe(false);
  });
});

describe('violationSchema', () => {
  const base = { student_id, category: 'ringan', points: 5, occurred_on: jakartaToday(), description: 'Terlambat' };

  it('menerima pelanggaran hari ini', () => {
    expect(violationSchema.safeParse(base).success).toBe(true);
  });
  it.each([
    { points: 0 },
    { points: 101 },
    { points: 1.5 },
    { category: 'parah' },
    { description: '' },
    { occurred_on: tomorrow },
  ])('menolak %o', (patch) => {
    expect(violationSchema.safeParse({ ...base, ...patch }).success).toBe(false);
  });
});
