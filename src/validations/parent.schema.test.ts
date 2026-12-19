import { describe, expect, it } from 'vitest';
import { parentCsvRowSchema } from './import.schema';
import {
  createParentSchema,
  linkParentStudentSchema,
  updateParentPasswordSchema,
  updateParentSchema,
  updateParentStudentLinkSchema,
} from './parent.schema';

const ID = '3f2b8c1e-5d4a-4c3b-9a2e-1f0d7c6b5a49';
const STUDENT_ID = '22222222-2222-4222-8222-222222222222';

describe('createParentSchema', () => {
  const valid = { name: 'Hendra Pratama', phone: '081298765433' };

  it('menerima data minimal tanpa email, pekerjaan, alamat', () => {
    expect(createParentSchema.safeParse(valid).success).toBe(true);
    expect(createParentSchema.safeParse({ ...valid, email: '' }).success).toBe(true);
  });

  it.each([{ name: 'Ab' }, { phone: '0812' }, { email: 'bukan-email' }])('menolak %j', (patch) => {
    expect(createParentSchema.safeParse({ ...valid, ...patch }).success).toBe(false);
  });
});

describe('updateParentSchema', () => {
  const validUpdate = {
    id: ID,
    name: 'Hendra Pratama',
    gender: 'L' as const,
    phone: '081298765433',
    username: 'hendra.pratama',
    email: '',
    nik: '3276010101850001',
    birth_place: 'Depok',
    birth_date: '1985-04-12',
    religion: 'Islam' as const,
    last_education: 'D4/S1' as const,
    monthly_income: '5jt_10jt' as const,
    occupation: 'Wiraswasta',
    workplace: 'PT Maju Jaya',
    ktp_address: 'Jl. Margonda Raya No. 1',
    domicile_address: 'Jl. Margonda Raya No. 1',
    must_change_password: false,
    is_active: true,
  };

  it('menerima data lengkap dan menormalkan username ke huruf kecil', () => {
    const res = updateParentSchema.safeParse({ ...validUpdate, username: 'Hendra.P_01' });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.username).toBe('hendra.p_01');
      expect(res.data.email).toBeNull();
    }
  });

  it('memerlukan id UUID, status aktif, dan username valid', () => {
    expect(updateParentSchema.safeParse({ ...validUpdate, id: 'x' }).success).toBe(false);
    expect(updateParentSchema.safeParse({ ...validUpdate, is_active: undefined }).success).toBe(false);
    for (const bad of ['ab', 'ada spasi', 'email@domain.com', 'a'.repeat(31)]) {
      expect(updateParentSchema.safeParse({ ...validUpdate, username: bad }).success).toBe(false);
    }
  });

  it('menolak NIK salah format dan tanggal lahir masa depan', () => {
    expect(updateParentSchema.safeParse({ ...validUpdate, nik: '12345' }).success).toBe(false);
    expect(updateParentSchema.safeParse({ ...validUpdate, birth_date: '2099-01-01' }).success).toBe(false);
  });

  it('mengubah field opsional kosong menjadi null', () => {
    const res = updateParentSchema.safeParse({
      ...validUpdate,
      nik: '',
      alternate_phone: '',
      birth_date: '',
      password: '',
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.nik).toBeNull();
      expect(res.data.alternate_phone).toBeNull();
      expect(res.data.birth_date).toBeNull();
      expect(res.data.password).toBeNull();
    }
  });
});

describe('updateParentPasswordSchema & link schemas', () => {
  it('memvalidasi password baru 8–72 karakter tanpa spasi tepi', () => {
    expect(updateParentPasswordSchema.safeParse({ id: ID, password: 'Password123!' }).success).toBe(true);
    for (const bad of ['', '1234567', '        ', ' Password1', 'Password1 ']) {
      expect(updateParentPasswordSchema.safeParse({ id: ID, password: bad }).success).toBe(false);
    }
  });

  it('memvalidasi tautan dan ubah tautan anak', () => {
    const link = linkParentStudentSchema.safeParse({
      parent_id: ID,
      student_id: STUDENT_ID,
      relationship: 'Ayah',
      is_primary: true,
    });
    expect(link.success).toBe(true);

    expect(
      updateParentStudentLinkSchema.safeParse({ id: ID, relationship: 'Ibu', is_primary: false }).success
    ).toBe(true);
    expect(
      updateParentStudentLinkSchema.safeParse({ id: ID, relationship: 'Paman', is_primary: false }).success
    ).toBe(false);
  });
});

describe('parentCsvRowSchema', () => {
  const base = { parent_name: 'Siti Aminah', phone: '081298765434' };

  it('menerima baris tanpa anak (import Excel)', () => {
    expect(parentCsvRowSchema.safeParse(base).success).toBe(true);
    expect(parentCsvRowSchema.safeParse({ ...base, student_nis: '', relationship: '' }).success).toBe(true);
  });

  it('student_nis mewajibkan hubungan', () => {
    expect(parentCsvRowSchema.safeParse({ ...base, student_nis: '20260101' }).success).toBe(false);
    expect(parentCsvRowSchema.safeParse({ ...base, student_nis: '20260101', relationship: 'Ibu' }).success).toBe(true);
  });

  it('menolak hubungan di luar pilihan', () => {
    expect(parentCsvRowSchema.safeParse({ ...base, student_nis: '20260101', relationship: 'Paman' }).success).toBe(false);
  });
});
