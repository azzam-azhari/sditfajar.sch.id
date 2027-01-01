import { requireRole } from '@/lib/supabase/auth-helpers';
import { createAdminClient } from '@/lib/supabase/admin';
import { getLearningToolClassrooms } from '@/lib/data/learning-tools';
import {
  kahootTable,
  type KahootQuizRecord,
  type KahootSessionRecord,
} from '@/lib/data/kahoot-server';
import { KahootHostClient } from './_components/kahoot-host-client';

export const instant = false;

export default async function KahootHostPage() {
  const { user, profile } = await requireRole(['super_admin', 'admin', 'guru']);
  const admin = createAdminClient();
  const isAdmin = profile.role === 'admin' || profile.role === 'super_admin';

  const quizQuery = kahootTable(admin, 'kahoot_quizzes')
    .select('*')
    .order('updated_at', { ascending: false });
  if (!isAdmin) {
    quizQuery.eq('created_by', user.id);
  }

  const [{ data: rawQuizzes }, { data: rawActiveSession }, { classrooms, activeYear }] =
    await Promise.all([
      quizQuery,
      kahootTable(admin, 'kahoot_sessions')
        .select('id, game_pin, title, phase')
        .eq('host_profile_id', user.id)
        .neq('phase', 'ended')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      getLearningToolClassrooms(user.id, profile.role),
    ]);

  const quizzes = (rawQuizzes ?? []) as unknown as KahootQuizRecord[];
  const activeSession = rawActiveSession
    ? (rawActiveSession as unknown as Pick<KahootSessionRecord, 'id' | 'game_pin' | 'title' | 'phase'>)
    : null;

  return (
    <KahootHostClient
      initialQuizzes={quizzes}
      initialActiveSession={activeSession}
      classrooms={classrooms.map((c) => ({
        id: c.id,
        name: c.name,
        studentCount: c.students.length,
      }))}
      academicYearName={activeYear?.name ?? null}
    />
  );
}
