export interface SubjectOption {
  id: string;
  name: string;
  code: string | null;
  grade_level: number | null;
}

export interface ClassroomOption {
  id: string;
  name: string;
  grade_level: number;
}

/** Mapel berlaku untuk tingkat kelas tertentu jika bersifat umum (null) atau tingkatnya sama. */
export function isSubjectAllowedForGrade(
  subjectGradeLevel: number | null,
  classroomGradeLevel: number
): boolean {
  return subjectGradeLevel === null || subjectGradeLevel === classroomGradeLevel;
}

/** Saring opsi mata pelajaran agar hanya menampilkan mapel sesuai tingkat rombel terpilih. */
export function filterSubjectsForClassroom(
  subjects: SubjectOption[],
  classroom: ClassroomOption | undefined
): SubjectOption[] {
  if (!classroom) return [];
  return subjects.filter((s) => isSubjectAllowedForGrade(s.grade_level, classroom.grade_level));
}
