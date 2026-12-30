import { z } from 'zod';

export const MEETING_CATEGORIES = [
  'rapat_guru',
  'rapat_pimpinan',
  'rapat_kurikulum',
  'rapat_komite',
  'rapat_yayasan',
  'lainnya',
] as const;
export type MeetingCategory = (typeof MEETING_CATEGORIES)[number];

export const MEETING_CATEGORY_LABELS: Record<MeetingCategory, string> = {
  rapat_guru: 'Rapat Guru',
  rapat_pimpinan: 'Rapat Pimpinan',
  rapat_kurikulum: 'Rapat Kurikulum',
  rapat_komite: 'Rapat Komite',
  rapat_yayasan: 'Rapat Yayasan',
  lainnya: 'Lainnya',
};

export const MEETING_VISIBILITIES = ['all_teachers', 'management_only'] as const;
export type MeetingVisibility = (typeof MEETING_VISIBILITIES)[number];

export const MEETING_VISIBILITY_LABELS: Record<MeetingVisibility, string> = {
  all_teachers: 'Semua Guru',
  management_only: 'Khusus Pimpinan',
};

export const MEETING_STATUSES = [
  'scheduled',
  'ongoing',
  'completed',
  'cancelled',
] as const;
export type MeetingStatus = (typeof MEETING_STATUSES)[number];

export const MEETING_STATUS_LABELS: Record<MeetingStatus, string> = {
  scheduled: 'Dijadwalkan',
  ongoing: 'Berlangsung',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
};

export const MEETING_ATTENDANCE_STATUSES = [
  'present',
  'late',
  'excused',
  'sick',
  'absent',
] as const;
export type MeetingAttendanceStatus = (typeof MEETING_ATTENDANCE_STATUSES)[number];

export const MEETING_ATTENDANCE_LABELS: Record<MeetingAttendanceStatus, string> = {
  present: 'Hadir',
  late: 'Terlambat',
  excused: 'Izin',
  sick: 'Sakit',
  absent: 'Alpa',
};

export const MEETING_FOLLOW_UP_STATUSES = [
  'pending',
  'in_progress',
  'completed',
  'cancelled',
] as const;
export type MeetingFollowUpStatus = (typeof MEETING_FOLLOW_UP_STATUSES)[number];

export const MEETING_FOLLOW_UP_LABELS: Record<MeetingFollowUpStatus, string> = {
  pending: 'Belum Dikerjakan',
  in_progress: 'Sedang Dikerjakan',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
};

export const MEETING_PROGRESS_STATUSES = [
  'pending',
  'in_progress',
  'completed',
] as const;
export type MeetingProgressStatus = (typeof MEETING_PROGRESS_STATUSES)[number];

const uuid = z.guid('Referensi data tidak valid.');
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeRegex = /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;

const optionalUuid = z
  .union([uuid, z.literal('')])
  .nullable()
  .optional()
  .transform((value) => (value ? value : null));

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} maksimal ${max} karakter.`)
    .nullable()
    .optional()
    .transform((value) => (value ? value : null));

const optionalDate = (label: string) =>
  z
    .union([
      z.string().trim().regex(dateRegex, `${label} tidak valid (gunakan YYYY-MM-DD).`),
      z.literal(''),
    ])
    .nullable()
    .optional()
    .transform((value) => (value ? value : null));

const normalizeTime = (value: string) => (value.length === 5 ? `${value}:00` : value);

const requiredTime = (label: string) =>
  z
    .string()
    .trim()
    .regex(timeRegex, `${label} tidak valid (gunakan format JJ:MM).`)
    .transform(normalizeTime);

const optionalTime = (label: string) =>
  z
    .union([
      z.string().trim().regex(timeRegex, `${label} tidak valid (gunakan format JJ:MM).`),
      z.literal(''),
    ])
    .nullable()
    .optional()
    .transform((value) => (value ? normalizeTime(value) : null));

const optionalHttpUrl = z
  .union([
    z
      .string()
      .trim()
      .max(500, 'URL lampiran maksimal 500 karakter.')
      .refine((v) => {
        try {
          const parsed = new URL(v);
          return parsed.protocol === 'http:' || parsed.protocol === 'https:';
        } catch {
          return false;
        }
      }, 'URL lampiran harus diawali http:// atau https://.'),
    z.literal(''),
  ])
  .nullable()
  .optional()
  .transform((value) => (value ? value : null));

export const meetingSchema = z
  .object({
    academic_year_id: optionalUuid,
    title: z
      .string()
      .trim()
      .min(3, 'Judul rapat minimal 3 karakter.')
      .max(200, 'Judul rapat maksimal 200 karakter.'),
    category: z.enum(MEETING_CATEGORIES).default('rapat_guru'),
    visibility: z.enum(MEETING_VISIBILITIES).default('all_teachers'),
    meeting_date: z
      .string()
      .trim()
      .regex(dateRegex, 'Tanggal rapat tidak valid (gunakan YYYY-MM-DD).'),
    start_time: requiredTime('Jam mulai'),
    end_time: requiredTime('Jam selesai'),
    facility_id: optionalUuid,
    location: optionalText(150, 'Lokasi rapat'),
    leader_teacher_id: optionalUuid,
    leader_name: optionalText(120, 'Nama pimpinan rapat'),
    agenda: optionalText(2000, 'Agenda'),
    status: z.enum(MEETING_STATUSES).default('scheduled'),
    notes: optionalText(1000, 'Catatan'),
  })
  .superRefine((data, ctx) => {
    if (data.end_time <= data.start_time) {
      ctx.addIssue({
        code: 'custom',
        path: ['end_time'],
        message: 'Jam selesai harus lebih akhir dari jam mulai.',
      });
    }
  });

export type MeetingInput = z.input<typeof meetingSchema>;
export type MeetingParsed = z.output<typeof meetingSchema>;

export const meetingMinuteSchema = z.object({
  meeting_id: uuid,
  note_taker_teacher_id: optionalUuid,
  note_taker_name: z
    .string()
    .trim()
    .min(2, 'Nama notulis minimal 2 karakter.')
    .max(120, 'Nama notulis maksimal 120 karakter.'),
  discussion: z
    .string()
    .trim()
    .min(3, 'Pembahasan minimal 3 karakter.')
    .max(15000, 'Pembahasan maksimal 15000 karakter.'),
  decisions: z
    .string()
    .trim()
    .min(3, 'Keputusan minimal 3 karakter.')
    .max(10000, 'Keputusan maksimal 10000 karakter.'),
  attachment_url: optionalHttpUrl,
});

export type MeetingMinuteInput = z.input<typeof meetingMinuteSchema>;

export const meetingMinuteContentSchema = z.object({
  discussion: z
    .string()
    .trim()
    .min(3, 'Pembahasan minimal 3 karakter.')
    .max(15000, 'Pembahasan maksimal 15000 karakter.'),
  decisions: z
    .string()
    .trim()
    .min(3, 'Keputusan minimal 3 karakter.')
    .max(10000, 'Keputusan maksimal 10000 karakter.'),
  attachment_url: optionalHttpUrl,
});

export type MeetingMinuteContentInput = z.input<typeof meetingMinuteContentSchema>;

export const meetingAttendanceSchema = z.object({
  meeting_id: uuid,
  teacher_id: optionalUuid,
  participant_name: z
    .string()
    .trim()
    .min(2, 'Nama peserta minimal 2 karakter.')
    .max(120, 'Nama peserta maksimal 120 karakter.'),
  position_label: optionalText(120, 'Jabatan'),
  status: z.enum(MEETING_ATTENDANCE_STATUSES).default('present'),
  attended_at: optionalTime('Waktu hadir'),
  notes: optionalText(300, 'Catatan'),
});

export type MeetingAttendanceInput = z.input<typeof meetingAttendanceSchema>;

export const meetingAttendanceBulkSchema = z.object({
  meeting_id: uuid,
  teacher_ids: z
    .array(uuid)
    .min(1, 'Pilih minimal satu guru.')
    .max(100, 'Maksimal 100 guru dalam satu kali penyimpanan.')
    .transform((ids) => [...new Set(ids)]),
  status: z.enum(MEETING_ATTENDANCE_STATUSES).default('present'),
  attended_at: optionalTime('Waktu hadir'),
});

export type MeetingAttendanceBulkInput = z.input<typeof meetingAttendanceBulkSchema>;

export const meetingFollowUpSchema = z.object({
  meeting_id: uuid,
  task: z
    .string()
    .trim()
    .min(3, 'Tugas minimal 3 karakter.')
    .max(2000, 'Tugas maksimal 2000 karakter.'),
  assignee_teacher_id: optionalUuid,
  assignee_name: z
    .string()
    .trim()
    .min(2, 'Penanggung jawab minimal 2 karakter.')
    .max(120, 'Penanggung jawab maksimal 120 karakter.'),
  due_date: optionalDate('Deadline'),
  status: z.enum(MEETING_FOLLOW_UP_STATUSES).default('pending'),
  completed_date: optionalDate('Tanggal selesai'),
  notes: optionalText(1000, 'Keterangan'),
});

export type MeetingFollowUpInput = z.input<typeof meetingFollowUpSchema>;

export const meetingFollowUpProgressSchema = z.object({
  status: z.enum(MEETING_PROGRESS_STATUSES),
  completed_date: optionalDate('Tanggal selesai'),
  notes: optionalText(1000, 'Keterangan'),
});

export type MeetingFollowUpProgressInput = z.input<typeof meetingFollowUpProgressSchema>;
