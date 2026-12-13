import { describe, expect, it } from 'vitest';
import { savingSchema } from './savings.schema';
import { jakartaToday, addDays } from '@/lib/date';

const base = {
  student_id: '11111111-1111-4111-8111-111111111111',
  classroom_id: '22222222-2222-4222-8222-222222222222',
  type: 'deposit' as const,
  amount: 5000,
  saving_date: jakartaToday(),
};

describe('savingSchema', () => {
  it('menerima setoran hari ini', () => {
    expect(savingSchema.safeParse(base).success).toBe(true);
  });
  it.each([0, -1, 1.5, 10_000_001])('menolak nominal %s', (amount) => {
    expect(savingSchema.safeParse({ ...base, amount }).success).toBe(false);
  });
  it('menolak tanggal masa depan', () => {
    expect(savingSchema.safeParse({ ...base, saving_date: addDays(jakartaToday(), 1) }).success).toBe(false);
  });
  it('menolak jenis tak dikenal dan catatan >200 karakter', () => {
    expect(savingSchema.safeParse({ ...base, type: 'bonus' }).success).toBe(false);
    expect(savingSchema.safeParse({ ...base, notes: 'x'.repeat(201) }).success).toBe(false);
  });
});
