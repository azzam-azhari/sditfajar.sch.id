import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { jakartaToday } from '@/lib/date';
import {
  getActiveTeachersWithPositions,
  getMeetingAccessContext,
  getMeetingOptionsForUser,
  getSchoolPrintIdentity,
} from '@/lib/data/meeting';
import type { MeetingFollowUpRow } from '@/actions/meeting.actions';
import { MeetingFollowUpClient } from './_components/meeting-followup-client';

export const instant = false;

export default async function FollowUpRapatPage(props: {
  searchParams: Promise<{ rapat?: string }>;
}) {
  const { user, profile } = await requireRole(['super_admin', 'admin', 'guru']);
  const params = await props.searchParams;
  const access = await getMeetingAccessContext(user.id, profile.role);
  const supabase = await createClient();

  const [meetings, teachers, school, { data: fuRows }] = await Promise.all([
    getMeetingOptionsForUser(),
    access.canManage ? getActiveTeachersWithPositions() : Promise.resolve([]),
    getSchoolPrintIdentity(),
    supabase
      .from('meeting_follow_ups')
      .select(
        'id, meeting_id, task, assignee_teacher_id, assignee_name, due_date, status, completed_date, notes, created_at, updated_at'
      )
      .order('due_date', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: false }),
  ]);

  const initialMeetingFilter =
    params.rapat && meetings.some((m) => m.id === params.rapat) ? params.rapat : 'all';

  return (
    <MeetingFollowUpClient
      initialItems={(fuRows ?? []) as MeetingFollowUpRow[]}
      meetings={meetings}
      teachers={teachers}
      school={school}
      canManage={access.canManage}
      currentTeacherId={access.currentTeacherId}
      todayIso={jakartaToday()}
      initialMeetingFilter={initialMeetingFilter}
    />
  );
}
