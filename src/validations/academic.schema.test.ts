import { describe, expect, it } from 'vitest';
import {
  academicYearSchema,
  cloneClassroomsSchema,
  copyTeachingAssignmentsSchema,
  promoteStudentsSchema,
} from './academic.schema';

const ID_A = '11111111-1111-4111-8111-111111111111';
const ID_B = '22222222-2222-4222-8222-222222222222';
const ID_C = '33333333-3333-4333-8333-333333333333';

describe('academicYearSchema', () => {
  it('menerima rentang tanggal valid dan default auto_create_semesters = true', () => {
    const parsed = academicYearSchema.safeParse({
      name: '2027/2028',
      start_date: '2027-07-13',
      end_date: '2028-06-25',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.is_active).toBe(false);
      expect(parsed.data.auto_create_semesters).toBe(true);
    }
  });

  it('menolak end_date <= start_date', () => {
    expect(
      academicYearSchema.safeParse({
        name: '2027/2028',
        start_date: '2027-07-13',
        end_date: '2027-07-13',
      }).success
    ).toBe(false);

    expect(
      academicYearSchema.safeParse({
        name: '2027/2028',
        start_date: '2027-07-13',
        end_date: '2027-06-25',
      }).success
    ).toBe(false);
  });
});

describe('cloneClassroomsSchema', () => {
  it('menerima tahun ajaran asal dan tujuan berbeda', () => {
    const parsed = cloneClassroomsSchema.safeParse({
      source_academic_year_id: ID_A,
      target_academic_year_id: ID_B,
      copy_homeroom_teachers: true,
    });
    expect(parsed.success).toBe(true);
  });

  it('menolak tahun ajaran asal dan tujuan yang sama', () => {
    const parsed = cloneClassroomsSchema.safeParse({
      source_academic_year_id: ID_A,
      target_academic_year_id: ID_A,
    });
    expect(parsed.success).toBe(false);
  });
});

describe('promoteStudentsSchema', () => {
  it('promote mewajibkan rombel tujuan berbeda dari rombel asal', () => {
    expect(
      promoteStudentsSchema.safeParse({
        source_classroom_id: ID_A,
        student_ids: [ID_C],
        mode: 'promote',
        target_classroom_id: ID_B,
      }).success
    ).toBe(true);

    expect(
      promoteStudentsSchema.safeParse({
        source_classroom_id: ID_A,
        student_ids: [ID_C],
        mode: 'promote',
        target_classroom_id: null,
      }).success
    ).toBe(false);

    expect(
      promoteStudentsSchema.safeParse({
        source_classroom_id: ID_A,
        student_ids: [ID_C],
        mode: 'promote',
        target_classroom_id: ID_A,
      }).success
    ).toBe(false);
  });

  it('graduate valid tanpa target_classroom_id dan menolak daftar murid kosong', () => {
    expect(
      promoteStudentsSchema.safeParse({
        source_classroom_id: ID_A,
        student_ids: [ID_C],
        mode: 'graduate',
      }).success
    ).toBe(true);

    expect(
      promoteStudentsSchema.safeParse({
        source_classroom_id: ID_A,
        student_ids: [],
        mode: 'graduate',
      }).success
    ).toBe(false);
  });
});

describe('copyTeachingAssignmentsSchema', () => {
  it('menerima semester asal & tujuan berbeda dan menolak jika sama', () => {
    expect(
      copyTeachingAssignmentsSchema.safeParse({
        source_semester_id: ID_A,
        target_semester_id: ID_B,
      }).success
    ).toBe(true);

    expect(
      copyTeachingAssignmentsSchema.safeParse({
        source_semester_id: ID_A,
        target_semester_id: ID_A,
      }).success
    ).toBe(false);
  });
});
