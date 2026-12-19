import { describe, expect, it } from 'vitest';
import { MONTHLY_INCOME_OPTIONS, MONTHLY_INCOME_VALUES, suggestParentUsername } from './parent';

describe('suggestParentUsername', () => {
  it('membentuk username huruf kecil valid dari maksimal 2 kata pertama nama', () => {
    expect(suggestParentUsername('Hendra Pratama Putra', '081298765433')).toBe('hendra.pratama');
    expect(suggestParentUsername('Siti Aminah', '081298765434')).toBe('siti.aminah');
  });

  it('fallback ke nomor HP bila nama terlalu pendek', () => {
    expect(suggestParentUsername('Al', '081298765434')).toBe('081298765434');
  });
});

describe('MONTHLY_INCOME_OPTIONS', () => {
  it('menyediakan label untuk setiap nilai penghasilan', () => {
    expect(MONTHLY_INCOME_OPTIONS.map((o) => o.value)).toEqual([...MONTHLY_INCOME_VALUES]);
  });
});
