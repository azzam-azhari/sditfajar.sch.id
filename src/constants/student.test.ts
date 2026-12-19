import { describe, expect, it } from 'vitest';
import { resolveStudentStatus, suggestStudentUsername } from './student';

describe('resolveStudentStatus', () => {
  it('mengembalikan status valid jika tersedia', () => {
    expect(resolveStudentStatus('lulus', false)).toBe('lulus');
    expect(resolveStudentStatus('pindah', false)).toBe('pindah');
    expect(resolveStudentStatus('aktif', true)).toBe('aktif');
  });

  it('fallback ke is_active jika status null atau tidak dikenal', () => {
    expect(resolveStudentStatus(null, true)).toBe('aktif');
    expect(resolveStudentStatus(undefined, false)).toBe('nonaktif');
    expect(resolveStudentStatus('tidak_valid', false)).toBe('nonaktif');
  });
});

describe('suggestStudentUsername', () => {
  it('membentuk username dari maksimal 2 kata pertama nama lengkap', () => {
    expect(suggestStudentUsername('Gibran Altair Santoso', '20260106')).toBe('gibran.altair');
    expect(suggestStudentUsername('Alya Fauziah', '20260101')).toBe('alya.fauziah');
  });

  it('fallback ke NIS bila nama terlalu pendek', () => {
    expect(suggestStudentUsername('Al', '20260109')).toBe('20260109');
  });
});
