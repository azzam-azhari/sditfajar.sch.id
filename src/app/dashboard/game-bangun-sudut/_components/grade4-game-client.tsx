'use client';

import * as React from 'react';
import { Sparkles } from 'lucide-react';
import type { MascotMood } from '@/components/games/mascot-companion';
import { useGameFullscreen } from '@/hooks/use-game-fullscreen';
import {
  calculatePointsForCorrect,
  calculateResultSummary,
  createLocalScoreStore,
  generateQuestion,
  getLevelConfig,
  getModeConfig,
  type DuelResult,
  type GameModeId,
  type GameResultSummary,
  type Grade4AnswerRecord,
  type Grade4LevelId,
  type Grade4Question,
  type PlayerMode,
} from '@/lib/games/geometry-angle-grade4';
import {
  playClickSound,
  playCorrectSound,
  playFinishSound,
  playTickSound,
  playWrongSound,
} from '@/lib/games/sound';
import { cn } from '@/lib/utils';
import { Grade4Lobby, type Grade4ScoreEntry } from './grade4-lobby';
import { Grade4MultiplayerArena } from './grade4-multiplayer-arena';
import { Grade4MultiplayerResult } from './grade4-multiplayer-result';
import { Grade4SoloPlay } from './grade4-solo-play';
import { Grade4SoloResult } from './grade4-solo-result';

type GamePhase = 'lobby' | 'playing' | 'result';

const scoreStore = createLocalScoreStore<Grade4ScoreEntry>(
  'sdit-fajar-geo-angle-g4-scores-v1',
  5
);

const PRAISE_PHRASES = [
  'MasyaAllah, tepat sekali!',
  'Hebat! Arsitek cilik jago!',
  'Pintar sekali! Lanjut yuk!',
  'Alhamdulillah, betul!',
  'Keren! Hitunganmu akurat!',
];

function playingPromptFor(question: Grade4Question): string {
  switch (question.kind) {
    case 'perimeter_rect':
      return 'Jumlahkan semua sisi tepi pagar bangun datar dengan teliti ya!';
    case 'area_grid':
      return 'Hitung seluruh petak satuan di dalam bangun (panjang × lebar)!';
    case 'angle_type':
      return 'Bandingkan bukaan sudut dengan sudut siku-siku 90°!';
    case 'angle_measure':
      return 'Baca angka mulai dari 0° pada garis dasar sebelah kanan!';
    case 'missing_side':
      return question.knownMetric === 'area'
        ? 'Bagi luas dengan sisi yang diketahui untuk menemukan sisi lainnya!'
        : 'Bagi dua kelilingnya dulu, lalu kurangi dengan sisi yang diketahui!';
    case 'composite_l':
      return 'Pecah bangun huruf L menjadi 2 persegi panjang, lalu jumlahkan luasnya!';
  }
}

export function Grade4GameClient({ teacherName }: { teacherName: string }) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const { isFullscreen, toggleFullscreen } = useGameFullscreen(containerRef);

  const feedbackTimeoutRef = React.useRef<number | null>(null);
  const gameEndedRef = React.useRef(false);
  const lockedRef = React.useRef(false);
  const recordsRef = React.useRef<Grade4AnswerRecord[]>([]);
  const maxStreakRef = React.useRef(0);
  const sequenceRef = React.useRef(0);
  const pendingReachEndRef = React.useRef(false);

  const [phase, setPhase] = React.useState<GamePhase>('lobby');
  const [playerMode, setPlayerMode] = React.useState<PlayerMode>('solo');
  const [selectedLevel, setSelectedLevel] = React.useState<Grade4LevelId>('perimeter_rect');
  const [selectedMode, setSelectedMode] = React.useState<GameModeId>('practice_10');
  const [showVisualAid, setShowVisualAid] = React.useState(true);
  const [teacherPauseMode, setTeacherPauseMode] = React.useState(false);
  const [soundEnabled, setSoundEnabled] = React.useState(true);
  const [playerName, setPlayerName] = React.useState('');
  const [player2Name, setPlayer2Name] = React.useState('');

  const [duelSessionKey, setDuelSessionKey] = React.useState(0);
  const [duelResult, setDuelResult] = React.useState<DuelResult | null>(null);
  const [duelP1Records, setDuelP1Records] = React.useState<Grade4AnswerRecord[]>([]);
  const [duelP2Records, setDuelP2Records] = React.useState<Grade4AnswerRecord[]>([]);

  const leaderboard = React.useSyncExternalStore(
    scoreStore.subscribe,
    scoreStore.getSnapshot,
    scoreStore.getServerSnapshot
  );

  const [currentQuestion, setCurrentQuestion] = React.useState<Grade4Question | null>(null);
  const [selectedValue, setSelectedValue] = React.useState<string | null>(null);
  const [waitingManualNext, setWaitingManualNext] = React.useState(false);
  const [records, setRecords] = React.useState<Grade4AnswerRecord[]>([]);
  const [score, setScore] = React.useState(0);
  const [streak, setStreak] = React.useState(0);
  const [timeLeft, setTimeLeft] = React.useState(60);
  const [floatingPoints, setFloatingPoints] = React.useState<{ id: number; value: number } | null>(
    null
  );
  const [mascotMood, setMascotMood] = React.useState<MascotMood>('idle');
  const [mascotMessage, setMascotMessage] = React.useState(
    'Halo! Pilih materi Bangun Datar atau Sudut lalu klik Mulai Bermain!'
  );
  const [resultSummary, setResultSummary] = React.useState<GameResultSummary | null>(null);

  const activeLevel = getLevelConfig(selectedLevel);
  const activeMode = getModeConfig(selectedMode);
  const resolvedP1Name = playerName.trim() || 'Pemain 1';
  const resolvedP2Name = player2Name.trim() || 'Pemain 2';

  const activeModeLabel =
    playerMode === 'multiplayer'
      ? activeMode.id === 'timed_60'
        ? 'Lomba 60 Detik'
        : activeMode.id === 'practice_10'
          ? 'Balap 10 Benar'
          : 'Balap 15 Benar'
      : activeMode.shortLabel;

  const clearFeedbackTimeout = React.useCallback(() => {
    if (feedbackTimeoutRef.current !== null) {
      window.clearTimeout(feedbackTimeoutRef.current);
      feedbackTimeoutRef.current = null;
    }
  }, []);

  // Reset refs pada mount agar aman di bawah React 19 Strict Mode double-mount
  React.useEffect(() => {
    gameEndedRef.current = false;
    lockedRef.current = false;
    return () => {
      gameEndedRef.current = true;
      clearFeedbackTimeout();
    };
  }, [clearFeedbackTimeout]);

  const recordLeaderboardEntry = React.useCallback(
    (summary: GameResultSummary, name: string, isDuel = false) => {
      if (summary.totalAnswered === 0) return;
      const entry: Grade4ScoreEntry = {
        id: `${isDuel ? 'duel' : 'solo'}-${Date.now()}-${summary.score}`,
        playerName: name.slice(0, 28),
        levelId: selectedLevel,
        modeId: selectedMode,
        score: summary.score,
        correctCount: summary.correctCount,
        totalAnswered: summary.totalAnswered,
        stars: summary.stars,
        playedAt: new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'short' }),
        isDuel,
      };
      const next = [...scoreStore.read(), entry]
        .sort((a, b) => b.score - a.score || b.correctCount - a.correctCount)
        .slice(0, 5);
      scoreStore.write(next);
    },
    [selectedLevel, selectedMode]
  );

  const finishSoloGame = React.useCallback(
    (finalRecords: Grade4AnswerRecord[], finalMaxStreak: number) => {
      if (gameEndedRef.current) return;
      gameEndedRef.current = true;
      lockedRef.current = true;
      clearFeedbackTimeout();
      setWaitingManualNext(false);

      const summary = calculateResultSummary(finalRecords, finalMaxStreak);
      setResultSummary(summary);
      setPhase('result');
      containerRef.current?.scrollTo({ top: 0, left: 0 });
      if (soundEnabled) playFinishSound(summary.stars);
      recordLeaderboardEntry(summary, resolvedP1Name, false);
    },
    [clearFeedbackTimeout, recordLeaderboardEntry, resolvedP1Name, soundEnabled]
  );

  // Timer mode Cepat 60 Detik Solo
  React.useEffect(() => {
    if (phase !== 'playing' || playerMode !== 'solo' || activeMode.durationSeconds === null) {
      return;
    }

    const intervalId = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(intervalId);
          window.setTimeout(() => {
            finishSoloGame(recordsRef.current, maxStreakRef.current);
          }, 0);
          return 0;
        }
        const next = prev - 1;
        if (soundEnabled && next <= 5) playTickSound();
        return next;
      });
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [phase, playerMode, activeMode.durationSeconds, soundEnabled, finishSoloGame]);

  const advanceToNextSoloQuestion = React.useCallback(() => {
    if (gameEndedRef.current) return;
    setWaitingManualNext(false);

    if (pendingReachEndRef.current) {
      pendingReachEndRef.current = false;
      finishSoloGame(recordsRef.current, maxStreakRef.current);
      return;
    }

    const prevKey = currentQuestion?.key;
    sequenceRef.current += 1;
    const nextQuestion = generateQuestion(selectedLevel, prevKey, sequenceRef.current);
    setCurrentQuestion(nextQuestion);
    setSelectedValue(null);
    setMascotMood('playing');
    setMascotMessage(playingPromptFor(nextQuestion));
    lockedRef.current = false;
  }, [currentQuestion?.key, finishSoloGame, selectedLevel]);

  const startGame = React.useCallback(() => {
    clearFeedbackTimeout();
    if (soundEnabled) playClickSound();

    if (playerMode === 'multiplayer') {
      setDuelResult(null);
      setDuelP1Records([]);
      setDuelP2Records([]);
      setDuelSessionKey((k) => k + 1);
      setPhase('playing');
      containerRef.current?.scrollTo({ top: 0, left: 0 });
      return;
    }

    gameEndedRef.current = false;
    lockedRef.current = false;
    pendingReachEndRef.current = false;
    recordsRef.current = [];
    maxStreakRef.current = 0;
    sequenceRef.current = 1;

    const firstQuestion = generateQuestion(selectedLevel, undefined, 1);
    setCurrentQuestion(firstQuestion);
    setSelectedValue(null);
    setWaitingManualNext(false);
    setRecords([]);
    setScore(0);
    setStreak(0);
    setFloatingPoints(null);
    setResultSummary(null);
    setTimeLeft(activeMode.durationSeconds ?? 60);
    setMascotMood('playing');
    setMascotMessage(playingPromptFor(firstQuestion));
    setPhase('playing');
    containerRef.current?.scrollTo({ top: 0, left: 0 });
  }, [activeMode.durationSeconds, clearFeedbackTimeout, playerMode, selectedLevel, soundEnabled]);

  const handleSelectSoloAnswer = React.useCallback(
    (value: string) => {
      if (phase !== 'playing' || !currentQuestion || lockedRef.current || gameEndedRef.current) {
        return;
      }
      lockedRef.current = true;
      setSelectedValue(value);

      const chosen = currentQuestion.choices.find((c) => c.value === value);
      const selectedLabel = chosen?.label ?? value;
      const isCorrect = value === currentQuestion.answerValue;
      let nextStreak = streak;
      let pointsEarned = 0;

      if (isCorrect) {
        nextStreak = streak + 1;
        pointsEarned = calculatePointsForCorrect(nextStreak);
        if (nextStreak > maxStreakRef.current) maxStreakRef.current = nextStreak;
        setStreak(nextStreak);
        setScore((prev) => prev + pointsEarned);
        setFloatingPoints({ id: Date.now(), value: pointsEarned });
        setMascotMood('happy');
        const phrase = PRAISE_PHRASES[sequenceRef.current % PRAISE_PHRASES.length];
        setMascotMessage(nextStreak >= 3 ? `${phrase} 🔥 ${nextStreak} beruntun!` : phrase);
        if (soundEnabled) playCorrectSound(nextStreak);
      } else {
        nextStreak = 0;
        setStreak(0);
        setMascotMood('encourage');
        setMascotMessage(currentQuestion.explanation);
        if (soundEnabled) playWrongSound();
      }

      const nextRecord: Grade4AnswerRecord = {
        question: currentQuestion,
        selectedValue: value,
        selectedLabel,
        isCorrect,
        pointsEarned,
      };
      const updatedRecords = [...recordsRef.current, nextRecord];
      recordsRef.current = updatedRecords;
      setRecords(updatedRecords);

      const reachedTarget =
        activeMode.targetQuestions !== null && updatedRecords.length >= activeMode.targetQuestions;
      pendingReachEndRef.current = reachedTarget;

      const useManualPause = teacherPauseMode && activeMode.durationSeconds === null;
      if (useManualPause) {
        setWaitingManualNext(true);
        return;
      }

      const delayMs = isCorrect ? 650 : 1650;
      feedbackTimeoutRef.current = window.setTimeout(() => {
        advanceToNextSoloQuestion();
      }, delayMs);
    },
    [
      activeMode.durationSeconds,
      activeMode.targetQuestions,
      advanceToNextSoloQuestion,
      currentQuestion,
      phase,
      soundEnabled,
      streak,
      teacherPauseMode,
    ]
  );

  // Shortcut keyboard Solo: 1-4 pilih jawaban, Enter/Space lanjut saat Jeda Bahas Guru aktif
  React.useEffect(() => {
    if (phase !== 'playing' || playerMode !== 'solo' || !currentQuestion) return;

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (waitingManualNext && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        advanceToNextSoloQuestion();
        return;
      }

      const idx = Number(event.key) - 1;
      if (idx >= 0 && idx < 4 && currentQuestion.choices[idx]) {
        event.preventDefault();
        handleSelectSoloAnswer(currentQuestion.choices[idx].value);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    advanceToNextSoloQuestion,
    currentQuestion,
    handleSelectSoloAnswer,
    phase,
    playerMode,
    waitingManualNext,
  ]);

  const handleDuelFinish = React.useCallback(
    (
      result: DuelResult,
      p1Records: Grade4AnswerRecord[],
      p2Records: Grade4AnswerRecord[]
    ) => {
      setDuelResult(result);
      setDuelP1Records(p1Records);
      setDuelP2Records(p2Records);
      setPhase('result');
      containerRef.current?.scrollTo({ top: 0, left: 0 });

      if (soundEnabled) {
        const winnerStars =
          result.winner === 1
            ? result.p1.stars
            : result.winner === 2
              ? result.p2.stars
              : (Math.max(result.p1.stars, result.p2.stars) as 1 | 2 | 3);
        playFinishSound(winnerStars);
      }

      const best =
        result.winner === 1
          ? result.p1
          : result.winner === 2
            ? result.p2
            : result.p1.score >= result.p2.score
              ? result.p1
              : result.p2;
      recordLeaderboardEntry(best, best.name, true);
    },
    [recordLeaderboardEntry, soundEnabled]
  );

  const returnToLobby = React.useCallback(() => {
    clearFeedbackTimeout();
    gameEndedRef.current = true;
    lockedRef.current = false;
    pendingReachEndRef.current = false;
    setWaitingManualNext(false);
    if (soundEnabled) playClickSound();
    setPhase('lobby');
    setSelectedValue(null);
    setMascotMood('idle');
    setMascotMessage(
      'Halo! Pilih materi Bangun Datar atau Sudut lalu klik Mulai Bermain!'
    );
    containerRef.current?.scrollTo({ top: 0, left: 0 });
  }, [clearFeedbackTimeout, soundEnabled]);

  const handleToggleSound = () => {
    if (!soundEnabled) playClickSound();
    setSoundEnabled((v) => !v);
  };

  const handleToggleVisualAid = () => {
    if (soundEnabled) playClickSound();
    setShowVisualAid((v) => !v);
  };

  const handleToggleTeacherPause = () => {
    if (soundEnabled) playClickSound();
    setTeacherPauseMode((v) => !v);
  };

  const handleSelectPlayerMode = (nextMode: PlayerMode) => {
    if (soundEnabled) playClickSound();
    setPlayerMode(nextMode);
    if (nextMode === 'multiplayer') {
      setShowVisualAid(false);
      setMascotMessage('Seru! Masukkan nama 2 pemain lalu mulai lomba Arsitek & Taman Sekolah!');
    } else {
      setShowVisualAid(true);
      setMascotMessage(
        'Halo! Pilih materi Bangun Datar atau Sudut lalu klik Mulai Bermain!'
      );
    }
  };

  return (
    <div
      ref={containerRef}
      className={cn(
        'bg-gradient-to-br from-emerald-50/90 via-white to-amber-50/80 transition-colors dark:from-slate-950 dark:via-slate-900 dark:to-emerald-950/50',
        isFullscreen
          ? 'fixed inset-0 z-50 h-[100dvh] w-full select-none touch-manipulation overflow-x-hidden overflow-y-auto overscroll-contain rounded-none border-0 pt-[max(0.625rem,env(safe-area-inset-top))] pr-[max(0.625rem,env(safe-area-inset-right))] pb-[max(0.875rem,env(safe-area-inset-bottom))] pl-[max(0.625rem,env(safe-area-inset-left))] sm:p-5 lg:px-7 lg:py-5 xl:px-10 xl:py-6'
          : 'relative w-full min-w-0 overflow-hidden rounded-2xl border-2 border-emerald-200/80 p-2.5 shadow-sm sm:rounded-3xl sm:p-4 lg:p-5 dark:border-emerald-900/60'
      )}
    >
      <div className="pointer-events-none fixed inset-0 overflow-hidden" hidden={!isFullscreen} aria-hidden="true">
        <div className="absolute -top-8 -right-8 size-44 rounded-full bg-amber-200/30 blur-2xl dark:bg-amber-500/10" />
        <div className="absolute -bottom-8 -left-8 size-48 rounded-full bg-emerald-200/30 blur-2xl dark:bg-emerald-500/10" />
      </div>
      {!isFullscreen && (
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
          aria-hidden="true"
        >
          <div className="absolute -top-8 -right-8 size-40 rounded-full bg-amber-200/35 blur-2xl dark:bg-amber-500/10" />
          <div className="absolute -bottom-8 -left-8 size-44 rounded-full bg-emerald-200/35 blur-2xl dark:bg-emerald-500/10" />
          <div className="absolute top-4 right-16 hidden text-amber-400/50 sm:block animate-math-float">
            <Sparkles className="size-6" />
          </div>
        </div>
      )}

      <div className={cn('relative z-10 flex w-full min-w-0 flex-col', isFullscreen && 'min-h-full')}>
        {phase === 'lobby' && (
          <Grade4Lobby
            teacherName={teacherName}
            playerMode={playerMode}
            onSelectPlayerMode={handleSelectPlayerMode}
            selectedLevel={selectedLevel}
            onSelectLevel={(level) => {
              if (soundEnabled) playClickSound();
              setSelectedLevel(level);
            }}
            selectedMode={selectedMode}
            onSelectMode={(mode) => {
              if (soundEnabled) playClickSound();
              setSelectedMode(mode);
            }}
            showVisualAid={showVisualAid}
            onToggleVisualAid={handleToggleVisualAid}
            teacherPauseMode={teacherPauseMode}
            onToggleTeacherPause={handleToggleTeacherPause}
            soundEnabled={soundEnabled}
            onToggleSound={handleToggleSound}
            isFullscreen={isFullscreen}
            onToggleFullscreen={() => void toggleFullscreen()}
            playerName={playerName}
            onChangePlayerName={setPlayerName}
            player2Name={player2Name}
            onChangePlayer2Name={setPlayer2Name}
            mascotMood={mascotMood}
            mascotMessage={mascotMessage}
            leaderboard={leaderboard}
            onResetScores={() => {
              if (soundEnabled) playClickSound();
              scoreStore.write([]);
            }}
            onStart={startGame}
          />
        )}

        {phase === 'playing' && playerMode === 'solo' && currentQuestion && (
          <Grade4SoloPlay
            levelTitle={activeLevel.title}
            activeMode={activeMode}
            playerName={resolvedP1Name}
            question={currentQuestion}
            selectedValue={selectedValue}
            answeredCount={records.length}
            score={score}
            streak={streak}
            timeLeft={timeLeft}
            floatingPoints={floatingPoints}
            mascotMood={mascotMood}
            mascotMessage={mascotMessage}
            showVisualAid={showVisualAid}
            onToggleVisualAid={handleToggleVisualAid}
            teacherPauseMode={teacherPauseMode}
            onToggleTeacherPause={handleToggleTeacherPause}
            waitingManualNext={waitingManualNext}
            onManualNext={advanceToNextSoloQuestion}
            isLastQuestion={
              activeMode.targetQuestions !== null && records.length >= activeMode.targetQuestions
            }
            soundEnabled={soundEnabled}
            onToggleSound={handleToggleSound}
            isFullscreen={isFullscreen}
            onToggleFullscreen={() => void toggleFullscreen()}
            onSelectChoice={handleSelectSoloAnswer}
            onExit={returnToLobby}
          />
        )}

        {phase === 'playing' && playerMode === 'multiplayer' && (
          <Grade4MultiplayerArena
            key={duelSessionKey}
            levelId={selectedLevel}
            modeId={selectedMode}
            p1Name={resolvedP1Name}
            p2Name={resolvedP2Name}
            showVisualAid={showVisualAid}
            onToggleVisualAid={handleToggleVisualAid}
            soundEnabled={soundEnabled}
            onToggleSound={handleToggleSound}
            isFullscreen={isFullscreen}
            onToggleFullscreen={() => void toggleFullscreen()}
            onExit={returnToLobby}
            onFinish={handleDuelFinish}
          />
        )}

        {phase === 'result' && playerMode === 'solo' && resultSummary && (
          <Grade4SoloResult
            summary={resultSummary}
            records={records}
            playerName={resolvedP1Name}
            levelTitle={activeLevel.title}
            modeLabel={activeMode.shortLabel}
            soundEnabled={soundEnabled}
            onToggleSound={handleToggleSound}
            isFullscreen={isFullscreen}
            onToggleFullscreen={() => void toggleFullscreen()}
            onPlayAgain={startGame}
            onBackToLobby={returnToLobby}
          />
        )}

        {phase === 'result' && playerMode === 'multiplayer' && duelResult && (
          <Grade4MultiplayerResult
            result={duelResult}
            p1Records={duelP1Records}
            p2Records={duelP2Records}
            levelTitle={activeLevel.title}
            modeLabel={activeModeLabel}
            soundEnabled={soundEnabled}
            onToggleSound={handleToggleSound}
            isFullscreen={isFullscreen}
            onToggleFullscreen={() => void toggleFullscreen()}
            onRematch={startGame}
            onBackToLobby={returnToLobby}
          />
        )}
      </div>
    </div>
  );
}
