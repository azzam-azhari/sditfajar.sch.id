import { describe, expect, it } from 'vitest';
import {
  updateAdminProfileSchema,
  updateParentProfileSchema,
  updateStudentProfileSchema,
  updateTeacherProfileSchema,
} from './profile.schema';

describe('updateAdminProfileSchema', () => {
  it('accepts valid payload and normalizes username/email/empty phone', () => {
    const res = updateAdminProfileSchema.safeParse({
      name: '  Admin Utama  ',
      username: '  Admin.Sekolah  ',
      email: '  ADMIN@SDITFAJAR.SCH.ID  ',
      phone: '   ',
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.name).toBe('Admin Utama');
      expect(res.data.username).toBe('admin.sekolah');
      expect(res.data.email).toBe('admin@sditfajar.sch.id');
      expect(res.data.phone).toBeNull();
    }
  });

  it('rejects invalid username characters and short phone', () => {
    expect(
      updateAdminProfileSchema.safeParse({
        name: 'Admin Sekolah',
        username: 'admin spasi!',
        email: 'admin@sditfajar.sch.id',
      }).success
    ).toBe(false);

    expect(
      updateAdminProfileSchema.safeParse({
        name: 'Admin Sekolah',
        username: 'admin',
        email: 'admin@sditfajar.sch.id',
        phone: '0812',
      }).success
    ).toBe(false);
  });

  it('strips unexpected privileged fields', () => {
    const res = updateAdminProfileSchema.safeParse({
      name: 'Admin Sekolah',
      username: 'admin',
      email: 'admin@sditfajar.sch.id',
      role: 'super_admin',
      is_active: false,
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect('role' in res.data).toBe(false);
      expect('is_active' in res.data).toBe(false);
    }
  });
});

describe('updateTeacherProfileSchema', () => {
  it('accepts valid teacher self-edit payload and coerces empty strings to null', () => {
    const res = updateTeacherProfileSchema.safeParse({
      title_prefix: 'Ust.',
      title_suffix: 'S.Pd.',
      gender: 'L',
      phone: '081234567890',
      bio: 'Pengajar kelas 1',
      nik: '3201010101900001',
      birth_place: 'Bogor',
      birth_date: '1990-05-12',
      religion: 'Islam',
      marital_status: 'menikah',
      blood_type: 'O',
      ktp_address: 'Jl. Mawar No. 1',
      domicile_address: '',
      emergency_contact_name: 'Siti',
      emergency_contact_relation: 'Istri',
      emergency_contact_phone: '081299998888',
      last_education: 'D4/S1',
      education_major: 'PAI',
      university: 'UIN Jakarta',
      specialization: 'Tahfidz',
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.domicile_address).toBeNull();
      expect(res.data.nik).toBe('3201010101900001');
    }
  });

  it('rejects invalid NIK, invalid calendar date, and future birth date', () => {
    expect(updateTeacherProfileSchema.safeParse({ nik: '12345' }).success).toBe(false);
    expect(updateTeacherProfileSchema.safeParse({ nik: '320101010190000A' }).success).toBe(false);
    expect(updateTeacherProfileSchema.safeParse({ birth_date: '2025-02-30' }).success).toBe(false);
    expect(updateTeacherProfileSchema.safeParse({ birth_date: '2099-01-01' }).success).toBe(false);
  });
});

describe('updateParentProfileSchema', () => {
  it('accepts valid parent payload and allows empty optional email', () => {
    const res = updateParentProfileSchema.safeParse({
      name: 'Budi Santoso',
      gender: 'L',
      nik: '',
      birth_place: 'Bandung',
      birth_date: '1985-08-20',
      religion: 'Islam',
      last_education: 'D4/S1',
      phone: '081234567890',
      alternate_phone: '',
      email: '  ',
      ktp_address: 'Jl. Kenanga',
      domicile_address: 'Jl. Kenanga',
      occupation: 'Wiraswasta',
      workplace: 'CV Maju',
      monthly_income: '5jt_10jt',
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.nik).toBeNull();
      expect(res.data.alternate_phone).toBeNull();
      expect(res.data.email).toBeNull();
    }
  });

  it('rejects missing phone and invalid email format', () => {
    expect(
      updateParentProfileSchema.safeParse({
        name: 'Budi Santoso',
        phone: '',
      }).success
    ).toBe(false);

    expect(
      updateParentProfileSchema.safeParse({
        name: 'Budi Santoso',
        phone: '081234567890',
        email: 'bukan-email',
      }).success
    ).toBe(false);
  });
});

describe('updateStudentProfileSchema', () => {
  it('accepts valid values and parses comma decimals for weight_kg', () => {
    const res = updateStudentProfileSchema.safeParse({
      nickname: 'Aisyah',
      hobby: 'Membaca',
      transportation: 'antar_jemput',
      height_cm: '132',
      weight_kg: '28,5',
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.height_cm).toBe(132);
      expect(res.data.weight_kg).toBe(28.5);
    }
  });

  it('accepts empty strings as null and rejects out-of-range measurements', () => {
    const emptyRes = updateStudentProfileSchema.safeParse({
      nickname: '',
      hobby: '',
      transportation: '',
      height_cm: '',
      weight_kg: '',
    });
    expect(emptyRes.success).toBe(true);
    if (emptyRes.success) {
      expect(emptyRes.data.nickname).toBeNull();
      expect(emptyRes.data.height_cm).toBeNull();
      expect(emptyRes.data.weight_kg).toBeNull();
    }

    expect(updateStudentProfileSchema.safeParse({ height_cm: 20 }).success).toBe(false);
    expect(updateStudentProfileSchema.safeParse({ height_cm: 250 }).success).toBe(false);
    expect(updateStudentProfileSchema.safeParse({ height_cm: 120.5 }).success).toBe(false);
    expect(updateStudentProfileSchema.safeParse({ weight_kg: 2 }).success).toBe(false);
    expect(updateStudentProfileSchema.safeParse({ weight_kg: 200 }).success).toBe(false);
  });
});
