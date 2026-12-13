import { describe, expect, it } from 'vitest';
import { createStudentSchema, updateStudentSchema } from './student.schema';

const base = {
  name: 'Ahmad Fajar',
  nis: '20260001',
  gender: 'L' as const,
  birth_place: 'Depok',
  birth_date: '2019-05-01',
};

describe('createStudentSchema', () => {
  it('menerima data lengkap tanpa rombel', () => {
    expect(createStudentSchema.safeParse(base).success).toBe(true);
  });
  it('menerima rombel uuid atau null', () => {
    expect(createStudentSchema.safeParse({ ...base, classroom_id: '22222222-2222-4222-8222-222222222222' }).success).toBe(true);
    expect(createStudentSchema.safeParse({ ...base, classroom_id: null }).success).toBe(true);
  });
  it.each([
    { nis: '123' },
    { name: 'Al' },
    { gender: 'X' },
    { birth_date: '01-05-2019' },
    { classroom_id: 'bukan-uuid' },
  ])('menolak %j', (patch) => {
    expect(createStudentSchema.safeParse({ ...base, ...patch }).success).toBe(false);
  });
});

describe('updateStudentSchema', () => {
  it('butuh id uuid dan status aktif', () => {
    const id = '11111111-1111-4111-8111-111111111111';
    expect(updateStudentSchema.safeParse({ ...base, id, is_active: true }).success).toBe(true);
    expect(updateStudentSchema.safeParse({ ...base, id: 'x', is_active: true }).success).toBe(false);
    expect(updateStudentSchema.safeParse({ ...base, id }).success).toBe(false);
  });
});
