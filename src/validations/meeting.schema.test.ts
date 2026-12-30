import { describe, expect, it } from 'vitest';
import {
  meetingAttendanceBulkSchema,
  meetingAttendanceSchema,
  meetingFollowUpProgressSchema,
  meetingFollowUpSchema,
  meetingMinuteSchema,
  meetingSchema,
} from './meeting.schema';

const MEETING_ID = '11111111-1111-4111-8111-111111111111';
const TEACHER_1 = '22222222-2222-4222-8222-222222222222';
const TEACHER_2 = '33333333-3333-4333-8333-333333333333';

describe('meetingSchema', () => {
  it('menerima rapat valid dan menormalisasi jam/field opsional', () => {
    const parsed = meetingSchema.safeParse({
      title: '  Rapat Koordinasi Bulanan  ',
      category: 'rapat_guru',
      visibility: 'all_teachers',
      meeting_date: '2026-12-31',
      start_time: '08:00',
      end_time: '10:30',
      location: '  Aula Utama  ',
      status: 'scheduled',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.title).toBe('Rapat Koordinasi Bulanan');
      expect(parsed.data.start_time).toBe('08:00:00');
      expect(parsed.data.end_time).toBe('10:30:00');
      expect(parsed.data.location).toBe('Aula Utama');
      expect(parsed.data.facility_id).toBeNull();
    }
  });

  it('menolak bila jam selesai <= jam mulai', () => {
    const parsed = meetingSchema.safeParse({
      title: 'Rapat Evaluasi',
      category: 'rapat_pimpinan',
      visibility: 'management_only',
      meeting_date: '2026-12-31',
      start_time: '10:00',
      end_time: '09:30',
    });
    expect(parsed.success).toBe(false);
  });
});

describe('meetingMinuteSchema', () => {
  it('menerima URL https dan menolak skema berbahaya seperti javascript:', () => {
    const ok = meetingMinuteSchema.safeParse({
      meeting_id: MEETING_ID,
      note_taker_name: 'Ustadzah Sari',
      discussion: 'Membahas persiapan ujian semester genap.',
      decisions: 'Jadwal ujian dimulai tanggal 10 Juni.',
      attachment_url: 'https://drive.google.com/file/d/123',
    });
    expect(ok.success).toBe(true);

    const xss = meetingMinuteSchema.safeParse({
      meeting_id: MEETING_ID,
      note_taker_name: 'Ustadzah Sari',
      discussion: 'Membahas persiapan ujian semester genap.',
      decisions: 'Jadwal ujian dimulai tanggal 10 Juni.',
      attachment_url: 'javascript:alert(1)',
    });
    expect(xss.success).toBe(false);
  });
});

describe('meetingAttendance schemas', () => {
  it('menerima presensi tunggal dengan waktu opsional', () => {
    const parsed = meetingAttendanceSchema.safeParse({
      meeting_id: MEETING_ID,
      teacher_id: TEACHER_1,
      participant_name: 'Ustadz Ahmad',
      position_label: 'Kepala Sekolah',
      status: 'present',
      attended_at: '07:55',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.attended_at).toBe('07:55:00');
    }
  });

  it('menghapus duplikat pada input presensi massal guru', () => {
    const parsed = meetingAttendanceBulkSchema.safeParse({
      meeting_id: MEETING_ID,
      teacher_ids: [TEACHER_1, TEACHER_2, TEACHER_1],
      status: 'present',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.teacher_ids).toEqual([TEACHER_1, TEACHER_2]);
      expect(parsed.data.attended_at).toBeNull();
    }
  });
});

describe('meetingFollowUp schemas', () => {
  it('menerima follow up valid dengan deadline dan tanggal selesai opsional', () => {
    const parsed = meetingFollowUpSchema.safeParse({
      meeting_id: MEETING_ID,
      task: 'Menyusun modul ajar matematika kelas 4',
      assignee_teacher_id: TEACHER_1,
      assignee_name: 'Ustadz Budi',
      due_date: '2027-01-15',
      status: 'pending',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.completed_date).toBeNull();
    }
  });

  it('melarang status cancelled pada update progres oleh guru PJ', () => {
    const ok = meetingFollowUpProgressSchema.safeParse({
      status: 'completed',
      completed_date: '2027-01-10',
      notes: 'Sudah selesai dan dikirim.',
    });
    expect(ok.success).toBe(true);

    const bad = meetingFollowUpProgressSchema.safeParse({
      status: 'cancelled',
    });
    expect(bad.success).toBe(false);
  });
});
