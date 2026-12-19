import { describe, expect, it } from 'vitest';
import {
  parentCsvRowSchema,
  studentCsvRowSchema,
  teacherCsvRowSchema,
} from './import.schema';

describe('teacherCsvRowSchema (v2.0 + v1.0 compat)', () => {
  it('accepts full v2.0 teacher row and composes full name', () => {
    const res = teacherCsvRowSchema.safeParse({
      nuptk: '9876543210123456',
      first_name: 'Abdullah',
      last_name: 'Mansur',
      title_prefix: 'Ustadz',
      title_suffix: 'S.Pd.I',
      email: 'ABDULLAH@SDIT-FAJAR.SCH.ID',
      username: '  Abdullah.M ',
      phone: '081298765431',
      gender: 'L',
      nik: '3276010101900001',
      birth_place: 'Depok',
      birth_date: '1990-05-12',
      religion: 'Islam',
      marital_status: 'menikah',
      blood_type: 'O',
      ktp_address: 'Jl. Mawar No. 1',
      domicile_address: 'Jl. Melati No. 2',
      emergency_contact_name: 'Aisyah',
      emergency_contact_relation: 'Istri',
      emergency_contact_phone: '081200001111',
      status: 'aktif',
      employment_type: 'gty',
      niy: '2020.001',
      join_date: '2020-07-15',
      last_education: 'D4/S1',
      education_major: 'PAI',
      university: 'UIN Jakarta',
      specialization: 'Tahfidz',
      is_certified: 'ya',
      nrg: '123456789012',
      bio: 'Pengajar Al-Quran',
    });

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.name).toBe('Ustadz Abdullah Mansur, S.Pd.I');
      expect(res.data.email).toBe('abdullah@sdit-fajar.sch.id');
      expect(res.data.username).toBe('abdullah.m');
      expect(res.data.is_certified).toBe(true);
      expect(res.data.nrg).toBe('123456789012');
    }
  });

  it('clears nrg when is_certified is false/tidak', () => {
    const res = teacherCsvRowSchema.safeParse({
      nuptk: '9876543210123456',
      first_name: 'Nurul',
      email: 'nurul@sdit-fajar.sch.id',
      phone: '081298765432',
      is_certified: 'tidak',
      nrg: '999999999999',
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.is_certified).toBe(false);
      expect(res.data.nrg).toBeNull();
    }
  });

  it('supports legacy v1.0 name column and splits first/last name', () => {
    const res = teacherCsvRowSchema.safeParse({
      nuptk: '9876543210123456',
      name: 'Ahmad Fauzi',
      email: 'ahmad@sdit-fajar.sch.id',
      phone: '081298765433',
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.first_name).toBe('Ahmad');
      expect(res.data.last_name).toBe('Fauzi');
      expect(res.data.name).toBe('Ahmad Fauzi');
      expect(res.data.status).toBe('aktif');
    }
  });

  it('rejects missing name, invalid NIK, and unrecognized boolean', () => {
    expect(
      teacherCsvRowSchema.safeParse({
        nuptk: '9876543210123456',
        email: 'a@b.com',
        phone: '081298765433',
      }).success
    ).toBe(false);

    expect(
      teacherCsvRowSchema.safeParse({
        nuptk: '9876543210123456',
        first_name: 'Ahmad',
        email: 'a@b.com',
        phone: '081298765433',
        nik: '12345',
      }).success
    ).toBe(false);

    expect(
      teacherCsvRowSchema.safeParse({
        nuptk: '9876543210123456',
        first_name: 'Ahmad',
        email: 'a@b.com',
        phone: '081298765433',
        is_certified: 'mungkin',
      }).success
    ).toBe(false);
  });
});

describe('studentCsvRowSchema (v2.0 + v1.0 compat)', () => {
  it('accepts full v2.0 student row and parses comma decimals', () => {
    const res = studentCsvRowSchema.safeParse({
      nis: '20260101',
      name: 'Ahmad Fatih Pratama',
      gender: 'L',
      birth_place: 'Depok',
      birth_date: '2019-05-12',
      nisn: '0123456789',
      nickname: 'Fatih',
      username: 'fatih.26',
      nik: '3276011205190001',
      kk_number: '3276010101100001',
      birth_certificate_number: 'AK-12345',
      religion: 'Islam',
      citizenship: 'WNI',
      child_number: '1',
      total_siblings: '2',
      living_with: 'orang_tua',
      transportation: 'antar_jemput',
      kk_address: 'Jl. Margonda No. 45',
      domicile_address: 'Jl. Margonda No. 45',
      classroom_name: 'Kelas 1',
      status: 'aktif',
      enrollment_date: '2026-07-13',
      previous_school: 'TK Islam Al-Azhar',
      has_kip: 'ya',
      kip_number: 'KIP-001',
      blood_type: 'A',
      height_cm: '120',
      weight_kg: '23,5',
      medical_history: 'Tidak ada',
      special_needs: '',
      hobby: 'Futsal',
      special_notes: 'Aktif di kelas',
    });

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.has_kip).toBe(true);
      expect(res.data.kip_number).toBe('KIP-001');
      expect(res.data.height_cm).toBe(120);
      expect(res.data.weight_kg).toBe(23.5);
    }
  });

  it('supports legacy v1.0 address fallback and clears kip_number when has_kip is false', () => {
    const res = studentCsvRowSchema.safeParse({
      nis: '20260102',
      name: 'Fatimah Az-Zahra',
      gender: 'P',
      birth_place: 'Bogor',
      birth_date: '2019-08-20',
      address: 'Jl. Sawangan No. 12',
      has_kip: 'tidak',
      kip_number: 'KIP-999',
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.domicile_address).toBe('Jl. Sawangan No. 12');
      expect(res.data.address).toBe('Jl. Sawangan No. 12');
      expect(res.data.kip_number).toBeNull();
    }
  });

  it('rejects invalid NISN, invalid date, and out-of-range height', () => {
    const base = {
      nis: '20260102',
      name: 'Fatimah',
      gender: 'P',
      birth_place: 'Bogor',
      birth_date: '2019-08-20',
    };
    expect(studentCsvRowSchema.safeParse({ ...base, nisn: '12345' }).success).toBe(false);
    expect(studentCsvRowSchema.safeParse({ ...base, birth_date: '2025-02-30' }).success).toBe(false);
    expect(studentCsvRowSchema.safeParse({ ...base, height_cm: '250' }).success).toBe(false);
  });
});

describe('parentCsvRowSchema (v2.0 + v1.0 compat)', () => {
  it('accepts full v2.0 parent row including Orang Tua relationship', () => {
    const res = parentCsvRowSchema.safeParse({
      parent_name: 'Hendra Pratama',
      phone: '081298765433',
      username: 'hendra.p',
      email: 'hendra@example.com',
      gender: 'L',
      nik: '3276010101800001',
      birth_place: 'Jakarta',
      birth_date: '1980-03-10',
      religion: 'Islam',
      last_education: 'D4/S1',
      alternate_phone: '081211112222',
      ktp_address: 'Jl. Margonda No. 45',
      domicile_address: 'Jl. Margonda No. 45',
      occupation: 'Wiraswasta',
      workplace: 'CV Pratama',
      monthly_income: '5jt_10jt',
      notes: 'Wali aktif',
      student_nis: '20260101',
      relationship: 'Orang Tua',
      is_primary: 'ya',
    });

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.relationship).toBe('Orang Tua');
      expect(res.data.is_primary).toBe(true);
    }
  });

  it('requires relationship when student_nis is provided', () => {
    expect(
      parentCsvRowSchema.safeParse({
        parent_name: 'Siti Aminah',
        phone: '081298765434',
        student_nis: '20260101',
      }).success
    ).toBe(false);

    expect(
      parentCsvRowSchema.safeParse({
        parent_name: 'Siti Aminah',
        phone: '081298765434',
        address: 'Jl. Raya No. 1',
      }).success
    ).toBe(true);
  });
});
