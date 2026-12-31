import { z } from 'zod';

export const DUTY_DAYS = [1, 2, 3, 4, 5, 6, 7] as const;
export const WEEKDAY_DUTY_DAYS = [1, 2, 3, 4, 5] as const;
export type DutyDay = (typeof DUTY_DAYS)[number];

export const TEACHER_DUTY_SHIFTS = ['seharian', 'pagi', 'siang'] as const;
export type TeacherDutyShift = (typeof TEACHER_DUTY_SHIFTS)[number];

export const TEACHER_DUTY_SHIFT_LABELS: Record<TeacherDutyShift, string> = {
  seharian: 'Seharian',
  pagi: 'Pagi',
  siang: 'Siang',
};

export const DUTY_ROLE_SUGGESTIONS = [
  'Koordinator Piket',
  'Anggota Piket',
  'Piket Sambut Pagi',
  'Piket Gerbang',
] as const;

export const STUDENT_DUTY_TASK_SUGGESTIONS = [
  'Menyapu',
  'Mengepel',
  'Menghapus Papan',
  'Merapikan Meja & Kursi',
  'Membuang Sampah',
  'Menyiram Tanaman',
] as const;

const uuid = z.guid('Referensi data tidak valid.');

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} maksimal ${max} karakter.`)
    .nullable()
    .optional()
    .transform((value) => (value ? value : null));

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;

const optionalTime = (label: string) =>
  z
    .union([
      z.string().trim().regex(timeRegex, `${label} tidak valid (gunakan format JJ:MM).`),
      z.literal(''),
    ])
    .nullable()
    .optional()
    .transform((value) => {
      if (!value) return null;
      return value.length === 5 ? `${value}:00` : value;
    });

export const teacherDutySchema = z
  .object({
    academic_year_id: uuid.optional(),
    day_of_week: z
      .number()
      .int('Hari harus berupa bilangan bulat.')
      .min(1, 'Hari tidak valid.')
      .max(7, 'Hari tidak valid.'),
    teacher_id: uuid,
    shift: z.enum(TEACHER_DUTY_SHIFTS).default('seharian'),
    start_time: optionalTime('Jam mulai'),
    end_time: optionalTime('Jam selesai'),
    role_label: optionalText(80, 'Peran piket'),
    duty_area: optionalText(120, 'Area tugas'),
    notes: optionalText(500, 'Catatan'),
  })
  .superRefine((data, ctx) => {
    const hasStart = data.start_time !== null;
    const hasEnd = data.end_time !== null;
    if (hasStart !== hasEnd) {
      ctx.addIssue({
        code: 'custom',
        path: [hasStart ? 'end_time' : 'start_time'],
        message: 'Isi jam mulai dan jam selesai sekaligus, atau kosongkan keduanya.',
      });
      return;
    }
    if (hasStart && hasEnd && data.end_time! <= data.start_time!) {
      ctx.addIssue({
        code: 'custom',
        path: ['end_time'],
        message: 'Jam selesai harus lebih akhir dari jam mulai.',
      });
    }
  });

export type TeacherDutyInput = z.input<typeof teacherDutySchema>;
export type TeacherDutyParsed = z.output<typeof teacherDutySchema>;

export const studentDutyBulkCreateSchema = z
  .object({
    classroom_id: uuid,
    day_of_week: z
      .number()
      .int('Hari harus berupa bilangan bulat.')
      .min(1, 'Hari tidak valid.')
      .max(7, 'Hari tidak valid.'),
    student_ids: z
      .array(uuid)
      .min(1, 'Pilih minimal satu siswa.')
      .max(50, 'Maksimal 50 siswa dalam satu kali penyimpanan.')
      .transform((ids) => [...new Set(ids)]),
    leader_student_id: z
      .union([uuid, z.literal('')])
      .nullable()
      .optional()
      .transform((value) => (value ? value : null)),
    task_label: optionalText(100, 'Tugas piket'),
    notes: optionalText(300, 'Catatan'),
  })
  .superRefine((data, ctx) => {
    if (data.leader_student_id && !data.student_ids.includes(data.leader_student_id)) {
      ctx.addIssue({
        code: 'custom',
        path: ['leader_student_id'],
        message: 'Ketua piket harus termasuk dalam daftar siswa yang dipilih.',
      });
    }
  });

export type StudentDutyBulkCreateInput = z.input<typeof studentDutyBulkCreateSchema>;
export type StudentDutyBulkCreateParsed = z.output<typeof studentDutyBulkCreateSchema>;

export const studentDutyUpdateSchema = z.object({
  day_of_week: z
    .number()
    .int('Hari harus berupa bilangan bulat.')
    .min(1, 'Hari tidak valid.')
    .max(7, 'Hari tidak valid.'),
  is_leader: z.boolean().default(false),
  task_label: optionalText(100, 'Tugas piket'),
  notes: optionalText(300, 'Catatan'),
});

export type StudentDutyUpdateInput = z.input<typeof studentDutyUpdateSchema>;
export type StudentDutyUpdateParsed = z.output<typeof studentDutyUpdateSchema>;
