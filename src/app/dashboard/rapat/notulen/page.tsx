import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import {
  getActiveTeachersWithPositions,
  getMeetingAccessContext,
  getMeetingOptionsForUser,
  getSchoolPrintIdentity,
} from '@/lib/data/meeting';
import type {
  MeetingAttendanceRow,
  MeetingFollowUpRow,
  MeetingMinuteRow,
} from '@/actions/meeting.actions';
import { MeetingMinutesClient } from './_components/meeting-minutes-client';

export const instant = false;

export default async function NotulenRapatPage(props: {
  searchParams: Promise<{ rapat?: string }>;
}) {
  const { user, profile } = await requireRole(['super_admin', 'admin', 'guru']);
  const params = await props.searchParams;
  const access = await getMeetingAccessContext(user.id, profile.role);
  const supabase = await createClient();

  const [
    meetings,
    teachers,
    school,
    { data: minuteRows },
    { data: attRows },
    { data: fuRows },
  ] = await Promise.all([
    getMeetingOptionsForUser(),
    access.canManage ? getActiveTeachersWithPositions() : Promise.resolve([]),
    getSchoolPrintIdentity(),
    supabase
      .from('meeting_minutes')
      .select(
        'id, meeting_id, note_taker_teacher_id, note_taker_name, discussion, decisions, attachment_url, created_at, updated_at'
      )
      .order('updated_at', { ascending: false }),
    supabase
      .from('meeting_attendances')
      .select(
        'id, meeting_id, teacher_id, participant_name, position_label, status, attended_at, notes, created_at, updated_at'
      ),
    supabase
      .from('meeting_follow_ups')
      .select(
        'id, meeting_id, task, assignee_teacher_id, assignee_name, due_date, status, completed_date, notes, created_at, updated_at'
      )
      .order('due_date', { ascending: true, nullsFirst: false }),
  ]);

  const initialMeetingFilter =
    params.rapat && meetings.some((m) => m.id === params.rapat) ? params.rapat : 'all';

  return (
    <MeetingMinutesClient
      initialItems={(minuteRows ?? []) as MeetingMinuteRow[]}
      meetings={meetings}
      attendances={(attRows ?? []) as MeetingAttendanceRow[]}
      followUps={(fuRows ?? []) as MeetingFollowUpRow[]}
      teachers={teachers}
      school={school}
      canManage={access.canManage}
      currentTeacherId={access.currentTeacherId}
      initialMeetingFilter={initialMeetingFilter}
    />
  );
}
