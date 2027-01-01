import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { allowRequest, getClientIp } from '@/lib/rate-limit';
import { kahootTable, type KahootSessionRecord } from '@/lib/data/kahoot-server';
import { kahootLookupSchema } from '@/validations/kahoot.schema';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function POST(req: Request) {
  const ip = await getClientIp();
  if (!(await allowRequest('kahootPlay', `lookup:${ip}`))) {
    return NextResponse.json(
      { error: 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.' },
      { status: 429, headers: NO_STORE }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: 'Format permintaan tidak valid.' },
      { status: 400, headers: NO_STORE }
    );
  }

  const parsed = kahootLookupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'PIN game tidak valid.' },
      { status: 400, headers: NO_STORE }
    );
  }

  const admin = createAdminClient();
  const { data: rawSession } = await kahootTable(admin, 'kahoot_sessions')
    .select('id, title, join_mode, classroom_id, is_locked, phase')
    .eq('game_pin', parsed.data.pin)
    .neq('phase', 'ended')
    .maybeSingle();

  if (!rawSession) {
    return NextResponse.json(
      { error: 'PIN game tidak ditemukan atau permainan sudah berakhir.' },
      { status: 404, headers: NO_STORE }
    );
  }

  const session = rawSession as unknown as Pick<
    KahootSessionRecord,
    'id' | 'title' | 'join_mode' | 'classroom_id' | 'is_locked' | 'phase'
  >;

  if (session.phase === 'podium') {
    return NextResponse.json(
      { error: 'Permainan ini sudah selesai.' },
      { status: 409, headers: NO_STORE }
    );
  }

  if (session.is_locked) {
    return NextResponse.json(
      { error: 'Ruangan sedang dikunci oleh guru.' },
      { status: 403, headers: NO_STORE }
    );
  }

  const { data: joinedPlayers } = await kahootTable(admin, 'kahoot_players')
    .select('id, student_id')
    .eq('session_id', session.id);

  const takenStudentIds = new Set(
    ((joinedPlayers ?? []) as Array<{ id: string; student_id: string | null }>)
      .map((p) => p.student_id)
      .filter((id): id is string => Boolean(id))
  );

  let classroomStudents: Array<{ studentId: string; name: string; taken: boolean }> = [];
  if (session.join_mode === 'classroom_pick' && session.classroom_id) {
    const { data: members } = await admin
      .from('class_students')
      .select('student_id, students!inner(id, profiles(name))')
      .eq('classroom_id', session.classroom_id)
      .eq('status', 'active')
      .is('left_at', null);

    type RawMember = {
      student_id: string;
      students: { id: string; profiles: { name: string } | { name: string }[] | null } | null;
    };

    classroomStudents = ((members ?? []) as unknown as RawMember[])
      .map((m) => {
        const profile = m.students?.profiles;
        const name = Array.isArray(profile) ? profile[0]?.name : profile?.name;
        if (!name) return null;
        return {
          studentId: m.student_id,
          name,
          taken: takenStudentIds.has(m.student_id),
        };
      })
      .filter((s): s is NonNullable<typeof s> => s !== null)
      .sort((a, b) => a.name.localeCompare(b.name, 'id-ID'));
  }

  return NextResponse.json(
    {
      sessionId: session.id,
      title: session.title,
      joinMode: session.join_mode,
      isLocked: session.is_locked,
      phase: session.phase,
      playerCount: (joinedPlayers ?? []).length,
      classroomStudents,
    },
    { headers: NO_STORE }
  );
}
