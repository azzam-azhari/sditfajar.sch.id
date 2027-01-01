import { randomBytes } from 'crypto';
import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { allowRequest, getClientIp } from '@/lib/rate-limit';
import { kahootTable, type KahootSessionRecord } from '@/lib/data/kahoot-server';
import { kahootJoinSchema } from '@/validations/kahoot.schema';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function POST(req: Request) {
  const ip = await getClientIp();
  if (!(await allowRequest('kahootPlay', `join:${ip}`))) {
    return NextResponse.json(
      { error: 'Terlalu banyak percobaan bergabung. Coba sebentar lagi.' },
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

  const parsed = kahootJoinSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Data bergabung tidak valid.' },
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

  let finalStudentId: string | null = null;
  let finalNickname = parsed.data.nickname.trim();

  if (session.join_mode === 'classroom_pick' && session.classroom_id) {
    if (!parsed.data.studentId) {
      return NextResponse.json(
        { error: 'Pilih namamu dari daftar kelas terlebih dahulu.' },
        { status: 400, headers: NO_STORE }
      );
    }
    const { data: membership } = await admin
      .from('class_students')
      .select('student_id, students!inner(profiles(name))')
      .eq('classroom_id', session.classroom_id)
      .eq('student_id', parsed.data.studentId)
      .eq('status', 'active')
      .is('left_at', null)
      .maybeSingle();

    if (!membership) {
      return NextResponse.json(
        { error: 'Nama siswa tidak terdaftar di kelas ini.' },
        { status: 400, headers: NO_STORE }
      );
    }
    const rawProf = (
      membership as unknown as {
        students: { profiles: { name: string } | { name: string }[] | null } | null;
      }
    ).students?.profiles;
    const realName = Array.isArray(rawProf) ? rawProf[0]?.name : rawProf?.name;
    finalStudentId = parsed.data.studentId;
    if (realName) finalNickname = realName.slice(0, 40);
  }

  const { data: existingPlayers } = await kahootTable(admin, 'kahoot_players')
    .select('id, nickname, student_id')
    .eq('session_id', session.id);

  const list = (existingPlayers ?? []) as Array<{
    id: string;
    nickname: string;
    student_id: string | null;
  }>;

  if (finalStudentId && list.some((p) => p.student_id === finalStudentId)) {
    return NextResponse.json(
      { error: 'Nama ini sudah bergabung di dalam ruangan!' },
      { status: 409, headers: NO_STORE }
    );
  }

  // Pastikan nama panggilan unik tanpa menolak siswa yang namanya sama persis.
  const usedLower = new Set(list.map((p) => p.nickname.trim().toLowerCase()));
  if (usedLower.has(finalNickname.toLowerCase())) {
    let suffix = 2;
    const base = finalNickname.slice(0, 36).trim();
    while (usedLower.has(`${base} ${suffix}`.toLowerCase()) && suffix < 100) {
      suffix += 1;
    }
    finalNickname = `${base} ${suffix}`;
  }

  const playerToken = randomBytes(24).toString('hex');
  const { data: created, error } = await kahootTable(admin, 'kahoot_players')
    .insert({
      session_id: session.id,
      player_token: playerToken,
      student_id: finalStudentId,
      nickname: finalNickname,
      avatar_key: parsed.data.avatarKey,
    })
    .select('id, nickname, avatar_key')
    .single();

  if (error || !created) {
    return NextResponse.json(
      { error: 'Gagal masuk ke ruangan. Silakan coba lagi.' },
      { status: 500, headers: NO_STORE }
    );
  }

  const player = created as { id: string; nickname: string; avatar_key: string };
  return NextResponse.json(
    {
      sessionId: session.id,
      playerId: player.id,
      playerToken,
      nickname: player.nickname,
      avatarKey: player.avatar_key,
      title: session.title,
    },
    { headers: NO_STORE }
  );
}
