import { describe, expect, it } from 'vitest';
import {
  FACILITY_CATEGORIES,
  FACILITY_CONDITIONS,
  facilitySchema,
} from './facility.schema';

describe('facilitySchema', () => {
  it('accepts minimal valid payload and normalizes missing optionals to null', () => {
    const parsed = facilitySchema.safeParse({
      name: '  Ruang Kelas 1-A  ',
      category: 'ruang_kelas',
      condition: 'baik',
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({
        name: 'Ruang Kelas 1-A',
        category: 'ruang_kelas',
        condition: 'baik',
        area_m2: null,
        capacity: null,
        location: null,
        description: null,
      });
    }
  });

  it('accepts full valid payload including decimal area_m2 without float issues', () => {
    const parsed = facilitySchema.safeParse({
      name: 'Laboratorium Komputer',
      category: 'laboratorium',
      condition: 'rusak_ringan',
      area_m2: 64.55,
      capacity: '32 siswa',
      location: 'Lantai 2',
      description: 'Tersedia 20 unit komputer.',
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.area_m2).toBe(64.55);
      expect(parsed.data.capacity).toBe('32 siswa');
      expect(parsed.data.location).toBe('Lantai 2');
      expect(parsed.data.description).toBe('Tersedia 20 unit komputer.');
    }
  });

  it('normalizes whitespace-only optional fields to null', () => {
    const parsed = facilitySchema.safeParse({
      name: 'Perpustakaan',
      category: 'perpustakaan',
      condition: 'baik',
      area_m2: null,
      capacity: '   ',
      location: '',
      description: '  \n ',
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.capacity).toBeNull();
      expect(parsed.data.location).toBeNull();
      expect(parsed.data.description).toBeNull();
    }
  });

  it('accepts every defined category and condition', () => {
    for (const category of FACILITY_CATEGORIES) {
      for (const condition of FACILITY_CONDITIONS) {
        const res = facilitySchema.safeParse({
          name: 'Fasilitas Uji',
          category,
          condition,
        });
        expect(res.success).toBe(true);
      }
    }
  });

  it('rejects short or overly long names', () => {
    expect(
      facilitySchema.safeParse({ name: 'A', category: 'ruang_kelas', condition: 'baik' }).success
    ).toBe(false);
    expect(
      facilitySchema.safeParse({ name: '   ', category: 'ruang_kelas', condition: 'baik' }).success
    ).toBe(false);
    expect(
      facilitySchema.safeParse({
        name: 'X'.repeat(151),
        category: 'ruang_kelas',
        condition: 'baik',
      }).success
    ).toBe(false);
  });

  it('rejects invalid category and condition', () => {
    expect(
      facilitySchema.safeParse({
        name: 'Ruang Uji',
        category: 'tidak_ada',
        condition: 'baik',
      }).success
    ).toBe(false);
    expect(
      facilitySchema.safeParse({
        name: 'Ruang Uji',
        category: 'ruang_kelas',
        condition: 'hancur',
      }).success
    ).toBe(false);
  });

  it('rejects invalid area_m2 values', () => {
    for (const badArea of [0, -10, 100000.01, Number.NaN, Number.POSITIVE_INFINITY, 12.345]) {
      const res = facilitySchema.safeParse({
        name: 'Ruang Uji',
        category: 'ruang_kelas',
        condition: 'baik',
        area_m2: badArea,
      });
      expect(res.success).toBe(false);
    }
  });

  it('rejects overly long optional text fields', () => {
    expect(
      facilitySchema.safeParse({
        name: 'Ruang Uji',
        category: 'ruang_kelas',
        condition: 'baik',
        capacity: 'a'.repeat(101),
      }).success
    ).toBe(false);
    expect(
      facilitySchema.safeParse({
        name: 'Ruang Uji',
        category: 'ruang_kelas',
        condition: 'baik',
        location: 'a'.repeat(151),
      }).success
    ).toBe(false);
    expect(
      facilitySchema.safeParse({
        name: 'Ruang Uji',
        category: 'ruang_kelas',
        condition: 'baik',
        description: 'a'.repeat(1001),
      }).success
    ).toBe(false);
  });
});
