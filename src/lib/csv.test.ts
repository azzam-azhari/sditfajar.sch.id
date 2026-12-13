import { describe, expect, it } from 'vitest';
import { parseCsv } from './csv';

describe('parseCsv', () => {
  it('membaca header huruf kecil dan baris data', () => {
    const { headers, rows } = parseCsv('NIS,Name\r\n2026,Ahmad\r\n');
    expect(headers).toEqual(['nis', 'name']);
    expect(rows).toEqual([{ nis: '2026', name: 'Ahmad' }]);
  });
  it('membuang BOM', () => {
    expect(parseCsv('﻿nis,name\n1,a').headers).toEqual(['nis', 'name']);
  });
  it('mengenali pemisah titik koma', () => {
    expect(parseCsv('nis;name\n2026;Ahmad').rows).toEqual([{ nis: '2026', name: 'Ahmad' }]);
  });
  it('mendukung kolom ber-kutip dengan koma dan kutip ganda', () => {
    const { rows } = parseCsv('nis,address\n2026,"Jl. Margonda, Depok ""Raya"""');
    expect(rows[0].address).toBe('Jl. Margonda, Depok "Raya"');
  });
  it('mengabaikan baris kosong dan mengisi kolom yang hilang', () => {
    const { rows } = parseCsv('a,b,c\n\n1,2\n   \n');
    expect(rows).toEqual([{ a: '1', b: '2', c: '' }]);
  });
  it('mengembalikan kosong bila hanya header', () => {
    expect(parseCsv('a,b').rows).toEqual([]);
  });
});
