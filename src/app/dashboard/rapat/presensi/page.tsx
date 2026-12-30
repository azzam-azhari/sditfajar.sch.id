import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import {
  getActiveTeachersWithPositions,
  getMeetingAccessContext,
  getMeetingOptionsForUser,
  getSchoolPrintIdentity,
} from '@/lib/data/meeting';
import type { MeetingAttendanceRow } from '@/actions/meeting.actions';
import { MeetingAttendanceClient } from './_components/meeting-attendance-client';

export const instant = false;

export default async function PresensiRapatPage(props: {
  searchParams: Promise<{ rapat?: string }>;
}) {
  const { user, profile } = await requireRole(['super_admin', 'admin', 'guru']);
  const params = await props.searchParams;
  const access = await getMeetingAccessContext(user.id, profile.role);
  const supabase = await createClient();

  const [meetings, teachers, school, { data: attRows }] = await Promise.all([
    getMeetingOptionsForUser(),
    access.canManage ? getActiveTeachersWithPositions() : Promise.resolve([]),
    getSchoolPrintIdentity(),
    supabase
      .from('meeting_attendances')
      .select(
        'id, meeting_id, teacher_id, participant_name, position_label, status, attended_at, notes, created_at, updated_at'
      )
      .order('created_at', { ascending: false }),
  ]);

  const initialMeetingFilter =
    params.rapat && meetings.some((m) => m.id === params.rapat) ? params.rapat : 'all';

  return (
    <MeetingAttendanceClient
      initialItems={(attRows ?? []) as MeetingAttendanceRow[]}
      meetings={meetings}
      teachers={teachers}
      school={school}
      canManage={access.canManage}
      initialMeetingFilter={initialMeetingFilter}
    />
  );
}
