import { describe, expect, it } from 'vitest';
import { jakartaIsoDow, jakartaMonth, jakartaToday, jakartaYear, monthRange, msUntilNextJakartaYear, resolveMonthYearFilter } from './date';

describe('tanggal Asia/Jakarta (UTC+7)', () => {
  it('pukul 23.30 UTC sudah hari berikutnya di Jakarta', () => {
    const d = new Date('2026-11-21T23:30:00Z'); // 22 Nov 06.30 WIB
    expect(jakartaToday(d)).toBe('2026-11-22');
  });

  it('pukul 16.59 UTC masih hari yang sama di Jakarta', () => {
    const d = new Date('2026-11-22T16:59:00Z'); // 22 Nov 23.59 WIB
    expect(jakartaToday(d)).toBe('2026-11-22');
  });

  it('hari ISO: Minggu = 7, Senin = 1', () => {
    expect(jakartaIsoDow(new Date('2026-11-22T03:00:00Z'))).toBe(7);
    expect(jakartaIsoDow(new Date('2026-11-22T17:30:00Z'))).toBe(1); // Senin 00.30 WIB
  });

  it('bulan berganti mengikuti WIB', () => {
    expect(jakartaMonth(new Date('2026-11-30T18:00:00Z'))).toBe('2026-12');
  });

  it('tahun dan sisa waktu berganti tepat pada 00:00:00 WIB 1 Januari', () => {
    const beforeNewYear = new Date('2026-12-31T16:59:59.000Z'); // 31 Des 2026 23:59:59 WIB
    expect(jakartaYear(beforeNewYear)).toBe(2026);
    expect(msUntilNextJakartaYear(beforeNewYear)).toBe(1000);

    const newYear = new Date('2026-12-31T17:00:00.000Z'); // 1 Jan 2027 00:00:00 WIB
    expect(jakartaYear(newYear)).toBe(2027);
    expect(msUntilNextJakartaYear(newYear)).toBe(365 * 86_400_000);

    const leapYearStart = new Date('2028-01-01T00:00:00+07:00'); // Tahun kabisat 2028
    expect(jakartaYear(leapYearStart)).toBe(2028);
    expect(msUntilNextJakartaYear(leapYearStart)).toBe(366 * 86_400_000);
  });
});

describe('monthRange', () => {
  it('Februari tahun kabisat', () => {
    expect(monthRange('2028-02')).toEqual({ start: '2028-02-01', end: '2028-02-29' });
  });

  it('November 30 hari', () => {
    expect(monthRange('2026-11')).toEqual({ start: '2026-11-01', end: '2026-11-30' });
  });
});

describe('resolveMonthYearFilter', () => {
  const today = '2026-12-14';
  it('tanpa parameter = tahun & bulan berjalan', () => {
    expect(resolveMonthYearFilter({}, today)).toEqual({ year: '2026', month: '12' });
  });
  it('tahun lain tanpa bulan = setahun penuh', () => {
    expect(resolveMonthYearFilter({ tahun: '2025' }, today)).toEqual({ year: '2025', month: null });
  });
  it('tahun=semua mengosongkan bulan juga', () => {
    expect(resolveMonthYearFilter({ tahun: 'semua', bulan: '03' }, today)).toEqual({ year: null, month: null });
  });
  it('bulan=semua pada tahun berjalan = setahun penuh', () => {
    expect(resolveMonthYearFilter({ tahun: '2026', bulan: 'semua' }, today)).toEqual({ year: '2026', month: null });
  });
  it('bulan valid dipakai; nilai ngawur jatuh ke default', () => {
    expect(resolveMonthYearFilter({ tahun: '2026', bulan: '03' }, today)).toEqual({ year: '2026', month: '03' });
    expect(resolveMonthYearFilter({ tahun: 'abc', bulan: '13' }, today)).toEqual({ year: '2026', month: '12' });
  });
});
