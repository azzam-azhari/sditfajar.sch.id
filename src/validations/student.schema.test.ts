import { describe, expect, it } from 'vitest';
import {
  createStudentSchema,
  updateStudentPasswordSchema,
  updateStudentSchema,
} from './student.schema';

const baseCreate = {
  name: 'Ahmad Fajar',
  nis: '20260001',
  gender: 'L' as const,
  birth_place: 'Depok',
  birth_date: '2019-05-01',
};

const baseUpdate = {
  id: '11111111-1111-4111-8111-111111111111',
  ...baseCreate,
  nickname: 'Fajar',
  nisn: '0012345678',
  status: 'aktif' as const,
  username: 'ahmad.fajar',
  must_change_password: false,
  nik: '3276010105190001',
  kk_number: '3276010101100001',
  religion: 'Islam' as const,
  citizenship: 'WNI' as const,
  child_number: 1,
  total_siblings: 2,
  living_with: 'orang_tua' as const,
  transportation: 'antar_jemput' as const,
  kk_address: 'Jl. Margonda Raya No. 1, Depok',
  domicile_address: 'Jl. Margonda Raya No. 1, Depok',
  blood_type: 'O' as const,
  height_cm: 120,
  weight_kg: 24.5,
  has_kip: false,
};

describe('createStudentSchema', () => {
  it('menerima data lengkap tanpa rombel', () => {
    expect(createStudentSchema.safeParse(baseCreate).success).toBe(true);
  });
  it('menerima rombel uuid atau null', () => {
    expect(
      createStudentSchema.safeParse({
        ...baseCreate,
        classroom_id: '22222222-2222-4222-8222-222222222222',
      }).success
    ).toBe(true);
    expect(createStudentSchema.safeParse({ ...baseCreate, classroom_id: null }).success).toBe(true);
  });
  it.each([
    { nis: '123' },
    { name: 'Al' },
    { gender: 'X' },
    { birth_date: '01-05-2019' },
    { birth_date: '2099-05-01' },
    { classroom_id: 'bukan-uuid' },
  ])('menolak %j', (patch) => {
    expect(createStudentSchema.safeParse({ ...baseCreate, ...patch }).success).toBe(false);
  });
});

describe('updateStudentSchema', () => {
  it('menerima data lengkap dan menormalkan username ke huruf kecil', () => {
    const res = updateStudentSchema.safeParse({ ...baseUpdate, username: 'Ahmad.Fajar_01' });
    expect(res.success).toBe(true);
    if (res.success) expect(res.data.username).toBe('ahmad.fajar_01');
  });

  it('menerima seluruh 6 status murid dan menolak status tidak dikenal', () => {
    for (const status of ['aktif', 'lulus', 'pindah', 'cuti', 'keluar', 'nonaktif']) {
      expect(updateStudentSchema.safeParse({ ...baseUpdate, status }).success).toBe(true);
    }
    expect(updateStudentSchema.safeParse({ ...baseUpdate, status: 'lainnya' }).success).toBe(false);
  });

  it('menolak username tidak valid, NIK/KK/NISN salah panjang, atau tanggal lahir masa depan', () => {
    for (const bad of ['ab', 'ada spasi', 'email@siswa.sch.id', 'a'.repeat(31)]) {
      expect(updateStudentSchema.safeParse({ ...baseUpdate, username: bad }).success).toBe(false);
    }
    expect(updateStudentSchema.safeParse({ ...baseUpdate, nik: '12345' }).success).toBe(false);
    expect(updateStudentSchema.safeParse({ ...baseUpdate, kk_number: '12345' }).success).toBe(false);
    expect(updateStudentSchema.safeParse({ ...baseUpdate, nisn: '12345' }).success).toBe(false);
    expect(updateStudentSchema.safeParse({ ...baseUpdate, birth_date: '2099-01-01' }).success).toBe(false);
  });

  it('mengizinkan string kosong pada field opsional menjadi null', () => {
    const res = updateStudentSchema.safeParse({
      ...baseUpdate,
      nik: '',
      kk_number: '',
      nisn: '',
      child_number: '',
      height_cm: '',
      weight_kg: '',
      password: '',
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.nik).toBeNull();
      expect(res.data.kk_number).toBeNull();
      expect(res.data.nisn).toBeNull();
      expect(res.data.child_number).toBeNull();
      expect(res.data.height_cm).toBeNull();
      expect(res.data.weight_kg).toBeNull();
      expect(res.data.password).toBeNull();
    }
  });
});

describe('updateStudentPasswordSchema', () => {
  it('menerima password 8–72 karakter dan menolak yang terlalu pendek atau ber-spasi tepi', () => {
    const id = '11111111-1111-4111-8111-111111111111';
    expect(updateStudentPasswordSchema.safeParse({ id, password: 'Password123!' }).success).toBe(true);
    for (const bad of ['', '1234567', '        ', ' Password1', 'Password1 ']) {
      expect(updateStudentPasswordSchema.safeParse({ id, password: bad }).success).toBe(false);
    }
  });
});
