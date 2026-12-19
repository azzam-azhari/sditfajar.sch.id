import { describe, expect, it } from 'vitest';
import { updateTeacherPasswordSchema, updateTeacherSchema } from './teacher.schema';

const BASE_TEACHER = {
  id: '11111111-1111-4111-8111-111111111111',
  username: 'ahmad.fauzi',
  first_name: 'Ahmad',
  last_name: 'Fauzi',
  title_prefix: 'Ustadz',
  title_suffix: 'S.Pd.I',
  email: 'ahmad@sditfajar.sch.id',
  must_change_password: false,
  nuptk: '1234567890123456',
  phone: '081234567890',
  status: 'aktif' as const,
  gender: 'L' as const,
  nik: '3276010101900001',
  birth_place: 'Depok',
  birth_date: '1990-01-01',
  religion: 'Islam' as const,
  marital_status: 'menikah' as const,
  blood_type: 'O' as const,
  ktp_address: 'Jl. Margonda Raya No. 1, Depok',
  domicile_address: 'Jl. Margonda Raya No. 1, Depok',
  emergency_contact_name: 'Siti Aminah',
  emergency_contact_relation: 'Istri',
  emergency_contact_phone: '081298765432',
  employment_type: 'gty' as const,
  niy: '2020.001',
  join_date: '2020-07-15',
  last_education: 'D4/S1' as const,
  education_major: 'Pendidikan Agama Islam',
  university: 'UIN Syarif Hidayatullah',
  specialization: 'Tahfidz & PAI',
  is_certified: false,
  nrg: '',
  bio: null,
};

describe('teacher.schema password validation', () => {
  it('mengizinkan password kosong atau null saat edit data penuh', () => {
    expect(updateTeacherSchema.safeParse({ ...BASE_TEACHER, password: '' }).success).toBe(true);
    expect(updateTeacherSchema.safeParse({ ...BASE_TEACHER, password: null }).success).toBe(true);
    expect(updateTeacherSchema.safeParse(BASE_TEACHER).success).toBe(true);
  });

  it('menerima password valid 8–72 karakter tanpa spasi tepi', () => {
    expect(updateTeacherSchema.safeParse({ ...BASE_TEACHER, password: 'Password123!' }).success).toBe(true);
    expect(
      updateTeacherPasswordSchema.safeParse({
        id: BASE_TEACHER.id,
        password: 'a'.repeat(72),
      }).success
    ).toBe(true);
  });

  it('menolak password < 8 karakter, > 72 karakter, hanya spasi, atau ber-spasi di awal/akhir', () => {
    for (const bad of ['1234567', 'a'.repeat(73), '        ', ' Password1', 'Password1 ']) {
      expect(updateTeacherSchema.safeParse({ ...BASE_TEACHER, password: bad }).success).toBe(false);
      expect(updateTeacherPasswordSchema.safeParse({ id: BASE_TEACHER.id, password: bad }).success).toBe(false);
    }
  });

  it('mewajibkan password pada updateTeacherPasswordSchema', () => {
    expect(updateTeacherPasswordSchema.safeParse({ id: BASE_TEACHER.id, password: '' }).success).toBe(false);
  });
});

describe('teacher.schema biodata & username validation', () => {
  it('menormalkan username menjadi huruf kecil dan menolak format tidak valid', () => {
    const parsed = updateTeacherSchema.safeParse({ ...BASE_TEACHER, username: 'Ust.Ahmad_01' });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.username).toBe('ust.ahmad_01');

    for (const bad of ['ab', 'ada spasi', 'email@domain.com', 'a'.repeat(31)]) {
      expect(updateTeacherSchema.safeParse({ ...BASE_TEACHER, username: bad }).success).toBe(false);
    }
  });

  it('menerima nama belakang kosong untuk nama satu kata dan menolak nama depan terlalu pendek', () => {
    const parsed = updateTeacherSchema.safeParse({ ...BASE_TEACHER, first_name: 'Suharto', last_name: '' });
    expect(parsed.success).toBe(true);
    expect(updateTeacherSchema.safeParse({ ...BASE_TEACHER, first_name: 'A' }).success).toBe(false);
  });

  it('menerima semua 7 status guru dan menolak status tak dikenal', () => {
    for (const status of ['aktif', 'cuti', 'tugas_belajar', 'mutasi', 'pensiun', 'mengundurkan_diri', 'nonaktif']) {
      expect(updateTeacherSchema.safeParse({ ...BASE_TEACHER, status }).success).toBe(true);
    }
    expect(updateTeacherSchema.safeParse({ ...BASE_TEACHER, status: 'lainnya' }).success).toBe(false);
  });

  it('memvalidasi NIK 16 digit bila diisi dan mengubah string kosong menjadi null', () => {
    const emptyNik = updateTeacherSchema.safeParse({ ...BASE_TEACHER, nik: '' });
    expect(emptyNik.success).toBe(true);
    if (emptyNik.success) expect(emptyNik.data.nik).toBeNull();

    expect(updateTeacherSchema.safeParse({ ...BASE_TEACHER, nik: '12345' }).success).toBe(false);
    expect(updateTeacherSchema.safeParse({ ...BASE_TEACHER, nik: '327601010190000A' }).success).toBe(false);
  });

  it('menolak tanggal lahir masa depan dan tanggal kalender tidak valid', () => {
    expect(updateTeacherSchema.safeParse({ ...BASE_TEACHER, birth_date: '2099-01-01' }).success).toBe(false);
    expect(updateTeacherSchema.safeParse({ ...BASE_TEACHER, birth_date: '1990-02-30' }).success).toBe(false);
  });
});
