import { z } from 'zod';

export const academicYearSchema = z.object({
  name: z.string().min(4, 'Nama tahun ajaran minimal 4 karakter (misal: 2026/2027)'),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal awal YYYY-MM-DD'),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal akhir YYYY-MM-DD'),
  is_active: z.boolean().default(false),
});

const semesterTerm = z.enum(['Ganjil', 'Genap'], { message: 'Semester harus Ganjil atau Genap' });

// Nama & tanggal semester dihitung server dari kalender akademik (lib/academic-calendar), bukan dari klien.
export const semesterSchema = z.object({
  academic_year_id: z.guid('ID Tahun Ajaran tidak valid'),
  term: semesterTerm,
  is_active: z.boolean().default(false),
});

export const classLevelSchema = z.object({
  name: z.string().min(1, 'Nama tingkat kelas wajib diisi (misal: Kelas 1)'),
  grade_level: z.number().int().min(1).max(12, 'Tingkat kelas 1 - 12'),
  description: z.string().optional().nullable(),
});

export const classroomSchema = z.object({
  class_id: z.guid('Tingkat kelas wajib dipilih'),
  academic_year_id: z.guid('Tahun ajaran wajib dipilih'),
  name: z.string().min(2, 'Nama rombel minimal 2 karakter (misal: 1-A Abu Bakar)'),
  is_active: z.boolean().default(true),
  homeroom_teacher_id: z.guid('Wali kelas tidak valid').nullable().optional(),
  transfer_homeroom: z.boolean().optional(),
});

export const subjectSchema = z.object({
  name: z.string().min(2, 'Nama mata pelajaran minimal 2 karakter'),
  code: z.string().min(2, 'Kode mapel minimal 2 karakter').optional().nullable(),
  grade_level: z.number().int().min(1).max(12).optional().nullable(),
  is_active: z.boolean().default(true),
});

export const teachingAssignmentSchema = z.object({
  teacher_id: z.guid('Guru pengampu wajib dipilih'),
  subject_id: z.guid('Mata pelajaran wajib dipilih'),
  classroom_id: z.guid('Rombel wajib dipilih'),
  semester_id: z.guid('Semester wajib dipilih'),
});

export type AcademicYearInput = z.infer<typeof academicYearSchema>;
export type SemesterInput = z.input<typeof semesterSchema>;
export type ClassLevelInput = z.infer<typeof classLevelSchema>;
export type ClassroomInput = z.infer<typeof classroomSchema>;
export type SubjectInput = z.infer<typeof subjectSchema>;
export type TeachingAssignmentInput = z.infer<typeof teachingAssignmentSchema>;
