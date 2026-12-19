import { describe, expect, it } from 'vitest';
import {
  calculateAge,
  composeTeacherFullName,
  extractImagesStoragePath,
  splitFullName,
  suggestUsername,
} from './teacher';

describe('calculateAge', () => {
  it('menghitung umur tepat pada hari ulang tahun', () => {
    const res = calculateAge('1992-12-19', new Date(2026, 11, 19));
    expect(res).toEqual({ years: 34, months: 0, label: '34 tahun' });
  });

  it('mengurangi 1 bulan jika tanggal pada bulan berjalan belum tercapai', () => {
    const res = calculateAge('1992-12-20', new Date(2026, 11, 19));
    expect(res).toEqual({ years: 33, months: 11, label: '33 tahun 11 bulan' });
  });

  it('menghitung tahun dan bulan dengan benar', () => {
    const res = calculateAge('1990-05-10', new Date(2026, 11, 19));
    expect(res).toEqual({ years: 36, months: 7, label: '36 tahun 7 bulan' });
  });

  it('menangani tanggal kabisat 29 Februari', () => {
    expect(calculateAge('2000-02-29', new Date(2026, 1, 28))).toEqual({
      years: 25,
      months: 11,
      label: '25 tahun 11 bulan',
    });
    expect(calculateAge('2000-02-29', new Date(2026, 2, 1))).toEqual({
      years: 26,
      months: 0,
      label: '26 tahun',
    });
  });

  it('mengembalikan < 1 bulan jika kurang dari sebulan', () => {
    expect(calculateAge('2026-12-10', new Date(2026, 11, 19))).toEqual({
      years: 0,
      months: 0,
      label: '< 1 bulan',
    });
  });

  it('mengembalikan null untuk tanggal masa depan, kosong, atau tidak valid', () => {
    expect(calculateAge('2026-12-20', new Date(2026, 11, 19))).toBeNull();
    expect(calculateAge('2025-02-30', new Date(2026, 11, 19))).toBeNull();
    expect(calculateAge('', new Date(2026, 11, 19))).toBeNull();
    expect(calculateAge(null, new Date(2026, 11, 19))).toBeNull();
  });
});

describe('composeTeacherFullName & splitFullName', () => {
  it('merakit nama lengkap dengan gelar depan dan belakang', () => {
    expect(
      composeTeacherFullName({
        titlePrefix: 'Ustadz',
        firstName: 'Ahmad',
        lastName: 'Fauzi',
        titleSuffix: 'S.Pd.I',
      })
    ).toBe('Ustadz Ahmad Fauzi, S.Pd.I');
  });

  it('tidak menggandakan koma jika gelar belakang sudah diawali koma', () => {
    expect(
      composeTeacherFullName({
        firstName: 'Siti',
        lastName: 'Aisyah',
        titleSuffix: ', M.Pd.',
      })
    ).toBe('Siti Aisyah, M.Pd.');
  });

  it('merakit nama satu kata tanpa spasi tambahan', () => {
    expect(composeTeacherFullName({ firstName: 'Suharto', lastName: '' })).toBe('Suharto');
  });

  it('memecah nama lengkap menjadi nama depan dan belakang', () => {
    expect(splitFullName('Ahmad Fauzi Hidayat')).toEqual({
      firstName: 'Ahmad',
      lastName: 'Fauzi Hidayat',
    });
    expect(splitFullName('Suharto')).toEqual({
      firstName: 'Suharto',
      lastName: '',
    });
  });
});

describe('suggestUsername', () => {
  it('membentuk username huruf kecil valid dari nama depan dan belakang', () => {
    expect(suggestUsername('Ahmad', 'Fauzi')).toBe('ahmad.fauzi');
  });

  it('fallback ke bagian lokal email bila nama terlalu pendek', () => {
    expect(suggestUsername('A', '', 'ust.ahmad@sditfajar.sch.id')).toBe('ust.ahmad');
  });
});

describe('extractImagesStoragePath', () => {
  it('mengekstrak path object dari URL publik Supabase dan membuang query string', () => {
    const url =
      'https://ozxrwjtilmiuagbgdbxb.supabase.co/storage/v1/object/public/images/avatars/teachers/abc-123?v=1734580000';
    expect(extractImagesStoragePath(url)).toBe('avatars/teachers/abc-123');
  });

  it('menolak URL luar, path traversal, atau nilai kosong', () => {
    expect(extractImagesStoragePath('https://example.com/photo.png')).toBeNull();
    expect(
      extractImagesStoragePath(
        'https://ozxrwjtilmiuagbgdbxb.supabase.co/storage/v1/object/public/images/avatars/../secret'
      )
    ).toBeNull();
    expect(extractImagesStoragePath(null)).toBeNull();
  });
});
