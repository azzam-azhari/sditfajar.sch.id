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
  Swords,
  Trash2,
  Trophy,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useGameFullscreen } from '@/hooks/use-game-fullscreen';
import {
  GAME_MODES,
  MATH_LEVELS,
  calculatePointsForCorrect,
  calculateResultSummary,
  generateQuestion,
  getLevelConfig,
  getModeConfig,
  type AnswerRecord,
  type DuelResult,
  type GameModeId,
  type GameResultSummary,
  type MathLevelId,
  type MathQuestion,
  type PlayerMode,
} from '@/lib/games/math-grade1';
import {
  playClickSound,
  playCorrectSound,
  playFinishSound,
  playTickSound,
  playWrongSound,
} from '@/lib/games/sound';
import { MascotCompanion, type MascotMood } from './mascot-companion';
import { MultiplayerArena } from './multiplayer-arena';
import { MultiplayerResult } from './multiplayer-result';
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
  isDuel?: boolean;
}

const SCORE_STORAGE_KEY = 'sdit-fajar-math-g1-scores-v1';
const EMPTY_SCORES: LocalScoreEntry[] = [];
const scoreListeners = new Set<() => void>();
let cachedScoresRaw: string | null | undefined = undefined;
let cachedScoresSnapshot: LocalScoreEntry[] = EMPTY_SCORES;

const CHOICE_STYLES = [
  'game-btn-3d-sky border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-100/90 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-100 dark:hover:bg-sky-900/70',
  'game-btn-3d-amber border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100/90 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-100 dark:hover:bg-amber-900/70',
  'game-btn-3d-violet border-violet-300 bg-violet-50 text-violet-900 hover:bg-violet-100/90 dark:border-violet-700 dark:bg-violet-950/60 dark:text-violet-100 dark:hover:bg-violet-900/70',
  'game-btn-3d-teal border-teal-300 bg-teal-50 text-teal-900 hover:bg-teal-100/90 dark:border-teal-700 dark:bg-teal-950/60 dark:text-teal-100 dark:hover:bg-teal-900/70',
] as const;

const LEVEL_LIST_STYLES: Record<
  MathLevelId,
  { bar: string; activeRow: string; check: string; badge: string }
> = {
  add_10: {
    bar: 'bg-emerald-500',
    activeRow:
      'border-emerald-500/70 bg-emerald-500/10 dark:border-emerald-400/60 dark:bg-emerald-500/15',
    check: 'border-emerald-500 bg-emerald-500 text-white',
    badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  },
  add_20: {
    bar: 'bg-sky-500',
    activeRow:
      'border-sky-500/70 bg-sky-500/10 dark:border-sky-400/60 dark:bg-sky-500/15',
    check: 'border-sky-500 bg-sky-500 text-white',
    badge: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  },
  sub_10: {
    bar: 'bg-amber-500',
    activeRow:
      'border-amber-500/70 bg-amber-500/10 dark:border-amber-400/60 dark:bg-amber-500/15',
    check: 'border-amber-500 bg-amber-500 text-white',
    badge: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
  },
  sub_20: {
    bar: 'bg-rose-500',
    activeRow:
      'border-rose-500/70 bg-rose-500/10 dark:border-rose-400/60 dark:bg-rose-500/15',
    check: 'border-rose-500 bg-rose-500 text-white',
    badge: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  },
  mixed_20: {
    bar: 'bg-violet-500',
    activeRow:
      'border-violet-500/70 bg-violet-500/10 dark:border-violet-400/60 dark:bg-violet-500/15',
    check: 'border-violet-500 bg-violet-500 text-white',
    badge: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  },
};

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
  const [playerMode, setPlayerMode] = React.useState<PlayerMode>('solo');
  const [selectedLevel, setSelectedLevel] = React.useState<MathLevelId>('add_10');
  const [selectedMode, setSelectedMode] = React.useState<GameModeId>('timed_60');
  const [showVisualAid, setShowVisualAid] = React.useState(true);
  const [soundEnabled, setSoundEnabled] = React.useState(true);
  const [playerName, setPlayerName] = React.useState('');
  const [player2Name, setPlayer2Name] = React.useState('');
  const { isFullscreen, toggleFullscreen } = useGameFullscreen(containerRef);

  const [duelSessionKey, setDuelSessionKey] = React.useState(0);
  const [duelResult, setDuelResult] = React.useState<DuelResult | null>(null);
  const [duelP1Records, setDuelP1Records] = React.useState<AnswerRecord[]>([]);
  const [duelP2Records, setDuelP2Records] = React.useState<AnswerRecord[]>([]);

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
      containerRef.current?.scrollTo({ top: 0, left: 0 });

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

  // Timer untuk mode Hitung Cepat 60 Detik (khusus Solo)
  React.useEffect(() => {
    if (phase !== 'playing' || playerMode !== 'solo' || activeMode.durationSeconds === null) return;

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
  }, [phase, playerMode, activeMode.durationSeconds, soundEnabled, finishGame]);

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
    recordsRef.current = [];
    maxStreakRef.current = 0;
    sequenceRef.current = 1;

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
  }, [activeMode.durationSeconds, clearFeedbackTimeout, playerMode, selectedLevel, showVisualAid, soundEnabled]);

  const handleDuelFinish = React.useCallback(
    (result: DuelResult, p1Records: AnswerRecord[], p2Records: AnswerRecord[]) => {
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
              : Math.max(result.p1.stars, result.p2.stars) as 1 | 2 | 3;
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

      if (best.totalAnswered > 0) {
        const entry: LocalScoreEntry = {
          id: `duel-${Date.now()}-${best.score}`,
          playerName: best.name.slice(0, 28),
          levelId: selectedLevel,
          modeId: selectedMode,
          score: best.score,
          correctCount: best.correctCount,
          totalAnswered: best.totalAnswered,
          stars: best.stars,
          playedAt: new Date().toLocaleDateString('id-ID', {
            day: '2-digit',
            month: 'short',
          }),
          isDuel: true,
        };
        const next = [...safeReadScoresSnapshot(), entry]
          .sort((a, b) => b.score - a.score || b.correctCount - a.correctCount)
          .slice(0, 5);
        safeWriteScores(next);
      }
    },
    [selectedLevel, selectedMode, soundEnabled]
  );

  const returnToLobby = React.useCallback(() => {
    clearFeedbackTimeout();
    gameEndedRef.current = true;
    lockedRef.current = false;
    if (soundEnabled) playClickSound();
    setPhase('lobby');
    setSelectedChoice(null);
    setMascotMood('idle');
    setMascotMessage('Halo! Pilih materi lalu klik Mulai Bermain ya!');
    containerRef.current?.scrollTo({ top: 0, left: 0 });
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

  // Shortcut keyboard 1–4 saat bermain Solo
  React.useEffect(() => {
    if (phase !== 'playing' || playerMode !== 'solo' || !currentQuestion) return;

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
  }, [phase, playerMode, currentQuestion, handleSelectAnswer]);

  const handleResetScores = () => {
    if (soundEnabled) playClickSound();
    safeWriteScores([]);
  };

  const selectPlayerMode = (nextMode: PlayerMode) => {
    if (soundEnabled) playClickSound();
    setPlayerMode(nextMode);
    if (nextMode === 'multiplayer') {
      setShowVisualAid(false);
      setMascotMessage('Seru! Masukkan nama 2 pemain lalu mulai lomba berhitung!');
    } else {
      setShowVisualAid(true);
      setMascotMessage('Halo! Pilih materi lalu klik Mulai Bermain ya!');
    }
  };

  const modeLabelFor = (modeId: GameModeId, defaultLabel: string) => {
    if (playerMode !== 'multiplayer') return defaultLabel;
    if (modeId === 'timed_60') return 'Lomba 60 Detik';
    if (modeId === 'practice_10') return 'Balap 10 Benar';
    return 'Balap 15 Benar';
  };

  const resolvedP1Name = playerName.trim() || 'Pemain 1';
  const resolvedP2Name = player2Name.trim() || 'Pemain 2';

  const activeDuelModeLabel = modeLabelFor(activeMode.id, activeMode.shortLabel);

  const renderVisualAidToggle = (label: string) => (
    <button
      type="button"
      role="switch"
      aria-checked={showVisualAid}
      onClick={() => {
        if (soundEnabled) playClickSound();
        setShowVisualAid((v) => !v);
      }}
      className={cn(
        'flex h-10 w-full items-center justify-between gap-2 rounded-xl border px-2.5 text-left text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-3 sm:px-3 sm:text-sm',
        showVisualAid
          ? 'border-emerald-500/40 bg-emerald-500/10 text-foreground dark:border-emerald-400/35 dark:bg-emerald-500/10'
          : 'border-border bg-muted/35 text-muted-foreground hover:bg-muted/55'
      )}
    >
      <span className="flex min-w-0 items-center gap-1.5 sm:gap-2">
        {showVisualAid ? (
          <Eye className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        ) : (
          <EyeOff className="size-4 shrink-0 text-muted-foreground" />
        )}
        <span className="leading-tight">{label}</span>
      </span>
      <span className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <span
          className={cn(
            'text-[11px] font-extrabold uppercase tracking-wide',
            showVisualAid ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'
          )}
        >
          {showVisualAid ? 'ON' : 'OFF'}
        </span>
        <span
          aria-hidden="true"
          className={cn(
            'inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200',
            showVisualAid ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
          )}
        >
          <span
            className={cn(
              'block size-5 rounded-full bg-white shadow-sm transition-transform duration-200',
              showVisualAid ? 'translate-x-5' : 'translate-x-0'
            )}
          />
        </span>
      </span>
    </button>
  );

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
        'bg-gradient-to-br from-sky-50 via-white to-amber-50/80 transition-colors dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950/60',
        isFullscreen
          ? 'fixed inset-0 z-50 h-[100dvh] w-full select-none touch-manipulation overflow-x-hidden overflow-y-auto overscroll-contain rounded-none border-0 pt-[max(0.625rem,env(safe-area-inset-top))] pr-[max(0.625rem,env(safe-area-inset-right))] pb-[max(0.875rem,env(safe-area-inset-bottom))] pl-[max(0.625rem,env(safe-area-inset-left))] sm:p-5 lg:px-7 lg:py-5 xl:px-10 xl:py-6'
          : 'relative w-full min-w-0 overflow-hidden rounded-2xl border-2 border-sky-200/80 p-2.5 shadow-sm sm:rounded-3xl sm:p-4 lg:p-5 dark:border-sky-900/60'
      )}
    >
      {/* Dekorasi latar belakang ringan & ceria */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" hidden={!isFullscreen} aria-hidden="true">
        <div className="absolute -top-8 -right-8 size-44 rounded-full bg-amber-200/30 blur-2xl dark:bg-amber-500/10" />
        <div className="absolute -bottom-8 -left-8 size-48 rounded-full bg-sky-200/30 blur-2xl dark:bg-sky-500/10" />
      </div>
      {!isFullscreen && (
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
          aria-hidden="true"
        >
          <div className="absolute -top-8 -right-8 size-40 rounded-full bg-amber-200/35 blur-2xl dark:bg-amber-500/10" />
          <div className="absolute -bottom-8 -left-8 size-44 rounded-full bg-sky-200/35 blur-2xl dark:bg-sky-500/10" />
          <div className="absolute top-4 right-16 hidden text-amber-400/50 sm:block animate-math-float">
            <Sparkles className="size-6" />
          </div>
        </div>
      )}

      <div className={cn('relative z-10 flex w-full min-w-0 flex-col', isFullscreen && 'min-h-full')}>
        {/* ==================== PHASE 1: LOBBY ==================== */}
        {phase === 'lobby' && (
          <div
            className={cn(
              'animate-math-pop w-full min-w-0 space-y-4 sm:space-y-5',
              isFullscreen && 'mx-auto my-auto max-w-[1800px]'
            )}
          >
            {/* Header Maskot & Mode Proyektor */}
            <div className="flex flex-col gap-3 rounded-2xl border border-sky-200/80 bg-white/80 p-3 shadow-xs backdrop-blur-xs sm:flex-row sm:items-center sm:justify-between sm:p-4 dark:border-sky-800/50 dark:bg-card/80">
              <MascotCompanion mood={mascotMood} message={mascotMessage} />
              <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0 sm:items-center">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (!soundEnabled) playClickSound();
                    setSoundEnabled((v) => !v);
                  }}
                  className={cn('rounded-xl', isFullscreen && 'xl:h-10 xl:px-4')}
                >
                  {soundEnabled ? <Volume2 className="size-4 text-emerald-600" /> : <VolumeX className="size-4 text-muted-foreground" />}
                  <span>{soundEnabled ? 'Suara Aktif' : 'Suara Mati'}</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void toggleFullscreen()}
                  className={cn('rounded-xl', isFullscreen && 'xl:h-10 xl:px-4')}
                  title="Mode Proyektor / Layar Penuh"
                >
                  {isFullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
                  <span>{isFullscreen ? 'Keluar' : 'Layar Penuh'}</span>
                </Button>
              </div>
            </div>

            <div
              className={cn(
                'grid grid-cols-1 gap-4 lg:gap-5',
                isFullscreen
                  ? 'lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_420px] xl:gap-6 2xl:grid-cols-[minmax(0,1fr)_460px]'
                  : 'lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_360px]'
              )}
            >
              {/* Kolom Kiri: Pilih Mode Pemain, Level & Mode */}
              <div className="min-w-0 space-y-4 sm:space-y-5">
                {/* Selector Jumlah Pemain: Solo vs 2 Pemain */}
                <section className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2 pb-1 sm:gap-3">
                    <button
                      type="button"
                      onClick={() => selectPlayerMode('solo')}
                      className={cn(
                        'game-btn-3d game-btn-3d-sm flex min-w-0 items-center gap-2 rounded-2xl border-2 px-2.5 py-2.5 text-left sm:gap-2.5 sm:px-4 sm:py-3',
                        playerMode === 'solo'
                          ? 'game-btn-3d-primary border-primary bg-primary/10 text-primary'
                          : 'game-btn-3d-neutral border-border bg-white/90 text-foreground hover:bg-muted/40 dark:bg-card'
                      )}
                    >
                      <span
                        className={cn(
                          'inline-flex size-9 shrink-0 items-center justify-center rounded-xl',
                          playerMode === 'solo' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                        )}
                      >
                        <User className="size-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-black sm:text-base">1 Pemain</p>
                        <p className="truncate text-[11px] font-medium text-muted-foreground">Latihan Solo</p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => selectPlayerMode('multiplayer')}
                      className={cn(
                        'game-btn-3d game-btn-3d-sm flex min-w-0 items-center gap-2 rounded-2xl border-2 px-2.5 py-2.5 text-left sm:gap-2.5 sm:px-4 sm:py-3',
                        playerMode === 'multiplayer'
                          ? 'game-btn-3d-orange border-orange-400 bg-gradient-to-r from-sky-50 to-orange-50 text-foreground dark:border-orange-600 dark:from-sky-950/50 dark:to-orange-950/50'
                          : 'game-btn-3d-neutral border-border bg-white/90 text-foreground hover:bg-muted/40 dark:bg-card'
                      )}
                    >
                      <span
                        className={cn(
                          'inline-flex size-9 shrink-0 items-center justify-center rounded-xl',
                          playerMode === 'multiplayer'
                            ? 'bg-gradient-to-br from-sky-500 to-orange-500 text-white'
                            : 'bg-muted text-muted-foreground'
                        )}
                      >
                        <Swords className="size-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-black sm:text-base">2 Pemain</p>
                        <p className="truncate text-[11px] font-medium text-muted-foreground">Lomba Duel!</p>
                      </div>
                    </button>
                  </div>
                </section>

                <section className="space-y-2.5 sm:space-y-3">
                  <h2 className="flex items-center gap-2 text-base font-bold text-foreground sm:text-lg">
                    <span className="inline-flex size-7 items-center justify-center rounded-full bg-primary text-xs font-extrabold text-primary-foreground">
                      1
                    </span>
                    Pilih Materi Matematika Kelas 1
                  </h2>
                  <div
                    role="radiogroup"
                    aria-label="Pilih Materi Matematika Kelas 1"
                    className={cn(
                      'flex flex-col gap-2',
                      isFullscreen && 'xl:grid xl:grid-cols-2 xl:gap-3'
                    )}
                  >
                    {MATH_LEVELS.map((level, idx) => {
                      const isSelected = selectedLevel === level.id;
                      const style = LEVEL_LIST_STYLES[level.id];
                      const isOddLast =
                        idx === MATH_LEVELS.length - 1 && MATH_LEVELS.length % 2 === 1;
                      return (
                        <button
                          key={level.id}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() => {
                            if (soundEnabled) playClickSound();
                            setSelectedLevel(level.id);
                          }}
                          className={cn(
                            'group relative flex w-full min-w-0 items-center gap-2 overflow-hidden rounded-xl border px-2.5 py-2.5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-3.5 sm:px-4 sm:py-3',
                            isFullscreen && isOddLast && 'xl:col-span-2',
                            isSelected
                              ? cn(style.activeRow, 'shadow-xs')
                              : 'border-border/80 bg-white/80 hover:border-border hover:bg-muted/40 dark:bg-slate-900/50 dark:hover:bg-slate-800/70'
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className={cn(
                              'absolute inset-y-2 left-1 w-1 rounded-full transition-all duration-200',
                              isSelected
                                ? cn(style.bar, 'scale-y-100 opacity-100')
                                : 'scale-y-50 bg-transparent opacity-0'
                            )}
                          />
                          <span
                            aria-hidden="true"
                            className={cn(
                              'ml-1 inline-flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-150',
                              isSelected
                                ? cn(style.check, 'animate-math-pop')
                                : 'border-muted-foreground/35 bg-transparent group-hover:border-muted-foreground/60'
                            )}
                          >
                            {isSelected && <Check className="size-3.5 stroke-[3]" />}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                              <span className="text-sm font-extrabold text-foreground sm:text-base">
                                {level.title}
                              </span>
                              <span
                                className={cn(
                                  'rounded-full px-2 py-0.5 text-[10px] font-bold sm:text-[11px]',
                                  style.badge
                                )}
                              >
                                {level.badge}
                              </span>
                            </div>
                            <p className="text-[11px] leading-snug text-muted-foreground sm:text-xs">
                              {level.subtitle}
                            </p>
                          </div>
                          <span
                            className={cn(
                              'shrink-0 rounded-lg border px-1.5 py-0.5 font-mono text-[11px] font-black tabular-nums sm:px-2.5 sm:py-1 sm:text-sm',
                              isSelected
                                ? 'border-foreground/15 bg-background/90 text-foreground shadow-2xs'
                                : 'border-border/60 bg-muted/50 text-muted-foreground'
                            )}
                          >
                            {level.example}
                          </span>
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
                <div className="grid grid-cols-3 gap-2 pb-1 sm:gap-3">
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
                          'game-btn-3d game-btn-3d-sm flex min-w-0 flex-col items-center justify-center gap-1 rounded-2xl border-2 px-1.5 py-2.5 text-center font-bold sm:px-4 sm:py-3',
                          isSelected
                            ? 'game-btn-3d-amber-solid border-amber-400 bg-amber-300 text-amber-950 dark:border-amber-500 dark:bg-amber-400 dark:text-amber-950'
                            : 'game-btn-3d-neutral border-border bg-white/90 text-foreground hover:bg-amber-50/70 dark:bg-card dark:hover:bg-amber-950/30'
                        )}
                      >
                        <span className="text-xl sm:text-2xl" aria-hidden="true">
                          {playerMode === 'multiplayer' && mode.id === 'practice_10'
                            ? '🏁'
                            : playerMode === 'multiplayer' && mode.id === 'practice_15'
                              ? '🏆'
                              : mode.emoji}
                        </span>
                        <span className="max-w-full text-[11px] leading-tight sm:text-sm">
                          {modeLabelFor(mode.id, mode.shortLabel)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Pengaturan & Nama Pemain */}
              <section className="space-y-3 rounded-2xl border border-border/80 bg-white/85 p-3 sm:p-4 dark:bg-card/85">
                {playerMode === 'solo' ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="min-w-0 space-y-1.5">
                      <label htmlFor="math-player-name" className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                        Nama Siswa / Kelompok (Opsional)
                      </label>
                      <Input
                        id="math-player-name"
                        value={playerName}
                        onChange={(e) => setPlayerName(e.target.value)}
                        placeholder="Misal: Aisyah atau Kelompok 1"
                        maxLength={28}
                        className="select-text rounded-xl bg-background"
                      />
                    </div>
                    <div className="flex min-w-0 flex-col justify-end">
                      {renderVisualAidToggle('Bantuan Gambar Hitung')}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="min-w-0 space-y-1.5">
                        <label htmlFor="math-player1-name" className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-sky-700 dark:text-sky-300">
                          <span className="inline-flex size-4 items-center justify-center rounded-sm bg-sky-500 text-[10px] font-black text-white">1</span>
                          Pemain 1 (Tim Biru)
                        </label>
                        <Input
                          id="math-player1-name"
                          value={playerName}
                          onChange={(e) => setPlayerName(e.target.value)}
                          placeholder="Misal: Aisyah / Tim A"
                          maxLength={24}
                          className="select-text rounded-xl border-sky-300 bg-background focus-visible:ring-sky-400"
                        />
                      </div>
                      <div className="min-w-0 space-y-1.5">
                        <label htmlFor="math-player2-name" className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-orange-700 dark:text-orange-300">
                          <span className="inline-flex size-4 items-center justify-center rounded-sm bg-orange-500 text-[10px] font-black text-white">2</span>
                          Pemain 2 (Tim Oranye)
                        </label>
                        <Input
                          id="math-player2-name"
                          value={player2Name}
                          onChange={(e) => setPlayer2Name(e.target.value)}
                          placeholder="Misal: Budi / Tim B"
                          maxLength={24}
                          className="select-text rounded-xl border-orange-300 bg-background focus-visible:ring-orange-400"
                        />
                      </div>
                    </div>
                    {renderVisualAidToggle('Bantuan Gambar Hitung (Split-Screen)')}
                  </div>
                )}
              </section>

              {/* Tombol Mulai Besar 3D */}
              <button
                type="button"
                onClick={startGame}
                className={cn(
                  'game-btn-3d game-btn-3d-lg mb-1 flex w-full items-center justify-center gap-3 rounded-2xl border-2 px-6 py-4 text-lg font-black tracking-wide text-white hover:brightness-105 sm:text-2xl',
                  playerMode === 'multiplayer'
                    ? 'game-btn-3d-orange-solid border-orange-500 bg-gradient-to-r from-sky-500 to-orange-500'
                    : 'game-btn-3d-emerald border-emerald-500 bg-gradient-to-b from-emerald-400 to-emerald-500'
                )}
              >
                {playerMode === 'multiplayer' ? <Swords className="size-6 sm:size-7" /> : <Play className="size-7 fill-white" />}
                {playerMode === 'multiplayer' ? 'MULAI LOMBA 2 PEMAIN!' : 'MULAI BERMAIN!'}
              </button>
              <p className="text-center text-xs text-muted-foreground">
                {playerMode === 'multiplayer' ? (
                  <>
                    Laptop: <strong>P1</strong> tombol <strong>Q/W/A/S</strong> vs <strong>P2</strong> tombol <strong>I/O/K/L</strong>. HP/Tablet: sentuh layar langsung & gunakan tombol <strong>Putar P1</strong> untuk duduk berhadapan. (Aktif sebagai: {teacherName})
                  </>
                ) : (
                  <>
                    Tip guru: gunakan tombol <strong>Layar Penuh</strong> untuk proyektor dan angka keyboard <strong>1–4</strong> untuk menjawab cepat. (Aktif sebagai: {teacherName})
                  </>
                )}
              </p>
            </div>

            {/* Kolom Kanan: Papan Skor Lokal Kelas */}
            <Card className="h-fit min-w-0 rounded-2xl border-2 border-amber-200/80 bg-white/90 shadow-xs dark:border-amber-800/50 dark:bg-card/90">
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
                            <p className="flex items-center gap-1.5 truncate text-sm font-extrabold text-foreground">
                              <span className="truncate">{entry.playerName}</span>
                              {entry.isDuel && (
                                <Badge variant="secondary" className="shrink-0 rounded-full px-1.5 py-0 text-[9px] font-black uppercase">
                                  Duel
                                </Badge>
                              )}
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

        {/* ==================== PHASE 2: PLAYING (MULTIPLAYER) ==================== */}
        {phase === 'playing' && playerMode === 'multiplayer' && (
          <MultiplayerArena
            key={duelSessionKey}
            levelId={selectedLevel}
            modeId={selectedMode}
            p1Name={resolvedP1Name}
            p2Name={resolvedP2Name}
            showVisualAid={showVisualAid}
            onToggleVisualAid={() => setShowVisualAid((v) => !v)}
            soundEnabled={soundEnabled}
            onToggleSound={() => setSoundEnabled((v) => !v)}
            isFullscreen={isFullscreen}
            onToggleFullscreen={() => void toggleFullscreen()}
            onExit={returnToLobby}
            onFinish={handleDuelFinish}
          />
        )}

        {/* ==================== PHASE 2: PLAYING (SOLO) ==================== */}
        {phase === 'playing' && playerMode === 'solo' && currentQuestion && (
          <div
            className={cn(
              'flex w-full min-w-0 flex-col gap-2.5 sm:gap-4 lg:gap-5',
              isFullscreen && 'mx-auto max-w-[1760px] flex-1 justify-between xl:gap-5'
            )}
          >
            {/* Top HUD Bar 2 Baris Rapi */}
            <div className="space-y-2.5 rounded-2xl border border-sky-200/80 bg-white/90 p-2.5 shadow-xs backdrop-blur-xs sm:p-3.5 lg:p-4 dark:border-sky-800/50 dark:bg-card/90">
              {/* Baris 1: Timer, Skor, Streak & Kontrol */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
                  {activeMode.durationSeconds !== null ? (
                    <div
                      className={cn(
                        'flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-1 text-sm font-black tabular-nums transition-colors sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-base',
                        isFullscreen && 'xl:px-4 xl:py-2 xl:text-lg',
                        timeLeft <= 10
                          ? 'animate-pulse bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-200'
                          : timeLeft <= 20
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-200'
                            : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200'
                      )}
                    >
                      <Clock className="size-4 sm:size-5" />
                      <span>{timeLeft} dtk</span>
                    </div>
                  ) : (
                    <div
                      className={cn(
                        'flex shrink-0 items-center gap-1 rounded-xl bg-sky-100 px-2.5 py-1 text-sm font-black text-sky-800 tabular-nums sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-base dark:bg-sky-950/70 dark:text-sky-200',
                        isFullscreen && 'xl:px-4 xl:py-2 xl:text-lg'
                      )}
                    >
                      <Star className="size-4 fill-amber-400 text-amber-500 sm:size-5" />
                      <span>
                        {Math.min(records.length + 1, activeMode.targetQuestions ?? 10)}/{activeMode.targetQuestions}
                      </span>
                    </div>
                  )}

                  <div
                    className={cn(
                      'relative flex shrink-0 items-center gap-1 rounded-xl bg-primary px-2.5 py-1 text-sm text-primary-foreground shadow-xs sm:gap-1.5 sm:px-3.5 sm:py-1.5 sm:text-base',
                      isFullscreen && 'xl:px-4 xl:py-2 xl:text-lg'
                    )}
                  >
                    <Trophy className="size-3.5 text-amber-300 sm:size-4" />
                    <span className="font-black tabular-nums">{score}</span>
                    {floatingPoints && (
                      <span
                        key={floatingPoints.id}
                        className="animate-math-score-fly pointer-events-none absolute -top-5 right-0 rounded-full bg-emerald-500 px-2 py-0.5 text-xs font-black text-white shadow-sm"
                      >
                        +{floatingPoints.value}
                      </span>
                    )}
                  </div>

                  {streak >= 2 && (
                    <div
                      key={`streak-${streak}`}
                      className={cn(
                        'animate-math-pop flex shrink-0 items-center gap-0.5 rounded-xl bg-orange-100 px-2 py-1 text-xs font-black text-orange-700 sm:gap-1 sm:px-2.5 sm:py-1.5 sm:text-sm dark:bg-orange-950/70 dark:text-orange-200',
                        isFullscreen && 'xl:px-4 xl:py-2 xl:text-lg'
                      )}
                    >
                      <Flame className="size-3.5 fill-orange-500 text-orange-600 sm:size-4" />
                      {streak}x
                    </div>
                  )}
                </div>

                {/* Kontrol Cepat */}
                <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setShowVisualAid((v) => !v)}
                    title={showVisualAid ? 'Sembunyikan Bantuan Gambar' : 'Tampilkan Bantuan Gambar'}
                    aria-label="Toggle Bantuan Gambar"
                    className={cn('rounded-xl', isFullscreen && 'xl:size-10')}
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
                    className={cn('rounded-xl', isFullscreen && 'xl:size-10')}
                  >
                    {soundEnabled ? <Volume2 className="size-4 text-emerald-600" /> : <VolumeX className="size-4 text-muted-foreground" />}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => void toggleFullscreen()}
                    title={isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
                    aria-label={isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
                    className={cn('rounded-xl', isFullscreen && 'xl:size-10')}
                  >
                    {isFullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={returnToLobby}
                    title="Kembali ke Menu Game"
                    aria-label="Keluar ke Menu Game"
                    className={cn(
                      'ml-0.5 h-8 rounded-xl px-2 text-xs font-bold sm:ml-1 sm:px-3',
                      isFullscreen && 'xl:h-10 xl:px-4 xl:text-sm'
                    )}
                  >
                    <Settings2 className="size-3.5" />
                    <span className="hidden sm:inline">Keluar</span>
                  </Button>
                </div>
              </div>

              {/* Baris 2: Progress Bar penuh di semua device + Badge Level */}
              <div className="flex items-center gap-2.5">
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted sm:h-3">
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
                <Badge
                  variant="outline"
                  className="shrink-0 rounded-full border-primary/30 bg-white/75 px-2.5 py-0.5 text-[11px] font-bold text-primary sm:px-3 sm:text-xs dark:bg-card/80"
                >
                  {activeLevel.title}
                </Badge>
              </div>
            </div>

            {/* Strip Maskot Bereaksi */}
            <div className="px-0.5">
              <MascotCompanion mood={mascotMood} message={mascotMessage} compact />
            </div>

            {/* Kartu Soal Utama */}
            <div
              key={currentQuestion.id}
              className={cn(
                'animate-math-pop space-y-4 rounded-2xl border-2 border-sky-200 bg-white/95 p-3.5 shadow-md sm:space-y-5 sm:rounded-3xl sm:p-6 lg:p-7 dark:border-sky-800/60 dark:bg-card/95',
                isFullscreen && 'flex flex-1 flex-col justify-center gap-5 space-y-0 sm:space-y-0 xl:gap-7 xl:p-8 2xl:p-10'
              )}
            >
              {/* Persamaan Matematika Raksasa (satu baris rapi di mobile 360px+) */}
              <div
                className={cn(
                  'flex flex-nowrap items-center justify-center gap-2 min-[400px]:gap-3 sm:gap-4 lg:gap-5',
                  isFullscreen && 'xl:gap-7 2xl:gap-8'
                )}
              >
                <span
                  className={cn(
                    'text-4xl font-black tracking-tight text-slate-800 tabular-nums min-[400px]:text-5xl sm:text-6xl lg:text-7xl dark:text-slate-100',
                    isFullscreen && 'xl:text-8xl 2xl:text-9xl'
                  )}
                >
                  {currentQuestion.a}
                </span>
                <span
                  className={cn(
                    'inline-flex size-10 shrink-0 items-center justify-center rounded-xl text-3xl font-black text-white shadow-sm min-[400px]:size-12 min-[400px]:text-4xl sm:size-14 sm:rounded-2xl sm:text-5xl lg:size-16',
                    isFullscreen && 'xl:size-20 xl:text-6xl 2xl:size-24 2xl:text-7xl',
                    currentQuestion.operator === '+' ? 'bg-emerald-500' : 'bg-amber-500'
                  )}
                >
                  {currentQuestion.operator === '+' ? '+' : '−'}
                </span>
                <span
                  className={cn(
                    'text-4xl font-black tracking-tight text-slate-800 tabular-nums min-[400px]:text-5xl sm:text-6xl lg:text-7xl dark:text-slate-100',
                    isFullscreen && 'xl:text-8xl 2xl:text-9xl'
                  )}
                >
                  {currentQuestion.b}
                </span>
                <span
                  className={cn(
                    'text-3xl font-black text-muted-foreground min-[400px]:text-4xl sm:text-5xl lg:text-6xl',
                    isFullscreen && 'xl:text-7xl 2xl:text-8xl'
                  )}
                >
                  =
                </span>
                <span
                  className={cn(
                    'inline-flex min-w-[3.25rem] items-center justify-center rounded-xl border-[3px] border-dashed px-2.5 py-0.5 text-4xl font-black tabular-nums transition-all duration-200 min-[400px]:min-w-[4rem] min-[400px]:text-5xl sm:min-w-[5.25rem] sm:rounded-2xl sm:border-4 sm:px-4 sm:py-1 sm:text-6xl lg:text-7xl',
                    isFullscreen && 'xl:min-w-[7rem] xl:px-6 xl:text-8xl 2xl:min-w-[8.5rem] 2xl:text-9xl',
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
                  expanded={isFullscreen}
                />
              )}

              {/* 4 Tombol Pilihan Ganda 3D Besar */}
              <div
                className={cn(
                  'grid grid-cols-2 gap-3 pt-0.5 pb-1.5 sm:gap-4',
                  isFullscreen && 'xl:gap-5 2xl:gap-6'
                )}
              >
                {currentQuestion.choices.map((choice, idx) => {
                  const isSelected = selectedChoice === choice;
                  const isCorrectChoice = choice === currentQuestion.answer;
                  const revealMode = selectedChoice !== null;

                  let stateClass: string = CHOICE_STYLES[idx];
                  if (revealMode) {
                    if (isCorrectChoice) {
                      stateClass =
                        'animate-math-pop game-btn-3d-emerald border-emerald-500 bg-emerald-500 text-white';
                    } else if (isSelected && !isCorrectChoice) {
                      stateClass =
                        'animate-math-shake game-btn-3d-rose border-rose-500 bg-rose-500 text-white';
                    } else {
                      stateClass = 'game-btn-3d-flat border-border bg-muted/50 text-muted-foreground opacity-50';
                    }
                  }

                  return (
                    <button
                      key={`${currentQuestion.id}-${choice}`}
                      type="button"
                      disabled={revealMode}
                      onClick={() => handleSelectAnswer(choice)}
                      className={cn(
                        'game-btn-3d game-btn-3d-lg relative flex h-16 items-center justify-center rounded-2xl border-2 px-3 min-[400px]:h-18 sm:h-22 sm:px-4 lg:h-24',
                        isFullscreen && 'lg:h-26 xl:h-30 2xl:h-34',
                        stateClass
                      )}
                    >
                      {/* Keycap Shortcut 1–4 (desktop/tablet) */}
                      <span
                        className={cn(
                          'absolute top-2 left-2.5 hidden size-6 items-center justify-center rounded-lg text-[11px] font-black sm:inline-flex',
                          revealMode
                            ? 'bg-black/15 text-current'
                            : 'bg-white/75 text-slate-600 dark:bg-black/25 dark:text-slate-200'
                        )}
                      >
                        {idx + 1}
                      </span>

                      <span
                        className={cn(
                          'text-3xl font-black tabular-nums min-[400px]:text-4xl sm:text-5xl',
                          isFullscreen && 'xl:text-6xl 2xl:text-7xl'
                        )}
                      >
                        {choice}
                      </span>

                      {revealMode && isCorrectChoice && (
                        <Check
                          className={cn(
                            'absolute right-2.5 size-6 stroke-[3] sm:right-3 sm:size-8',
                            isFullscreen && 'xl:right-5 xl:size-10'
                          )}
                        />
                      )}
                      {revealMode && isSelected && !isCorrectChoice && (
                        <X
                          className={cn(
                            'absolute right-2.5 size-6 stroke-[3] sm:right-3 sm:size-8',
                            isFullscreen && 'xl:right-5 xl:size-10'
                          )}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ==================== PHASE 3: RESULT (MULTIPLAYER) ==================== */}
        {phase === 'result' && playerMode === 'multiplayer' && duelResult && (
          <MultiplayerResult
            result={duelResult}
            p1Records={duelP1Records}
            p2Records={duelP2Records}
            levelTitle={activeLevel.title}
            modeLabel={activeDuelModeLabel}
            soundEnabled={soundEnabled}
            onToggleSound={() => {
              if (!soundEnabled) playClickSound();
              setSoundEnabled((v) => !v);
            }}
            isFullscreen={isFullscreen}
            onToggleFullscreen={() => void toggleFullscreen()}
            onRematch={startGame}
            onBackToLobby={returnToLobby}
          />
        )}

        {/* ==================== PHASE 3: RESULT (SOLO) ==================== */}
        {phase === 'result' && playerMode === 'solo' && resultSummary && (
          <div
            className={cn(
              'animate-math-pop w-full space-y-4 sm:space-y-5',
              isFullscreen && 'mx-auto my-auto max-w-[1760px]'
            )}
          >
            {/* Bar Atas Hasil (selalu ada tombol keluar fullscreen) */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200/80 bg-white/85 px-3 py-2 shadow-xs backdrop-blur-xs sm:px-4 dark:border-amber-800/50 dark:bg-card/85">
              <Badge
                variant="outline"
                className="rounded-full border-primary/30 bg-white/80 px-3 py-1 text-xs font-bold text-primary dark:bg-card/80"
              >
                {activeLevel.title} · {activeMode.shortLabel}
              </Badge>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (!soundEnabled) playClickSound();
                    setSoundEnabled((v) => !v);
                  }}
                  className="h-8 rounded-xl"
                >
                  {soundEnabled ? <Volume2 className="size-4 text-emerald-600" /> : <VolumeX className="size-4 text-muted-foreground" />}
                  <span className="hidden sm:inline">{soundEnabled ? 'Suara Aktif' : 'Suara Mati'}</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void toggleFullscreen()}
                  className="h-8 rounded-xl"
                  title={isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
                >
                  {isFullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
                  <span>{isFullscreen ? 'Keluar' : 'Layar Penuh'}</span>
                </Button>
              </div>
            </div>

            {/* Kartu Perayaan Utama */}
            <div
              className={cn(
                'relative overflow-hidden rounded-3xl border-2 border-amber-300 bg-white/95 p-5 text-center shadow-lg sm:p-7 lg:p-8 dark:border-amber-700/70 dark:bg-card/95',
                isFullscreen && 'xl:p-10'
              )}
            >
              {/* Confetti Shower (di dalam overflow-hidden agar tidak memicu horizontal scroll) */}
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

              {/* Bintang 1–3 Animasi Bertahap */}
              <div className="relative z-10 mb-4 flex items-center justify-center gap-3 sm:gap-5">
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
                          starNumber === 2 ? 'size-14 sm:size-20' : 'size-11 sm:size-16',
                          earned
                            ? 'fill-amber-400 text-amber-500 drop-shadow-sm'
                            : 'fill-muted text-muted-foreground/30'
                        )}
                      />
                    </div>
                  );
                })}
              </div>

              <div className="relative z-10 mx-auto mb-4 flex max-w-xl justify-center sm:mb-5">
                <MascotCompanion mood="celebrate" message={resultSummary.headline} />
              </div>

              <p className="relative z-10 mx-auto max-w-xl text-sm font-medium text-muted-foreground sm:text-base">
                {resultSummary.encouragement}
              </p>
              {playerName.trim() && (
                <Badge variant="secondary" className="relative z-10 mt-3 rounded-full px-3 py-1 text-xs font-bold">
                  Pemain: {playerName.trim()}
                </Badge>
              )}

              {/* 4 Statistik Ringkas */}
              <div
                className={cn(
                  'relative z-10 mt-5 grid grid-cols-2 gap-2.5 sm:mt-6 sm:grid-cols-4 sm:gap-3',
                  isFullscreen && 'xl:gap-4'
                )}
              >
                <div className="rounded-2xl border border-primary/20 bg-primary/5 p-3">
                  <p className="text-[11px] font-bold uppercase text-muted-foreground">Total Skor</p>
                  <p className={cn('mt-1 text-2xl font-black text-primary tabular-nums sm:text-3xl', isFullscreen && 'xl:text-4xl')}>{resultSummary.score}</p>
                </div>
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3 dark:border-emerald-800/50 dark:bg-emerald-950/30">
                  <p className="text-[11px] font-bold uppercase text-emerald-700 dark:text-emerald-300">Benar / Salah</p>
                  <p className={cn('mt-1 text-2xl font-black text-emerald-700 tabular-nums sm:text-3xl dark:text-emerald-200', isFullscreen && 'xl:text-4xl')}>
                    {resultSummary.correctCount} / {resultSummary.wrongCount}
                  </p>
                </div>
                <div className="rounded-2xl border border-sky-200 bg-sky-50/80 p-3 dark:border-sky-800/50 dark:bg-sky-950/30">
                  <p className="text-[11px] font-bold uppercase text-sky-700 dark:text-sky-300">Akurasi</p>
                  <p className={cn('mt-1 text-2xl font-black text-sky-700 tabular-nums sm:text-3xl dark:text-sky-200', isFullscreen && 'xl:text-4xl')}>
                    {resultSummary.accuracy}%
                  </p>
                </div>
                <div className="rounded-2xl border border-orange-200 bg-orange-50/80 p-3 dark:border-orange-800/50 dark:bg-orange-950/30">
                  <p className="text-[11px] font-bold uppercase text-orange-700 dark:text-orange-300">Beruntun Terbaik</p>
                  <p className={cn('mt-1 flex items-center justify-center gap-1 text-2xl font-black text-orange-600 tabular-nums sm:text-3xl dark:text-orange-300', isFullscreen && 'xl:text-4xl')}>
                    <Flame className="size-5 fill-orange-500 text-orange-600 sm:size-6" />
                    {resultSummary.maxStreak}
                  </p>
                </div>
              </div>

              {/* Tombol Aksi Utama */}
              <div className="relative z-10 mt-5 flex flex-wrap items-center justify-center gap-2.5 pb-1 sm:mt-6 sm:gap-3">
                <button
                  type="button"
                  onClick={startGame}
                  className="game-btn-3d game-btn-3d-emerald inline-flex items-center gap-2 rounded-2xl border-2 border-emerald-500 bg-emerald-500 px-6 py-3 text-base font-black text-white hover:brightness-105"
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

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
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
    </div>
  );
}
