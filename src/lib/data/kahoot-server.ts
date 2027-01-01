import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createAdminClient } from '@/lib/supabase/admin';
import { KAHOOT_COUNTDOWN_MS } from '@/lib/kahoot';
import type {
  KahootAvatarKey,
  KahootJoinMode,
  KahootPhase,
  KahootQuestion,
} from '@/validations/kahoot.schema';

export interface KahootQuizRecord {
  id: string;
  title: string;
  description: string | null;
  subject_name: string | null;
  target_grade: string | null;
  questions: KahootQuestion[];
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface KahootSessionRecord {
  id: string;
  quiz_id: string | null;
  host_profile_id: string | null;
  classroom_id: string | null;
  game_pin: string;
  title: string;
  questions_snapshot: KahootQuestion[];
  join_mode: KahootJoinMode;
  phase: KahootPhase;
  current_question_index: number;
  phase_started_at: string;
  question_ends_at: string | null;
  is_locked: boolean;
  created_at: string;
  updated_at: string;
}

export interface KahootPlayerRecord {
  id: string;
  session_id: string;
  player_token: string;
  student_id: string | null;
  nickname: string;
  avatar_key: KahootAvatarKey;
  total_score: number;
  streak: number;
  correct_count: number;
  joined_at: string;
}

export interface KahootAnswerRecord {
  id: string;
  session_id: string;
  player_id: string;
  question_index: number;
  selected_option: number;
  is_correct: boolean;
  response_ms: number;
  points_awarded: number;
  answered_at: string;
}

export interface KahootLeaderboardEntry {
  playerId: string;
  nickname: string;
  avatarKey: KahootAvatarKey;
  totalScore: number;
  streak: number;
  correctCount: number;
  rank: number;
}

/**
 * Helper tipis untuk mengakses tabel `kahoot_*` yang baru dimigrasi (067) sebelum
 * `src/types/database.types.ts` digenerate ulang.
 */
export function kahootTable(
  client: ReturnType<typeof createAdminClient>,
  table: 'kahoot_quizzes' | 'kahoot_sessions' | 'kahoot_players' | 'kahoot_answers'
) {
  return (client as unknown as SupabaseClient).from(table);
}

export function sortLeaderboard(players: KahootPlayerRecord[]): KahootLeaderboardEntry[] {
  const sorted = players.slice().sort((a, b) => {
    if (b.total_score !== a.total_score) return b.total_score - a.total_score;
    if (b.correct_count !== a.correct_count) return b.correct_count - a.correct_count;
    return a.joined_at.localeCompare(b.joined_at);
  });
  return sorted.map((p, idx) => ({
    playerId: p.id,
    nickname: p.nickname,
    avatarKey: p.avatar_key,
    totalScore: p.total_score,
    streak: p.streak,
    correctCount: p.correct_count,
    rank: idx + 1,
  }));
}

/**
 * Transisi otomatis berbasis jam server agar timer dan fase selalu sinkron
 * antara proyektor host dan perangkat siswa:
 * - countdown -> question setelah KAHOOT_COUNTDOWN_MS
 * - question  -> reveal saat waktu habis atau semua pemain sudah menjawab
 */
export async function syncSessionTimers(
  session: KahootSessionRecord,
  playersCount: number,
  answeredCount: number
): Promise<KahootSessionRecord> {
  const nowMs = Date.now();
  const questions = session.questions_snapshot;
  const currentQ = questions[session.current_question_index];
  if (!currentQ) return session;

  const admin = createAdminClient();

  if (session.phase === 'countdown') {
    const startedMs = new Date(session.phase_started_at).getTime();
    if (Number.isFinite(startedMs) && nowMs - startedMs >= KAHOOT_COUNTDOWN_MS) {
      const endsAt = new Date(nowMs + currentQ.time_limit_sec * 1000).toISOString();
      const startedAt = new Date(nowMs).toISOString();
      const { data } = await kahootTable(admin, 'kahoot_sessions')
        .update({
          phase: 'question',
          phase_started_at: startedAt,
          question_ends_at: endsAt,
        })
        .eq('id', session.id)
        .eq('phase', 'countdown')
        .select('*')
        .maybeSingle();
      if (data) return data as unknown as KahootSessionRecord;
    }
  }

  if (session.phase === 'question') {
    const endsMs = session.question_ends_at ? new Date(session.question_ends_at).getTime() : null;
    const expired = endsMs !== null && Number.isFinite(endsMs) && nowMs >= endsMs;
    const allAnswered = playersCount > 0 && answeredCount >= playersCount;
    if (expired || allAnswered) {
      const { data } = await kahootTable(admin, 'kahoot_sessions')
        .update({
          phase: 'reveal',
          phase_started_at: new Date(nowMs).toISOString(),
        })
        .eq('id', session.id)
        .eq('phase', 'question')
        .eq('current_question_index', session.current_question_index)
        .select('*')
        .maybeSingle();
      if (data) return data as unknown as KahootSessionRecord;
    }
  }

  return session;
}

export async function buildHostStatePayload(sessionId: string) {
  const admin = createAdminClient();
  const { data: rawSession } = await kahootTable(admin, 'kahoot_sessions')
    .select('*')
    .eq('id', sessionId)
    .maybeSingle();

  if (!rawSession) return null;
  let session = rawSession as unknown as KahootSessionRecord;

  const [{ data: rawPlayers }, { data: rawAnswers }] = await Promise.all([
    kahootTable(admin, 'kahoot_players')
      .select('*')
      .eq('session_id', session.id)
      .order('joined_at', { ascending: true }),
    kahootTable(admin, 'kahoot_answers')
      .select('*')
      .eq('session_id', session.id)
      .eq('question_index', session.current_question_index),
  ]);

  const players = (rawPlayers ?? []) as unknown as KahootPlayerRecord[];
  const answers = (rawAnswers ?? []) as unknown as KahootAnswerRecord[];

  session = await syncSessionTimers(session, players.length, answers.length);

  const currentQuestion = session.questions_snapshot[session.current_question_index] ?? null;
  const distribution: [number, number, number, number] = [0, 0, 0, 0];
  let correctAnsweredCount = 0;
  for (const ans of answers) {
    if (ans.selected_option >= 0 && ans.selected_option <= 3) {
      distribution[ans.selected_option] += 1;
    }
    if (ans.is_correct) correctAnsweredCount += 1;
  }

  const leaderboard = sortLeaderboard(players);

  return {
    serverTime: Date.now(),
    session: {
      id: session.id,
      quizId: session.quiz_id,
      gamePin: session.game_pin,
      title: session.title,
      joinMode: session.join_mode,
      classroomId: session.classroom_id,
      phase: session.phase,
      currentQuestionIndex: session.current_question_index,
      totalQuestions: session.questions_snapshot.length,
      phaseStartedAt: session.phase_started_at,
      questionEndsAt: session.question_ends_at,
      isLocked: session.is_locked,
    },
    currentQuestion: currentQuestion
      ? {
          id: currentQuestion.id,
          prompt: currentQuestion.prompt,
          options: currentQuestion.options,
          timeLimitSec: currentQuestion.time_limit_sec,
          pointsMode: currentQuestion.points_mode,
          correctIndex: currentQuestion.correct_index,
        }
      : null,
    players: players.map((p) => ({
      id: p.id,
      nickname: p.nickname,
      avatarKey: p.avatar_key,
      totalScore: p.total_score,
      streak: p.streak,
      correctCount: p.correct_count,
      joinedAt: p.joined_at,
    })),
    answeredCount: answers.length,
    correctAnsweredCount,
    distribution,
    leaderboard,
  };
}

export async function buildPlayerStatePayload(sessionId: string, token: string) {
  const admin = createAdminClient();
  const { data: rawSession } = await kahootTable(admin, 'kahoot_sessions')
    .select('*')
    .eq('id', sessionId)
    .maybeSingle();

  if (!rawSession) return { status: 'not_found' as const };
  let session = rawSession as unknown as KahootSessionRecord;

  const [{ data: rawPlayers }, { data: rawAnswers }] = await Promise.all([
    kahootTable(admin, 'kahoot_players')
      .select('*')
      .eq('session_id', session.id)
      .order('joined_at', { ascending: true }),
    kahootTable(admin, 'kahoot_answers')
      .select('*')
      .eq('session_id', session.id)
      .eq('question_index', session.current_question_index),
  ]);

  const players = (rawPlayers ?? []) as unknown as KahootPlayerRecord[];
  const answers = (rawAnswers ?? []) as unknown as KahootAnswerRecord[];
  const player = players.find((p) => p.player_token === token);
  if (!player) return { status: 'kicked' as const };

  session = await syncSessionTimers(session, players.length, answers.length);

  const currentQuestion = session.questions_snapshot[session.current_question_index] ?? null;
  const playerAnswer = answers.find((a) => a.player_id === player.id) ?? null;
  const leaderboard = sortLeaderboard(players);
  const myEntry = leaderboard.find((e) => e.playerId === player.id);
  const myRank = myEntry?.rank ?? players.length;
  const aheadEntry = myRank > 1 ? leaderboard[myRank - 2] : null;
  const pointsBehind = aheadEntry ? Math.max(0, aheadEntry.totalScore - player.total_score) : 0;

  const revealAllowed =
    session.phase === 'reveal' ||
    session.phase === 'leaderboard' ||
    session.phase === 'podium' ||
    session.phase === 'ended';

  return {
    status: 'ok' as const,
    serverTime: Date.now(),
    session: {
      id: session.id,
      title: session.title,
      phase: session.phase,
      currentQuestionIndex: session.current_question_index,
      totalQuestions: session.questions_snapshot.length,
      phaseStartedAt: session.phase_started_at,
      questionEndsAt: session.question_ends_at,
    },
    player: {
      id: player.id,
      nickname: player.nickname,
      avatarKey: player.avatar_key,
      totalScore: player.total_score,
      streak: player.streak,
      correctCount: player.correct_count,
      rank: myRank,
      totalPlayers: players.length,
      aheadNickname: aheadEntry?.nickname ?? null,
      pointsBehind,
    },
    // Anti-cheat: correctIndex HANYA dikirim setelah fase question berakhir.
    currentQuestion: currentQuestion
      ? {
          id: currentQuestion.id,
          prompt: currentQuestion.prompt,
          options: currentQuestion.options,
          timeLimitSec: currentQuestion.time_limit_sec,
          pointsMode: currentQuestion.points_mode,
          ...(revealAllowed ? { correctIndex: currentQuestion.correct_index } : {}),
        }
      : null,
    myAnswer: playerAnswer
      ? {
          selectedOption: playerAnswer.selected_option,
          ...(revealAllowed
            ? {
                isCorrect: playerAnswer.is_correct,
                pointsAwarded: playerAnswer.points_awarded,
              }
            : {}),
        }
      : null,
    answeredCount: answers.length,
    topPlayers: revealAllowed ? leaderboard.slice(0, 5) : [],
  };
}
