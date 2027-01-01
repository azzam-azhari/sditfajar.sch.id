import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { allowRequest, getClientIp } from '@/lib/rate-limit';
import { calculateKahootPoints, KAHOOT_ANSWER_GRACE_MS } from '@/lib/kahoot';
import {
  kahootTable,
  type KahootAnswerRecord,
  type KahootPlayerRecord,
  type KahootSessionRecord,
} from '@/lib/data/kahoot-server';
import { kahootAnswerSchema } from '@/validations/kahoot.schema';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function POST(req: Request) {
  const ip = await getClientIp();
  if (!(await allowRequest('kahootPlay', `answer:${ip}`))) {
    return NextResponse.json(
      { error: 'Terlalu banyak permintaan. Tunggu sebentar.' },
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

  const parsed = kahootAnswerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Jawaban tidak valid.' },
      { status: 400, headers: NO_STORE }
    );
  }

  const admin = createAdminClient();
  const [{ data: rawSession }, { data: rawPlayer }] = await Promise.all([
    kahootTable(admin, 'kahoot_sessions')
      .select('*')
      .eq('id', parsed.data.sessionId)
      .maybeSingle(),
    kahootTable(admin, 'kahoot_players')
      .select('*')
      .eq('session_id', parsed.data.sessionId)
      .eq('player_token', parsed.data.token)
      .maybeSingle(),
  ]);

  if (!rawSession || !rawPlayer) {
    return NextResponse.json(
      { error: 'Sesi atau pemain tidak ditemukan.' },
      { status: 404, headers: NO_STORE }
    );
  }

  const session = rawSession as unknown as KahootSessionRecord;
  const player = rawPlayer as unknown as KahootPlayerRecord;

  if (
    session.phase !== 'question' ||
    session.current_question_index !== parsed.data.questionIndex
  ) {
    return NextResponse.json(
      { error: 'Waktu menjawab untuk soal ini sudah berakhir.' },
      { status: 409, headers: NO_STORE }
    );
  }

  const nowMs = Date.now();
  const endsMs = session.question_ends_at ? new Date(session.question_ends_at).getTime() : null;
  if (endsMs !== null && Number.isFinite(endsMs) && nowMs > endsMs + KAHOOT_ANSWER_GRACE_MS) {
    return NextResponse.json(
      { error: 'Waktu menjawab sudah habis.' },
      { status: 409, headers: NO_STORE }
    );
  }

  const { data: existingAnswer } = await kahootTable(admin, 'kahoot_answers')
    .select('id, selected_option')
    .eq('session_id', session.id)
    .eq('player_id', player.id)
    .eq('question_index', parsed.data.questionIndex)
    .maybeSingle();

  if (existingAnswer) {
    return NextResponse.json(
      {
        locked: true,
        selectedOption: (existingAnswer as unknown as KahootAnswerRecord).selected_option,
        alreadyAnswered: true,
      },
      { headers: NO_STORE }
    );
  }

  const question = session.questions_snapshot[parsed.data.questionIndex];
  if (!question) {
    return NextResponse.json(
      { error: 'Soal tidak ditemukan.' },
      { status: 404, headers: NO_STORE }
    );
  }

  const startedMs = new Date(session.phase_started_at).getTime();
  const responseMs = Number.isFinite(startedMs) ? Math.max(0, nowMs - startedMs) : 0;
  const isCorrect = parsed.data.selectedOption === question.correct_index;

  const { points, nextStreak } = calculateKahootPoints({
    isCorrect,
    responseMs,
    timeLimitSec: question.time_limit_sec,
    pointsMode: question.points_mode,
    previousStreak: player.streak,
  });

  const { error: insertError } = await kahootTable(admin, 'kahoot_answers').insert({
    session_id: session.id,
    player_id: player.id,
    question_index: parsed.data.questionIndex,
    selected_option: parsed.data.selectedOption,
    is_correct: isCorrect,
    response_ms: responseMs,
    points_awarded: points,
  });

  if (insertError) {
    if (insertError.code === '23505') {
      return NextResponse.json(
        { locked: true, selectedOption: parsed.data.selectedOption, alreadyAnswered: true },
        { headers: NO_STORE }
      );
    }
    return NextResponse.json(
      { error: 'Gagal menyimpan jawaban.' },
      { status: 500, headers: NO_STORE }
    );
  }

  await kahootTable(admin, 'kahoot_players')
    .update({
      total_score: player.total_score + points,
      streak: nextStreak,
      correct_count: player.correct_count + (isCorrect ? 1 : 0),
    })
    .eq('id', player.id);

  // Jangan kirim isCorrect / points ke siswa sebelum fase reveal.
  return NextResponse.json(
    { locked: true, selectedOption: parsed.data.selectedOption, alreadyAnswered: false },
    { headers: NO_STORE }
  );
}
