import type { SearchableOption } from '@/components/common/searchable-select';

export const NONE_TEACHER = '__none__';

export interface TeacherOption {
  id: string;
  name: string;
  nuptk: string | null;
  is_active: boolean;
}

export interface HomeroomClassroomRef {
  id: string;
  name: string;
  academic_year_id: string;
  homeroom_teacher_id: string | null;
  academic_years?: {
    name: string;
  };
}

export interface TeacherHomeroomSummary<T extends HomeroomClassroomRef> {
  sameYearConflict: T | null;
  isCurrentClassroomHomeroom: boolean;
  otherYearClassrooms: T[];
}

/** Cari rombel lain pada tahun ajaran yang sama yang saat ini diwali oleh teacherId. */
export function findSameYearHomeroomClassroom<T extends HomeroomClassroomRef>(
  classrooms: T[],
  teacherId: string,
  academicYearId: string,
  exceptClassroomId?: string | null
): T | null {
  if (!teacherId || !academicYearId) return null;
  return (
    classrooms.find(
      (c) =>
        c.homeroom_teacher_id === teacherId &&
        c.academic_year_id === academicYearId &&
        c.id !== exceptClassroomId
    ) ?? null
  );
}

/** Ringkasan rombel yang sedang diwali guru relatif terhadap tahun ajaran & rombel yang dipilih. */
export function getTeacherHomeroomSummary<T extends HomeroomClassroomRef>(
  classrooms: T[],
  teacherId: string,
  academicYearId: string,
  currentClassroomId?: string | null
): TeacherHomeroomSummary<T> {
  const sameYearConflict = findSameYearHomeroomClassroom(
    classrooms,
    teacherId,
    academicYearId,
    currentClassroomId
  );
  const isCurrentClassroomHomeroom = Boolean(
    currentClassroomId &&
      classrooms.some(
        (c) => c.id === currentClassroomId && c.homeroom_teacher_id === teacherId
      )
  );
  const otherYearClassrooms = classrooms.filter(
    (c) =>
      c.homeroom_teacher_id === teacherId &&
      c.academic_year_id !== academicYearId &&
      c.id !== currentClassroomId
  );

  return {
    sameYearConflict,
    isCurrentClassroomHomeroom,
    otherYearClassrooms,
  };
}

/** Bangun daftar opsi guru untuk SearchableSelect Wali Kelas. */
export function buildTeacherSelectOptions(
  teachers: TeacherOption[],
  classrooms: HomeroomClassroomRef[],
  academicYearId: string,
  currentClassroomId?: string | null
): SearchableOption[] {
  const options: SearchableOption[] = [
    {
      value: NONE_TEACHER,
      label: 'Belum ditetapkan',
      hint: 'Kosongkan wali kelas untuk rombel ini',
    },
  ];

  for (const teacher of teachers) {
    const { sameYearConflict, isCurrentClassroomHomeroom, otherYearClassrooms } =
      getTeacherHomeroomSummary(classrooms, teacher.id, academicYearId, currentClassroomId);

    const nuptkPart = teacher.nuptk ? `NUPTK: ${teacher.nuptk}` : null;
    let statusText = 'Belum memiliki rombel';
    let badge: string | undefined;
    let badgeVariant: SearchableOption['badgeVariant'];

    if (sameYearConflict) {
      const yearLabel = sameYearConflict.academic_years?.name
        ? ` (${sameYearConflict.academic_years.name})`
        : '';
      statusText = `Sudah menjadi wali kelas ${sameYearConflict.name}${yearLabel}`;
      badge = 'Sudah punya rombel';
      badgeVariant = 'warning';
    } else if (isCurrentClassroomHomeroom) {
      statusText = 'Wali kelas rombel ini saat ini';
      badge = 'Saat ini';
      badgeVariant = 'muted';
    } else if (otherYearClassrooms.length > 0) {
      const formatted = otherYearClassrooms.map((c) => {
        const yearLabel = c.academic_years?.name ? ` (${c.academic_years.name})` : '';
        return `${c.name}${yearLabel}`;
      });
      statusText = `Wali ${formatted.join(', ')}`;
      badge = 'Wali TA lain';
      badgeVariant = 'muted';
    }

    options.push({
      value: teacher.id,
      label: `${teacher.name}${teacher.is_active ? '' : ' (Nonaktif)'}`,
      hint: [nuptkPart, statusText].filter(Boolean).join(' · '),
      badge,
      badgeVariant,
    });
  }

  return options;
}
