'use server';

import { revalidatePath } from 'next/cache';
import { dbError, invalidIdError, validationError, writeAudit } from '@/lib/actions/helpers';
import { getActiveTeachersWithPositions, getMeetingAccessContext } from '@/lib/data/meeting';
import { allowRequest, rateLimitedError } from '@/lib/rate-limit';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import type { ActionError, ActionResult } from '@/types/action.types';
import {
  meetingAttendanceBulkSchema,
  meetingAttendanceSchema,
  meetingFollowUpProgressSchema,
  meetingFollowUpSchema,
  meetingMinuteContentSchema,
  meetingMinuteSchema,
  meetingSchema,
  type MeetingAttendanceBulkInput,
  type MeetingAttendanceInput,
  type MeetingAttendanceStatus,
  type MeetingCategory,
  type MeetingFollowUpInput,
  type MeetingFollowUpProgressInput,
  type MeetingFollowUpStatus,
  type MeetingInput,
  type MeetingMinuteContentInput,
  type MeetingMinuteInput,
  type MeetingStatus,
  type MeetingVisibility,
} from '@/validations/meeting.schema';

export interface SchoolMeetingRow {
  id: string;
  academic_year_id: string | null;
  title: string;
  category: MeetingCategory;
  visibility: MeetingVisibility;
  meeting_date: string;
  start_time: string;
  end_time: string;
  facility_id: string | null;
  location: string | null;
  leader_teacher_id: string | null;
  leader_name: string | null;
  agenda: string | null;
  status: MeetingStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface MeetingMinuteRow {
  id: string;
  meeting_id: string;
  note_taker_teacher_id: string | null;
  note_taker_name: string;
  discussion: string;
  decisions: string;
  attachment_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface MeetingAttendanceRow {
  id: string;
  meeting_id: string;
  teacher_id: string | null;
  participant_name: string;
  position_label: string | null;
  status: MeetingAttendanceStatus;
  attended_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface MeetingFollowUpRow {
  id: string;
  meeting_id: string;
  task: string;
  assignee_teacher_id: string | null;
  assignee_name: string;
  due_date: string | null;
  status: MeetingFollowUpStatus;
  completed_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

const MEETING_SELECT =
  'id, academic_year_id, title, category, visibility, meeting_date, start_time, end_time, facility_id, location, leader_teacher_id, leader_name, agenda, status, notes, created_at, updated_at';

const MINUTE_SELECT =
  'id, meeting_id, note_taker_teacher_id, note_taker_name, discussion, decisions, attachment_url, created_at, updated_at';

const ATTENDANCE_SELECT =
  'id, meeting_id, teacher_id, participant_name, position_label, status, attended_at, notes, created_at, updated_at';

const FOLLOW_UP_SELECT =
  'id, meeting_id, task, assignee_teacher_id, assignee_name, due_date, status, completed_date, notes, created_at, updated_at';

function revalidateMeetingPaths() {
  revalidatePath('/dashboard/rapat/jadwal');
  revalidatePath('/dashboard/rapat/notulen');
  revalidatePath('/dashboard/rapat/presensi');
  revalidatePath('/dashboard/rapat/follow-up');
}

async function requireMeetingManager(): Promise<
  { userId: string } | ActionError
> {
  const { user, profile } = await requireRole(['super_admin', 'admin', 'guru']);
  const ctx = await getMeetingAccessContext(user.id, profile.role);
  if (!ctx.canManage) {
    return {
      success: false,
      title: 'Akses Ditolak',
      error: 'Anda tidak memiliki hak akses untuk mengelola data rapat.',
      code: 'FORBIDDEN',
    };
  }
  if (!(await allowRequest('meetingWrite', user.id))) {
    return rateLimitedError();
  }
  return { userId: user.id };
}

async function resolveFacilityName(facilityId: string | null): Promise<string | null> {
  if (!facilityId) return null;
  const { data } = await createAdminClient()
    .from('school_facilities')
    .select('name')
    .eq('id', facilityId)
    .maybeSingle();
  return data?.name ?? null;
}

async function resolveTeacherDisplay(
  teacherId: string | null
): Promise<{ name: string; positionLabel: string } | null> {
  if (!teacherId) return null;
  const teachers = await getActiveTeachersWithPositions();
  const match = teachers.find((t) => t.id === teacherId);
  return match ? { name: match.name, positionLabel: match.positionLabel } : null;
}

// ==============================================================================
// 1. JADWAL RAPAT
// ==============================================================================

export async function createMeetingAction(
  input: MeetingInput
): Promise<ActionResult<SchoolMeetingRow>> {
  const auth = await requireMeetingManager();
  if ('success' in auth) return auth;

  const parsed = meetingSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

  const [facilityName, leaderInfo] = await Promise.all([
    resolveFacilityName(parsed.data.facility_id),
    parsed.data.leader_teacher_id && !parsed.data.leader_name
      ? resolveTeacherDisplay(parsed.data.leader_teacher_id)
      : Promise.resolve(null),
  ]);

  if (parsed.data.facility_id && !facilityName) {
    return {
      success: false,
      title: 'Lokasi Tidak Ditemukan',
      error: 'Ruang sarana prasarana yang dipilih tidak ditemukan.',
      code: 'NOT_FOUND',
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
      title: 'Periode Belum Aktif',
      error: 'Belum ada tahun ajaran aktif. Aktifkan tahun ajaran terlebih dahulu.',
      code: 'VALIDATION_ERROR',
    };
  }

  const { data, error } = await supabase
    .from('school_meetings')
    .insert({
      academic_year_id: activeYear.id,
      title: parsed.data.title,
      category: parsed.data.category,
      visibility: parsed.data.visibility,
      meeting_date: parsed.data.meeting_date,
      start_time: parsed.data.start_time,
      end_time: parsed.data.end_time,
      facility_id: parsed.data.facility_id,
      location: facilityName ?? parsed.data.location,
      leader_teacher_id: parsed.data.leader_teacher_id,
      leader_name: parsed.data.leader_name ?? leaderInfo?.name ?? null,
      agenda: parsed.data.agenda,
      status: parsed.data.status,
      notes: parsed.data.notes,
    })
    .select(MEETING_SELECT)
    .single();

  if (error || !data) return dbError(error, 'Gagal menambahkan jadwal rapat.');

  await writeAudit('create_school_meeting', 'school_meetings', data.id, {
    title: data.title,
    category: data.category,
    visibility: data.visibility,
    meeting_date: data.meeting_date,
  });

  revalidateMeetingPaths();
  return { success: true, data: data as SchoolMeetingRow };
}

export async function updateMeetingAction(
  id: string,
  input: MeetingInput
): Promise<ActionResult<SchoolMeetingRow>> {
  const auth = await requireMeetingManager();
  if ('success' in auth) return auth;

  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  const parsed = meetingSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

  const [facilityName, leaderInfo] = await Promise.all([
    resolveFacilityName(parsed.data.facility_id),
    parsed.data.leader_teacher_id && !parsed.data.leader_name
      ? resolveTeacherDisplay(parsed.data.leader_teacher_id)
      : Promise.resolve(null),
  ]);

  if (parsed.data.facility_id && !facilityName) {
    return {
      success: false,
      title: 'Lokasi Tidak Ditemukan',
      error: 'Ruang sarana prasarana yang dipilih tidak ditemukan.',
      code: 'NOT_FOUND',
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('school_meetings')
    .update({
      title: parsed.data.title,
      category: parsed.data.category,
      visibility: parsed.data.visibility,
      meeting_date: parsed.data.meeting_date,
      start_time: parsed.data.start_time,
      end_time: parsed.data.end_time,
      facility_id: parsed.data.facility_id,
      location: facilityName ?? parsed.data.location,
      leader_teacher_id: parsed.data.leader_teacher_id,
      leader_name: parsed.data.leader_name ?? leaderInfo?.name ?? null,
      agenda: parsed.data.agenda,
      status: parsed.data.status,
      notes: parsed.data.notes,
    })
    .eq('id', id)
    .select(MEETING_SELECT)
    .single();

  if (error || !data) return dbError(error, 'Gagal memperbarui jadwal rapat.');

  await writeAudit('update_school_meeting', 'school_meetings', data.id, {
    title: data.title,
    status: data.status,
    visibility: data.visibility,
  });

  revalidateMeetingPaths();
  return { success: true, data: data as SchoolMeetingRow };
}

export async function deleteMeetingAction(id: string): Promise<ActionResult<{ id: string }>> {
  const auth = await requireMeetingManager();
  if ('success' in auth) return auth;

  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('school_meetings')
    .delete()
    .eq('id', id)
    .select('id, title')
    .single();

  if (error || !data) return dbError(error, 'Gagal menghapus jadwal rapat.');

  await writeAudit('delete_school_meeting', 'school_meetings', data.id, {
    title: data.title,
  });

  revalidateMeetingPaths();
  return { success: true, data: { id: data.id } };
}

// ==============================================================================
// 2. NOTULEN RAPAT
// ==============================================================================

export async function createMeetingMinuteAction(
  input: MeetingMinuteInput
): Promise<ActionResult<MeetingMinuteRow>> {
  const auth = await requireMeetingManager();
  if ('success' in auth) return auth;

  const parsed = meetingMinuteSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('meeting_minutes')
    .insert({
      meeting_id: parsed.data.meeting_id,
      note_taker_teacher_id: parsed.data.note_taker_teacher_id,
      note_taker_name: parsed.data.note_taker_name,
      discussion: parsed.data.discussion,
      decisions: parsed.data.decisions,
      attachment_url: parsed.data.attachment_url,
    })
    .select(MINUTE_SELECT)
    .single();

  if (error || !data) {
    if (error?.code === '23505') {
      return {
        success: false,
        title: 'Notulen Sudah Ada',
        error: 'Rapat tersebut sudah memiliki notulen. Silakan ubah notulen yang ada.',
        code: 'DUPLICATE_ENTRY',
      };
    }
    return dbError(error, 'Gagal menambahkan notulen rapat.');
  }

  await writeAudit('create_meeting_minute', 'meeting_minutes', data.id, {
    meeting_id: data.meeting_id,
    note_taker_name: data.note_taker_name,
  });

  revalidateMeetingPaths();
  return { success: true, data: data as MeetingMinuteRow };
}

export async function updateMeetingMinuteAction(
  id: string,
  input: MeetingMinuteInput
): Promise<ActionResult<MeetingMinuteRow>> {
  const auth = await requireMeetingManager();
  if ('success' in auth) return auth;

  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  const parsed = meetingMinuteSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('meeting_minutes')
    .update({
      meeting_id: parsed.data.meeting_id,
      note_taker_teacher_id: parsed.data.note_taker_teacher_id,
      note_taker_name: parsed.data.note_taker_name,
      discussion: parsed.data.discussion,
      decisions: parsed.data.decisions,
      attachment_url: parsed.data.attachment_url,
    })
    .eq('id', id)
    .select(MINUTE_SELECT)
    .single();

  if (error || !data) {
    if (error?.code === '23505') {
      return {
        success: false,
        title: 'Notulen Sudah Ada',
        error: 'Rapat tujuan sudah memiliki notulen lain.',
        code: 'DUPLICATE_ENTRY',
      };
    }
    return dbError(error, 'Gagal memperbarui notulen rapat.');
  }

  await writeAudit('update_meeting_minute', 'meeting_minutes', data.id, {
    meeting_id: data.meeting_id,
  });

  revalidateMeetingPaths();
  return { success: true, data: data as MeetingMinuteRow };
}

/** Pembaruan isi notulen terbatas oleh Guru Notulis yang ditunjuk (atau pengelola). */
export async function updateMyMeetingMinuteContentAction(
  id: string,
  input: MeetingMinuteContentInput
): Promise<ActionResult<MeetingMinuteRow>> {
  const { user, profile } = await requireRole(['super_admin', 'admin', 'guru']);
  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  if (!(await allowRequest('meetingWrite', user.id))) return rateLimitedError();

  const parsed = meetingMinuteContentSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

  const ctx = await getMeetingAccessContext(user.id, profile.role);
  const supabase = await createClient();
  const { data: existing } = await supabase
    .from('meeting_minutes')
    .select('id, note_taker_teacher_id')
    .eq('id', id)
    .maybeSingle();

  if (!existing) {
    return {
      success: false,
      title: 'Tidak Ditemukan',
      error: 'Notulen rapat tidak ditemukan.',
      code: 'NOT_FOUND',
    };
  }

  if (
    !ctx.canManage &&
    (!ctx.currentTeacherId || existing.note_taker_teacher_id !== ctx.currentTeacherId)
  ) {
    return {
      success: false,
      title: 'Akses Ditolak',
      error: 'Hanya pengelola rapat atau notulis yang ditunjuk yang dapat mengubah notulen ini.',
      code: 'FORBIDDEN',
    };
  }

  const { data, error } = await supabase
    .from('meeting_minutes')
    .update({
      discussion: parsed.data.discussion,
      decisions: parsed.data.decisions,
      attachment_url: parsed.data.attachment_url,
    })
    .eq('id', id)
    .select(MINUTE_SELECT)
    .single();

  if (error || !data) return dbError(error, 'Gagal memperbarui isi notulen rapat.');

  await writeAudit('update_meeting_minute_content', 'meeting_minutes', data.id, {
    meeting_id: data.meeting_id,
  });

  revalidateMeetingPaths();
  return { success: true, data: data as MeetingMinuteRow };
}

export async function deleteMeetingMinuteAction(
  id: string
): Promise<ActionResult<{ id: string }>> {
  const auth = await requireMeetingManager();
  if ('success' in auth) return auth;

  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('meeting_minutes')
    .delete()
    .eq('id', id)
    .select('id, meeting_id')
    .single();

  if (error || !data) return dbError(error, 'Gagal menghapus notulen rapat.');

  await writeAudit('delete_meeting_minute', 'meeting_minutes', data.id, {
    meeting_id: data.meeting_id,
  });

  revalidateMeetingPaths();
  return { success: true, data: { id: data.id } };
}

// ==============================================================================
// 3. PRESENSI RAPAT
// ==============================================================================

export async function createMeetingAttendanceAction(
  input: MeetingAttendanceInput
): Promise<ActionResult<MeetingAttendanceRow>> {
  const auth = await requireMeetingManager();
  if ('success' in auth) return auth;

  const parsed = meetingAttendanceSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

  const teacherInfo = parsed.data.teacher_id
    ? await resolveTeacherDisplay(parsed.data.teacher_id)
    : null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('meeting_attendances')
    .insert({
      meeting_id: parsed.data.meeting_id,
      teacher_id: parsed.data.teacher_id,
      participant_name: parsed.data.participant_name || teacherInfo?.name || 'Peserta',
      position_label: parsed.data.position_label ?? teacherInfo?.positionLabel ?? null,
      status: parsed.data.status,
      attended_at: parsed.data.attended_at,
      notes: parsed.data.notes,
    })
    .select(ATTENDANCE_SELECT)
    .single();

  if (error || !data) {
    if (error?.code === '23505') {
      return {
        success: false,
        title: 'Peserta Duplikat',
        error: 'Guru tersebut sudah tercatat pada presensi rapat ini.',
        code: 'DUPLICATE_ENTRY',
      };
    }
    return dbError(error, 'Gagal menambahkan presensi rapat.');
  }

  await writeAudit('create_meeting_attendance', 'meeting_attendances', data.id, {
    meeting_id: data.meeting_id,
    participant_name: data.participant_name,
    status: data.status,
  });

  revalidateMeetingPaths();
  return { success: true, data: data as MeetingAttendanceRow };
}

export async function bulkAddMeetingTeachersAction(
  input: MeetingAttendanceBulkInput
): Promise<ActionResult<{ inserted: MeetingAttendanceRow[]; skippedCount: number }>> {
  const auth = await requireMeetingManager();
  if ('success' in auth) return auth;

  const parsed = meetingAttendanceBulkSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

  const supabase = await createClient();
  const [{ data: existingRows }, teachers] = await Promise.all([
    supabase
      .from('meeting_attendances')
      .select('teacher_id')
      .eq('meeting_id', parsed.data.meeting_id)
      .in('teacher_id', parsed.data.teacher_ids),
    getActiveTeachersWithPositions(),
  ]);

  const existingSet = new Set((existingRows ?? []).map((r) => r.teacher_id).filter(Boolean));
  const teacherMap = new Map(teachers.map((t) => [t.id, t]));
  const targetTeachers = parsed.data.teacher_ids
    .filter((id) => !existingSet.has(id) && teacherMap.has(id))
    .map((id) => teacherMap.get(id)!);

  const skippedCount = parsed.data.teacher_ids.length - targetTeachers.length;
  if (targetTeachers.length === 0) {
    return {
      success: false,
      title: 'Sudah Tercatat',
      error: 'Semua guru yang dipilih sudah tercatat pada presensi rapat ini.',
      code: 'DUPLICATE_ENTRY',
    };
  }

  const { data, error } = await supabase
    .from('meeting_attendances')
    .insert(
      targetTeachers.map((t) => ({
        meeting_id: parsed.data.meeting_id,
        teacher_id: t.id,
        participant_name: t.name,
        position_label: t.positionLabel,
        status: parsed.data.status,
        attended_at: parsed.data.attended_at,
      }))
    )
    .select(ATTENDANCE_SELECT);

  if (error || !data) return dbError(error, 'Gagal menambahkan presensi massal guru.');

  await writeAudit('bulk_create_meeting_attendance', 'meeting_attendances', parsed.data.meeting_id, {
    count: data.length,
    skipped_count: skippedCount,
  });

  revalidateMeetingPaths();
  return { success: true, data: { inserted: data as MeetingAttendanceRow[], skippedCount } };
}

export async function updateMeetingAttendanceAction(
  id: string,
  input: MeetingAttendanceInput
): Promise<ActionResult<MeetingAttendanceRow>> {
  const auth = await requireMeetingManager();
  if ('success' in auth) return auth;

  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  const parsed = meetingAttendanceSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('meeting_attendances')
    .update({
      meeting_id: parsed.data.meeting_id,
      teacher_id: parsed.data.teacher_id,
      participant_name: parsed.data.participant_name,
      position_label: parsed.data.position_label,
      status: parsed.data.status,
      attended_at: parsed.data.attended_at,
      notes: parsed.data.notes,
    })
    .eq('id', id)
    .select(ATTENDANCE_SELECT)
    .single();

  if (error || !data) {
    if (error?.code === '23505') {
      return {
        success: false,
        title: 'Peserta Duplikat',
        error: 'Guru tersebut sudah tercatat pada presensi rapat ini.',
        code: 'DUPLICATE_ENTRY',
      };
    }
    return dbError(error, 'Gagal memperbarui presensi rapat.');
  }

  await writeAudit('update_meeting_attendance', 'meeting_attendances', data.id, {
    meeting_id: data.meeting_id,
    status: data.status,
  });

  revalidateMeetingPaths();
  return { success: true, data: data as MeetingAttendanceRow };
}

export async function deleteMeetingAttendanceAction(
  id: string
): Promise<ActionResult<{ id: string }>> {
  const auth = await requireMeetingManager();
  if ('success' in auth) return auth;

  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('meeting_attendances')
    .delete()
    .eq('id', id)
    .select('id, meeting_id, participant_name')
    .single();

  if (error || !data) return dbError(error, 'Gagal menghapus presensi rapat.');

  await writeAudit('delete_meeting_attendance', 'meeting_attendances', data.id, {
    meeting_id: data.meeting_id,
    participant_name: data.participant_name,
  });

  revalidateMeetingPaths();
  return { success: true, data: { id: data.id } };
}

// ==============================================================================
// 4. FOLLOW UP RAPAT
// ==============================================================================

export async function createMeetingFollowUpAction(
  input: MeetingFollowUpInput
): Promise<ActionResult<MeetingFollowUpRow>> {
  const auth = await requireMeetingManager();
  if ('success' in auth) return auth;

  const parsed = meetingFollowUpSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('meeting_follow_ups')
    .insert({
      meeting_id: parsed.data.meeting_id,
      task: parsed.data.task,
      assignee_teacher_id: parsed.data.assignee_teacher_id,
      assignee_name: parsed.data.assignee_name,
      due_date: parsed.data.due_date,
      status: parsed.data.status,
      completed_date: parsed.data.completed_date,
      notes: parsed.data.notes,
    })
    .select(FOLLOW_UP_SELECT)
    .single();

  if (error || !data) return dbError(error, 'Gagal menambahkan tindak lanjut rapat.');

  await writeAudit('create_meeting_follow_up', 'meeting_follow_ups', data.id, {
    meeting_id: data.meeting_id,
    assignee_name: data.assignee_name,
    status: data.status,
  });

  revalidateMeetingPaths();
  return { success: true, data: data as MeetingFollowUpRow };
}

export async function updateMeetingFollowUpAction(
  id: string,
  input: MeetingFollowUpInput
): Promise<ActionResult<MeetingFollowUpRow>> {
  const auth = await requireMeetingManager();
  if ('success' in auth) return auth;

  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  const parsed = meetingFollowUpSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('meeting_follow_ups')
    .update({
      meeting_id: parsed.data.meeting_id,
      task: parsed.data.task,
      assignee_teacher_id: parsed.data.assignee_teacher_id,
      assignee_name: parsed.data.assignee_name,
      due_date: parsed.data.due_date,
      status: parsed.data.status,
      completed_date: parsed.data.completed_date,
      notes: parsed.data.notes,
    })
    .eq('id', id)
    .select(FOLLOW_UP_SELECT)
    .single();

  if (error || !data) return dbError(error, 'Gagal memperbarui tindak lanjut rapat.');

  await writeAudit('update_meeting_follow_up', 'meeting_follow_ups', data.id, {
    meeting_id: data.meeting_id,
    status: data.status,
  });

  revalidateMeetingPaths();
  return { success: true, data: data as MeetingFollowUpRow };
}

/** Update progres terbatas khusus bagi Guru Penanggung Jawab (atau pengelola). */
export async function updateMyFollowUpProgressAction(
  id: string,
  input: MeetingFollowUpProgressInput
): Promise<ActionResult<MeetingFollowUpRow>> {
  const { user, profile } = await requireRole(['super_admin', 'admin', 'guru']);
  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  if (!(await allowRequest('meetingWrite', user.id))) return rateLimitedError();

  const parsed = meetingFollowUpProgressSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

  const ctx = await getMeetingAccessContext(user.id, profile.role);
  const supabase = await createClient();
  const { data: existing } = await supabase
    .from('meeting_follow_ups')
    .select('id, assignee_teacher_id')
    .eq('id', id)
    .maybeSingle();

  if (!existing) {
    return {
      success: false,
      title: 'Tidak Ditemukan',
      error: 'Tugas tindak lanjut tidak ditemukan.',
      code: 'NOT_FOUND',
    };
  }

  if (
    !ctx.canManage &&
    (!ctx.currentTeacherId || existing.assignee_teacher_id !== ctx.currentTeacherId)
  ) {
    return {
      success: false,
      title: 'Akses Ditolak',
      error: 'Hanya penanggung jawab tugas atau pengelola rapat yang dapat memperbarui progres ini.',
      code: 'FORBIDDEN',
    };
  }

  const { data, error } = await supabase
    .from('meeting_follow_ups')
    .update({
      status: parsed.data.status,
      completed_date: parsed.data.completed_date,
      notes: parsed.data.notes,
    })
    .eq('id', id)
    .select(FOLLOW_UP_SELECT)
    .single();

  if (error || !data) return dbError(error, 'Gagal memperbarui progres tindak lanjut.');

  await writeAudit('update_meeting_follow_up_progress', 'meeting_follow_ups', data.id, {
    meeting_id: data.meeting_id,
    status: data.status,
  });

  revalidateMeetingPaths();
  return { success: true, data: data as MeetingFollowUpRow };
}

export async function deleteMeetingFollowUpAction(
  id: string
): Promise<ActionResult<{ id: string }>> {
  const auth = await requireMeetingManager();
  if ('success' in auth) return auth;

  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('meeting_follow_ups')
    .delete()
    .eq('id', id)
    .select('id, meeting_id')
    .single();

  if (error || !data) return dbError(error, 'Gagal menghapus tindak lanjut rapat.');

  await writeAudit('delete_meeting_follow_up', 'meeting_follow_ups', data.id, {
    meeting_id: data.meeting_id,
  });

  revalidateMeetingPaths();
  return { success: true, data: { id: data.id } };
}
