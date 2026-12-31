import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { getActiveAcademicYear } from '@/lib/data/reference';
import {
  getActiveTeachersWithPositions,
  getMeetingAccessContext,
  getMeetingFacilityOptions,
  getSchoolPrintIdentity,
} from '@/lib/data/meeting';
import type { SchoolMeetingRow } from '@/actions/meeting.actions';
import {
  MeetingScheduleClient,
  type MeetingWithRelations,
} from './_components/meeting-schedule-client';

export const instant = false;

export default async function JadwalRapatPage() {
  const { user, profile } = await requireRole(['super_admin', 'admin', 'guru']);
  const access = await getMeetingAccessContext(user.id, profile.role);
  const supabase = await createClient();
  const activeYear = await getActiveAcademicYear();

  const [
    school,
    teachers,
    facilities,
    meetingRes,
    { data: minuteRows },
    { data: attRows },
    { data: fuRows },
  ] = await Promise.all([
    getSchoolPrintIdentity(),
    access.canManage ? getActiveTeachersWithPositions() : Promise.resolve([]),
    access.canManage ? getMeetingFacilityOptions() : Promise.resolve([]),
    activeYear
      ? supabase
          .from('school_meetings')
          .select(
            'id, academic_year_id, title, category, visibility, meeting_date, start_time, end_time, facility_id, location, leader_teacher_id, leader_name, agenda, status, notes, created_at, updated_at'
          )
          .eq('academic_year_id', activeYear.id)
          .order('meeting_date', { ascending: false })
          .order('start_time', { ascending: false })
      : Promise.resolve({ data: [] }),
    supabase.from('meeting_minutes').select('meeting_id'),
    supabase.from('meeting_attendances').select('meeting_id, status'),
    supabase.from('meeting_follow_ups').select('meeting_id, status'),
  ]);
  const meetingRows = meetingRes.data;

  const minuteSet = new Set((minuteRows ?? []).map((r) => r.meeting_id));
  const attCounts = new Map<string, { total: number; present: number }>();
  for (const r of attRows ?? []) {
    const cur = attCounts.get(r.meeting_id) ?? { total: 0, present: 0 };
    cur.total += 1;
    if (r.status === 'present' || r.status === 'late') cur.present += 1;
    attCounts.set(r.meeting_id, cur);
  }
  const fuCounts = new Map<string, { total: number; done: number }>();
  for (const r of fuRows ?? []) {
    const cur = fuCounts.get(r.meeting_id) ?? { total: 0, done: 0 };
    cur.total += 1;
    if (r.status === 'completed') cur.done += 1;
    fuCounts.set(r.meeting_id, cur);
  }

  const items: MeetingWithRelations[] = ((meetingRows ?? []) as SchoolMeetingRow[]).map((m) => {
    const att = attCounts.get(m.id) ?? { total: 0, present: 0 };
    const fu = fuCounts.get(m.id) ?? { total: 0, done: 0 };
    return {
      ...m,
      hasMinute: minuteSet.has(m.id),
      attendanceTotal: att.total,
      attendancePresent: att.present,
      followUpTotal: fu.total,
      followUpDone: fu.done,
    };
  });

  return (
    <MeetingScheduleClient
      initialItems={items}
      teachers={teachers}
      facilities={facilities}
      activeYear={activeYear}
      school={school}
      canManage={access.canManage}
    />
  );
}
