'use client';

import * as React from 'react';
import {
  Check,
  Clock,
  Eye,
  EyeOff,
  Flame,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Settings2,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import {
  GAME_MODES,
  MATH_LEVELS,
  calculatePointsForCorrect,
  calculateResultSummary,
  generateQuestion,
  getLevelConfig,
  getModeConfig,
  type AnswerRecord,
  type GameModeId,
  type GameResultSummary,
  type MathLevelId,
  type MathQuestion,
} from '@/lib/games/math-grade1';
import {
  playClickSound,
  playCorrectSound,
  playFinishSound,
  playTickSound,
  playWrongSound,
} from '@/lib/games/sound';
import { MascotCompanion, type MascotMood } from './mascot-companion';
import { VisualCounter } from './visual-counter';

type GamePhase = 'lobby' | 'playing' | 'result';

interface LocalScoreEntry {
  id: string;
  playerName: string;
  levelId: MathLevelId;
  modeId: GameModeId;
  score: number;
  correctCount: number;
  totalAnswered: number;
  stars: 1 | 2 | 3;
  playedAt: string;
}

const SCORE_STORAGE_KEY = 'sdit-fajar-math-g1-scores-v1';
const EMPTY_SCORES: LocalScoreEntry[] = [];
const scoreListeners = new Set<() => void>();
let cachedScoresRaw: string | null | undefined = undefined;
let cachedScoresSnapshot: LocalScoreEntry[] = EMPTY_SCORES;

const CHOICE_STYLES = [
  'border-sky-300 border-b-sky-500 bg-sky-50 text-sky-900 hover:bg-sky-100 dark:border-sky-700 dark:border-b-sky-500 dark:bg-sky-950/60 dark:text-sky-100 dark:hover:bg-sky-900/70',
  'border-amber-300 border-b-amber-500 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:border-b-amber-500 dark:bg-amber-950/60 dark:text-amber-100 dark:hover:bg-amber-900/70',
  'border-violet-300 border-b-violet-500 bg-violet-50 text-violet-900 hover:bg-violet-100 dark:border-violet-700 dark:border-b-violet-500 dark:bg-violet-950/60 dark:text-violet-100 dark:hover:bg-violet-900/70',
  'border-teal-300 border-b-teal-500 bg-teal-50 text-teal-900 hover:bg-teal-100 dark:border-teal-700 dark:border-b-teal-500 dark:bg-teal-950/60 dark:text-teal-100 dark:hover:bg-teal-900/70',
] as const;

const PRAISE_PHRASES = [
  'MasyaAllah, benar!',
  'Hebat sekali!',
  'Pintar! Lanjut yuk!',
  'Keren banget!',
  'Alhamdulillah, tepat!',
  'Jago berhitung nih!',
];

const ENCOURAGE_PHRASES = [
  'Hampir benar, yuk coba soal berikutnya!',
  'Tidak apa-apa, pelan-pelan pasti bisa!',
  'Ayo kita lihat jawaban yang benar ya!',
  'Semangat! Terus berlatih ya!',
];

const CONFETTI_PIECES = [
  { left: '4%', delay: '0ms', color: 'bg-rose-400', shape: 'h-3 w-2 rounded-xs' },
  { left: '9%', delay: '120ms', color: 'bg-amber-400', shape: 'size-2.5 rounded-full' },
  { left: '14%', delay: '260ms', color: 'bg-emerald-400', shape: 'h-3.5 w-2 rounded-xs' },
  { left: '19%', delay: '80ms', color: 'bg-sky-400', shape: 'size-3 rounded-sm' },
  { left: '24%', delay: '320ms', color: 'bg-violet-400', shape: 'size-2.5 rounded-full' },
  { left: '29%', delay: '180ms', color: 'bg-pink-400', shape: 'h-3 w-2 rounded-xs' },
  { left: '34%', delay: '40ms', color: 'bg-yellow-400', shape: 'size-2.5 rounded-full' },
  { left: '39%', delay: '360ms', color: 'bg-teal-400', shape: 'h-3.5 w-2 rounded-xs' },
  { left: '44%', delay: '140ms', color: 'bg-orange-400', shape: 'size-2.5 rounded-sm' },
  { left: '49%', delay: '290ms', color: 'bg-sky-500', shape: 'h-3 w-2 rounded-xs' },
  { left: '54%', delay: '60ms', color: 'bg-emerald-400', shape: 'size-2.5 rounded-full' },
  { left: '59%', delay: '220ms', color: 'bg-rose-400', shape: 'size-3 rounded-sm' },
  { left: '64%', delay: '390ms', color: 'bg-amber-400', shape: 'h-3.5 w-2 rounded-xs' },
  { left: '69%', delay: '110ms', color: 'bg-violet-400', shape: 'size-2.5 rounded-full' },
  { left: '74%', delay: '240ms', color: 'bg-pink-400', shape: 'h-3 w-2 rounded-xs' },
  { left: '79%', delay: '15ms', color: 'bg-teal-400', shape: 'size-3 rounded-sm' },
  { left: '84%', delay: '310ms', color: 'bg-yellow-400', shape: 'h-3.5 w-2 rounded-xs' },
  { left: '89%', delay: '160ms', color: 'bg-sky-400', shape: 'size-2.5 rounded-full' },
  { left: '94%', delay: '270ms', color: 'bg-orange-400', shape: 'h-3 w-2 rounded-xs' },
  { left: '12%', delay: '440ms', color: 'bg-purple-400', shape: 'size-2.5 rounded-full' },
  { left: '37%', delay: '480ms', color: 'bg-lime-400', shape: 'h-3 w-2 rounded-xs' },
  { left: '61%', delay: '420ms', color: 'bg-cyan-400', shape: 'size-2.5 rounded-full' },
  { left: '81%', delay: '500ms', color: 'bg-rose-500', shape: 'h-3 w-2 rounded-xs' },
  { left: '26%', delay: '520ms', color: 'bg-amber-500', shape: 'size-2.5 rounded-sm' },
] as const;

function safeReadScoresSnapshot(): LocalScoreEntry[] {
  if (typeof window === 'undefined') return EMPTY_SCORES;
  try {
    const raw = window.localStorage.getItem(SCORE_STORAGE_KEY);
    if (raw === cachedScoresRaw) return cachedScoresSnapshot;
    cachedScoresRaw = raw;
    if (!raw) {
      cachedScoresSnapshot = EMPTY_SCORES;
      return EMPTY_SCORES;
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      cachedScoresSnapshot = EMPTY_SCORES;
      return EMPTY_SCORES;
    }
    cachedScoresSnapshot = parsed
      .filter(
        (item): item is LocalScoreEntry =>
          typeof item === 'object' &&
          item !== null &&
          typeof (item as LocalScoreEntry).id === 'string' &&
          typeof (item as LocalScoreEntry).score === 'number'
      )
      .slice(0, 5);
    return cachedScoresSnapshot;
  } catch {
    return EMPTY_SCORES;
  }
}

function getServerScoresSnapshot(): LocalScoreEntry[] {
  return EMPTY_SCORES;
}

function subscribeScores(onChange: () => void): () => void {
  scoreListeners.add(onChange);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === SCORE_STORAGE_KEY || event.key === null) {
      cachedScoresRaw = undefined;
      onChange();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage);
  }
  return () => {
    scoreListeners.delete(onChange);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorage);
    }
  };
}

function safeWriteScores(entries: LocalScoreEntry[]): void {
  if (typeof window === 'undefined') return;
  const trimmed = entries.slice(0, 5);
  try {
    const serialized = JSON.stringify(trimmed);
    window.localStorage.setItem(SCORE_STORAGE_KEY, serialized);
    cachedScoresRaw = serialized;
    cachedScoresSnapshot = trimmed;
  } catch {
    cachedScoresRaw = undefined;
    cachedScoresSnapshot = trimmed;
  }
  scoreListeners.forEach((listener) => listener());
}

function medalForRank(index: number): string {
  if (index === 0) return '🥇';
  if (index === 1) return '🥈';
  if (index === 2) return '🥉';
  return `${index + 1}.`;
}

export function MathGameClient({ teacherName }: { teacherName: string }) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const feedbackTimeoutRef = React.useRef<number | null>(null);
  const gameEndedRef = React.useRef(false);
  const lockedRef = React.useRef(false);
  const recordsRef = React.useRef<AnswerRecord[]>([]);
  const maxStreakRef = React.useRef(0);
  const sequenceRef = React.useRef(0);

  const [phase, setPhase] = React.useState<GamePhase>('lobby');
  const [selectedLevel, setSelectedLevel] = React.useState<MathLevelId>('add_10');
  const [selectedMode, setSelectedMode] = React.useState<GameModeId>('timed_60');
  const [showVisualAid, setShowVisualAid] = React.useState(true);
  const [soundEnabled, setSoundEnabled] = React.useState(true);
  const [playerName, setPlayerName] = React.useState('');
  const [isFullscreen, setIsFullscreen] = React.useState(false);

  const leaderboard = React.useSyncExternalStore(
    subscribeScores,
    safeReadScoresSnapshot,
    getServerScoresSnapshot
  );
  const [currentQuestion, setCurrentQuestion] = React.useState<MathQuestion | null>(null);
  const [selectedChoice, setSelectedChoice] = React.useState<number | null>(null);
  const [records, setRecords] = React.useState<AnswerRecord[]>([]);
  const [score, setScore] = React.useState(0);
  const [streak, setStreak] = React.useState(0);
  const [timeLeft, setTimeLeft] = React.useState(60);
  const [floatingPoints, setFloatingPoints] = React.useState<{ id: number; value: number } | null>(null);
  const [mascotMood, setMascotMood] = React.useState<MascotMood>('idle');
  const [mascotMessage, setMascotMessage] = React.useState('Halo! Pilih materi lalu klik Mulai Bermain ya!');
  const [resultSummary, setResultSummary] = React.useState<GameResultSummary | null>(null);

  const activeLevel = getLevelConfig(selectedLevel);
  const activeMode = getModeConfig(selectedMode);

  // Dengarkan perubahan status Fullscreen
  React.useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const clearFeedbackTimeout = React.useCallback(() => {
    if (feedbackTimeoutRef.current !== null) {
      window.clearTimeout(feedbackTimeoutRef.current);
      feedbackTimeoutRef.current = null;
    }
  }, []);

  React.useEffect(() => {
    return () => {
      clearFeedbackTimeout();
    };
  }, [clearFeedbackTimeout]);

  const finishGame = React.useCallback(
    (finalRecords: AnswerRecord[], finalMaxStreak: number) => {
      if (gameEndedRef.current) return;
      gameEndedRef.current = true;
      lockedRef.current = true;
      clearFeedbackTimeout();

      const summary = calculateResultSummary(finalRecords, finalMaxStreak);
      setResultSummary(summary);
      setRecords(finalRecords);
      setMascotMood('celebrate');
      setMascotMessage(summary.headline);
      setPhase('result');

      if (soundEnabled) {
        playFinishSound(summary.stars);
      }

      if (summary.totalAnswered > 0) {
        const cleanName = playerName.trim() || 'Kelas 1 Hebat';
        const entry: LocalScoreEntry = {
          id: `${Date.now()}-${summary.score}`,
          playerName: cleanName.slice(0, 28),
          levelId: selectedLevel,
          modeId: selectedMode,
          score: summary.score,
          correctCount: summary.correctCount,
          totalAnswered: summary.totalAnswered,
          stars: summary.stars,
          playedAt: new Date().toLocaleDateString('id-ID', {
            day: '2-digit',
            month: 'short',
          }),
        };

        const next = [...safeReadScoresSnapshot(), entry]
          .sort((a, b) => b.score - a.score || b.correctCount - a.correctCount)
          .slice(0, 5);
        safeWriteScores(next);
      }
    },
    [clearFeedbackTimeout, playerName, selectedLevel, selectedMode, soundEnabled]
  );

  // Timer untuk mode Hitung Cepat 60 Detik
  React.useEffect(() => {
    if (phase !== 'playing' || activeMode.durationSeconds === null) return;

    const intervalId = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(intervalId);
          window.setTimeout(() => {
            finishGame(recordsRef.current, maxStreakRef.current);
          }, 0);
          return 0;
        }
        const next = prev - 1;
        if (soundEnabled && next <= 5) {
          playTickSound();
        }
        return next;
      });
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [phase, activeMode.durationSeconds, soundEnabled, finishGame]);

  const startGame = React.useCallback(() => {
    clearFeedbackTimeout();
    gameEndedRef.current = false;
    lockedRef.current = false;
    recordsRef.current = [];
    maxStreakRef.current = 0;
    sequenceRef.current = 1;

    if (soundEnabled) playClickSound();

    const firstQuestion = generateQuestion(selectedLevel, undefined, 1);
    setCurrentQuestion(firstQuestion);
    setSelectedChoice(null);
    setRecords([]);
    setScore(0);
    setStreak(0);
    setFloatingPoints(null);
    setResultSummary(null);
    setTimeLeft(activeMode.durationSeconds ?? 60);
    setMascotMood('playing');
    setMascotMessage(
      showVisualAid
        ? 'Ayo hitung gambarnya lalu pilih angka yang tepat!'
        : 'Siap cepat tepat? Pilih jawaban yang benar ya!'
    );
    setPhase('playing');
  }, [activeMode.durationSeconds, clearFeedbackTimeout, selectedLevel, showVisualAid, soundEnabled]);

  const returnToLobby = React.useCallback(() => {
    clearFeedbackTimeout();
    gameEndedRef.current = true;
    lockedRef.current = false;
    if (soundEnabled) playClickSound();
    setPhase('lobby');
    setSelectedChoice(null);
    setMascotMood('idle');
    setMascotMessage('Halo! Pilih materi lalu klik Mulai Bermain ya!');
  }, [clearFeedbackTimeout, soundEnabled]);

  const handleSelectAnswer = React.useCallback(
    (choice: number) => {
      if (phase !== 'playing' || !currentQuestion || lockedRef.current || gameEndedRef.current) {
        return;
      }
      lockedRef.current = true;
      setSelectedChoice(choice);

      const isCorrect = choice === currentQuestion.answer;
      let nextStreak = streak;
      let pointsEarned = 0;

      if (isCorrect) {
        nextStreak = streak + 1;
        pointsEarned = calculatePointsForCorrect(nextStreak);
        if (nextStreak > maxStreakRef.current) {
          maxStreakRef.current = nextStreak;
        }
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
        const phrase = ENCOURAGE_PHRASES[sequenceRef.current % ENCOURAGE_PHRASES.length];
        setMascotMessage(`${phrase} Jawaban: ${currentQuestion.answer}`);
        if (soundEnabled) playWrongSound();
      }

      const nextRecord: AnswerRecord = {
        question: currentQuestion,
        selectedAnswer: choice,
        isCorrect,
        pointsEarned,
      };
      const updatedRecords = [...recordsRef.current, nextRecord];
      recordsRef.current = updatedRecords;
      setRecords(updatedRecords);

      const delayMs = isCorrect ? 650 : 1150;
      const reachedTarget =
        activeMode.targetQuestions !== null && updatedRecords.length >= activeMode.targetQuestions;

      feedbackTimeoutRef.current = window.setTimeout(() => {
        if (gameEndedRef.current) return;
        if (reachedTarget) {
          finishGame(updatedRecords, maxStreakRef.current);
          return;
        }
        sequenceRef.current += 1;
        const nextQuestion = generateQuestion(
          selectedLevel,
          currentQuestion.key,
          sequenceRef.current
        );
        setCurrentQuestion(nextQuestion);
        setSelectedChoice(null);
        setMascotMood('playing');
        setMascotMessage(
          nextStreak >= 3
            ? `Keren! Pertahankan ${nextStreak} jawaban beruntun!`
            : 'Berapa hasil hitungan ini?'
        );
        lockedRef.current = false;
      }, delayMs);
    },
    [
      activeMode.targetQuestions,
      currentQuestion,
      finishGame,
      phase,
      selectedLevel,
      soundEnabled,
      streak,
    ]
  );

  // Shortcut keyboard 1–4 saat bermain
  React.useEffect(() => {
    if (phase !== 'playing' || !currentQuestion) return;

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const index = Number(event.key) - 1;
      if (index >= 0 && index < 4 && currentQuestion.choices[index] !== undefined) {
        event.preventDefault();
        handleSelectAnswer(currentQuestion.choices[index]);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, currentQuestion, handleSelectAnswer]);

  const toggleFullscreen = React.useCallback(async () => {
    if (typeof document === 'undefined') return;
    try {
      if (!document.fullscreenElement && containerRef.current?.requestFullscreen) {
        await containerRef.current.requestFullscreen();
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Browser tidak mengizinkan fullscreen
    }
  }, []);

  const handleResetScores = () => {
    if (soundEnabled) playClickSound();
    safeWriteScores([]);
  };

  // Hitung persentase progress bar saat bermain
  const progressPercent =
    activeMode.durationSeconds !== null
      ? Math.max(0, Math.min(100, (timeLeft / activeMode.durationSeconds) * 100))
      : activeMode.targetQuestions !== null
        ? Math.min(100, (records.length / activeMode.targetQuestions) * 100)
        : 0;

  return (
    <div
      ref={containerRef}
      className={cn(
        'relative overflow-hidden rounded-3xl border-2 border-sky-200/80 bg-gradient-to-br from-sky-50 via-white to-amber-50/80 p-4 shadow-sm transition-colors sm:p-6 dark:border-sky-900/60 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950/60',
        isFullscreen && 'flex min-h-screen flex-col justify-center overflow-y-auto rounded-none border-0 p-6 sm:p-10'
      )}
    >
      {/* Dekorasi latar belakang ringan & ceria */}
      <div className="pointer-events-none absolute -top-10 -right-10 size-40 rounded-full bg-amber-200/35 blur-2xl dark:bg-amber-500/10" />
      <div className="pointer-events-none absolute -bottom-12 -left-10 size-44 rounded-full bg-sky-200/35 blur-2xl dark:bg-sky-500/10" />
      <div className="pointer-events-none absolute top-4 right-16 hidden text-amber-400/50 sm:block animate-math-float">
        <Sparkles className="size-6" />
      </div>

      {/* ==================== PHASE 1: LOBBY ==================== */}
      {phase === 'lobby' && (
        <div className="animate-math-pop relative z-10 mx-auto w-full max-w-5xl space-y-6">
          {/* Header Maskot & Mode Proyektor */}
          <div className="flex flex-col gap-4 rounded-2xl border border-sky-200/80 bg-white/80 p-4 shadow-xs backdrop-blur-xs sm:flex-row sm:items-center sm:justify-between dark:border-sky-800/50 dark:bg-card/80">
            <MascotCompanion mood={mascotMood} message={mascotMessage} />
            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  if (!soundEnabled) playClickSound();
                  setSoundEnabled((v) => !v);
                }}
                className="rounded-xl"
              >
                {soundEnabled ? <Volume2 className="size-4 text-emerald-600" /> : <VolumeX className="size-4 text-muted-foreground" />}
                <span>{soundEnabled ? 'Suara Aktif' : 'Suara Mati'}</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void toggleFullscreen()}
                className="rounded-xl"
                title="Mode Proyektor / Layar Penuh"
              >
                {isFullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
                <span className="hidden sm:inline">{isFullscreen ? 'Keluar Fullscreen' : 'Layar Penuh'}</span>
              </Button>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {/* Kolom Kiri: Pilih Level & Mode */}
            <div className="space-y-5 lg:col-span-2">
              <section className="space-y-3">
                <h2 className="flex items-center gap-2 text-base font-bold text-foreground sm:text-lg">
                  <span className="inline-flex size-7 items-center justify-center rounded-full bg-primary text-xs font-extrabold text-primary-foreground">
                    1
                  </span>
                  Pilih Materi Matematika Kelas 1
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {MATH_LEVELS.map((level) => {
                    const isSelected = selectedLevel === level.id;
                    return (
                      <button
                        key={level.id}
                        type="button"
                        onClick={() => {
                          if (soundEnabled) playClickSound();
                          setSelectedLevel(level.id);
                        }}
                        className={cn(
                          'group relative flex flex-col gap-2 rounded-2xl border-2 bg-gradient-to-br p-4 text-left transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          level.accentClass,
                          isSelected
                            ? 'ring-2 ring-primary ring-offset-2 ring-offset-background shadow-md scale-[1.01]'
                            : 'opacity-90 hover:opacity-100',
                          level.id === 'mixed_20' && 'sm:col-span-2'
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Badge
                            variant="secondary"
                            className="rounded-full bg-white/85 px-2.5 py-0.5 text-[11px] font-bold text-slate-800 dark:bg-slate-900/70 dark:text-slate-100"
                          >
                            {level.badge}
                          </Badge>
                          <span className="rounded-xl bg-white/85 px-2.5 py-1 font-mono text-sm font-black text-slate-800 tabular-nums shadow-xs dark:bg-slate-900/70 dark:text-slate-100">
                            {level.example}
                          </span>
                        </div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-base font-extrabold text-foreground">{level.title}</p>
                            <p className="text-xs font-medium text-muted-foreground">{level.subtitle}</p>
                          </div>
                          {isSelected && (
                            <span className="animate-math-pop inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xs">
                              <Check className="size-4 stroke-[3]" />
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="space-y-3">
                <h2 className="flex items-center gap-2 text-base font-bold text-foreground sm:text-lg">
                  <span className="inline-flex size-7 items-center justify-center rounded-full bg-primary text-xs font-extrabold text-primary-foreground">
                    2
                  </span>
                  Pilih Mode Main
                </h2>
                <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                  {GAME_MODES.map((mode) => {
                    const isSelected = selectedMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => {
                          if (soundEnabled) playClickSound();
                          setSelectedMode(mode.id);
                        }}
                        className={cn(
                          'flex flex-col items-center justify-center gap-1 rounded-2xl border-2 border-b-4 px-2 py-3 text-center font-bold transition-all duration-150 active:translate-y-0.5 active:border-b-2 sm:px-4',
                          isSelected
                            ? 'border-amber-400 border-b-amber-600 bg-amber-300 text-amber-950 shadow-sm dark:border-amber-500 dark:border-b-amber-700 dark:bg-amber-400 dark:text-amber-950'
                            : 'border-border bg-white/90 text-foreground hover:bg-amber-50/70 dark:bg-card dark:hover:bg-amber-950/30'
                        )}
                      >
                        <span className="text-xl sm:text-2xl" aria-hidden="true">
                          {mode.emoji}
                        </span>
                        <span className="text-xs sm:text-sm">{mode.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Pengaturan & Nama Pemain */}
              <section className="grid gap-3 rounded-2xl border border-border/80 bg-white/85 p-4 sm:grid-cols-2 dark:bg-card/85">
                <div className="space-y-1.5">
                  <label htmlFor="math-player-name" className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    Nama Siswa / Kelompok (Opsional)
                  </label>
                  <Input
                    id="math-player-name"
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="Misal: Aisyah atau Kelompok 1"
                    maxLength={28}
                    className="rounded-xl bg-background"
                  />
                </div>
                <div className="flex flex-col justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (soundEnabled) playClickSound();
                      setShowVisualAid((v) => !v);
                    }}
                    className={cn(
                      'flex h-10 items-center justify-between rounded-xl border-2 px-3 text-sm font-bold transition-colors',
                      showVisualAid
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-200'
                        : 'border-border bg-muted/40 text-muted-foreground'
                    )}
                  >
                    <span className="flex items-center gap-2">
                      {showVisualAid ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                      Bantuan Gambar Hitung
                    </span>
                    <span className="rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-extrabold dark:bg-slate-900/60">
                      {showVisualAid ? 'AKTIF' : 'MATI'}
                    </span>
                  </button>
                </div>
              </section>

              {/* Tombol Mulai Besar 3D */}
              <button
                type="button"
                onClick={startGame}
                className="flex w-full items-center justify-center gap-3 rounded-2xl border-2 border-emerald-400 border-b-[6px] border-b-emerald-700 bg-gradient-to-b from-emerald-400 to-emerald-500 px-6 py-4 text-xl font-black tracking-wide text-white shadow-lg transition-all duration-150 hover:brightness-105 active:translate-y-1 active:border-b-2 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 sm:text-2xl"
              >
                <Play className="size-7 fill-white" />
                MULAI BERMAIN!
              </button>
              <p className="text-center text-xs text-muted-foreground">
                Tip guru: gunakan tombol <strong>Layar Penuh</strong> untuk proyektor dan angka keyboard <strong>1–4</strong> untuk menjawab cepat. (Aktif sebagai: {teacherName})
              </p>
            </div>

            {/* Kolom Kanan: Papan Skor Lokal Kelas */}
            <Card className="h-fit rounded-2xl border-2 border-amber-200/80 bg-white/90 shadow-xs dark:border-amber-800/50 dark:bg-card/90">
              <CardContent className="space-y-4 p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-900/40 dark:text-amber-300">
                      <Trophy className="size-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-foreground">Papan Skor Kelas</h3>
                      <p className="text-[11px] text-muted-foreground">Top 5 tersimpan di perangkat ini</p>
                    </div>
                  </div>
                  {leaderboard.length > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={handleResetScores}
                      title="Reset Papan Skor"
                      aria-label="Reset Papan Skor"
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </div>

                {leaderboard.length === 0 ? (
                  <div className="rounded-xl border-2 border-dashed border-amber-200/80 bg-amber-50/50 p-5 text-center dark:border-amber-800/40 dark:bg-amber-950/20">
                    <Star className="mx-auto mb-2 size-8 text-amber-400" />
                    <p className="text-sm font-bold text-foreground">Belum ada rekor skor</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Mainkan game bersama siswa untuk mengisi papan juara!
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-2.5">
                    {leaderboard.map((entry, idx) => {
                      const lvl = getLevelConfig(entry.levelId);
                      return (
                        <li
                          key={entry.id}
                          className={cn(
                            'flex items-center gap-3 rounded-xl border p-2.5 transition-colors',
                            idx === 0
                              ? 'border-amber-300 bg-amber-50/90 dark:border-amber-700 dark:bg-amber-950/40'
                              : 'border-border/70 bg-muted/30'
                          )}
                        >
                          <span className="w-7 text-center text-lg font-black">{medalForRank(idx)}</span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-extrabold text-foreground">
                              {entry.playerName}
                            </p>
                            <p className="truncate text-[11px] text-muted-foreground">
                              {lvl.title} · {entry.correctCount}/{entry.totalAnswered} benar
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-base font-black text-primary tabular-nums">{entry.score}</p>
                            <div className="flex justify-end gap-0.5">
                              {Array.from({ length: entry.stars }).map((_, s) => (
                                <Star key={s} className="size-3 fill-amber-400 text-amber-500" />
                              ))}
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* ==================== PHASE 2: PLAYING ==================== */}
      {phase === 'playing' && currentQuestion && (
        <div className="relative z-10 mx-auto w-full max-w-4xl space-y-5">
          {/* Top HUD Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-200/80 bg-white/90 p-3 shadow-xs backdrop-blur-xs sm:p-4 dark:border-sky-800/50 dark:bg-card/90">
            {/* Timer / Progress */}
            <div className="flex min-w-[140px] flex-1 items-center gap-3">
              {activeMode.durationSeconds !== null ? (
                <div
                  className={cn(
                    'flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-black tabular-nums transition-colors',
                    timeLeft <= 10
                      ? 'animate-pulse bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-200'
                      : timeLeft <= 20
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-200'
                        : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200'
                  )}
                >
                  <Clock className="size-4 sm:size-5" />
                  <span className="text-base sm:text-lg">{timeLeft} dtk</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 rounded-xl bg-sky-100 px-3 py-1.5 font-black text-sky-800 tabular-nums dark:bg-sky-950/70 dark:text-sky-200">
                  <Star className="size-4 fill-amber-400 text-amber-500 sm:size-5" />
                  <span className="text-sm sm:text-base">
                    Soal {Math.min(records.length + 1, activeMode.targetQuestions ?? 10)} / {activeMode.targetQuestions}
                  </span>
                </div>
              )}

              {/* Smooth Progress Bar */}
              <div className="hidden h-3.5 flex-1 overflow-hidden rounded-full bg-muted sm:block">
                <div
                  className={cn(
                    'h-full rounded-full transition-all duration-500 ease-out',
                    activeMode.durationSeconds !== null && timeLeft <= 10
                      ? 'bg-rose-500'
                      : activeMode.durationSeconds !== null && timeLeft <= 20
                        ? 'bg-amber-400'
                        : 'bg-gradient-to-r from-emerald-400 to-sky-500'
                  )}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {/* Skor & Streak */}
            <div className="relative flex items-center gap-2">
              {streak >= 2 && (
                <div
                  key={`streak-${streak}`}
                  className="animate-math-pop flex items-center gap-1 rounded-xl bg-orange-100 px-2.5 py-1.5 text-xs font-black text-orange-700 sm:text-sm dark:bg-orange-950/70 dark:text-orange-200"
                >
                  <Flame className="size-4 fill-orange-500 text-orange-600" />
                  {streak}x
                </div>
              )}
              <div className="relative flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-1.5 text-primary-foreground shadow-xs">
                <Trophy className="size-4 text-amber-300" />
                <span className="text-base font-black tabular-nums sm:text-lg">{score}</span>
                {floatingPoints && (
                  <span
                    key={floatingPoints.id}
                    className="animate-math-score-fly pointer-events-none absolute -top-5 right-0 rounded-full bg-emerald-500 px-2 py-0.5 text-xs font-black text-white shadow-sm"
                  >
                    +{floatingPoints.value}
                  </span>
                )}
              </div>
            </div>

            {/* Kontrol Cepat */}
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setShowVisualAid((v) => !v)}
                title={showVisualAid ? 'Sembunyikan Bantuan Gambar' : 'Tampilkan Bantuan Gambar'}
                aria-label="Toggle Bantuan Gambar"
                className="rounded-xl"
              >
                {showVisualAid ? <Eye className="size-4 text-sky-600" /> : <EyeOff className="size-4 text-muted-foreground" />}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setSoundEnabled((v) => !v)}
                title={soundEnabled ? 'Matikan Suara' : 'Nyalakan Suara'}
                aria-label="Toggle Suara"
                className="rounded-xl"
              >
                {soundEnabled ? <Volume2 className="size-4 text-emerald-600" /> : <VolumeX className="size-4 text-muted-foreground" />}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => void toggleFullscreen()}
                title="Layar Penuh"
                aria-label="Layar Penuh"
                className="rounded-xl"
              >
                {isFullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={returnToLobby}
                className="ml-1 rounded-xl text-xs font-bold"
              >
                <Settings2 className="size-3.5" />
                <span className="hidden sm:inline">Keluar</span>
              </Button>
            </div>
          </div>

          {/* Strip Maskot Bereaksi */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <MascotCompanion mood={mascotMood} message={mascotMessage} compact />
            <Badge
              variant="outline"
              className="rounded-full border-primary/30 bg-white/75 px-3 py-1 text-xs font-bold text-primary dark:bg-card/80"
            >
              {activeLevel.title}
            </Badge>
          </div>

          {/* Kartu Soal Utama */}
          <div
            key={currentQuestion.id}
            className="animate-math-pop space-y-5 rounded-3xl border-2 border-sky-200 bg-white/95 p-5 shadow-md sm:p-8 dark:border-sky-800/60 dark:bg-card/95"
          >
            {/* Persamaan Matematika Raksasa */}
            <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-5">
              <span className="text-5xl font-black tracking-tight text-slate-800 tabular-nums sm:text-7xl dark:text-slate-100">
                {currentQuestion.a}
              </span>
              <span
                className={cn(
                  'inline-flex size-12 items-center justify-center rounded-2xl text-4xl font-black text-white shadow-sm sm:size-16 sm:text-5xl',
                  currentQuestion.operator === '+' ? 'bg-emerald-500' : 'bg-amber-500'
                )}
              >
                {currentQuestion.operator === '+' ? '+' : '−'}
              </span>
              <span className="text-5xl font-black tracking-tight text-slate-800 tabular-nums sm:text-7xl dark:text-slate-100">
                {currentQuestion.b}
              </span>
              <span className="text-4xl font-black text-muted-foreground sm:text-6xl">=</span>
              <span
                className={cn(
                  'inline-flex min-w-[4.25rem] items-center justify-center rounded-2xl border-4 border-dashed px-4 py-1 text-5xl font-black tabular-nums transition-all duration-200 sm:min-w-[5.5rem] sm:text-7xl',
                  selectedChoice === null
                    ? 'border-sky-300 bg-sky-50 text-sky-500 dark:border-sky-700 dark:bg-sky-950/50 dark:text-sky-300'
                    : selectedChoice === currentQuestion.answer
                      ? 'animate-math-pop border-emerald-500 bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-200'
                      : 'animate-math-shake border-rose-400 bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-200'
                )}
              >
                {selectedChoice === null ? '?' : selectedChoice}
              </span>
            </div>

            {/* Alat Bantu Visual Hitung (opsional) */}
            {showVisualAid && (
              <VisualCounter
                a={currentQuestion.a}
                b={currentQuestion.b}
                operator={currentQuestion.operator}
                theme={currentQuestion.theme}
              />
            )}

            {/* 4 Tombol Pilihan Ganda 3D Besar */}
            <div className="grid grid-cols-2 gap-3 pt-1 sm:gap-4">
              {currentQuestion.choices.map((choice, idx) => {
                const isSelected = selectedChoice === choice;
                const isCorrectChoice = choice === currentQuestion.answer;
                const revealMode = selectedChoice !== null;

                let stateClass: string = CHOICE_STYLES[idx];
                if (revealMode) {
                  if (isCorrectChoice) {
                    stateClass =
                      'animate-math-pop border-emerald-500 border-b-emerald-700 bg-emerald-500 text-white shadow-lg ring-4 ring-emerald-200 dark:ring-emerald-900';
                  } else if (isSelected && !isCorrectChoice) {
                    stateClass =
                      'animate-math-shake border-rose-400 border-b-rose-700 bg-rose-500 text-white shadow-md';
                  } else {
                    stateClass = 'border-border bg-muted/50 text-muted-foreground opacity-50';
                  }
                }

                return (
                  <button
                    key={`${currentQuestion.id}-${choice}`}
                    type="button"
                    disabled={revealMode}
                    onClick={() => handleSelectAnswer(choice)}
                    className={cn(
                      'relative flex h-20 items-center justify-center rounded-2xl border-2 border-b-[6px] px-4 transition-all duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring sm:h-24',
                      !revealMode && 'hover:-translate-y-0.5 hover:shadow-md active:translate-y-1 active:border-b-2',
                      stateClass
                    )}
                  >
                    {/* Keycap Shortcut 1–4 */}
                    <span
                      className={cn(
                        'absolute top-2 left-2.5 inline-flex size-6 items-center justify-center rounded-lg text-[11px] font-black',
                        revealMode
                          ? 'bg-black/15 text-current'
                          : 'bg-white/75 text-slate-600 dark:bg-black/25 dark:text-slate-200'
                      )}
                    >
                      {idx + 1}
                    </span>

                    <span className="text-4xl font-black tabular-nums sm:text-5xl">{choice}</span>

                    {revealMode && isCorrectChoice && (
                      <Check className="absolute right-3 size-7 stroke-[3] sm:size-8" />
                    )}
                    {revealMode && isSelected && !isCorrectChoice && (
                      <X className="absolute right-3 size-7 stroke-[3] sm:size-8" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== PHASE 3: RESULT ==================== */}
      {phase === 'result' && resultSummary && (
        <div className="animate-math-pop relative z-10 mx-auto w-full max-w-4xl space-y-6">
          {/* Confetti Shower (murni CSS) */}
          {resultSummary.correctCount > 0 && (
            <div className="pointer-events-none absolute inset-x-0 top-0 h-56 overflow-hidden" aria-hidden="true">
              {CONFETTI_PIECES.map((piece, idx) => (
                <span
                  key={idx}
                  className={cn('animate-math-confetti absolute top-0', piece.color, piece.shape)}
                  style={{ left: piece.left, animationDelay: piece.delay }}
                />
              ))}
            </div>
          )}

          {/* Kartu Perayaan Utama */}
          <div className="relative overflow-hidden rounded-3xl border-2 border-amber-300 bg-white/95 p-6 text-center shadow-lg sm:p-8 dark:border-amber-700/70 dark:bg-card/95">
            {/* Bintang 1–3 Animasi Bertahap */}
            <div className="mb-4 flex items-center justify-center gap-3 sm:gap-5">
              {[1, 2, 3].map((starNumber) => {
                const earned = starNumber <= resultSummary.stars;
                return (
                  <div
                    key={starNumber}
                    className={cn(
                      'animate-math-star-pop',
                      starNumber === 2 && '-translate-y-2'
                    )}
                    style={{ animationDelay: `${(starNumber - 1) * 180}ms` }}
                  >
                    <Star
                      className={cn(
                        starNumber === 2 ? 'size-16 sm:size-20' : 'size-12 sm:size-16',
                        earned
                          ? 'fill-amber-400 text-amber-500 drop-shadow-sm'
                          : 'fill-muted text-muted-foreground/30'
                      )}
                    />
                  </div>
                );
              })}
            </div>

            <div className="mx-auto mb-5 flex max-w-xl justify-center">
              <MascotCompanion mood="celebrate" message={resultSummary.headline} />
            </div>

            <p className="mx-auto max-w-xl text-sm font-medium text-muted-foreground sm:text-base">
              {resultSummary.encouragement}
            </p>
            {playerName.trim() && (
              <Badge variant="secondary" className="mt-3 rounded-full px-3 py-1 text-xs font-bold">
                Pemain: {playerName.trim()}
              </Badge>
            )}

            {/* 4 Statistik Ringkas */}
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-primary/20 bg-primary/5 p-3">
                <p className="text-[11px] font-bold uppercase text-muted-foreground">Total Skor</p>
                <p className="mt-1 text-3xl font-black text-primary tabular-nums">{resultSummary.score}</p>
              </div>
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3 dark:border-emerald-800/50 dark:bg-emerald-950/30">
                <p className="text-[11px] font-bold uppercase text-emerald-700 dark:text-emerald-300">Benar / Salah</p>
                <p className="mt-1 text-2xl font-black text-emerald-700 tabular-nums sm:text-3xl dark:text-emerald-200">
                  {resultSummary.correctCount} / {resultSummary.wrongCount}
                </p>
              </div>
              <div className="rounded-2xl border border-sky-200 bg-sky-50/80 p-3 dark:border-sky-800/50 dark:bg-sky-950/30">
                <p className="text-[11px] font-bold uppercase text-sky-700 dark:text-sky-300">Akurasi</p>
                <p className="mt-1 text-3xl font-black text-sky-700 tabular-nums dark:text-sky-200">
                  {resultSummary.accuracy}%
                </p>
              </div>
              <div className="rounded-2xl border border-orange-200 bg-orange-50/80 p-3 dark:border-orange-800/50 dark:bg-orange-950/30">
                <p className="text-[11px] font-bold uppercase text-orange-700 dark:text-orange-300">Beruntun Terbaik</p>
                <p className="mt-1 flex items-center justify-center gap-1 text-3xl font-black text-orange-600 tabular-nums dark:text-orange-300">
                  <Flame className="size-6 fill-orange-500 text-orange-600" />
                  {resultSummary.maxStreak}
                </p>
              </div>
            </div>

            {/* Tombol Aksi Utama */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={startGame}
                className="inline-flex items-center gap-2 rounded-2xl border-2 border-emerald-400 border-b-4 border-b-emerald-700 bg-emerald-500 px-6 py-3 text-base font-black text-white shadow-md transition-all hover:brightness-105 active:translate-y-0.5 active:border-b-2"
              >
                <RotateCcw className="size-5" />
                Main Lagi
              </button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={returnToLobby}
                className="rounded-2xl border-2 px-6 font-bold"
              >
                <Settings2 className="size-4" />
                Ganti Level / Pengaturan
              </Button>
            </div>
          </div>

          {/* Review Pembahasan Soal */}
          {records.length > 0 && (
            <Card className="rounded-2xl border-2 border-border/80 bg-white/95 dark:bg-card/95">
              <CardContent className="space-y-4 p-4 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-extrabold text-foreground">Pembahasan Soal</h3>
                    <p className="text-xs text-muted-foreground">
                      Tinjau kembali jawaban untuk dibahas bersama siswa di kelas.
                    </p>
                  </div>
                  <Badge variant="outline" className="rounded-full font-bold">
                    {records.length} soal
                  </Badge>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {records.map((rec, idx) => (
                    <div
                      key={`${rec.question.id}-${idx}`}
                      className={cn(
                        'flex items-center justify-between gap-2 rounded-xl border p-3',
                        rec.isCorrect
                          ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-800/60 dark:bg-emerald-950/30'
                          : 'border-rose-200 bg-rose-50/70 dark:border-rose-800/60 dark:bg-rose-950/30'
                      )}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-black text-foreground tabular-nums">
                          {rec.question.a} {rec.question.operator === '+' ? '+' : '−'} {rec.question.b} ={' '}
                          <span className={rec.isCorrect ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-600 line-through dark:text-rose-300'}>
                            {rec.selectedAnswer}
                          </span>
                        </p>
                        {!rec.isCorrect && (
                          <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                            Jawaban benar: {rec.question.answer}
                          </p>
                        )}
                      </div>
                      <span
                        className={cn(
                          'inline-flex size-7 shrink-0 items-center justify-center rounded-full text-white',
                          rec.isCorrect ? 'bg-emerald-500' : 'bg-rose-500'
                        )}
                      >
                        {rec.isCorrect ? <Check className="size-4 stroke-[3]" /> : <X className="size-4 stroke-[3]" />}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
