'use server';

import { revalidatePath } from 'next/cache';
import { dbError, invalidIdError, validationError, writeAudit } from '@/lib/actions/helpers';
import { allowRequest, rateLimitedError } from '@/lib/rate-limit';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import type { UserRole } from '@/constants/auth';
import type { ActionError, ActionResult } from '@/types/action.types';
import {
  studentDutyBulkCreateSchema,
  studentDutyUpdateSchema,
  teacherDutySchema,
  type StudentDutyBulkCreateInput,
  type StudentDutyUpdateInput,
  type TeacherDutyInput,
  type TeacherDutyShift,
} from '@/validations/duty-schedule.schema';

export interface TeacherDutyRow {
  id: string;
  academic_year_id: string;
  day_of_week: number;
  teacher_id: string;
  shift: TeacherDutyShift;
  start_time: string | null;
  end_time: string | null;
  role_label: string | null;
  duty_area: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface StudentDutyRow {
  id: string;
  academic_year_id: string;
  classroom_id: string;
  day_of_week: number;
  student_id: string;
  is_leader: boolean;
  task_label: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

const TEACHER_DUTY_SELECT =
  'id, academic_year_id, day_of_week, teacher_id, shift, start_time, end_time, role_label, duty_area, notes, created_at, updated_at';

const STUDENT_DUTY_SELECT =
  'id, academic_year_id, classroom_id, day_of_week, student_id, is_leader, task_label, notes, created_at, updated_at';

function mapTeacherDuty(row: {
  id: string;
  academic_year_id: string;
  day_of_week: number;
  teacher_id: string;
  shift: string;
  start_time: string | null;
  end_time: string | null;
  role_label: string | null;
  duty_area: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}): TeacherDutyRow {
  return {
    ...row,
    shift: row.shift as TeacherDutyShift,
  };
}

export async function createTeacherDutyAction(
  input: TeacherDutyInput
): Promise<ActionResult<TeacherDutyRow>> {
  const { user } = await requireRole(['admin', 'super_admin']);
  if (!(await allowRequest('dutyScheduleWrite', user.id))) {
    return rateLimitedError();
  }

  const parsed = teacherDutySchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error.flatten().fieldErrors);
  }

  const supabase = await createClient();
  const { data: activeYear } = await supabase
    .from('academic_years')
    .select('id')
    .eq('is_active', true)
    .limit(1)
    .maybeSingle();
  if (!activeYear) {
    return {
      success: false,
      title: 'Periode Belum Aktif',
      error: 'Belum ada tahun ajaran aktif. Aktifkan tahun ajaran terlebih dahulu.',
      code: 'VALIDATION_ERROR',
    };
  }

  const { data, error } = await supabase
    .from('teacher_duty_schedules')
    .insert({
      academic_year_id: activeYear.id,
      day_of_week: parsed.data.day_of_week,
      teacher_id: parsed.data.teacher_id,
      shift: parsed.data.shift,
      start_time: parsed.data.start_time,
      end_time: parsed.data.end_time,
      role_label: parsed.data.role_label,
      duty_area: parsed.data.duty_area,
      notes: parsed.data.notes,
    })
    .select(TEACHER_DUTY_SELECT)
    .single();

  if (error || !data) {
    if (error?.code === '23505') {
      return {
        success: false,
        title: 'Jadwal Duplikat',
        error: 'Guru tersebut sudah dijadwalkan piket pada hari ini.',
        code: 'DUPLICATE_ENTRY',
      };
    }
    return dbError(error, 'Gagal menambahkan jadwal piket guru.');
  }

  await writeAudit('create_teacher_duty', 'teacher_duty_schedules', data.id, {
    day_of_week: data.day_of_week,
    teacher_id: data.teacher_id,
    shift: data.shift,
  });

  revalidatePath('/dashboard/piket/guru');
  return { success: true, data: mapTeacherDuty(data) };
}

export async function updateTeacherDutyAction(
  id: string,
  input: TeacherDutyInput
): Promise<ActionResult<TeacherDutyRow>> {
  const { user } = await requireRole(['admin', 'super_admin']);
  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  if (!(await allowRequest('dutyScheduleWrite', user.id))) {
    return rateLimitedError();
  }

  const parsed = teacherDutySchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error.flatten().fieldErrors);
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('teacher_duty_schedules')
    .update({
      day_of_week: parsed.data.day_of_week,
      teacher_id: parsed.data.teacher_id,
      shift: parsed.data.shift,
      start_time: parsed.data.start_time,
      end_time: parsed.data.end_time,
      role_label: parsed.data.role_label,
      duty_area: parsed.data.duty_area,
      notes: parsed.data.notes,
    })
    .eq('id', id)
    .select(TEACHER_DUTY_SELECT)
    .single();

  if (error || !data) {
    if (error?.code === '23505') {
      return {
        success: false,
        title: 'Jadwal Duplikat',
        error: 'Guru tersebut sudah dijadwalkan piket pada hari ini.',
        code: 'DUPLICATE_ENTRY',
      };
    }
    return dbError(error, 'Gagal memperbarui jadwal piket guru.');
  }

  await writeAudit('update_teacher_duty', 'teacher_duty_schedules', data.id, {
    day_of_week: data.day_of_week,
    teacher_id: data.teacher_id,
    shift: data.shift,
  });

  revalidatePath('/dashboard/piket/guru');
  return { success: true, data: mapTeacherDuty(data) };
}

export async function deleteTeacherDutyAction(
  id: string
): Promise<ActionResult<{ id: string }>> {
  const { user } = await requireRole(['admin', 'super_admin']);
  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  if (!(await allowRequest('dutyScheduleWrite', user.id))) {
    return rateLimitedError();
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('teacher_duty_schedules')
    .delete()
    .eq('id', id)
    .select('id, day_of_week, teacher_id')
    .single();

  if (error || !data) {
    return dbError(error, 'Gagal menghapus jadwal piket guru.');
  }

  await writeAudit('delete_teacher_duty', 'teacher_duty_schedules', data.id, {
    day_of_week: data.day_of_week,
    teacher_id: data.teacher_id,
  });

  revalidatePath('/dashboard/piket/guru');
  return { success: true, data: { id: data.id } };
}

async function assertCanManageClassroomDuty(
  role: UserRole,
  profileId: string,
  classroomId: string
): Promise<{ academicYearId: string } | ActionError> {
  const supabase = await createClient();
  const { data: classroom } = await supabase
    .from('classrooms')
    .select('id, academic_year_id, homeroom_teacher_id, academic_years(is_active)')
    .eq('id', classroomId)
    .maybeSingle();

  if (!classroom) {
    return {
      success: false,
      title: 'Rombel Tidak Ditemukan',
      error: 'Rombel yang dipilih tidak ditemukan.',
      code: 'NOT_FOUND',
    };
  }

  const yearRel = Array.isArray(classroom.academic_years)
    ? classroom.academic_years[0]
    : classroom.academic_years;

  if (!yearRel?.is_active) {
    return {
      success: false,
      title: 'Akses Ditolak',
      error: 'Jadwal piket hanya dapat dikelola pada tahun ajaran aktif.',
      code: 'FORBIDDEN',
    };
  }

  if (role === 'admin' || role === 'super_admin') {
    return { academicYearId: classroom.academic_year_id };
  }

  const { data: teacher } = await supabase
    .from('teachers')
    .select('id')
    .eq('profile_id', profileId)
    .eq('is_active', true)
    .maybeSingle();

  if (!teacher || classroom.homeroom_teacher_id !== teacher.id) {
    return {
      success: false,
      title: 'Akses Ditolak',
      error: 'Anda hanya dapat mengelola jadwal piket untuk rombel perwalian Anda.',
      code: 'FORBIDDEN',
    };
  }

  return { academicYearId: classroom.academic_year_id };
}

export async function addStudentDutiesAction(
  input: StudentDutyBulkCreateInput
): Promise<ActionResult<{ inserted: StudentDutyRow[]; skippedCount: number }>> {
  const { user, profile } = await requireRole(['admin', 'super_admin', 'guru']);
  if (!(await allowRequest('dutyScheduleWrite', user.id))) {
    return rateLimitedError();
  }

  const parsed = studentDutyBulkCreateSchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error.flatten().fieldErrors);
  }

  const access = await assertCanManageClassroomDuty(
    profile.role,
    user.id,
    parsed.data.classroom_id
  );
  if ('success' in access) {
    return access;
  }

  const supabase = await createClient();
  const { data: existingRows } = await supabase
    .from('student_duty_schedules')
    .select('student_id')
    .eq('classroom_id', parsed.data.classroom_id)
    .eq('day_of_week', parsed.data.day_of_week)
    .in('student_id', parsed.data.student_ids);

  const existingIds = new Set((existingRows ?? []).map((r) => r.student_id));
  const targetIds = parsed.data.student_ids.filter((sid) => !existingIds.has(sid));
  const skippedCount = parsed.data.student_ids.length - targetIds.length;

  if (targetIds.length === 0) {
    return {
      success: false,
      title: 'Sudah Terjadwal',
      error: 'Semua siswa yang dipilih sudah terjadwal piket pada hari tersebut.',
      code: 'DUPLICATE_ENTRY',
    };
  }

  const payload = targetIds.map((studentId) => ({
    academic_year_id: access.academicYearId,
    classroom_id: parsed.data.classroom_id,
    day_of_week: parsed.data.day_of_week,
    student_id: studentId,
    is_leader: parsed.data.leader_student_id === studentId,
    task_label: parsed.data.task_label,
    notes: parsed.data.notes,
  }));

  const { data, error } = await supabase
    .from('student_duty_schedules')
    .insert(payload)
    .select(STUDENT_DUTY_SELECT);

  if (error || !data) {
    return dbError(error, 'Gagal menambahkan jadwal piket siswa.');
  }

  await writeAudit('create_student_duty', 'student_duty_schedules', parsed.data.classroom_id, {
    day_of_week: parsed.data.day_of_week,
    count: data.length,
    skipped_count: skippedCount,
  });

  revalidatePath('/dashboard/piket/siswa');
  return { success: true, data: { inserted: data as StudentDutyRow[], skippedCount } };
}

export async function updateStudentDutyAction(
  id: string,
  input: StudentDutyUpdateInput
): Promise<ActionResult<StudentDutyRow>> {
  const { user, profile } = await requireRole(['admin', 'super_admin', 'guru']);
  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  if (!(await allowRequest('dutyScheduleWrite', user.id))) {
    return rateLimitedError();
  }

  const parsed = studentDutyUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error.flatten().fieldErrors);
  }

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from('student_duty_schedules')
    .select('id, classroom_id, student_id')
    .eq('id', id)
    .maybeSingle();

  if (!existing) {
    return {
      success: false,
      title: 'Tidak Ditemukan',
      error: 'Jadwal piket siswa tidak ditemukan.',
      code: 'NOT_FOUND',
    };
  }

  const access = await assertCanManageClassroomDuty(
    profile.role,
    user.id,
    existing.classroom_id
  );
  if ('success' in access) {
    return access;
  }

  const { data, error } = await supabase
    .from('student_duty_schedules')
    .update({
      day_of_week: parsed.data.day_of_week,
      is_leader: parsed.data.is_leader,
      task_label: parsed.data.task_label,
      notes: parsed.data.notes,
    })
    .eq('id', id)
    .select(STUDENT_DUTY_SELECT)
    .single();

  if (error || !data) {
    if (error?.code === '23505') {
      return {
        success: false,
        title: 'Jadwal Duplikat',
        error: 'Siswa tersebut sudah dijadwalkan piket pada hari yang dipilih.',
        code: 'DUPLICATE_ENTRY',
      };
    }
    return dbError(error, 'Gagal memperbarui jadwal piket siswa.');
  }

  await writeAudit('update_student_duty', 'student_duty_schedules', data.id, {
    classroom_id: data.classroom_id,
    day_of_week: data.day_of_week,
    is_leader: data.is_leader,
  });

  revalidatePath('/dashboard/piket/siswa');
  return { success: true, data: data as StudentDutyRow };
}

export async function deleteStudentDutyAction(
  id: string
): Promise<ActionResult<{ id: string }>> {
  const { user, profile } = await requireRole(['admin', 'super_admin', 'guru']);
  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  if (!(await allowRequest('dutyScheduleWrite', user.id))) {
    return rateLimitedError();
  }

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from('student_duty_schedules')
    .select('id, classroom_id, student_id, day_of_week')
    .eq('id', id)
    .maybeSingle();

  if (!existing) {
    return {
      success: false,
      title: 'Tidak Ditemukan',
      error: 'Jadwal piket siswa tidak ditemukan.',
      code: 'NOT_FOUND',
    };
  }

  const access = await assertCanManageClassroomDuty(
    profile.role,
    user.id,
    existing.classroom_id
  );
  if ('success' in access) {
    return access;
  }

  const { data, error } = await supabase
    .from('student_duty_schedules')
    .delete()
    .eq('id', id)
    .select('id')
    .single();

  if (error || !data) {
    return dbError(error, 'Gagal menghapus jadwal piket siswa.');
  }

  await writeAudit('delete_student_duty', 'student_duty_schedules', data.id, {
    classroom_id: existing.classroom_id,
    student_id: existing.student_id,
    day_of_week: existing.day_of_week,
  });

  revalidatePath('/dashboard/piket/siswa');
  return { success: true, data: { id: data.id } };
}
