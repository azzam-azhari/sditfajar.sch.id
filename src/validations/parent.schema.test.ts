import { describe, expect, it } from 'vitest';
import { parentCsvRowSchema } from './import.schema';
import { createParentSchema, updateParentSchema } from './parent.schema';

const ID = '3f2b8c1e-5d4a-4c3b-9a2e-1f0d7c6b5a49';

describe('createParentSchema / updateParentSchema', () => {
  const valid = { name: 'Hendra Pratama', phone: '081298765433' };

  it('menerima data minimal tanpa email, pekerjaan, alamat', () => {
    expect(createParentSchema.safeParse(valid).success).toBe(true);
    expect(createParentSchema.safeParse({ ...valid, email: '' }).success).toBe(true);
  });

  it.each([{ name: 'Ab' }, { phone: '0812' }, { email: 'bukan-email' }])('menolak %j', (patch) => {
    expect(createParentSchema.safeParse({ ...valid, ...patch }).success).toBe(false);
  });

  it('update memerlukan id UUID dan status aktif', () => {
    expect(updateParentSchema.safeParse({ ...valid, id: ID, is_active: true }).success).toBe(true);
    expect(updateParentSchema.safeParse({ ...valid, id: 'x', is_active: true }).success).toBe(false);
    expect(updateParentSchema.safeParse({ ...valid, id: ID }).success).toBe(false);
  });
});

describe('parentCsvRowSchema', () => {
  const base = { parent_name: 'Siti Aminah', phone: '081298765434' };

  it('menerima baris tanpa anak (import Excel)', () => {
    expect(parentCsvRowSchema.safeParse(base).success).toBe(true);
    expect(parentCsvRowSchema.safeParse({ ...base, student_nis: '', relationship: '' }).success).toBe(true);
  });

  it('student_nis mewajibkan hubungan', () => {
    expect(parentCsvRowSchema.safeParse({ ...base, student_nis: '20260101' }).success).toBe(false);
    expect(parentCsvRowSchema.safeParse({ ...base, student_nis: '20260101', relationship: 'Ibu' }).success).toBe(true);
  });

  it('menolak hubungan di luar pilihan', () => {
    expect(parentCsvRowSchema.safeParse({ ...base, student_nis: '20260101', relationship: 'Paman' }).success).toBe(false);
  });
});
