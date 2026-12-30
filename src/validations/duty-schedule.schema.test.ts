import { describe, expect, it } from 'vitest';
import {
  studentDutyBulkCreateSchema,
  studentDutyUpdateSchema,
  teacherDutySchema,
} from './duty-schedule.schema';

const YEAR_ID = '11111111-1111-4111-8111-111111111111';
const TEACHER_ID = '22222222-2222-4222-8222-222222222222';
const CLASS_ID = '33333333-3333-4333-8333-333333333333';
const STUDENT_1 = '44444444-4444-4444-8444-444444444444';
const STUDENT_2 = '55555555-5555-4555-8555-555555555555';
const STUDENT_3 = '66666666-6666-4666-8666-666666666666';

describe('teacherDutySchema', () => {
  it('menerima jadwal valid tanpa jam dan menormalisasi string kosong menjadi null', () => {
    const parsed = teacherDutySchema.safeParse({
      academic_year_id: YEAR_ID,
      day_of_week: 1,
      teacher_id: TEACHER_ID,
      shift: 'pagi',
      start_time: '',
      end_time: '',
      role_label: '  Koordinator Piket  ',
      duty_area: '   ',
      notes: undefined,
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.start_time).toBeNull();
      expect(parsed.data.end_time).toBeNull();
      expect(parsed.data.role_label).toBe('Koordinator Piket');
      expect(parsed.data.duty_area).toBeNull();
      expect(parsed.data.notes).toBeNull();
    }
  });

  it('menerima field opsional yang dihilangkan (omitted) dengan format jam valid', () => {
    const parsed = teacherDutySchema.safeParse({
      academic_year_id: YEAR_ID,
      day_of_week: 5,
      teacher_id: TEACHER_ID,
      shift: 'seharian',
      start_time: '06:30',
      end_time: '14:00',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.start_time).toBe('06:30:00');
      expect(parsed.data.end_time).toBe('14:00:00');
    }
  });

  it('menolak bila hanya salah satu jam diisi', () => {
    const parsed = teacherDutySchema.safeParse({
      academic_year_id: YEAR_ID,
      day_of_week: 2,
      teacher_id: TEACHER_ID,
      shift: 'pagi',
      start_time: '06:30',
      end_time: '',
    });
    expect(parsed.success).toBe(false);
  });

  it('menolak bila jam selesai <= jam mulai', () => {
    const parsed = teacherDutySchema.safeParse({
      academic_year_id: YEAR_ID,
      day_of_week: 3,
      teacher_id: TEACHER_ID,
      shift: 'siang',
      start_time: '12:00',
      end_time: '11:30',
    });
    expect(parsed.success).toBe(false);
  });

  it('menolak hari di luar 1..7', () => {
    const parsed = teacherDutySchema.safeParse({
      academic_year_id: YEAR_ID,
      day_of_week: 8,
      teacher_id: TEACHER_ID,
      shift: 'seharian',
    });
    expect(parsed.success).toBe(false);
  });
});

describe('studentDutyBulkCreateSchema', () => {
  it('menerima multi-siswa, menghapus duplikat, dan memvalidasi ketua piket', () => {
    const parsed = studentDutyBulkCreateSchema.safeParse({
      classroom_id: CLASS_ID,
      day_of_week: 4,
      student_ids: [STUDENT_1, STUDENT_2, STUDENT_1],
      leader_student_id: STUDENT_2,
      task_label: ' Menyapu ',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.student_ids).toEqual([STUDENT_1, STUDENT_2]);
      expect(parsed.data.leader_student_id).toBe(STUDENT_2);
      expect(parsed.data.task_label).toBe('Menyapu');
      expect(parsed.data.notes).toBeNull();
    }
  });

  it('menolak bila daftar siswa kosong', () => {
    const parsed = studentDutyBulkCreateSchema.safeParse({
      classroom_id: CLASS_ID,
      day_of_week: 1,
      student_ids: [],
    });
    expect(parsed.success).toBe(false);
  });

  it('menolak bila ketua piket tidak termasuk di student_ids', () => {
    const parsed = studentDutyBulkCreateSchema.safeParse({
      classroom_id: CLASS_ID,
      day_of_week: 1,
      student_ids: [STUDENT_1],
      leader_student_id: STUDENT_3,
    });
    expect(parsed.success).toBe(false);
  });
});

describe('studentDutyUpdateSchema', () => {
  it('menerima pembaruan piket siswa valid', () => {
    const parsed = studentDutyUpdateSchema.safeParse({
      day_of_week: 2,
      is_leader: true,
      task_label: '',
      notes: 'Bawa lap kaca',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.is_leader).toBe(true);
      expect(parsed.data.task_label).toBeNull();
      expect(parsed.data.notes).toBe('Bawa lap kaca');
    }
  });
});
