import { describe, expect, it } from 'vitest';
import {
  EXTRACURRICULAR_ATTENDANCE_STATUSES,
  EXTRACURRICULAR_CATEGORIES,
  EXTRACURRICULAR_ICON_KEYS,
  addExtracurricularMembersSchema,
  extracurricularSchema,
  saveExtracurricularAttendanceSchema,
} from './extracurricular.schema';

const ID1 = '3f2b8c1e-5d4a-4c3b-9a2e-1f0d7c6b5a49';
const ID2 = '00000000-0000-0000-0000-000000000004';

const baseEx = {
  name: 'Pencak Silat',
  category: 'Olahraga Prestasi' as const,
  icon_key: 'shield' as const,
  schedule_text: 'Sabtu, 08.00 – 09.30 WIB',
  target_grades: 'Kelas 3 – 6',
  description: 'Melatih kedisiplinan, kebugaran, dan bela diri tradisional Indonesia.',
};

describe('extracurricularSchema', () => {
  it('menerima data minimal valid dan menormalisasi opsional', () => {
    const res = extracurricularSchema.safeParse(baseEx);
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.sort_order).toBe(0);
      expect(res.data.is_active).toBe(true);
      expect(res.data.show_on_public).toBe(true);
      expect(res.data.coach_teacher_id).toBeNull();
      expect(res.data.facility_id).toBeNull();
      expect(res.data.quota).toBeNull();
    }
  });

  it('menerima semua kategori dan ikon yang didefinisikan', () => {
    for (const category of EXTRACURRICULAR_CATEGORIES) {
      expect(extracurricularSchema.safeParse({ ...baseEx, category }).success).toBe(true);
    }
    for (const icon_key of EXTRACURRICULAR_ICON_KEYS) {
      expect(extracurricularSchema.safeParse({ ...baseEx, icon_key }).success).toBe(true);
    }
  });

  it('menolak deskripsi terlalu pendek, kuota tidak valid, dan UUID rusak', () => {
    expect(extracurricularSchema.safeParse({ ...baseEx, description: 'Pendek' }).success).toBe(false);
    expect(extracurricularSchema.safeParse({ ...baseEx, quota: 0 }).success).toBe(false);
    expect(extracurricularSchema.safeParse({ ...baseEx, quota: 501 }).success).toBe(false);
    expect(extracurricularSchema.safeParse({ ...baseEx, coach_teacher_id: 'abc' }).success).toBe(false);
    expect(extracurricularSchema.safeParse({ ...baseEx, facility_id: 'abc' }).success).toBe(false);
  });
});

describe('addExtracurricularMembersSchema', () => {
  it('menerima array murid valid dan menolak kosong', () => {
    expect(
      addExtracurricularMembersSchema.safeParse({
        extracurricular_id: ID1,
        academic_year_id: ID2,
        student_ids: [ID1],
      }).success
    ).toBe(true);
    expect(
      addExtracurricularMembersSchema.safeParse({
        extracurricular_id: ID1,
        academic_year_id: ID2,
        student_ids: [],
      }).success
    ).toBe(false);
  });
});

describe('saveExtracurricularAttendanceSchema', () => {
  it('menerima semua status valid dan menolak format tanggal/status salah', () => {
    for (const status of EXTRACURRICULAR_ATTENDANCE_STATUSES) {
      expect(
        saveExtracurricularAttendanceSchema.safeParse({
          extracurricular_id: ID1,
          academic_year_id: ID2,
          attendance_date: '2026-12-30',
          records: [{ student_id: ID1, status, notes: '  ' }],
        }).success
      ).toBe(true);
    }
    expect(
      saveExtracurricularAttendanceSchema.safeParse({
        extracurricular_id: ID1,
        academic_year_id: ID2,
        attendance_date: '30-12-2026',
        records: [{ student_id: ID1, status: 'present' }],
      }).success
    ).toBe(false);
    expect(
      saveExtracurricularAttendanceSchema.safeParse({
        extracurricular_id: ID1,
        academic_year_id: ID2,
        attendance_date: '2026-12-30',
        records: [{ student_id: ID1, status: 'late' }],
      }).success
    ).toBe(false);
  });
});
