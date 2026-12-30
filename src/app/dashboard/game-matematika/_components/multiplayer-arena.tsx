'use client';

import * as React from 'react';
import {
  Check,
  Clock,
  Eye,
  EyeOff,
  Flag,
  Flame,
  Maximize2,
  Minimize2,
  RotateCw,
  Settings2,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  calculatePointsForCorrect,
  determineDuelWinner,
  generateQuestionDeck,
  getLevelConfig,
  getModeConfig,
  type AnswerRecord,
  type DuelResult,
  type GameModeId,
  type MathLevelId,
  type MathQuestion,
} from '@/lib/games/math-grade1';
import {
  playClickSound,
  playCorrectSound,
  playTickSound,
  playWrongSound,
} from '@/lib/games/sound';
import { VisualCounter } from './visual-counter';

interface MultiplayerArenaProps {
  levelId: MathLevelId;
  modeId: GameModeId;
  p1Name: string;
  p2Name: string;
  showVisualAid: boolean;
  onToggleVisualAid: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onExit: () => void;
  onFinish: (result: DuelResult, p1Records: AnswerRecord[], p2Records: AnswerRecord[]) => void;
}

const P1_KEYS = ['q', 'w', 'a', 's'] as const;
const P2_KEYS = ['i', 'o', 'k', 'l'] as const;
const P1_KEY_LABELS = ['Q', 'W', 'A', 'S'] as const;
const P2_KEY_LABELS = ['I', 'O', 'K', 'L'] as const;

const P1_CHOICE_IDLE =
  'game-btn-3d-sky border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-100/90 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-100 dark:hover:bg-sky-900/70';
const P2_CHOICE_IDLE =
  'game-btn-3d-orange border-orange-300 bg-orange-50 text-orange-900 hover:bg-orange-100/90 dark:border-orange-700 dark:bg-orange-950/60 dark:text-orange-100 dark:hover:bg-orange-900/70';

interface PlayerPanelProps {
  playerNumber: 1 | 2;
  name: string;
  question: MathQuestion;
  selectedChoice: number | null;
  score: number;
  streak: number;
  correctCount: number;
  targetQuestions: number | null;
  floatingPoints: { id: number; value: number } | null;
  showVisualAid: boolean;
  flippedOnMobile?: boolean;
  isFullscreen?: boolean;
  disabled: boolean;
  onSelect: (choice: number) => void;
}

function PlayerPanel({
  playerNumber,
  name,
  question,
  selectedChoice,
  score,
  streak,
  correctCount,
  targetQuestions,
  floatingPoints,
  showVisualAid,
  flippedOnMobile = false,
  isFullscreen = false,
  disabled,
  onSelect,
}: PlayerPanelProps) {
  const isP1 = playerNumber === 1;
  const keyLabels = isP1 ? P1_KEY_LABELS : P2_KEY_LABELS;
  const idleChoiceClass = isP1 ? P1_CHOICE_IDLE : P2_CHOICE_IDLE;

  return (
    <section
      aria-label={`Panel ${name}`}
      className={cn(
        'relative flex min-w-0 flex-col justify-between gap-1.5 rounded-2xl border-2 p-2 shadow-sm transition-transform duration-300 sm:gap-3 sm:rounded-3xl sm:p-4 lg:p-5',
        isP1
          ? 'border-sky-300 bg-gradient-to-b from-sky-50/95 via-white to-sky-50/40 dark:border-sky-800 dark:from-sky-950/50 dark:via-card dark:to-sky-950/20'
          : 'border-orange-300 bg-gradient-to-b from-orange-50/95 via-white to-orange-50/40 dark:border-orange-800 dark:from-orange-950/50 dark:via-card dark:to-orange-950/20',
        isFullscreen && 'h-full xl:gap-5 xl:p-6 2xl:p-7',
        flippedOnMobile && 'rotate-180 md:rotate-0'
      )}
    >
      {/* Header Pemain */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={cn(
              'inline-flex size-7 shrink-0 items-center justify-center rounded-xl text-xs font-black text-white shadow-xs sm:size-8 sm:text-sm',
              isFullscreen && 'xl:size-10 xl:text-base',
              isP1 ? 'bg-sky-500' : 'bg-orange-500'
            )}
          >
            P{playerNumber}
          </span>
          <div className="min-w-0">
            <p
              className={cn(
                'truncate text-sm font-extrabold text-foreground sm:text-base',
                isFullscreen && 'xl:text-xl'
              )}
            >
              {name}
            </p>
            {targetQuestions !== null && (
              <p className="text-[11px] font-bold text-muted-foreground tabular-nums">
                Benar {correctCount}/{targetQuestions}
              </p>
            )}
          </div>
        </div>

        <div className="relative flex shrink-0 items-center gap-1.5">
          {streak >= 2 && (
            <span
              key={`streak-p${playerNumber}-${streak}`}
              className="animate-math-pop inline-flex items-center gap-0.5 rounded-lg bg-amber-100 px-2 py-0.5 text-[11px] font-black text-amber-800 sm:text-xs dark:bg-amber-950/70 dark:text-amber-200"
            >
              <Flame className="size-3.5 fill-orange-500 text-orange-600" />
              {streak}x
            </span>
          )}
          <div
            className={cn(
              'relative flex items-center gap-1 rounded-xl px-2.5 py-1 text-sm font-black text-white tabular-nums shadow-xs sm:px-3 sm:text-base',
              isFullscreen && 'xl:px-4 xl:py-1.5 xl:text-xl',
              isP1 ? 'bg-sky-600' : 'bg-orange-600'
            )}
          >
            <Trophy className="size-3.5 text-amber-200" />
            <span>{score}</span>
            {floatingPoints && (
              <span
                key={floatingPoints.id}
                className="animate-math-score-fly pointer-events-none absolute -top-5 right-0 rounded-full bg-emerald-500 px-2 py-0.5 text-[11px] font-black text-white shadow-sm"
              >
                +{floatingPoints.value}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Persamaan Soal (1 baris utuh di mobile 360px+) */}
      <div
        key={question.id}
        className={cn(
          'animate-math-pop space-y-2 rounded-2xl border border-border/70 bg-white/90 px-2 py-2 shadow-xs sm:space-y-3 sm:p-4 dark:bg-card/90',
          isFullscreen && 'flex flex-1 flex-col justify-center gap-3 space-y-0 sm:space-y-0 xl:gap-5 xl:p-6'
        )}
      >
        <div
          className={cn(
            'flex flex-nowrap items-center justify-center gap-1.5 min-[400px]:gap-2.5 sm:gap-3',
            isFullscreen && 'xl:gap-4 2xl:gap-5'
          )}
        >
          <span
            className={cn(
              'text-3xl font-black tracking-tight text-slate-800 tabular-nums min-[400px]:text-4xl sm:text-5xl lg:text-6xl dark:text-slate-100',
              isFullscreen && 'xl:text-7xl 2xl:text-8xl'
            )}
          >
            {question.a}
          </span>
          <span
            className={cn(
              'inline-flex size-8 shrink-0 items-center justify-center rounded-xl text-2xl font-black text-white shadow-xs min-[400px]:size-10 min-[400px]:text-3xl sm:size-12 sm:text-4xl',
              isFullscreen && 'xl:size-16 xl:text-5xl 2xl:size-20 2xl:text-6xl',
              question.operator === '+' ? 'bg-emerald-500' : 'bg-amber-500'
            )}
          >
            {question.operator === '+' ? '+' : '−'}
          </span>
          <span
            className={cn(
              'text-3xl font-black tracking-tight text-slate-800 tabular-nums min-[400px]:text-4xl sm:text-5xl lg:text-6xl dark:text-slate-100',
              isFullscreen && 'xl:text-7xl 2xl:text-8xl'
            )}
          >
            {question.b}
          </span>
          <span
            className={cn(
              'text-2xl font-black text-muted-foreground min-[400px]:text-3xl sm:text-4xl',
              isFullscreen && 'xl:text-5xl 2xl:text-6xl'
            )}
          >
            =
          </span>
          <span
            className={cn(
              'inline-flex min-w-[2.75rem] items-center justify-center rounded-xl border-[3px] border-dashed px-2 py-0.5 text-3xl font-black tabular-nums transition-all duration-150 min-[400px]:min-w-[3.5rem] min-[400px]:text-4xl sm:min-w-[4.5rem] sm:border-4 sm:px-3 sm:text-5xl',
              isFullscreen && 'xl:min-w-[6rem] xl:px-4 xl:text-7xl 2xl:min-w-[7rem] 2xl:text-8xl',
              selectedChoice === null
                ? isP1
                  ? 'border-sky-300 bg-sky-50 text-sky-500 dark:border-sky-700 dark:bg-sky-950/50 dark:text-sky-300'
                  : 'border-orange-300 bg-orange-50 text-orange-500 dark:border-orange-700 dark:bg-orange-950/50 dark:text-orange-300'
                : selectedChoice === question.answer
                  ? 'animate-math-pop border-emerald-500 bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-200'
                  : 'animate-math-shake border-rose-400 bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-200'
            )}
          >
            {selectedChoice === null ? '?' : selectedChoice}
          </span>
        </div>

        {showVisualAid && (
          <VisualCounter
            a={question.a}
            b={question.b}
            operator={question.operator}
            theme={question.theme}
          />
        )}
      </div>

      {/* 4 Tombol Pilihan Jawaban 3D */}
      <div className={cn('grid grid-cols-2 gap-2.5 pb-1 sm:gap-3', isFullscreen && 'xl:gap-4')}>
        {question.choices.map((choice, idx) => {
          const isSelected = selectedChoice === choice;
          const isCorrectChoice = choice === question.answer;
          const revealMode = selectedChoice !== null;

          let stateClass = idleChoiceClass;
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
              key={`${question.id}-${choice}`}
              type="button"
              disabled={disabled || revealMode}
              onClick={() => onSelect(choice)}
              className={cn(
                'game-btn-3d relative flex h-11 items-center justify-center rounded-xl border-2 px-2 min-[400px]:h-13 sm:h-18 sm:rounded-2xl lg:h-20',
                isFullscreen && 'lg:h-22 xl:h-26 2xl:h-32',
                stateClass
              )}
            >
              <span
                className={cn(
                  'absolute top-1.5 left-2 hidden size-5 items-center justify-center rounded-md text-[10px] font-black lg:inline-flex',
                  revealMode
                    ? 'bg-black/15 text-current'
                    : 'bg-white/80 text-slate-600 dark:bg-black/25 dark:text-slate-200'
                )}
              >
                {keyLabels[idx]}
              </span>

              <span
                className={cn(
                  'text-2xl font-black tabular-nums min-[400px]:text-3xl sm:text-4xl',
                  isFullscreen && 'xl:text-5xl 2xl:text-6xl'
                )}
              >
                {choice}
              </span>

              {revealMode && isCorrectChoice && (
                <Check
                  className={cn(
                    'absolute right-2 size-5 stroke-[3] sm:right-2.5 sm:size-6',
                    isFullscreen && 'xl:right-3.5 xl:size-8'
                  )}
                />
              )}
              {revealMode && isSelected && !isCorrectChoice && (
                <X
                  className={cn(
                    'absolute right-2 size-5 stroke-[3] sm:right-2.5 sm:size-6',
                    isFullscreen && 'xl:right-3.5 xl:size-8'
                  )}
                />
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function MultiplayerArena({
  levelId,
  modeId,
  p1Name,
  p2Name,
  showVisualAid,
  onToggleVisualAid,
  soundEnabled,
  onToggleSound,
  isFullscreen,
  onToggleFullscreen,
  onExit,
  onFinish,
}: MultiplayerArenaProps) {
  const activeLevel = getLevelConfig(levelId);
  const activeMode = getModeConfig(modeId);

  // Deck soal bersama: diinisialisasi client-side saat komponen dipasang setelah klik Mulai
  const [deck, setDeck] = React.useState<MathQuestion[]>(() => generateQuestionDeck(levelId, 30));
  const [countdown, setCountdown] = React.useState<number>(3);
  const [timeLeft, setTimeLeft] = React.useState<number>(activeMode.durationSeconds ?? 60);
  const [flipP1, setFlipP1] = React.useState(false);

  const [p1Index, setP1Index] = React.useState(0);
  const [p1Selected, setP1Selected] = React.useState<number | null>(null);
  const [p1Score, setP1Score] = React.useState(0);
  const [p1Streak, setP1Streak] = React.useState(0);
  const [p1Correct, setP1Correct] = React.useState(0);
  const [p1Float, setP1Float] = React.useState<{ id: number; value: number } | null>(null);

  const [p2Index, setP2Index] = React.useState(0);
  const [p2Selected, setP2Selected] = React.useState<number | null>(null);
  const [p2Score, setP2Score] = React.useState(0);
  const [p2Streak, setP2Streak] = React.useState(0);
  const [p2Correct, setP2Correct] = React.useState(0);
  const [p2Float, setP2Float] = React.useState<{ id: number; value: number } | null>(null);

  const endedRef = React.useRef(false);
  const p1LockedRef = React.useRef(false);
  const p2LockedRef = React.useRef(false);
  const p1RecordsRef = React.useRef<AnswerRecord[]>([]);
  const p2RecordsRef = React.useRef<AnswerRecord[]>([]);
  const p1MaxStreakRef = React.useRef(0);
  const p2MaxStreakRef = React.useRef(0);
  const p1TimeoutRef = React.useRef<number | null>(null);
  const p2TimeoutRef = React.useRef<number | null>(null);
  const p1StreakRef = React.useRef(0);
  const p2StreakRef = React.useRef(0);

  const clearTimers = React.useCallback(() => {
    if (p1TimeoutRef.current !== null) {
      window.clearTimeout(p1TimeoutRef.current);
      p1TimeoutRef.current = null;
    }
    if (p2TimeoutRef.current !== null) {
      window.clearTimeout(p2TimeoutRef.current);
      p2TimeoutRef.current = null;
    }
  }, []);

  React.useEffect(() => {
    endedRef.current = false;
    p1LockedRef.current = false;
    p2LockedRef.current = false;
    return () => {
      endedRef.current = true;
      clearTimers();
    };
  }, [clearTimers]);

  const finishDuel = React.useCallback(
    (finishedFirst: 1 | 2 | null) => {
      if (endedRef.current) return;
      endedRef.current = true;
      p1LockedRef.current = true;
      p2LockedRef.current = true;
      clearTimers();

      const p1Records = [...p1RecordsRef.current];
      const p2Records = [...p2RecordsRef.current];
      const result = determineDuelWinner(
        { name: p1Name, records: p1Records, maxStreak: p1MaxStreakRef.current },
        { name: p2Name, records: p2Records, maxStreak: p2MaxStreakRef.current },
        finishedFirst
      );
      onFinish(result, p1Records, p2Records);
    },
    [clearTimers, onFinish, p1Name, p2Name]
  );

  // Countdown persiapan 3-2-1-MULAI
  React.useEffect(() => {
    if (countdown <= 0) return;

    const timerId = window.setTimeout(() => {
      if (soundEnabled) {
        if (countdown > 1) playTickSound();
        else playClickSound();
      }
      setCountdown((prev) => prev - 1);
    }, 700);

    return () => window.clearTimeout(timerId);
  }, [countdown, soundEnabled]);

  // Timer mode Lomba 60 Detik (mulai setelah countdown selesai)
  React.useEffect(() => {
    if (countdown > 0 || activeMode.durationSeconds === null) return;

    const intervalId = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(intervalId);
          window.setTimeout(() => {
            finishDuel(null);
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
  }, [countdown, activeMode.durationSeconds, soundEnabled, finishDuel]);

  const ensureDeckCapacity = React.useCallback(
    (neededIndex: number) => {
      setDeck((prev) => {
        if (neededIndex < prev.length - 5) return prev;
        const lastKey = prev[prev.length - 1]?.key;
        const extra = generateQuestionDeck(levelId, 15, lastKey, prev.length + 1);
        return [...prev, ...extra];
      });
    },
    [levelId]
  );

  const handlePlayerAnswer = React.useCallback(
    (playerNumber: 1 | 2, choice: number) => {
      if (countdown > 0 || endedRef.current) return;

      const isP1 = playerNumber === 1;
      const lockedRef = isP1 ? p1LockedRef : p2LockedRef;
      if (lockedRef.current) return;

      const currentIdx = isP1 ? p1Index : p2Index;
      const question = deck[currentIdx];
      if (!question) return;

      lockedRef.current = true;
      if (isP1) setP1Selected(choice);
      else setP2Selected(choice);

      const isCorrect = choice === question.answer;
      const streakRef = isP1 ? p1StreakRef : p2StreakRef;
      const maxStreakRef = isP1 ? p1MaxStreakRef : p2MaxStreakRef;
      const recordsRef = isP1 ? p1RecordsRef : p2RecordsRef;
      const timeoutRef = isP1 ? p1TimeoutRef : p2TimeoutRef;

      let pointsEarned = 0;
      let nextStreak = 0;

      if (isCorrect) {
        nextStreak = streakRef.current + 1;
        streakRef.current = nextStreak;
        pointsEarned = calculatePointsForCorrect(nextStreak);
        if (nextStreak > maxStreakRef.current) maxStreakRef.current = nextStreak;
        if (soundEnabled) playCorrectSound(nextStreak);

        if (isP1) {
          setP1Streak(nextStreak);
          setP1Score((prev) => prev + pointsEarned);
          setP1Correct((prev) => prev + 1);
          setP1Float({ id: Date.now(), value: pointsEarned });
        } else {
          setP2Streak(nextStreak);
          setP2Score((prev) => prev + pointsEarned);
          setP2Correct((prev) => prev + 1);
          setP2Float({ id: Date.now() + 1, value: pointsEarned });
        }
      } else {
        streakRef.current = 0;
        if (soundEnabled) playWrongSound();
        if (isP1) setP1Streak(0);
        else setP2Streak(0);
      }

      const nextRecord: AnswerRecord = {
        question,
        selectedAnswer: choice,
        isCorrect,
        pointsEarned,
      };
      recordsRef.current = [...recordsRef.current, nextRecord];

      const totalCorrectNow = recordsRef.current.filter((r) => r.isCorrect).length;
      const reachedRaceTarget =
        activeMode.targetQuestions !== null && totalCorrectNow >= activeMode.targetQuestions;

      const delayMs = reachedRaceTarget ? 450 : isCorrect ? 480 : 920;

      timeoutRef.current = window.setTimeout(() => {
        if (endedRef.current) return;
        if (reachedRaceTarget) {
          finishDuel(playerNumber);
          return;
        }
        const nextIdx = currentIdx + 1;
        ensureDeckCapacity(nextIdx);
        if (isP1) {
          setP1Index(nextIdx);
          setP1Selected(null);
        } else {
          setP2Index(nextIdx);
          setP2Selected(null);
        }
        lockedRef.current = false;
      }, delayMs);
    },
    [
      activeMode.targetQuestions,
      countdown,
      deck,
      ensureDeckCapacity,
      finishDuel,
      p1Index,
      p2Index,
      soundEnabled,
    ]
  );

  const p1Question = deck[p1Index] ?? deck[0];
  const p2Question = deck[p2Index] ?? deck[0];

  // Dual Keyboard Shortcut: P1 (Q/W/A/S) & P2 (I/O/K/L)
  React.useEffect(() => {
    if (countdown > 0) return;

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const key = event.key.toLowerCase();

      const p1KeyIdx = P1_KEYS.indexOf(key as (typeof P1_KEYS)[number]);
      if (p1KeyIdx !== -1 && p1Question?.choices[p1KeyIdx] !== undefined) {
        event.preventDefault();
        handlePlayerAnswer(1, p1Question.choices[p1KeyIdx]);
        return;
      }

      const p2KeyIdx = P2_KEYS.indexOf(key as (typeof P2_KEYS)[number]);
      if (p2KeyIdx !== -1 && p2Question?.choices[p2KeyIdx] !== undefined) {
        event.preventDefault();
        handlePlayerAnswer(2, p2Question.choices[p2KeyIdx]);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [countdown, handlePlayerAnswer, p1Question, p2Question]);

  const target = activeMode.targetQuestions;
  const p1Progress =
    target !== null
      ? Math.min(100, (p1Correct / target) * 100)
      : Math.min(100, p1Score + p2Score === 0 ? 50 : (p1Score / (p1Score + p2Score)) * 100);
  const p2Progress =
    target !== null
      ? Math.min(100, (p2Correct / target) * 100)
      : Math.min(100, 100 - p1Progress);

  const timerPercent =
    activeMode.durationSeconds !== null
      ? Math.max(0, Math.min(100, (timeLeft / activeMode.durationSeconds) * 100))
      : 100;

  return (
    <div
      className={cn(
        'relative flex w-full min-w-0 flex-col gap-2 sm:gap-3.5',
        isFullscreen && 'max-w-none flex-1 justify-between gap-2.5 xl:gap-4'
      )}
    >
      {/* Top Shared HUD Bar */}
      <div className="min-w-0 space-y-2 rounded-2xl border border-sky-200/80 bg-white/90 p-2 shadow-xs backdrop-blur-xs sm:p-3 dark:border-sky-800/50 dark:bg-card/90">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {activeMode.durationSeconds !== null ? (
              <div
                className={cn(
                  'flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-1 text-sm font-black tabular-nums transition-colors sm:px-3 sm:py-1.5 sm:text-base',
                  isFullscreen && 'xl:px-4 xl:py-2 xl:text-lg',
                  timeLeft <= 10
                    ? 'animate-pulse bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-200'
                    : timeLeft <= 20
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-200'
                      : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200'
                )}
              >
                <Clock className="size-4" />
                <span>{timeLeft} dtk</span>
              </div>
            ) : (
              <div
                className={cn(
                  'flex shrink-0 items-center gap-1 rounded-xl bg-amber-100 px-2.5 py-1 text-xs font-black text-amber-900 sm:px-3 sm:py-1.5 sm:text-sm dark:bg-amber-950/70 dark:text-amber-200',
                  isFullscreen && 'xl:px-4 xl:py-2 xl:text-lg'
                )}
              >
                <Flag className="size-3.5 sm:size-4" />
                <span>Balap {target} Benar</span>
              </div>
            )}

            <Badge
              variant="outline"
              className="hidden rounded-full border-primary/30 bg-white/80 px-2.5 py-0.5 text-xs font-bold text-primary sm:inline-flex dark:bg-card/80"
            >
              {activeLevel.title}
            </Badge>
          </div>

          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
            {/* Tombol Putar P1 180° khusus mobile/tablet bertumpuk */}
            <Button
              type="button"
              variant={flipP1 ? 'default' : 'ghost'}
              size="icon-sm"
              onClick={() => setFlipP1((v) => !v)}
              title="Putar Layar Pemain 1 (180° untuk duduk berhadapan)"
              aria-label="Putar Layar Pemain 1"
              className="rounded-xl md:hidden"
            >
              <RotateCw className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={onToggleVisualAid}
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
              onClick={onToggleSound}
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
              onClick={onToggleFullscreen}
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
              onClick={onExit}
              title="Kembali ke Menu Game"
              aria-label="Keluar ke Menu Game"
              className={cn(
                'ml-0.5 h-8 rounded-xl px-2 text-xs font-bold sm:px-3',
                isFullscreen && 'xl:h-10 xl:px-4 xl:text-sm'
              )}
            >
              <Settings2 className="size-3.5" />
              <span className="hidden sm:inline">Keluar</span>
            </Button>
          </div>
        </div>

        {/* Lintasan Balap / Progress Bar */}
        {target !== null ? (
          <div className="grid grid-cols-2 gap-2 sm:gap-4">
            <div className="space-y-0.5">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="truncate text-sky-700 dark:text-sky-300">{p1Name}</span>
                <span className="shrink-0 tabular-nums text-sky-700 dark:text-sky-300">{p1Correct}/{target}</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-sky-100 dark:bg-sky-950/70">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-400 to-sky-600 transition-all duration-300"
                  style={{ width: `${p1Progress}%` }}
                />
              </div>
            </div>
            <div className="space-y-0.5">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="truncate text-orange-700 dark:text-orange-300">{p2Name}</span>
                <span className="shrink-0 tabular-nums text-orange-700 dark:text-orange-300">{p2Correct}/{target}</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-orange-100 dark:bg-orange-950/70">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-orange-400 to-orange-600 transition-all duration-300"
                  style={{ width: `${p2Progress}%` }}
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  'h-full rounded-full transition-all duration-500 ease-out',
                  timeLeft <= 10 ? 'bg-rose-500' : timeLeft <= 20 ? 'bg-amber-400' : 'bg-emerald-500'
                )}
                style={{ width: `${timerPercent}%` }}
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="max-w-[30%] truncate text-[11px] font-bold text-sky-700 dark:text-sky-300">
                {p1Name} ({p1Score})
              </span>
              <div className="flex h-2 flex-1 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-sky-500 transition-all duration-300"
                  style={{ width: `${p1Progress}%` }}
                />
                <div
                  className="h-full bg-orange-500 transition-all duration-300"
                  style={{ width: `${p2Progress}%` }}
                />
              </div>
              <span className="max-w-[30%] truncate text-[11px] font-bold text-orange-700 dark:text-orange-300">
                ({p2Score}) {p2Name}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Arena Split-Screen 2 Pemain */}
      <div
        className={cn(
          'relative grid grid-cols-1 gap-2.5 md:grid-cols-2 md:gap-4',
          isFullscreen && 'flex-1 md:gap-5 xl:gap-8'
        )}
      >
        <PlayerPanel
          playerNumber={1}
          name={p1Name}
          question={p1Question}
          selectedChoice={p1Selected}
          score={p1Score}
          streak={p1Streak}
          correctCount={p1Correct}
          targetQuestions={target}
          floatingPoints={p1Float}
          showVisualAid={showVisualAid}
          flippedOnMobile={flipP1}
          isFullscreen={isFullscreen}
          disabled={countdown > 0}
          onSelect={(choice) => handlePlayerAnswer(1, choice)}
        />
        <PlayerPanel
          playerNumber={2}
          name={p2Name}
          question={p2Question}
          selectedChoice={p2Selected}
          score={p2Score}
          streak={p2Streak}
          correctCount={p2Correct}
          targetQuestions={target}
          floatingPoints={p2Float}
          showVisualAid={showVisualAid}
          isFullscreen={isFullscreen}
          disabled={countdown > 0}
          onSelect={(choice) => handlePlayerAnswer(2, choice)}
        />

        {/* Overlay Countdown 3-2-1-MULAI */}
        {countdown > 0 && (
          <div className="absolute inset-0 z-20 flex items-center justify-center rounded-2xl bg-slate-900/45 backdrop-blur-xs sm:rounded-3xl">
            <div
              key={countdown}
              className="animate-math-pop flex flex-col items-center gap-2 rounded-3xl border-4 border-amber-300 bg-white px-10 py-6 text-center shadow-2xl dark:bg-card"
            >
              <span className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
                Siap-Siap Lomba!
              </span>
              <span className="text-6xl font-black text-primary tabular-nums sm:text-7xl">
                {countdown}
              </span>
              <div className="flex items-center gap-2 text-xs font-bold">
                <span className="text-sky-600 dark:text-sky-400">{p1Name}</span>
                <span className="text-muted-foreground">VS</span>
                <span className="text-orange-600 dark:text-orange-400">{p2Name}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Petunjuk Klik / Sentuh & Keyboard */}
      <p className="text-center text-xs text-muted-foreground">
        Klik/sentuh langsung tombol jawaban di atas, atau pakai keyboard:{' '}
        <strong>{p1Name}</strong>{' '}
        <kbd className="rounded bg-sky-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-sky-800 dark:bg-sky-900/60 dark:text-sky-200">Q W A S</kbd>{' '}
        · <strong>{p2Name}</strong>{' '}
        <kbd className="rounded bg-orange-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-orange-800 dark:bg-orange-900/60 dark:text-orange-200">I O K L</kbd>
      </p>
    </div>
  );
}
