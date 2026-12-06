import { describe, expect, it } from 'vitest';
import { countAbsentWorkdays, countMissingCheckOut, settledUntil } from './teacher-attendance-recap';

// 6 Des 2026 = Minggu. Hari kerja Desember sampai kemarin: 1–4 Des (Selasa–Jumat).
const TODAY = '2026-12-06';

describe('aturan hitung presensi guru', () => {
  it('hari yang selesai: kemarin untuk bulan berjalan, akhir bulan untuk bulan lampau', () => {
    expect(settledUntil('2026-12', TODAY)).toBe('2026-12-05');
    expect(settledUntil('2026-11', TODAY)).toBe('2026-11-30');
    expect(settledUntil('2027-01', TODAY) < '2027-01-01').toBe(true);
  });

  it('alpa = hari kerja selesai tanpa presensi dan tanpa izin disetujui', () => {
    expect(countAbsentWorkdays('2026-12', new Set(), new Set(), TODAY)).toBe(4);
    expect(countAbsentWorkdays('2026-12', new Set(['2026-12-01']), new Set(['2026-12-02']), TODAY)).toBe(2);
    expect(countAbsentWorkdays('2027-01', new Set(), new Set(), TODAY)).toBe(0);
  });

  it('hari ini tidak dihitung tanpa check-out', () => {
    const days = [
      { date: '2026-12-04', hasCheckIn: true, hasCheckOut: false },
      { date: TODAY, hasCheckIn: true, hasCheckOut: false },
      { date: '2026-12-03', hasCheckIn: true, hasCheckOut: true },
    ];
    expect(countMissingCheckOut(days, '2026-12', TODAY)).toBe(1);
  });
});
