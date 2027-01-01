import { z } from 'zod';

export const KAHOOT_AVATAR_KEYS = [
  'lion',
  'panda',
  'cat',
  'rabbit',
  'fox',
  'owl',
  'koala',
  'rocket',
  'star',
  'butterfly',
] as const;

export type KahootAvatarKey = (typeof KAHOOT_AVATAR_KEYS)[number];

export const KAHOOT_TIME_LIMITS = [10, 15, 20, 30, 45, 60] as const;
export type KahootTimeLimit = (typeof KAHOOT_TIME_LIMITS)[number];

export const KAHOOT_POINTS_MODES = ['standard', 'double'] as const;
export type KahootPointsMode = (typeof KAHOOT_POINTS_MODES)[number];

export const KAHOOT_JOIN_MODES = ['free_name', 'classroom_pick'] as const;
export type KahootJoinMode = (typeof KAHOOT_JOIN_MODES)[number];

export const KAHOOT_PHASES = [
  'lobby',
  'countdown',
  'question',
  'reveal',
  'leaderboard',
  'podium',
  'ended',
] as const;
export type KahootPhase = (typeof KAHOOT_PHASES)[number];

export const KAHOOT_HOST_ACTIONS = [
  'start',
  'begin_question',
  'reveal',
  'leaderboard',
  'next',
  'podium',
  'end',
] as const;
export type KahootHostAction = (typeof KAHOOT_HOST_ACTIONS)[number];

export const kahootQuestionSchema = z.object({
  id: z.string().trim().min(1).max(64),
  prompt: z
    .string()
    .trim()
    .min(3, 'Pertanyaan minimal 3 karakter.')
    .max(240, 'Pertanyaan maksimal 240 karakter.'),
  options: z
    .tuple([
      z.string().trim().min(1, 'Pilihan A wajib diisi.').max(120, 'Maksimal 120 karakter.'),
      z.string().trim().min(1, 'Pilihan B wajib diisi.').max(120, 'Maksimal 120 karakter.'),
      z.string().trim().min(1, 'Pilihan C wajib diisi.').max(120, 'Maksimal 120 karakter.'),
      z.string().trim().min(1, 'Pilihan D wajib diisi.').max(120, 'Maksimal 120 karakter.'),
    ]),
  correct_index: z.number().int().min(0).max(3),
  time_limit_sec: z
    .number()
    .int()
    .refine((v) => (KAHOOT_TIME_LIMITS as readonly number[]).includes(v), {
      message: 'Durasi soal tidak valid.',
    }),
  points_mode: z.enum(KAHOOT_POINTS_MODES),
});

export type KahootQuestion = z.infer<typeof kahootQuestionSchema>;

export const kahootQuizSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Judul kuis minimal 2 karakter.')
    .max(140, 'Judul kuis maksimal 140 karakter.'),
  description: z
    .string()
    .trim()
    .max(400, 'Deskripsi maksimal 400 karakter.')
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  subject_name: z
    .string()
    .trim()
    .max(80, 'Nama mapel maksimal 80 karakter.')
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  target_grade: z
    .string()
    .trim()
    .max(40, 'Sasaran kelas maksimal 40 karakter.')
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  questions: z
    .array(kahootQuestionSchema)
    .min(1, 'Kuis harus memiliki minimal 1 soal.')
    .max(50, 'Maksimal 50 soal per kuis.'),
});

export type KahootQuizInput = z.input<typeof kahootQuizSchema>;
export type KahootQuizParsed = z.infer<typeof kahootQuizSchema>;

export const createKahootSessionSchema = z
  .object({
    quiz_id: z.guid('ID kuis tidak valid.'),
    join_mode: z.enum(KAHOOT_JOIN_MODES),
    classroom_id: z
      .guid('ID kelas tidak valid.')
      .nullable()
      .optional()
      .transform((v) => v ?? null),
    shuffle_questions: z.boolean().default(false),
  })
  .refine(
    (data) => data.join_mode !== 'classroom_pick' || Boolean(data.classroom_id),
    {
      message: 'Pilih kelas terlebih dahulu untuk mode Pilih Nama dari Kelas.',
      path: ['classroom_id'],
    }
  );

export type CreateKahootSessionInput = z.input<typeof createKahootSessionSchema>;

export const kahootPinSchema = z
  .string()
  .transform((v) => v.replace(/\D/g, ''))
  .refine((v) => /^\d{6}$/.test(v), { message: 'PIN game harus terdiri dari 6 angka.' });

export const kahootLookupSchema = z.object({
  pin: kahootPinSchema,
});

export const kahootJoinSchema = z.object({
  pin: kahootPinSchema,
  nickname: z
    .string()
    .trim()
    .min(1, 'Nama wajib diisi.')
    .max(40, 'Nama maksimal 40 karakter.'),
  avatarKey: z.enum(KAHOOT_AVATAR_KEYS).default('lion'),
  studentId: z
    .guid('ID siswa tidak valid.')
    .nullable()
    .optional()
    .transform((v) => v ?? null),
});

export const kahootAnswerSchema = z.object({
  sessionId: z.guid('ID sesi tidak valid.'),
  token: z.string().trim().min(16, 'Token pemain tidak valid.').max(128),
  questionIndex: z.number().int().min(0).max(49),
  selectedOption: z.number().int().min(0).max(3),
});
