'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { createAdminClient } from '@/lib/supabase/admin';
import { allowRequest, rateLimitedError } from '@/lib/rate-limit';
import { dbError, invalidIdError, validationError } from '@/lib/actions/helpers';
import { generateGamePin, shuffleKahootQuestions } from '@/lib/kahoot';
import { parseKahootExcelBuffer } from '@/lib/kahoot-import';
import {
  kahootTable,
  type KahootQuizRecord,
  type KahootSessionRecord,
} from '@/lib/data/kahoot-server';
import type { ActionResult } from '@/types/action.types';
import {
  createKahootSessionSchema,
  kahootQuizSchema,
  type CreateKahootSessionInput,
  type KahootHostAction,
  type KahootQuestion,
  type KahootQuizInput,
} from '@/validations/kahoot.schema';

const KAHOOT_HOST_PATH = '/dashboard/alat-pembelajaran/kahoot';

export async function saveKahootQuizAction(
  input: KahootQuizInput,
  quizId?: string | null
): Promise<ActionResult<KahootQuizRecord>> {
  const { user, profile } = await requireRole(['super_admin', 'admin', 'guru']);
  if (!(await allowRequest('kahootWrite', user.id))) {
    return rateLimitedError('Terlalu banyak perubahan kuis. Coba lagi sebentar lagi.');
  }

  const parsed = kahootQuizSchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error.flatten().fieldErrors);
  }

  const admin = createAdminClient();
  const isAdmin = profile.role === 'admin' || profile.role === 'super_admin';

  if (quizId) {
    const idErr = invalidIdError(quizId);
    if (idErr) return idErr;

    const { data: existing } = await kahootTable(admin, 'kahoot_quizzes')
      .select('id, created_by')
      .eq('id', quizId)
      .maybeSingle();

    if (!existing) {
      return { success: false, error: 'Kuis tidak ditemukan.', code: 'NOT_FOUND' };
    }
    if (!isAdmin && (existing as { created_by: string | null }).created_by !== user.id) {
      return { success: false, error: 'Anda tidak berhak mengubah kuis ini.', code: 'FORBIDDEN' };
    }

    const { data, error } = await kahootTable(admin, 'kahoot_quizzes')
      .update({
        title: parsed.data.title,
        description: parsed.data.description,
        subject_name: parsed.data.subject_name,
        target_grade: parsed.data.target_grade,
        questions: parsed.data.questions,
      })
      .eq('id', quizId)
      .select('*')
      .single();

    if (error || !data) {
      return dbError(error, 'Gagal memperbarui kuis Kahoot.');
    }

    revalidatePath(KAHOOT_HOST_PATH);
    return {
      success: true,
      data: data as unknown as KahootQuizRecord,
      message: 'Kuis berhasil diperbarui.',
    };
  }

  const { data, error } = await kahootTable(admin, 'kahoot_quizzes')
    .insert({
      title: parsed.data.title,
      description: parsed.data.description,
      subject_name: parsed.data.subject_name,
      target_grade: parsed.data.target_grade,
      questions: parsed.data.questions,
      created_by: user.id,
    })
    .select('*')
    .single();

  if (error || !data) {
    return dbError(error, 'Gagal membuat kuis Kahoot.');
  }

  revalidatePath(KAHOOT_HOST_PATH);
  return {
    success: true,
    data: data as unknown as KahootQuizRecord,
    message: 'Kuis berhasil disimpan!',
  };
}

export async function duplicateKahootQuizAction(
  quizId: string
): Promise<ActionResult<KahootQuizRecord>> {
  const { user, profile } = await requireRole(['super_admin', 'admin', 'guru']);
  const idErr = invalidIdError(quizId);
  if (idErr) return idErr;

  if (!(await allowRequest('kahootWrite', user.id))) {
    return rateLimitedError();
  }

  const admin = createAdminClient();
  const isAdmin = profile.role === 'admin' || profile.role === 'super_admin';

  const { data: source } = await kahootTable(admin, 'kahoot_quizzes')
    .select('*')
    .eq('id', quizId)
    .maybeSingle();

  if (!source) {
    return { success: false, error: 'Kuis tidak ditemukan.', code: 'NOT_FOUND' };
  }
  const src = source as unknown as KahootQuizRecord;
  if (!isAdmin && src.created_by !== user.id) {
    return { success: false, error: 'Anda tidak berhak menduplikat kuis ini.', code: 'FORBIDDEN' };
  }

  const { data, error } = await kahootTable(admin, 'kahoot_quizzes')
    .insert({
      title: `${src.title.slice(0, 128)} (Salinan)`,
      description: src.description,
      subject_name: src.subject_name,
      target_grade: src.target_grade,
      questions: src.questions,
      created_by: user.id,
    })
    .select('*')
    .single();

  if (error || !data) {
    return dbError(error, 'Gagal menduplikat kuis.');
  }

  revalidatePath(KAHOOT_HOST_PATH);
  return {
    success: true,
    data: data as unknown as KahootQuizRecord,
    message: 'Kuis berhasil diduplikat.',
  };
}

export async function deleteKahootQuizAction(
  quizId: string
): Promise<ActionResult<{ id: string }>> {
  const { user, profile } = await requireRole(['super_admin', 'admin', 'guru']);
  const idErr = invalidIdError(quizId);
  if (idErr) return idErr;

  const admin = createAdminClient();
  const isAdmin = profile.role === 'admin' || profile.role === 'super_admin';

  const { data: existing } = await kahootTable(admin, 'kahoot_quizzes')
    .select('id, created_by')
    .eq('id', quizId)
    .maybeSingle();

  if (!existing) {
    return { success: false, error: 'Kuis tidak ditemukan.', code: 'NOT_FOUND' };
  }
  if (!isAdmin && (existing as { created_by: string | null }).created_by !== user.id) {
    return { success: false, error: 'Anda tidak berhak menghapus kuis ini.', code: 'FORBIDDEN' };
  }

  const { error } = await kahootTable(admin, 'kahoot_quizzes').delete().eq('id', quizId);
  if (error) {
    return dbError(error, 'Gagal menghapus kuis.');
  }

  revalidatePath(KAHOOT_HOST_PATH);
  return {
    success: true,
    data: { id: quizId },
    message: 'Kuis berhasil dihapus.',
  };
}

export async function createKahootSessionAction(
  input: CreateKahootSessionInput
): Promise<ActionResult<{ sessionId: string; gamePin: string }>> {
  const { user, profile } = await requireRole(['super_admin', 'admin', 'guru']);
  if (!(await allowRequest('kahootWrite', user.id))) {
    return rateLimitedError('Terlalu banyak sesi dibuat. Coba lagi sebentar.');
  }

  const parsed = createKahootSessionSchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error.flatten().fieldErrors);
  }

  const admin = createAdminClient();
  const isAdmin = profile.role === 'admin' || profile.role === 'super_admin';

  const { data: rawQuiz } = await kahootTable(admin, 'kahoot_quizzes')
    .select('*')
    .eq('id', parsed.data.quiz_id)
    .maybeSingle();

  if (!rawQuiz) {
    return { success: false, error: 'Kuis tidak ditemukan.', code: 'NOT_FOUND' };
  }
  const quiz = rawQuiz as unknown as KahootQuizRecord;
  if (!isAdmin && quiz.created_by !== user.id) {
    return { success: false, error: 'Anda tidak berhak memulai kuis ini.', code: 'FORBIDDEN' };
  }

  const snapshot = parsed.data.shuffle_questions
    ? shuffleKahootQuestions(quiz.questions)
    : quiz.questions;

  let createdSession: KahootSessionRecord | null = null;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const gamePin = generateGamePin();
    const { data, error } = await kahootTable(admin, 'kahoot_sessions')
      .insert({
        quiz_id: quiz.id,
        host_profile_id: user.id,
        classroom_id:
          parsed.data.join_mode === 'classroom_pick' ? parsed.data.classroom_id : null,
        game_pin: gamePin,
        title: quiz.title,
        questions_snapshot: snapshot,
        join_mode: parsed.data.join_mode,
        phase: 'lobby',
        current_question_index: 0,
        phase_started_at: new Date().toISOString(),
        is_locked: false,
      })
      .select('*')
      .single();

    if (!error && data) {
      createdSession = data as unknown as KahootSessionRecord;
      break;
    }
    if (error && error.code !== '23505') {
      return dbError(error, 'Gagal membuat sesi Kahoot.');
    }
  }

  if (!createdSession) {
    return {
      success: false,
      error: 'Gagal membuat PIN unik. Silakan coba lagi.',
      code: 'SERVER_ERROR',
    };
  }

  revalidatePath(KAHOOT_HOST_PATH);
  return {
    success: true,
    data: { sessionId: createdSession.id, gamePin: createdSession.game_pin },
    message: `Sesi siap! PIN Game: ${createdSession.game_pin}`,
  };
}

export async function advanceKahootSessionAction(
  sessionId: string,
  action: KahootHostAction
): Promise<ActionResult<{ phase: string; currentQuestionIndex: number }>> {
  const { user, profile } = await requireRole(['super_admin', 'admin', 'guru']);
  const idErr = invalidIdError(sessionId);
  if (idErr) return idErr;

  const admin = createAdminClient();
  const isAdmin = profile.role === 'admin' || profile.role === 'super_admin';

  const { data: rawSession } = await kahootTable(admin, 'kahoot_sessions')
    .select('*')
    .eq('id', sessionId)
    .maybeSingle();

  if (!rawSession) {
    return { success: false, error: 'Sesi tidak ditemukan.', code: 'NOT_FOUND' };
  }
  const session = rawSession as unknown as KahootSessionRecord;
  if (!isAdmin && session.host_profile_id !== user.id) {
    return { success: false, error: 'Akses sesi ditolak.', code: 'FORBIDDEN' };
  }

  const nowIso = new Date().toISOString();
  const totalQuestions = session.questions_snapshot.length;
  let nextPhase = session.phase;
  let nextIndex = session.current_question_index;
  let questionEndsAt: string | null = session.question_ends_at;

  switch (action) {
    case 'start':
      nextPhase = 'countdown';
      nextIndex = 0;
      questionEndsAt = null;
      break;
    case 'begin_question': {
      const q = session.questions_snapshot[nextIndex];
      nextPhase = 'question';
      questionEndsAt = q
        ? new Date(Date.now() + q.time_limit_sec * 1000).toISOString()
        : null;
      break;
    }
    case 'reveal':
      nextPhase = 'reveal';
      questionEndsAt = null;
      break;
    case 'leaderboard':
      nextPhase = 'leaderboard';
      questionEndsAt = null;
      break;
    case 'next':
      if (nextIndex + 1 < totalQuestions) {
        nextIndex += 1;
        nextPhase = 'countdown';
      } else {
        nextPhase = 'podium';
      }
      questionEndsAt = null;
      break;
    case 'podium':
      nextPhase = 'podium';
      questionEndsAt = null;
      break;
    case 'end':
      nextPhase = 'ended';
      questionEndsAt = null;
      break;
  }

  const { error } = await kahootTable(admin, 'kahoot_sessions')
    .update({
      phase: nextPhase,
      current_question_index: nextIndex,
      phase_started_at: nowIso,
      question_ends_at: questionEndsAt,
    })
    .eq('id', session.id);

  if (error) {
    return dbError(error, 'Gagal memperbarui status permainan.');
  }

  if (action === 'end') {
    revalidatePath(KAHOOT_HOST_PATH);
  }

  return {
    success: true,
    data: { phase: nextPhase, currentQuestionIndex: nextIndex },
    message: 'Status diperbarui.',
  };
}

export async function toggleKahootLockAction(
  sessionId: string,
  isLocked: boolean
): Promise<ActionResult<{ isLocked: boolean }>> {
  const { user, profile } = await requireRole(['super_admin', 'admin', 'guru']);
  const idErr = invalidIdError(sessionId);
  if (idErr) return idErr;

  const admin = createAdminClient();
  const isAdmin = profile.role === 'admin' || profile.role === 'super_admin';

  const { data: existing } = await kahootTable(admin, 'kahoot_sessions')
    .select('id, host_profile_id')
    .eq('id', sessionId)
    .maybeSingle();

  if (!existing) {
    return { success: false, error: 'Sesi tidak ditemukan.', code: 'NOT_FOUND' };
  }
  if (!isAdmin && (existing as { host_profile_id: string | null }).host_profile_id !== user.id) {
    return { success: false, error: 'Akses sesi ditolak.', code: 'FORBIDDEN' };
  }

  const { error } = await kahootTable(admin, 'kahoot_sessions')
    .update({ is_locked: isLocked })
    .eq('id', sessionId);

  if (error) {
    return dbError(error, 'Gagal mengubah kunci ruangan.');
  }

  return {
    success: true,
    data: { isLocked },
    message: isLocked ? 'Ruangan dikunci.' : 'Ruangan dibuka kembali.',
  };
}

export async function kickKahootPlayerAction(
  sessionId: string,
  playerId: string
): Promise<ActionResult<{ id: string }>> {
  const { user, profile } = await requireRole(['super_admin', 'admin', 'guru']);
  const sErr = invalidIdError(sessionId);
  if (sErr) return sErr;
  const pErr = invalidIdError(playerId);
  if (pErr) return pErr;

  const admin = createAdminClient();
  const isAdmin = profile.role === 'admin' || profile.role === 'super_admin';

  const { data: existing } = await kahootTable(admin, 'kahoot_sessions')
    .select('id, host_profile_id')
    .eq('id', sessionId)
    .maybeSingle();

  if (!existing) {
    return { success: false, error: 'Sesi tidak ditemukan.', code: 'NOT_FOUND' };
  }
  if (!isAdmin && (existing as { host_profile_id: string | null }).host_profile_id !== user.id) {
    return { success: false, error: 'Akses sesi ditolak.', code: 'FORBIDDEN' };
  }

  const { error } = await kahootTable(admin, 'kahoot_players')
    .delete()
    .eq('id', playerId)
    .eq('session_id', sessionId);

  if (error) {
    return dbError(error, 'Gagal mengeluarkan pemain.');
  }

  return {
    success: true,
    data: { id: playerId },
    message: 'Pemain dikeluarkan dari ruangan.',
  };
}

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

export async function importKahootQuestionsAction(
  formData: FormData
): Promise<ActionResult<{ questions: KahootQuestion[] }>> {
  const { user } = await requireRole(['super_admin', 'admin', 'guru']);
  if (!(await allowRequest('excelImport', user.id))) {
    return rateLimitedError('Terlalu banyak percobaan impor Excel. Coba sebentar lagi.');
  }

  const rawFile = formData.get('file');
  if (!(rawFile instanceof File) || rawFile.size === 0) {
    return {
      success: false,
      error: 'Pilih berkas Excel (.xlsx) terlebih dahulu.',
      code: 'VALIDATION_ERROR',
    };
  }
  if (!rawFile.name.toLowerCase().endsWith('.xlsx')) {
    return {
      success: false,
      error: 'Format berkas harus Excel (.xlsx). Gunakan template yang disediakan.',
      code: 'VALIDATION_ERROR',
    };
  }
  if (rawFile.size > MAX_IMPORT_BYTES) {
    return {
      success: false,
      error: 'Ukuran berkas maksimal 5 MB.',
      code: 'VALIDATION_ERROR',
    };
  }

  try {
    const buffer = await rawFile.arrayBuffer();
    const { questions, errors } = await parseKahootExcelBuffer(buffer);
    if (errors.length > 0) {
      const preview = errors.slice(0, 6);
      if (errors.length > 6) {
        preview.push(`...dan ${errors.length - 6} kesalahan baris lainnya.`);
      }
      return {
        success: false,
        error: preview.join('\n'),
        code: 'VALIDATION_ERROR',
      };
    }

    return {
      success: true,
      data: { questions },
      message: `${questions.length} soal berhasil diimpor dari Excel!`,
    };
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : 'Gagal membaca berkas Excel. Pastikan memakai template terbaru.',
      code: 'VALIDATION_ERROR',
    };
  }
}
