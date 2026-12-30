import { describe, expect, it } from 'vitest';
import { PERMISSIONS } from '@/constants/permissions';
import {
  DASHBOARD_MODULES,
  PERIOD_RESET_SUMMARY,
  PERMISSION_DOCS,
  ROLE_DOCS,
  STORAGE_BUCKETS,
  matchesDocQuery,
} from './project-docs';

describe('project-docs consistency', () => {
  it('mendokumentasikan seluruh permission di katalog PERMISSIONS tanpa tercecer', () => {
    const documentedCodes = PERMISSION_DOCS.map((p) => p.code);
    expect(new Set(documentedCodes).size).toBe(documentedCodes.length);
    for (const perm of PERMISSIONS) {
      expect(documentedCodes).toContain(perm);
    }
    expect(documentedCodes).toHaveLength(PERMISSIONS.length);
  });

  it('mencakup 5 role resmi dan seluruh 4 kategori dampak ganti periode', () => {
    expect(ROLE_DOCS.map((r) => r.role)).toEqual([
      'super_admin',
      'admin',
      'guru',
      'murid',
      'wali_murid',
    ]);

    expect(PERIOD_RESET_SUMMARY.map((c) => c.id)).toEqual([
      'semester',
      'academic_year',
      'monthly',
      'cumulative',
    ]);
    for (const category of PERIOD_RESET_SUMMARY) {
      expect(category.items.length).toBeGreaterThan(0);
    }
  });

  it('memiliki daftar modul dashboard dan bucket storage yang valid', () => {
    expect(DASHBOARD_MODULES.length).toBeGreaterThan(0);
    expect(STORAGE_BUCKETS.length).toBe(7);
  });
});

describe('matchesDocQuery', () => {
  it('mengembalikan true untuk kueri kosong atau hanya spasi', () => {
    expect(matchesDocQuery('', 'abc')).toBe(true);
    expect(matchesDocQuery('   ', 'abc')).toBe(true);
  });

  it('mencocokkan teks secara case-insensitive di berbagai field', () => {
    expect(matchesDocQuery('tabungan', 'Keuangan', 'Tabungan Siswa', null)).toBe(true);
    expect(matchesDocQuery('PERIODE.KELOLA', 'periode.kelola', undefined)).toBe(true);
    expect(matchesDocQuery('tidak-ada', 'Tabungan Siswa', 'SPP')).toBe(false);
  });
});
