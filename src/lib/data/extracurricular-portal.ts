import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { getActiveAcademicYear } from '@/lib/data/reference';
import { withTeacherNames } from '@/lib/data/teacher-names';
import { jakartaMonth, monthRange } from '@/lib/date';
import {
  summarizeExtracurricularAttendance,
  type ExtracurricularAttendanceSummary,
} from '@/lib/data/extracurricular-summary';
import type {
  ExtracurricularAttendanceStatus,
  ExtracurricularCategory,
  ExtracurricularIconKey,
} from '@/validations/extracurricular.schema';

export interface StudentExtracurricularItem {
  membershipId: string;
  extracurricularId: string;
  name: string;
  category: ExtracurricularCategory;
  iconKey: ExtracurricularIconKey;
  scheduleText: string;
  targetGrades: string;
  description: string;
  location: string | null;
  coachName: string | null;
  coverUrl: string | null;
  coverAlt: string | null;
  coverPosition: string | null;
  joinedAt: string | null;
  summary: ExtracurricularAttendanceSummary;
}

export interface StudentExtracurricularAttendanceItem {
  id: string;
  extracurricularId: string;
  extracurricularName: string;
  attendanceDate: string;
  status: ExtracurricularAttendanceStatus;
  notes: string | null;
}

export interface StudentExtracurricularPortalData {
  academicYearId: string | null;
  academicYearName: string | null;
  items: StudentExtracurricularItem[];
  attendances: StudentExtracurricularAttendanceItem[];
  overallSummary: ExtracurricularAttendanceSummary;
}

export interface CoachExtracurricularItem {
  id: string;
  name: string;
  category: ExtracurricularCategory;
  scheduleText: string;
  location: string | null;
  memberCount: number;
  monthSessions: number;
  monthSummary: ExtracurricularAttendanceSummary;
  latestDate: string | null;
}

export interface CoachExtracurricularDashboardData {
  academicYearName: string | null;
  month: string;
  items: CoachExtracurricularItem[];
}

type JoinedExtracurricularRow = {
  id: string;
  joined_at: string | null;
  extracurriculars:
    | {
        id: string;
        name: string;
        category: string;
        icon_key: string;
        schedule_text: string;
        target_grades: string;
        description: string;
        location: string | null;
        coach_teacher_id: string | null;
        coach_name: string | null;
        cover_url: string | null;
        cover_alt: string | null;
        cover_position: string | null;
        is_active: boolean;
        sort_order: number;
      }
    | Array<{
        id: string;
        name: string;
        category: string;
        icon_key: string;
        schedule_text: string;
        target_grades: string;
        description: string;
        location: string | null;
        coach_teacher_id: string | null;
        coach_name: string | null;
        cover_url: string | null;
        cover_alt: string | null;
        cover_position: string | null;
        is_active: boolean;
        sort_order: number;
      }>
    | null;
};

/**
 * Ambil data keanggotaan ekstrakurikuler aktif dan seluruh riwayat kehadiran murid
 * pada Tahun Ajaran aktif melalui Supabase client ber-RLS.
 */
export async function getStudentExtracurricularPortal(
  studentId: string
): Promise<StudentExtracurricularPortalData> {
  const activeYear = await getActiveAcademicYear();
  if (!activeYear) {
    return {
      academicYearId: null,
      academicYearName: null,
      items: [],
      attendances: [],
      overallSummary: summarizeExtracurricularAttendance([]),
    };
  }

  const supabase = await createClient();
  const { data: rawMembers, error: membersError } = await supabase
    .from('extracurricular_members')
    .select(
      'id, joined_at, extracurriculars!inner(id, name, category, icon_key, schedule_text, target_grades, description, location, coach_teacher_id, coach_name, cover_url, cover_alt, cover_position, is_active, sort_order)'
    )
    .eq('student_id', studentId)
    .eq('academic_year_id', activeYear.id)
    .eq('is_active', true)
    .eq('extracurriculars.is_active', true);

  if (membersError || !rawMembers || rawMembers.length === 0) {
    if (membersError) {
      console.warn('[ExtracurricularPortal] Gagal memuat keanggotaan:', membersError.message);
    }
    return {
      academicYearId: activeYear.id,
      academicYearName: activeYear.name,
      items: [],
      attendances: [],
      overallSummary: summarizeExtracurricularAttendance([]),
    };
  }

  const normalized = (rawMembers as unknown as JoinedExtracurricularRow[])
    .map((row) => {
      const ex = Array.isArray(row.extracurriculars)
        ? row.extracurriculars[0]
        : row.extracurriculars;
      if (!ex) return null;
      return {
        membershipId: row.id,
        joinedAt: row.joined_at,
        ex,
        teacher_id: !ex.coach_name && ex.coach_teacher_id ? ex.coach_teacher_id : null,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
    .sort((a, b) => {
      if (a.ex.sort_order !== b.ex.sort_order) return a.ex.sort_order - b.ex.sort_order;
      return a.ex.name.localeCompare(b.ex.name, 'id-ID');
    });

  const resolvedCoachRows = await withTeacherNames(normalized);
  const enrolledIds = resolvedCoachRows.map((row) => row.ex.id);
  const nameById = new Map(resolvedCoachRows.map((row) => [row.ex.id, row.ex.name]));

  const { data: rawAttendances, error: attendanceError } = enrolledIds.length
    ? await supabase
        .from('extracurricular_attendances')
        .select('id, extracurricular_id, attendance_date, status, notes')
        .eq('student_id', studentId)
        .eq('academic_year_id', activeYear.id)
        .in('extracurricular_id', enrolledIds)
        .order('attendance_date', { ascending: false })
        .order('created_at', { ascending: false })
    : { data: [], error: null };

  if (attendanceError) {
    console.warn('[ExtracurricularPortal] Gagal memuat riwayat absensi:', attendanceError.message);
  }

  const attendances: StudentExtracurricularAttendanceItem[] = (rawAttendances ?? []).map((row) => ({
    id: row.id,
    extracurricularId: row.extracurricular_id,
    extracurricularName: nameById.get(row.extracurricular_id) ?? 'Ekstrakurikuler',
    attendanceDate: row.attendance_date,
    status: row.status as ExtracurricularAttendanceStatus,
    notes: row.notes,
  }));

  const attendanceByEx = new Map<string, StudentExtracurricularAttendanceItem[]>();
  for (const att of attendances) {
    const list = attendanceByEx.get(att.extracurricularId);
    if (list) list.push(att);
    else attendanceByEx.set(att.extracurricularId, [att]);
  }

  const items: StudentExtracurricularItem[] = resolvedCoachRows.map((row) => ({
    membershipId: row.membershipId,
    extracurricularId: row.ex.id,
    name: row.ex.name,
    category: row.ex.category as ExtracurricularCategory,
    iconKey: row.ex.icon_key as ExtracurricularIconKey,
    scheduleText: row.ex.schedule_text,
    targetGrades: row.ex.target_grades,
    description: row.ex.description,
    location: row.ex.location,
    coachName: row.ex.coach_name || row.teachers?.profiles?.name || null,
    coverUrl: row.ex.cover_url,
    coverAlt: row.ex.cover_alt,
    coverPosition: row.ex.cover_position,
    joinedAt: row.joinedAt,
    summary: summarizeExtracurricularAttendance(attendanceByEx.get(row.ex.id) ?? []),
  }));

  return {
    academicYearId: activeYear.id,
    academicYearName: activeYear.name,
    items,
    attendances,
    overallSummary: summarizeExtracurricularAttendance(attendances),
  };
}

/**
 * Mengembalikan himpunan `student_id` yang memiliki minimal satu keanggotaan ekskul aktif
 * pada Tahun Ajaran aktif (digunakan oleh portal wali murid).
 */
export async function getEnrolledStudentIdsForActiveYear(
  studentIds: string[]
): Promise<Set<string>> {
  if (studentIds.length === 0) return new Set();
  const activeYear = await getActiveAcademicYear();
  if (!activeYear) return new Set();

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('extracurricular_members')
    .select('student_id, extracurriculars!inner(id)')
    .in('student_id', studentIds)
    .eq('academic_year_id', activeYear.id)
    .eq('is_active', true)
    .eq('extracurriculars.is_active', true);

  if (error) {
    console.warn('[ExtracurricularPortal] Gagal mengecek ekskul anak:', error.message);
    return new Set();
  }

  return new Set((data ?? []).map((row) => row.student_id));
}

/**
 * Ringkasan ekstrakurikuler yang diampu seorang guru pembina pada dashboard guru.
 * Mengembalikan `items: []` bila guru bukan pembina ekskul aktif.
 */
export async function getCoachExtracurricularDashboard(
  teacherId: string
): Promise<CoachExtracurricularDashboardData> {
  const month = jakartaMonth();
  const { start, end } = monthRange(month);
  const activeYear = await getActiveAcademicYear();
  const supabase = await createClient();

  const { data: exRows, error: exError } = await supabase
    .from('extracurriculars')
    .select('id, name, category, schedule_text, location, sort_order')
    .eq('coach_teacher_id', teacherId)
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });

  if (exError || !exRows || exRows.length === 0) {
    if (exError) {
      console.warn('[ExtracurricularCoach] Gagal memuat ekskul binaan:', exError.message);
    }
    return { academicYearName: activeYear?.name ?? null, month, items: [] };
  }

  if (!activeYear) {
    return {
      academicYearName: null,
      month,
      items: exRows.map((ex) => ({
        id: ex.id,
        name: ex.name,
        category: ex.category as ExtracurricularCategory,
        scheduleText: ex.schedule_text,
        location: ex.location,
        memberCount: 0,
        monthSessions: 0,
        monthSummary: summarizeExtracurricularAttendance([]),
        latestDate: null,
      })),
    };
  }

  const ids = exRows.map((ex) => ex.id);
  const [{ data: memberRows }, { data: monthAttRows }] = await Promise.all([
    supabase
      .from('extracurricular_members')
      .select('extracurricular_id')
      .in('extracurricular_id', ids)
      .eq('academic_year_id', activeYear.id)
      .eq('is_active', true),
    supabase
      .from('extracurricular_attendances')
      .select('extracurricular_id, attendance_date, status')
      .in('extracurricular_id', ids)
      .eq('academic_year_id', activeYear.id)
      .gte('attendance_date', start)
      .lte('attendance_date', end),
  ]);

  const memberCounts = new Map<string, number>();
  for (const row of memberRows ?? []) {
    memberCounts.set(row.extracurricular_id, (memberCounts.get(row.extracurricular_id) ?? 0) + 1);
  }

  const attByEx = new Map<string, Array<{ attendance_date: string; status: string }>>();
  for (const row of monthAttRows ?? []) {
    const list = attByEx.get(row.extracurricular_id);
    if (list) list.push(row);
    else attByEx.set(row.extracurricular_id, [row]);
  }

  const items: CoachExtracurricularItem[] = exRows.map((ex) => {
    const records = attByEx.get(ex.id) ?? [];
    const sessionDates = new Set(records.map((r) => r.attendance_date));
    let latestDate: string | null = null;
    for (const date of sessionDates) {
      if (!latestDate || date > latestDate) latestDate = date;
    }

    return {
      id: ex.id,
      name: ex.name,
      category: ex.category as ExtracurricularCategory,
      scheduleText: ex.schedule_text,
      location: ex.location,
      memberCount: memberCounts.get(ex.id) ?? 0,
      monthSessions: sessionDates.size,
      monthSummary: summarizeExtracurricularAttendance(records),
      latestDate,
    };
  });

  return {
    academicYearName: activeYear.name,
    month,
    items,
  };
}
