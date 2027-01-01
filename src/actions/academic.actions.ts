'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { dbError, writeAudit, invalidIdError, revalidateDashboards } from '@/lib/actions/helpers';
import { requirePermission, requireRole } from '@/lib/supabase/auth-helpers';
import { ActionResult } from '@/types/action.types';
import { revalidatePath, updateTag } from 'next/cache';
import { ACADEMIC_PERIOD_TAG } from '@/lib/data/reference';
import { jakartaToday } from '@/lib/date';
import { academicStartYear, SEMESTER_TERMS, semesterName, semesterSchedule } from '@/lib/academic-calendar';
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
  cloneClassroomsSchema,
  promoteStudentsSchema,
  copyTeachingAssignmentsSchema,
  AcademicYearInput,
  SemesterInput,
  ClassroomInput,
  SubjectInput,
  TeachingAssignmentInput,
  CloneClassroomsInput,
  PromoteStudentsInput,
  CopyTeachingAssignmentsInput,
} from '@/validations/academic.schema';

function isAdminRole(role: string): boolean {
  return role === 'admin' || role === 'super_admin';
}

async function ensurePeriodSettingsRow(academicYearId: string, startDate: string): Promise<void> {
  const admin = createAdminClient();
  const { data: existing } = await admin
    .from('school_period_settings')
    .select('id')
    .eq('academic_year_id', academicYearId)
    .limit(1)
    .maybeSingle();
  if (existing) return;

  const startYear = Number(startDate.slice(0, 4));
  const startMonth = Number(startDate.slice(5, 7));
  await admin.from('school_period_settings').insert({
    academic_year_id: academicYearId,
    active_month: startMonth >= 1 && startMonth <= 12 ? startMonth : 7,
    active_year: Number.isFinite(startYear) && startYear > 2000 ? startYear : new Date().getFullYear(),
  });
}

/**
 * 1. CRUD TAHUN AJARAN & SEMESTER
 */
export async function createAcademicYearAction(
  input: AcademicYearInput
): Promise<ActionResult<{ id: string }>> {
  const { profile } = await requirePermission('periode.kelola');
  const parsed = academicYearSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: 'Data tahun ajaran tidak valid.',
      fieldErrors: parsed.error.flatten().fieldErrors,
      code: 'VALIDATION_ERROR',
    };
  }

  if (parsed.data.is_active && !isAdminRole(profile.role)) {
    return {
      success: false,
      error: 'Hanya Admin dan Super Admin yang dapat mengaktifkan tahun ajaran.',
      code: 'FORBIDDEN',
    };
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from('academic_years')
    .insert({
      name: parsed.data.name,
      start_date: parsed.data.start_date,
      end_date: parsed.data.end_date,
      is_active: false,
    })
    .select('id')
    .single();

  if (error || !data) {
    return { success: false, error: error?.message || 'Gagal menambahkan tahun ajaran.', code: 'SERVER_ERROR' };
  }

  await ensurePeriodSettingsRow(data.id, parsed.data.start_date);

  if (parsed.data.auto_create_semesters) {
    const startYear = academicStartYear(parsed.data.name, parsed.data.start_date);
    const defaultSemesters = SEMESTER_TERMS.map((term) => ({
      academic_year_id: data.id,
      name: semesterName(term),
      ...semesterSchedule(term, startYear),
      is_active: false,
    }));
    const { error: semError } = await supabase.from('semesters').insert(defaultSemesters);
    if (semError && semError.code !== '23505') {
      return {
        success: false,
        error: `Tahun ajaran dibuat, namun gagal membuat semester otomatis: ${semError.message}`,
        code: 'SERVER_ERROR',
      };
    }
  }

  if (parsed.data.is_active) {
    const { error: activateError } = await supabase.rpc('activate_academic_year', {
      p_academic_year_id: data.id,
    });
    if (activateError) {
      return { success: false, error: activateError.message, code: 'SERVER_ERROR' };
    }
  }

  await writeAudit('create_academic_year', 'academic_years', data.id, {
    name: parsed.data.name,
    is_active: parsed.data.is_active,
    auto_create_semesters: parsed.data.auto_create_semesters,
  });

  updateTag(ACADEMIC_PERIOD_TAG);
  revalidateDashboards();
  revalidatePath('/dashboard', 'layout');
  return {
    success: true,
    data: { id: data.id },
    message: parsed.data.auto_create_semesters
      ? 'Tahun ajaran beserta Semester Ganjil & Genap berhasil dibuat.'
      : 'Tahun ajaran berhasil dibuat.',
  };
}

export async function setActiveAcademicYearAction(id: string): Promise<ActionResult<null>> {
  // Hanya role Admin dan Super Admin yang boleh mengubah status aktif tahun ajaran.
  await requireRole(['admin', 'super_admin']);
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return { success: false, error: 'Tahun ajaran tidak valid.', code: 'VALIDATION_ERROR' };
  }

  const supabase = await createClient();
  const { data: result, error } = await supabase.rpc('activate_academic_year', {
    p_academic_year_id: id,
  });
  if (error) {
    return { success: false, error: error.message, code: error.code === 'P0002' ? 'NOT_FOUND' : 'SERVER_ERROR' };
  }

  const info = (result ?? {}) as { name?: string; active_semester_name?: string | null };
  await writeAudit('activate_academic_year', 'academic_years', id, {
    name: info.name,
    active_semester_name: info.active_semester_name ?? null,
  });

  updateTag(ACADEMIC_PERIOD_TAG);
  revalidateDashboards();
  revalidatePath('/dashboard', 'layout');
  return {
    success: true,
    data: null,
    message: info.active_semester_name
      ? `Tahun ajaran ${info.name ?? ''} diaktifkan (${info.active_semester_name}).`
      : `Tahun ajaran ${info.name ?? ''} diaktifkan.`,
  };
}

export async function createSemesterAction(
  input: SemesterInput
): Promise<ActionResult<{ id: string }>> {
  const { profile } = await requirePermission('periode.kelola');
  const parsed = semesterSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: 'Data semester tidak valid.',
      fieldErrors: parsed.error.flatten().fieldErrors,
      code: 'VALIDATION_ERROR',
    };
  }

  if (parsed.data.is_active && !isAdminRole(profile.role)) {
    return {
      success: false,
      error: 'Hanya Admin dan Super Admin yang dapat mengaktifkan semester.',
      code: 'FORBIDDEN',
    };
  }

  const supabase = await createClient();
  const { data: year } = await supabase
    .from('academic_years')
    .select('name, start_date, is_active')
    .eq('id', parsed.data.academic_year_id)
    .maybeSingle();
  if (!year) return { success: false, error: 'Tahun ajaran tidak ditemukan.', code: 'NOT_FOUND' };

  if (parsed.data.is_active && !year.is_active) {
    return {
      success: false,
      error: 'Aktifkan tahun ajaran induk terlebih dahulu sebelum mengaktifkan semester.',
      code: 'VALIDATION_ERROR',
    };
  }

  const name = semesterName(parsed.data.term);
  const dates = semesterSchedule(parsed.data.term, academicStartYear(year.name, year.start_date));

  const { data, error } = await supabase
    .from('semesters')
    .insert({
      academic_year_id: parsed.data.academic_year_id,
      name,
      ...dates,
      is_active: false,
    })
    .select('id')
    .single();

  if (error || !data) {
    if (error?.code === '23505') {
      return { success: false, error: `${name} sudah ada pada tahun ajaran ini.`, code: 'DUPLICATE_ENTRY' };
    }
    return { success: false, error: error?.message || 'Gagal menambahkan semester.', code: 'SERVER_ERROR' };
  }

  if (parsed.data.is_active) {
    const { error: activateError } = await supabase.rpc('activate_semester', {
      p_semester_id: data.id,
    });
    if (activateError) {
      return { success: false, error: activateError.message, code: 'SERVER_ERROR' };
    }
  }

  await writeAudit('create_semester', 'semesters', data.id, { name, ...dates, is_active: parsed.data.is_active });

  updateTag(ACADEMIC_PERIOD_TAG);
  revalidateDashboards();
  revalidatePath('/dashboard', 'layout');
  return { success: true, data: { id: data.id }, message: 'Semester berhasil ditambahkan.' };
}

export async function setActiveSemesterAction(id: string): Promise<ActionResult<null>> {
  // Hanya role Admin dan Super Admin yang boleh mengubah status aktif semester.
  await requireRole(['admin', 'super_admin']);
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return { success: false, error: 'Semester tidak valid.', code: 'VALIDATION_ERROR' };
  }

  const supabase = await createClient();
  const { data: result, error } = await supabase.rpc('activate_semester', {
    p_semester_id: id,
  });
  if (error) {
    return {
      success: false,
      error: error.message,
      code: error.code === 'P0002' ? 'NOT_FOUND' : error.code === 'P0001' ? 'VALIDATION_ERROR' : 'SERVER_ERROR',
    };
  }

  const info = (result ?? {}) as { name?: string };
  await writeAudit('activate_semester', 'semesters', id, { name: info.name });

  updateTag(ACADEMIC_PERIOD_TAG);
  revalidateDashboards();
  revalidatePath('/dashboard', 'layout');
  return { success: true, data: null, message: `${info.name ?? 'Semester'} diaktifkan.` };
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
  const { data: activeYear } = await supabase
    .from('academic_years')
    .select('id')
    .eq('is_active', true)
    .limit(1)
    .maybeSingle();
  if (!activeYear) {
    return {
      success: false,
      error: 'Belum ada tahun ajaran aktif. Aktifkan tahun ajaran terlebih dahulu di menu Tahun Ajaran & Periode.',
      code: 'VALIDATION_ERROR',
    };
  }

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
        activeYear.id,
        '00000000-0000-0000-0000-000000000000'
      );
      if (conflict) return conflict;
    }
  }

  const { data, error } = await supabase
    .from('classrooms')
    .insert({
      class_id: parsed.data.class_id,
      academic_year_id: activeYear.id,
      name: parsed.data.name,
      is_active: parsed.data.is_active,
      facility_id: parsed.data.facility_id ?? null,
    })
    .select('id')
    .single();

  if (error || !data) {
    return dbError(error, 'Gagal membuat rombel.');
  }

  let transferredFrom: { id: string; name: string }[] = [];
  if (homeroomTeacherId) {
    if (transfer) {
      const { released, error: releaseError } = await releaseHomeroomConflicts(
        homeroomTeacherId,
        activeYear.id,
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
    facility_id: parsed.data.facility_id ?? null,
    ...(transferredFrom.length ? { transferred_from: transferredFrom.map((c) => c.name) } : {}),
  });

  revalidatePath('/dashboard/admin/rombel');
  revalidatePath('/dashboard/admin/guru');
  revalidatePath('/dashboard/admin/jabatan');
  revalidatePath('/dashboard/admin/sarana-prasarana');
  revalidatePath('/dashboard/jadwal');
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
  const targetYearId = current.academic_year_id;
  const targetTeacherId = homeroomSpecified
    ? (data.homeroom_teacher_id ?? null)
    : current.homeroom_teacher_id;
  const yearChanged = false;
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
    is_active?: boolean;
    facility_id?: string | null;
  } = {
    ...(data.name ? { name: data.name } : {}),
    ...(data.class_id ? { class_id: data.class_id } : {}),
    ...(input.is_active !== undefined ? { is_active: data.is_active } : {}),
    ...(input.facility_id !== undefined ? { facility_id: data.facility_id ?? null } : {}),
  };

  if (Object.keys(updateFields).length > 0) {
    const { error } = await supabase
      .from('classrooms')
      .update(updateFields)
      .eq('id', id);

    if (error) {
      return dbError(error, 'Gagal memperbarui rombel.');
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
  revalidatePath('/dashboard/admin/sarana-prasarana');
  revalidatePath('/dashboard/jadwal');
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
    'student_qr_attendances',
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
  const [{ data: subject }, { data: classroom }, { data: activeSemester }] = await Promise.all([
    supabase
      .from('subjects')
      .select('id, grade_level')
      .eq('id', parsed.data.subject_id)
      .maybeSingle(),
    supabase
      .from('classrooms')
      .select('id, classes!inner(grade_level)')
      .eq('id', parsed.data.classroom_id)
      .maybeSingle(),
    supabase
      .from('semesters')
      .select('id, academic_years!inner(is_active)')
      .eq('is_active', true)
      .eq('academic_years.is_active', true)
      .limit(1)
      .maybeSingle(),
  ]);

  if (!activeSemester) {
    return {
      success: false,
      error: 'Belum ada periode (tahun ajaran & semester) aktif. Aktifkan terlebih dahulu di halaman Tahun Ajaran.',
      code: 'VALIDATION_ERROR',
    };
  }

  if (!subject || !classroom) {
    return {
      success: false,
      error: 'Mata pelajaran atau rombel kelas tidak ditemukan.',
      code: 'VALIDATION_ERROR',
    };
  }

  const classroomGrade = (classroom.classes as unknown as { grade_level: number }).grade_level;
  if (subject.grade_level !== null && subject.grade_level !== classroomGrade) {
    return {
      success: false,
      error: `Mata pelajaran ini hanya berlaku untuk Kelas ${subject.grade_level}, tidak sesuai dengan rombel Kelas ${classroomGrade}.`,
      code: 'VALIDATION_ERROR',
    };
  }

  const { data, error } = await supabase
    .from('teaching_assignments')
    .insert({
      teacher_id: parsed.data.teacher_id,
      subject_id: parsed.data.subject_id,
      classroom_id: parsed.data.classroom_id,
      semester_id: activeSemester.id,
    })
    .select('id')
    .single();

  if (error || !data) {
    return { success: false, error: error?.message || 'Gagal menetapkan penugasan mengajar.', code: 'SERVER_ERROR' };
  }

  await writeAudit('create_teaching_assignment', 'teaching_assignments', data.id, {
    ...parsed.data,
    semester_id: activeSemester.id,
  });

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

/**
 * 5. TRANSISI TAHUN AJARAN, KENAIKAN KELAS & SALIN PENUGASAN (KHUSUS ADMIN & SUPER ADMIN)
 */
export async function cloneClassroomsAction(
  input: CloneClassroomsInput
): Promise<ActionResult<{ created: number; skipped: number; homeroomCopied: number }>> {
  await requireRole(['admin', 'super_admin']);
  const parsed = cloneClassroomsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Data salin rombel tidak valid.',
      fieldErrors: parsed.error.flatten().fieldErrors,
      code: 'VALIDATION_ERROR',
    };
  }

  const admin = createAdminClient();
  const { source_academic_year_id: sourceYearId, target_academic_year_id: targetYearId, copy_homeroom_teachers: copyHomeroom } =
    parsed.data;

  const [{ data: sourceYear }, { data: targetYear }, { data: sourceRooms }, { data: existingTargetRooms }] =
    await Promise.all([
      admin.from('academic_years').select('id, name').eq('id', sourceYearId).maybeSingle(),
      admin.from('academic_years').select('id, name').eq('id', targetYearId).maybeSingle(),
      admin
        .from('classrooms')
        .select('id, class_id, name, homeroom_teacher_id, facility_id, teachers(id, is_active)')
        .eq('academic_year_id', sourceYearId)
        .eq('is_active', true)
        .order('name'),
      admin.from('classrooms').select('name').eq('academic_year_id', targetYearId),
    ]);

  if (!sourceYear || !targetYear) {
    return { success: false, error: 'Tahun ajaran asal atau tujuan tidak ditemukan.', code: 'NOT_FOUND' };
  }
  if (!sourceRooms?.length) {
    return { success: false, error: 'Tidak ada rombel aktif pada tahun ajaran asal.', code: 'NOT_FOUND' };
  }

  const existingNames = new Set((existingTargetRooms ?? []).map((r) => r.name.trim().toLowerCase()));
  let created = 0;
  let skipped = 0;
  let homeroomCopied = 0;
  const usedHomeroomTeachers = new Set<string>();

  for (const room of sourceRooms) {
    const norm = room.name.trim().toLowerCase();
    if (existingNames.has(norm)) {
      skipped += 1;
      continue;
    }

    const { data: inserted, error: insertError } = await admin
      .from('classrooms')
      .insert({
        class_id: room.class_id,
        academic_year_id: targetYearId,
        name: room.name,
        is_active: true,
        homeroom_teacher_id: null,
        facility_id: room.facility_id ?? null,
      })
      .select('id')
      .single();

    if (insertError || !inserted) {
      return {
        success: false,
        error: insertError?.message || `Gagal menyalin rombel ${room.name}.`,
        code: 'SERVER_ERROR',
      };
    }

    created += 1;
    existingNames.add(norm);

    const teacherRel = Array.isArray(room.teachers) ? room.teachers[0] : room.teachers;
    if (
      copyHomeroom &&
      room.homeroom_teacher_id &&
      teacherRel?.is_active &&
      !usedHomeroomTeachers.has(room.homeroom_teacher_id)
    ) {
      const syncErr = await setClassroomHomeroom(inserted.id, room.homeroom_teacher_id);
      if (!syncErr) {
        usedHomeroomTeachers.add(room.homeroom_teacher_id);
        homeroomCopied += 1;
      }
    }
  }

  await writeAudit('clone_classrooms', 'classrooms', targetYearId, {
    source_academic_year: sourceYear.name,
    target_academic_year: targetYear.name,
    created,
    skipped,
    copy_homeroom_teachers: copyHomeroom,
    homeroom_copied: homeroomCopied,
  });

  revalidatePath('/dashboard/admin/tahun-ajaran');
  revalidatePath('/dashboard/admin/rombel');
  revalidatePath('/dashboard/admin/guru');
  revalidateDashboards();

  return {
    success: true,
    data: { created, skipped, homeroomCopied },
    message: `${created} rombel berhasil disalin ke ${targetYear.name}${skipped ? `, ${skipped} dilewati karena sudah ada` : ''}.`,
  };
}

export async function promoteStudentsAction(
  input: PromoteStudentsInput
): Promise<ActionResult<{ processed: number }>> {
  await requireRole(['admin', 'super_admin']);
  const parsed = promoteStudentsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Data kenaikan kelas tidak valid.',
      fieldErrors: parsed.error.flatten().fieldErrors,
      code: 'VALIDATION_ERROR',
    };
  }

  const admin = createAdminClient();
  const today = jakartaToday();
  const { source_classroom_id: sourceClassroomId, mode, target_classroom_id: targetClassroomId } = parsed.data;
  const uniqueStudentIds = Array.from(new Set(parsed.data.student_ids));

  const { data: sourceRoom, error: srcErr } = await admin
    .from('classrooms')
    .select('id, name, academic_year_id')
    .eq('id', sourceClassroomId)
    .maybeSingle();
  if (srcErr || !sourceRoom) {
    return { success: false, error: 'Rombel asal tidak ditemukan.', code: 'NOT_FOUND' };
  }

  // Pastikan seluruh murid yang dipilih masih anggota aktif di rombel asal.
  const { data: memberships, error: memErr } = await admin
    .from('class_students')
    .select('student_id, students!inner(id, profile_id)')
    .eq('classroom_id', sourceClassroomId)
    .eq('status', 'active')
    .is('left_at', null)
    .in('student_id', uniqueStudentIds);

  if (memErr) {
    return { success: false, error: memErr.message, code: 'SERVER_ERROR' };
  }
  const validRows = memberships ?? [];
  if (validRows.length === 0) {
    return {
      success: false,
      error: 'Tidak ada murid aktif terpilih pada rombel asal.',
      code: 'VALIDATION_ERROR',
    };
  }
  const validStudentIds = validRows.map((r) => r.student_id);

  if (mode === 'promote') {
    const targetId = targetClassroomId!;
    const { data: targetRoom, error: tgtErr } = await admin
      .from('classrooms')
      .select('id, name, is_active')
      .eq('id', targetId)
      .maybeSingle();
    if (tgtErr || !targetRoom || !targetRoom.is_active) {
      return { success: false, error: 'Rombel tujuan tidak ditemukan atau tidak aktif.', code: 'NOT_FOUND' };
    }

    // Fail-safe: masukkan ke rombel tujuan lebih dulu baru tutup rombel asal.
    const { error: upsertErr } = await admin.from('class_students').upsert(
      validStudentIds.map((studentId) => ({
        classroom_id: targetId,
        student_id: studentId,
        status: 'active',
        left_at: null,
        joined_at: today,
      })),
      { onConflict: 'classroom_id,student_id' }
    );
    if (upsertErr) {
      return { success: false, error: `Gagal menempatkan murid di rombel tujuan: ${upsertErr.message}`, code: 'SERVER_ERROR' };
    }

    const { error: closeErr } = await admin
      .from('class_students')
      .update({ status: 'moved', left_at: today })
      .eq('classroom_id', sourceClassroomId)
      .eq('status', 'active')
      .is('left_at', null)
      .in('student_id', validStudentIds);
    if (closeErr) {
      return {
        success: false,
        error: `Murid sudah masuk rombel tujuan, tetapi gagal menutup rombel asal: ${closeErr.message}`,
        code: 'SERVER_ERROR',
      };
    }

    await writeAudit('promote_students', 'class_students', targetId, {
      source_classroom_id: sourceClassroomId,
      source_classroom_name: sourceRoom.name,
      target_classroom_id: targetId,
      target_classroom_name: targetRoom.name,
      count: validStudentIds.length,
    });

    revalidatePath('/dashboard/admin/tahun-ajaran');
    revalidatePath('/dashboard/admin/siswa');
    revalidatePath('/dashboard/admin/rombel');
    revalidateDashboards();

    return {
      success: true,
      data: { processed: validStudentIds.length },
      message: `${validStudentIds.length} murid berhasil dipindahkan ke ${targetRoom.name}.`,
    };
  }

  // Mode: graduate (kelulusan)
  const profileIds = validRows
    .map((r) => {
      const stu = Array.isArray(r.students) ? r.students[0] : r.students;
      return stu?.profile_id ?? null;
    })
    .filter((pid): pid is string => Boolean(pid));

  const { error: gradClassErr } = await admin
    .from('class_students')
    .update({ status: 'graduated', left_at: today })
    .eq('classroom_id', sourceClassroomId)
    .eq('status', 'active')
    .is('left_at', null)
    .in('student_id', validStudentIds);
  if (gradClassErr) {
    return { success: false, error: `Gagal memperbarui keanggotaan rombel: ${gradClassErr.message}`, code: 'SERVER_ERROR' };
  }

  const { error: gradStudentErr } = await admin
    .from('students')
    .update({ status: 'lulus', is_active: false })
    .in('id', validStudentIds);
  if (gradStudentErr) {
    return { success: false, error: `Gagal memperbarui status murid: ${gradStudentErr.message}`, code: 'SERVER_ERROR' };
  }

  if (profileIds.length > 0) {
    const { error: gradProfileErr } = await admin
      .from('profiles')
      .update({ is_active: false })
      .in('id', profileIds);
    if (gradProfileErr) {
      return { success: false, error: `Gagal menonaktifkan akun murid lulus: ${gradProfileErr.message}`, code: 'SERVER_ERROR' };
    }
  }

  await writeAudit('graduate_students', 'class_students', sourceClassroomId, {
    source_classroom_name: sourceRoom.name,
    count: validStudentIds.length,
  });

  revalidatePath('/dashboard/admin/tahun-ajaran');
  revalidatePath('/dashboard/admin/siswa');
  revalidatePath('/dashboard/admin/rombel');
  revalidateDashboards();

  return {
    success: true,
    data: { processed: validStudentIds.length },
    message: `${validStudentIds.length} murid berhasil diluluskan dari ${sourceRoom.name}.`,
  };
}

export async function copyTeachingAssignmentsAction(
  input: CopyTeachingAssignmentsInput
): Promise<ActionResult<{ created: number; skipped: number }>> {
  await requireRole(['admin', 'super_admin']);
  const parsed = copyTeachingAssignmentsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Data salin penugasan tidak valid.',
      fieldErrors: parsed.error.flatten().fieldErrors,
      code: 'VALIDATION_ERROR',
    };
  }

  const admin = createAdminClient();
  const { source_semester_id: sourceSemId, target_semester_id: targetSemId } = parsed.data;

  const [{ data: sourceSem }, { data: targetSem }, { data: sourceAssignments }, { data: existingTargetAssignments }] =
    await Promise.all([
      admin.from('semesters').select('id, name, academic_year_id').eq('id', sourceSemId).maybeSingle(),
      admin.from('semesters').select('id, name, academic_year_id').eq('id', targetSemId).maybeSingle(),
      admin
        .from('teaching_assignments')
        .select(
          'teacher_id, subject_id, classroom_id, teachers!inner(is_active), subjects!inner(is_active), classrooms!inner(id, class_id, name)'
        )
        .eq('semester_id', sourceSemId)
        .eq('teachers.is_active', true)
        .eq('subjects.is_active', true),
      admin
        .from('teaching_assignments')
        .select('teacher_id, subject_id, classroom_id')
        .eq('semester_id', targetSemId),
    ]);

  if (!sourceSem || !targetSem) {
    return { success: false, error: 'Semester asal atau tujuan tidak ditemukan.', code: 'NOT_FOUND' };
  }
  if (!sourceAssignments?.length) {
    return { success: false, error: 'Tidak ada penugasan aktif pada semester asal.', code: 'NOT_FOUND' };
  }

  const sameYear = sourceSem.academic_year_id === targetSem.academic_year_id;
  const targetClassroomByKey = new Map<string, string>();

  if (!sameYear) {
    const { data: targetRooms } = await admin
      .from('classrooms')
      .select('id, class_id, name')
      .eq('academic_year_id', targetSem.academic_year_id)
      .eq('is_active', true);
    for (const r of targetRooms ?? []) {
      targetClassroomByKey.set(`${r.class_id}::${r.name.trim().toLowerCase()}`, r.id);
    }
  }

  const existingKeys = new Set(
    (existingTargetAssignments ?? []).map((a) => `${a.teacher_id}::${a.subject_id}::${a.classroom_id}`)
  );

  const toInsert: { teacher_id: string; subject_id: string; classroom_id: string; semester_id: string }[] = [];
  let skipped = 0;

  for (const row of sourceAssignments) {
    const srcRoom = Array.isArray(row.classrooms) ? row.classrooms[0] : row.classrooms;
    if (!srcRoom) {
      skipped += 1;
      continue;
    }

    const mappedClassroomId = sameYear
      ? row.classroom_id
      : targetClassroomByKey.get(`${srcRoom.class_id}::${srcRoom.name.trim().toLowerCase()}`);

    if (!mappedClassroomId) {
      skipped += 1;
      continue;
    }

    const key = `${row.teacher_id}::${row.subject_id}::${mappedClassroomId}`;
    if (existingKeys.has(key)) {
      skipped += 1;
      continue;
    }

    existingKeys.add(key);
    toInsert.push({
      teacher_id: row.teacher_id,
      subject_id: row.subject_id,
      classroom_id: mappedClassroomId,
      semester_id: targetSemId,
    });
  }

  if (toInsert.length > 0) {
    const { error: insertErr } = await admin.from('teaching_assignments').insert(toInsert);
    if (insertErr) {
      return { success: false, error: insertErr.message, code: 'SERVER_ERROR' };
    }
  }

  await writeAudit('copy_teaching_assignments', 'teaching_assignments', targetSemId, {
    source_semester_id: sourceSemId,
    source_semester_name: sourceSem.name,
    target_semester_id: targetSemId,
    target_semester_name: targetSem.name,
    created: toInsert.length,
    skipped,
  });

  revalidatePath('/dashboard/admin/penugasan');
  revalidatePath('/dashboard/admin/tahun-ajaran');
  revalidateDashboards();

  return {
    success: true,
    data: { created: toInsert.length, skipped },
    message: `${toInsert.length} penugasan berhasil disalin ke ${targetSem.name}${skipped ? `, ${skipped} dilewati (duplikat / rombel belum ada)` : ''}.`,
  };
}
