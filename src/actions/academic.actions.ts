'use server';

import { createClient } from '@/lib/supabase/server';
import { writeAudit, invalidIdError, revalidateDashboards } from '@/lib/actions/helpers';
import { requirePermission, requireRole } from '@/lib/supabase/auth-helpers';
import { ActionResult } from '@/types/action.types';
import { revalidatePath, updateTag } from 'next/cache';
import { ACADEMIC_PERIOD_TAG } from '@/lib/data/reference';
import { academicStartYear, semesterName, semesterSchedule } from '@/lib/academic-calendar';
import {
  findHomeroomConflict,
  releaseHomeroomConflicts,
  setClassroomHomeroom,
} from '@/lib/actions/homeroom-sync';
import {
  academicYearSchema,
  semesterSchema,
  classroomSchema,
  subjectSchema,
  teachingAssignmentSchema,
  AcademicYearInput,
  SemesterInput,
  ClassroomInput,
  SubjectInput,
  TeachingAssignmentInput,
} from '@/validations/academic.schema';

/**
 * 1. CRUD TAHUN AJARAN & SEMESTER
 */
export async function createAcademicYearAction(
  input: AcademicYearInput
): Promise<ActionResult<{ id: string }>> {
  await requirePermission('periode.kelola');
  const parsed = academicYearSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: 'Data tahun ajaran tidak valid.',
      fieldErrors: parsed.error.flatten().fieldErrors,
      code: 'VALIDATION_ERROR',
    };
  }

  const supabase = await createClient();

  if (parsed.data.is_active) {
    // Nonaktifkan tahun ajaran lainnya
    await supabase.from('academic_years').update({ is_active: false }).neq('id', '00000000-0000-0000-0000-000000000000');
  }

  const { data, error } = await supabase
    .from('academic_years')
    .insert({
      name: parsed.data.name,
      start_date: parsed.data.start_date,
      end_date: parsed.data.end_date,
      is_active: parsed.data.is_active,
    })
    .select('id')
    .single();

  if (error || !data) {
    return { success: false, error: error?.message || 'Gagal menambahkan tahun ajaran.', code: 'SERVER_ERROR' };
  }

  // Audit log
  await writeAudit('create_academic_year', 'academic_years', data.id, { name: parsed.data.name });

  updateTag(ACADEMIC_PERIOD_TAG);
  revalidatePath('/dashboard/admin/tahun-ajaran');
  return { success: true, data: { id: data.id }, message: 'Tahun ajaran berhasil dibuat.' };
}

export async function setActiveAcademicYearAction(id: string): Promise<ActionResult<null>> {
  await requirePermission('periode.kelola');
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return { success: false, error: 'Tahun ajaran tidak valid.', code: 'VALIDATION_ERROR' };
  }

  const supabase = await createClient();
  const { data: year } = await supabase.from('academic_years').select('id, name').eq('id', id).maybeSingle();
  if (!year) return { success: false, error: 'Tahun ajaran tidak ditemukan.', code: 'NOT_FOUND' };

  const { error: resetError } = await supabase
    .from('academic_years')
    .update({ is_active: false })
    .neq('id', id);
  if (resetError) return { success: false, error: resetError.message, code: 'SERVER_ERROR' };

  const { error } = await supabase.from('academic_years').update({ is_active: true }).eq('id', id);
  if (error) return { success: false, error: error.message, code: 'SERVER_ERROR' };

  await writeAudit('activate_academic_year', 'academic_years', id, { name: year.name });

  updateTag(ACADEMIC_PERIOD_TAG);
  revalidatePath('/dashboard', 'layout');
  return { success: true, data: null, message: `Tahun ajaran ${year.name} diaktifkan.` };
}

export async function createSemesterAction(
  input: SemesterInput
): Promise<ActionResult<{ id: string }>> {
  await requirePermission('periode.kelola');
  const parsed = semesterSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: 'Data semester tidak valid.',
      fieldErrors: parsed.error.flatten().fieldErrors,
      code: 'VALIDATION_ERROR',
    };
  }

  const supabase = await createClient();
  const { data: year } = await supabase
    .from('academic_years')
    .select('name, start_date')
    .eq('id', parsed.data.academic_year_id)
    .maybeSingle();
  if (!year) return { success: false, error: 'Tahun ajaran tidak ditemukan.', code: 'NOT_FOUND' };

  const name = semesterName(parsed.data.term);
  const dates = semesterSchedule(parsed.data.term, academicStartYear(year.name, year.start_date));

  if (parsed.data.is_active) {
    // Nonaktifkan semester lain pada tahun ajaran yang sama
    await supabase
      .from('semesters')
      .update({ is_active: false })
      .eq('academic_year_id', parsed.data.academic_year_id);
  }

  const { data, error } = await supabase
    .from('semesters')
    .insert({
      academic_year_id: parsed.data.academic_year_id,
      name,
      ...dates,
      is_active: parsed.data.is_active,
    })
    .select('id')
    .single();

  if (error || !data) {
    if (error?.code === '23505') {
      return { success: false, error: `${name} sudah ada pada tahun ajaran ini.`, code: 'DUPLICATE_ENTRY' };
    }
    return { success: false, error: error?.message || 'Gagal menambahkan semester.', code: 'SERVER_ERROR' };
  }

  await writeAudit('create_semester', 'semesters', data.id, { name, ...dates });

  updateTag(ACADEMIC_PERIOD_TAG);
  revalidatePath('/dashboard', 'layout');
  return { success: true, data: { id: data.id }, message: 'Semester berhasil ditambahkan.' };
}

export async function setActiveSemesterAction(id: string): Promise<ActionResult<null>> {
  await requirePermission('periode.kelola');
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return { success: false, error: 'Semester tidak valid.', code: 'VALIDATION_ERROR' };
  }

  const supabase = await createClient();
  const { data: semester } = await supabase
    .from('semesters')
    .select('id, name, academic_year_id')
    .eq('id', id)
    .maybeSingle();
  if (!semester) return { success: false, error: 'Semester tidak ditemukan.', code: 'NOT_FOUND' };

  // Satu semester aktif per tahun ajaran.
  const { error: resetError } = await supabase
    .from('semesters')
    .update({ is_active: false })
    .eq('academic_year_id', semester.academic_year_id)
    .neq('id', id);
  if (resetError) return { success: false, error: resetError.message, code: 'SERVER_ERROR' };

  const { error } = await supabase.from('semesters').update({ is_active: true }).eq('id', id);
  if (error) return { success: false, error: error.message, code: 'SERVER_ERROR' };

  await writeAudit('activate_semester', 'semesters', id, { name: semester.name });

  updateTag(ACADEMIC_PERIOD_TAG);
  revalidatePath('/dashboard', 'layout');
  return { success: true, data: null, message: `${semester.name} diaktifkan.` };
}

/**
 * 2. CRUD ROMBEL & TINGKAT KELAS
 */
// Wali kelas dapat diatur dari halaman Rombel maupun jabatan Wali Kelas guru
// (Data Tenaga Pendidik → Edit Data → Jabatan); keduanya disinkronkan oleh lib/actions/homeroom-sync.

export async function createClassroomAction(
  input: ClassroomInput
): Promise<ActionResult<{ id: string }>> {
  await requireRole(['admin', 'super_admin']);
  const parsed = classroomSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: 'Data rombel tidak valid.',
      fieldErrors: parsed.error.flatten().fieldErrors,
      code: 'VALIDATION_ERROR',
    };
  }

  const supabase = await createClient();
  const homeroomTeacherId = parsed.data.homeroom_teacher_id ?? null;
  const transfer = Boolean(parsed.data.transfer_homeroom);

  if (homeroomTeacherId) {
    const { data: teacher, error: teacherError } = await supabase
      .from('teachers')
      .select('id')
      .eq('id', homeroomTeacherId)
      .maybeSingle();
    if (teacherError) {
      return { success: false, error: teacherError.message, code: 'SERVER_ERROR' };
    }
    if (!teacher) {
      return { success: false, error: 'Guru wali kelas tidak ditemukan.', code: 'NOT_FOUND' };
    }
    if (!transfer) {
      const conflict = await findHomeroomConflict(
        homeroomTeacherId,
        parsed.data.academic_year_id,
        '00000000-0000-0000-0000-000000000000'
      );
      if (conflict) return conflict;
    }
  }

  const { data, error } = await supabase
    .from('classrooms')
    .insert({
      class_id: parsed.data.class_id,
      academic_year_id: parsed.data.academic_year_id,
      name: parsed.data.name,
      is_active: parsed.data.is_active,
    })
    .select('id')
    .single();

  if (error || !data) {
    return { success: false, error: error?.message || 'Gagal membuat rombel.', code: 'SERVER_ERROR' };
  }

  let transferredFrom: { id: string; name: string }[] = [];
  if (homeroomTeacherId) {
    if (transfer) {
      const { released, error: releaseError } = await releaseHomeroomConflicts(
        homeroomTeacherId,
        parsed.data.academic_year_id,
        data.id
      );
      if (releaseError) return releaseError;
      transferredFrom = released;
    }
    const syncError = await setClassroomHomeroom(data.id, homeroomTeacherId, {
      transferFromExisting: transfer,
    });
    if (syncError) return syncError;
  }

  await writeAudit('create_classroom', 'classrooms', data.id, {
    name: parsed.data.name,
    homeroom_teacher_id: homeroomTeacherId,
    ...(transferredFrom.length ? { transferred_from: transferredFrom.map((c) => c.name) } : {}),
  });

  revalidatePath('/dashboard/admin/rombel');
  revalidatePath('/dashboard/admin/guru');
  revalidatePath('/dashboard/admin/jabatan');
  if (homeroomTeacherId) {
    revalidateDashboards();
  }
  const message =
    transferredFrom.length > 0
      ? `Rombongan belajar berhasil dibuat dan wali kelas dipindahkan dari rombel ${transferredFrom.map((c) => c.name).join(', ')}.`
      : 'Rombongan belajar berhasil dibuat.';
  return { success: true, data: { id: data.id }, message };
}

export async function updateClassroomAction(
  id: string,
  input: Partial<ClassroomInput>
): Promise<ActionResult<void>> {
  await requireRole(['admin', 'super_admin']);
  const invalidId = invalidIdError(id);
  if (invalidId) return invalidId;
  const parsed = classroomSchema.partial().safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: 'Data rombel tidak valid.',
      fieldErrors: parsed.error.flatten().fieldErrors,
      code: 'VALIDATION_ERROR',
    };
  }
  const data = parsed.data;
  const supabase = await createClient();

  const { data: current } = await supabase
    .from('classrooms')
    .select('id, name, academic_year_id, homeroom_teacher_id')
    .eq('id', id)
    .maybeSingle();
  if (!current) {
    return { success: false, error: 'Rombel tidak ditemukan.', code: 'NOT_FOUND' };
  }

  const homeroomSpecified = input.homeroom_teacher_id !== undefined;
  const targetYearId = data.academic_year_id ?? current.academic_year_id;
  const targetTeacherId = homeroomSpecified
    ? (data.homeroom_teacher_id ?? null)
    : current.homeroom_teacher_id;
  const yearChanged = targetYearId !== current.academic_year_id;
  const teacherChanged = homeroomSpecified && targetTeacherId !== current.homeroom_teacher_id;
  const transfer = Boolean(data.transfer_homeroom);

  if (teacherChanged && targetTeacherId) {
    const { data: teacher, error: teacherError } = await supabase
      .from('teachers')
      .select('id')
      .eq('id', targetTeacherId)
      .maybeSingle();
    if (teacherError) {
      return { success: false, error: teacherError.message, code: 'SERVER_ERROR' };
    }
    if (!teacher) {
      return { success: false, error: 'Guru wali kelas tidak ditemukan.', code: 'NOT_FOUND' };
    }
  }

  // Tahun ajaran atau wali kelas berubah: wali kelas tidak boleh jadi wali 2 rombel di tahun ajaran sama.
  if (targetTeacherId && (teacherChanged || yearChanged) && !transfer) {
    const conflict = await findHomeroomConflict(targetTeacherId, targetYearId, id);
    if (conflict) return conflict;
  }

  let transferredFrom: { id: string; name: string }[] = [];
  if (targetTeacherId && (teacherChanged || yearChanged) && transfer) {
    const { released, error: releaseError } = await releaseHomeroomConflicts(
      targetTeacherId,
      targetYearId,
      id
    );
    if (releaseError) return releaseError;
    transferredFrom = released;
  }

  const updateFields: {
    name?: string;
    class_id?: string;
    academic_year_id?: string;
    is_active?: boolean;
    homeroom_teacher_id?: string | null;
  } = {
    ...(data.name ? { name: data.name } : {}),
    ...(data.class_id ? { class_id: data.class_id } : {}),
    ...(data.academic_year_id ? { academic_year_id: data.academic_year_id } : {}),
    ...(input.is_active !== undefined ? { is_active: data.is_active } : {}),
    // Bila tahun ajaran & wali kelas berubah bersamaan, kosongkan wali lama dulu agar tidak
    // sempat melanggar index uq_classrooms_homeroom_per_year pada tahun ajaran baru.
    ...(yearChanged && teacherChanged && current.homeroom_teacher_id
      ? { homeroom_teacher_id: null }
      : {}),
  };

  if (Object.keys(updateFields).length > 0) {
    const { error } = await supabase
      .from('classrooms')
      .update(updateFields)
      .eq('id', id);

    if (error) {
      return { success: false, error: error.message, code: 'SERVER_ERROR' };
    }
  }

  // Samakan wali kelas dan jabatan Wali Kelas dengan perubahan terbaru.
  if (teacherChanged || (yearChanged && targetTeacherId)) {
    const syncError = await setClassroomHomeroom(id, targetTeacherId, {
      transferFromExisting: transfer,
    });
    if (syncError) return syncError;
  }

  await writeAudit('update_classroom', 'classrooms', id, {
    ...input,
    ...(teacherChanged ? { previous_homeroom_teacher_id: current.homeroom_teacher_id } : {}),
    ...(transferredFrom.length ? { transferred_from: transferredFrom.map((c) => c.name) } : {}),
  });

  revalidatePath('/dashboard/admin/rombel');
  revalidatePath('/dashboard/admin/guru');
  revalidatePath('/dashboard/admin/jabatan');
  if (teacherChanged || (yearChanged && targetTeacherId)) {
    revalidateDashboards();
  }
  const message =
    transferredFrom.length > 0
      ? `Data rombel berhasil diperbarui dan wali kelas dipindahkan dari rombel ${transferredFrom.map((c) => c.name).join(', ')}.`
      : 'Data rombel berhasil diperbarui.';
  return { success: true, data: undefined, message };
}

export async function deleteClassroomAction(id: string): Promise<ActionResult<void>> {
  await requireRole(['admin', 'super_admin']);
  const invalidId = invalidIdError(id);
  if (invalidId) return invalidId;
  const supabase = await createClient();

  // FK ke classrooms memakai ON DELETE CASCADE: tolak hapus bila masih ada data terkait
  // agar siswa, jadwal, absensi, dan nilai tidak ikut terhapus.
  const dependents = [
    'class_students',
    'teaching_assignments',
    'schedules',
    'student_attendances',
    'grades',
    'materials',
    'assignments',
    'announcements',
    'teacher_positions',
  ] as const;
  const counts = await Promise.all(
    dependents.map((table) =>
      supabase.from(table).select('id', { count: 'exact', head: true }).eq('classroom_id', id)
    )
  );
  const failed = counts.find((r) => r.error);
  if (failed?.error) {
    return { success: false, error: failed.error.message, code: 'SERVER_ERROR' };
  }
  if (counts.some((r) => (r.count ?? 0) > 0)) {
    return {
      success: false,
      error: 'Rombel masih memiliki data terkait (siswa, penugasan, jadwal, absensi, nilai, materi, tugas, pengumuman, atau jabatan). Nonaktifkan rombel sebagai gantinya.',
      code: 'VALIDATION_ERROR',
    };
  }

  const { data, error } = await supabase
    .from('classrooms')
    .delete()
    .eq('id', id)
    .select('name')
    .maybeSingle();

  if (error) {
    return { success: false, error: error.message, code: 'SERVER_ERROR' };
  }
  if (!data) {
    return { success: false, error: 'Rombel tidak ditemukan.', code: 'NOT_FOUND' };
  }

  await writeAudit('delete_classroom', 'classrooms', id, { name: data.name });

  revalidatePath('/dashboard/admin/rombel');
  return { success: true, data: undefined, message: 'Rombel berhasil dihapus.' };
}

/**
 * 3. CRUD MATA PELAJARAN
 */
export async function createSubjectAction(
  input: SubjectInput
): Promise<ActionResult<{ id: string }>> {
  await requireRole(['admin', 'super_admin']);
  const parsed = subjectSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: 'Data mata pelajaran tidak valid.',
      fieldErrors: parsed.error.flatten().fieldErrors,
      code: 'VALIDATION_ERROR',
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('subjects')
    .insert({
      name: parsed.data.name,
      code: parsed.data.code || null,
      grade_level: parsed.data.grade_level || null,
      is_active: parsed.data.is_active,
    })
    .select('id')
    .single();

  if (error || !data) {
    return { success: false, error: error?.message || 'Gagal menambahkan mata pelajaran.', code: 'SERVER_ERROR' };
  }

  await writeAudit('create_subject', 'subjects', data.id, { name: parsed.data.name });

  revalidatePath('/dashboard/admin/mapel');
  return { success: true, data: { id: data.id }, message: 'Mata pelajaran berhasil ditambahkan.' };
}

export async function updateSubjectAction(
  id: string,
  input: SubjectInput
): Promise<ActionResult<void>> {
  const { user } = await requireRole(['admin', 'super_admin']);
  const parsed = subjectSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: 'Data mata pelajaran tidak valid.',
      fieldErrors: parsed.error.flatten().fieldErrors,
      code: 'VALIDATION_ERROR',
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('subjects')
    .update({
      name: parsed.data.name,
      code: parsed.data.code || null,
      grade_level: parsed.data.grade_level || null,
      is_active: parsed.data.is_active,
    })
    .eq('id', id)
    .select('id')
    .maybeSingle();

  if (error) {
    return { success: false, error: error.message, code: 'SERVER_ERROR' };
  }
  if (!data) {
    return { success: false, error: 'Mata pelajaran tidak ditemukan.', code: 'NOT_FOUND' };
  }

  await supabase.from('audit_logs').insert({
    actor_id: user.id,
    action: 'update_subject',
    entity_type: 'subjects',
    entity_id: id,
    metadata: parsed.data,
  });

  revalidatePath('/dashboard/admin/mapel');
  return { success: true, data: undefined, message: 'Mata pelajaran berhasil diperbarui.' };
}

export async function deleteSubjectAction(id: string): Promise<ActionResult<void>> {
  const { user } = await requireRole(['admin', 'super_admin']);
  const supabase = await createClient();

  // FK ke subjects memakai ON DELETE CASCADE: tolak hapus bila mapel sudah dipakai
  // agar penugasan, jadwal, materi, tugas, dan nilai tidak ikut terhapus.
  const dependents = ['teaching_assignments', 'schedules', 'materials', 'assignments', 'grades'] as const;
  const counts = await Promise.all(
    dependents.map((table) =>
      supabase.from(table).select('id', { count: 'exact', head: true }).eq('subject_id', id)
    )
  );
  const failed = counts.find((r) => r.error);
  if (failed?.error) {
    return { success: false, error: failed.error.message, code: 'SERVER_ERROR' };
  }
  if (counts.some((r) => (r.count ?? 0) > 0)) {
    return {
      success: false,
      error: 'Mapel masih dipakai (penugasan, jadwal, materi, tugas, atau nilai). Nonaktifkan mapel sebagai gantinya.',
      code: 'VALIDATION_ERROR',
    };
  }

  const { data, error } = await supabase
    .from('subjects')
    .delete()
    .eq('id', id)
    .select('name')
    .maybeSingle();

  if (error) {
    return { success: false, error: error.message, code: 'SERVER_ERROR' };
  }
  if (!data) {
    return { success: false, error: 'Mata pelajaran tidak ditemukan.', code: 'NOT_FOUND' };
  }

  await supabase.from('audit_logs').insert({
    actor_id: user.id,
    action: 'delete_subject',
    entity_type: 'subjects',
    entity_id: id,
    metadata: { name: data.name },
  });

  revalidatePath('/dashboard/admin/mapel');
  return { success: true, data: undefined, message: 'Mata pelajaran berhasil dihapus.' };
}

export async function toggleSubjectStatusAction(
  id: string,
  isActive: boolean
): Promise<ActionResult<void>> {
  await requireRole(['admin', 'super_admin']);
  const invalidId = invalidIdError(id);
  if (invalidId) return invalidId;
  const supabase = await createClient();

  const { error } = await supabase.from('subjects').update({ is_active: isActive }).eq('id', id);
  if (error) {
    return { success: false, error: error.message, code: 'SERVER_ERROR' };
  }

  revalidatePath('/dashboard/admin/mapel');
  return { success: true, data: undefined, message: `Status mapel berhasil diubah menjadi ${isActive ? 'Aktif' : 'Nonaktif'}.` };
}

/**
 * 4. PENUGASAN MENGAJAR GURU (TEACHING ASSIGNMENTS)
 */
export async function createTeachingAssignmentAction(
  input: TeachingAssignmentInput
): Promise<ActionResult<{ id: string }>> {
  await requireRole(['admin', 'super_admin']);
  const parsed = teachingAssignmentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: 'Data penugasan mengajar tidak valid.',
      fieldErrors: parsed.error.flatten().fieldErrors,
      code: 'VALIDATION_ERROR',
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('teaching_assignments')
    .insert({
      teacher_id: parsed.data.teacher_id,
      subject_id: parsed.data.subject_id,
      classroom_id: parsed.data.classroom_id,
      semester_id: parsed.data.semester_id,
    })
    .select('id')
    .single();

  if (error || !data) {
    return { success: false, error: error?.message || 'Gagal menetapkan penugasan mengajar.', code: 'SERVER_ERROR' };
  }

  await writeAudit('create_teaching_assignment', 'teaching_assignments', data.id, parsed.data);

  revalidatePath('/dashboard/admin/penugasan');
  return { success: true, data: { id: data.id }, message: 'Penugasan mengajar guru berhasil ditetapkan.' };
}

export async function deleteTeachingAssignmentAction(
  id: string
): Promise<ActionResult<void>> {
  await requireRole(['admin', 'super_admin']);
  const invalidId = invalidIdError(id);
  if (invalidId) return invalidId;
  const supabase = await createClient();

  const { error } = await supabase.from('teaching_assignments').delete().eq('id', id);
  if (error) {
    return { success: false, error: error.message, code: 'SERVER_ERROR' };
  }

  await writeAudit('delete_teaching_assignment', 'teaching_assignments', id);

  revalidatePath('/dashboard/admin/penugasan');
  return { success: true, data: undefined, message: 'Penugasan mengajar berhasil dihapus.' };
}
