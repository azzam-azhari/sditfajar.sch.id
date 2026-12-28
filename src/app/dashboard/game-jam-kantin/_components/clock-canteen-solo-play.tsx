'use client';

import {
  ArrowRight,
  Check,
  Clock,
  Eye,
  EyeOff,
  Flame,
  Maximize2,
  Minimize2,
  PauseCircle,
  Settings2,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { MascotCompanion, type MascotMood } from '@/components/games/mascot-companion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type {
  ClockCanteenQuestion,
  GameModeConfig,
} from '@/lib/games/clock-canteen-grade2';
import { cn } from '@/lib/utils';
import { QuestionStage } from './question-stage';

interface ClockCanteenSoloPlayProps {
  levelTitle: string;
  activeMode: GameModeConfig;
  playerName: string;
  question: ClockCanteenQuestion;
  selectedValue: string | null;
  answeredCount: number;
  score: number;
  streak: number;
  timeLeft: number;
  floatingPoints: { id: number; value: number } | null;
  mascotMood: MascotMood;
  mascotMessage: string;
  showVisualAid: boolean;
  onToggleVisualAid: () => void;
  teacherPauseMode: boolean;
  onToggleTeacherPause: () => void;
  waitingManualNext: boolean;
  onManualNext: () => void;
  isLastQuestion: boolean;
  soundEnabled: boolean;
  onToggleSound: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onSelectChoice: (value: string) => void;
  onExit: () => void;
}

const CHOICE_STYLES = [
  'border-sky-300 border-b-sky-500 bg-sky-50 text-sky-900 hover:bg-sky-100 dark:border-sky-700 dark:border-b-sky-500 dark:bg-sky-950/60 dark:text-sky-100 dark:hover:bg-sky-900/70',
  'border-amber-300 border-b-amber-500 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:border-b-amber-500 dark:bg-amber-950/60 dark:text-amber-100 dark:hover:bg-amber-900/70',
  'border-violet-300 border-b-violet-500 bg-violet-50 text-violet-900 hover:bg-violet-100 dark:border-violet-700 dark:border-b-violet-500 dark:bg-violet-950/60 dark:text-violet-100 dark:hover:bg-violet-900/70',
  'border-teal-300 border-b-teal-500 bg-teal-50 text-teal-900 hover:bg-teal-100 dark:border-teal-700 dark:border-b-teal-500 dark:bg-teal-950/60 dark:text-teal-100 dark:hover:bg-teal-900/70',
] as const;

export function ClockCanteenSoloPlay({
  levelTitle,
  activeMode,
  playerName,
  question,
  selectedValue,
  answeredCount,
  score,
  streak,
  timeLeft,
  floatingPoints,
  mascotMood,
  mascotMessage,
  showVisualAid,
  onToggleVisualAid,
  teacherPauseMode,
  onToggleTeacherPause,
  waitingManualNext,
  onManualNext,
  isLastQuestion,
  soundEnabled,
  onToggleSound,
  isFullscreen,
  onToggleFullscreen,
  onSelectChoice,
  onExit,
}: ClockCanteenSoloPlayProps) {
  const isPracticeMode = activeMode.durationSeconds === null;
  const progressPercent =
    activeMode.durationSeconds !== null
      ? Math.max(0, Math.min(100, (timeLeft / activeMode.durationSeconds) * 100))
      : activeMode.targetQuestions !== null
        ? Math.min(100, (answeredCount / activeMode.targetQuestions) * 100)
        : 0;

  return (
    <div
      className={cn(
        'flex w-full min-w-0 flex-col gap-3 sm:gap-4',
        isFullscreen && 'mx-auto my-auto max-w-4xl'
      )}
    >
      {/* Top HUD Bar */}
      <div className="space-y-2 rounded-2xl border border-sky-200/80 bg-white/90 p-2.5 shadow-xs backdrop-blur-xs sm:p-3.5 dark:border-sky-800/50 dark:bg-card/90">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {activeMode.durationSeconds !== null ? (
              <div
                className={cn(
                  'flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-1 text-sm font-black tabular-nums sm:px-3 sm:py-1.5 sm:text-base',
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
              <div className="flex shrink-0 items-center gap-1.5 rounded-xl bg-sky-100 px-2.5 py-1 text-xs font-black text-sky-900 tabular-nums sm:px-3 sm:py-1.5 sm:text-sm dark:bg-sky-950/70 dark:text-sky-200">
                <span>
                  Soal {Math.min(answeredCount + (selectedValue === null ? 1 : 0), activeMode.targetQuestions ?? 10)} /{' '}
                  {activeMode.targetQuestions}
                </span>
              </div>
            )}

            <Badge
              variant="outline"
              className="hidden rounded-full border-primary/30 bg-white/80 px-2.5 py-0.5 text-xs font-bold text-primary sm:inline-flex dark:bg-card/80"
            >
              {levelTitle} · {playerName}
            </Badge>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {streak >= 2 && (
              <span
                key={`streak-${streak}`}
                className="animate-math-pop inline-flex items-center gap-0.5 rounded-xl bg-amber-100 px-2 py-1 text-xs font-black text-amber-800 dark:bg-amber-950/70 dark:text-amber-200"
              >
                <Flame className="size-3.5 fill-orange-500 text-orange-600" />
                {streak}x
              </span>
            )}
            <div className="relative flex items-center gap-1 rounded-xl bg-primary px-2.5 py-1 text-sm font-black text-primary-foreground tabular-nums shadow-xs sm:px-3 sm:py-1.5 sm:text-base">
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

            {isPracticeMode && (
              <Button
                type="button"
                variant={teacherPauseMode ? 'default' : 'ghost'}
                size="icon-sm"
                onClick={onToggleTeacherPause}
                title={
                  teacherPauseMode
                    ? 'Jeda Bahas Guru: ON (klik untuk lanjut otomatis)'
                    : 'Jeda Bahas Guru: OFF (klik untuk lanjut manual)'
                }
                aria-label="Toggle Jeda Bahas Guru"
                className="rounded-xl"
              >
                <PauseCircle className="size-4" />
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={onToggleVisualAid}
              title={showVisualAid ? 'Sembunyikan Bantuan Belajar' : 'Tampilkan Bantuan Belajar'}
              aria-label="Toggle Bantuan Belajar"
              className="rounded-xl"
            >
              {showVisualAid ? (
                <Eye className="size-4 text-sky-600" />
              ) : (
                <EyeOff className="size-4 text-muted-foreground" />
              )}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={onToggleSound}
              title={soundEnabled ? 'Matikan Suara' : 'Nyalakan Suara'}
              aria-label="Toggle Suara"
              className="rounded-xl"
            >
              {soundEnabled ? (
                <Volume2 className="size-4 text-emerald-600" />
              ) : (
                <VolumeX className="size-4 text-muted-foreground" />
              )}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={onToggleFullscreen}
              title={isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
              aria-label={isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
              className="rounded-xl"
            >
              {isFullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onExit}
              className="ml-0.5 h-8 rounded-xl px-2 text-xs font-bold sm:px-3"
            >
              <Settings2 className="size-3.5" />
              <span className="hidden sm:inline">Keluar</span>
            </Button>
          </div>
        </div>

        <div className="h-2 overflow-hidden rounded-full bg-muted">
          <div
            className={cn(
              'h-full rounded-full transition-all duration-500 ease-out',
              activeMode.durationSeconds !== null
                ? timeLeft <= 10
                  ? 'bg-rose-500'
                  : timeLeft <= 20
                    ? 'bg-amber-400'
                    : 'bg-emerald-500'
                : 'bg-primary'
            )}
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Maskot Companion (pujian & penjelasan singkat) */}
      <div className="px-0.5">
        <MascotCompanion mood={mascotMood} message={mascotMessage} compact />
      </div>

      {/* Panggung Soal Visual */}
      <QuestionStage question={question} showVisualAid={showVisualAid} />

      {/* 4 Tombol Pilihan Jawaban 3D */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
        {question.choices.map((choice, idx) => {
          const isSelected = selectedValue === choice.value;
          const isCorrectChoice = choice.value === question.answerValue;
          const revealMode = selectedValue !== null;

          let stateClass: string = CHOICE_STYLES[idx % CHOICE_STYLES.length];
          if (revealMode) {
            if (isCorrectChoice) {
              stateClass =
                'animate-math-pop border-emerald-500 border-b-emerald-700 bg-emerald-500 text-white shadow-md ring-2 ring-emerald-200 dark:ring-emerald-900';
            } else if (isSelected && !isCorrectChoice) {
              stateClass =
                'animate-math-shake border-rose-400 border-b-rose-700 bg-rose-500 text-white shadow-sm';
            } else {
              stateClass = 'border-border bg-muted/50 text-muted-foreground opacity-50';
            }
          }

          return (
            <button
              key={`${question.id}-${choice.value}`}
              type="button"
              disabled={revealMode}
              onClick={() => onSelectChoice(choice.value)}
              className={cn(
                'relative flex h-14 items-center justify-center rounded-2xl border-2 border-b-[5px] px-3 transition-all duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring sm:h-18 lg:h-20',
                !revealMode && 'hover:-translate-y-0.5 active:translate-y-1 active:border-b-2',
                stateClass
              )}
            >
              <span
                className={cn(
                  'absolute top-2 left-2.5 hidden size-5 items-center justify-center rounded-md text-[10px] font-black lg:inline-flex',
                  revealMode
                    ? 'bg-black/15 text-current'
                    : 'bg-white/80 text-slate-600 dark:bg-black/25 dark:text-slate-200'
                )}
              >
                {idx + 1}
              </span>
              <span className="whitespace-nowrap text-base font-black tabular-nums min-[400px]:text-lg sm:text-2xl lg:text-3xl">
                {choice.label}
              </span>
              {revealMode && isCorrectChoice && (
                <Check className="absolute right-2.5 size-5 stroke-[3] sm:size-6" />
              )}
              {revealMode && isSelected && !isCorrectChoice && (
                <X className="absolute right-2.5 size-5 stroke-[3] sm:size-6" />
              )}
            </button>
          );
        })}
      </div>

      {/* Tombol Lanjut Manual saat Mode Jeda Bahas Guru aktif */}
      {waitingManualNext && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={onManualNext}
            className="animate-math-pop inline-flex items-center gap-2 rounded-2xl border-2 border-violet-400 border-b-4 border-b-violet-700 bg-violet-600 px-6 py-3 text-sm font-black text-white shadow-md transition-all hover:brightness-105 active:translate-y-0.5 active:border-b-2 sm:text-base"
          >
            <span>{isLastQuestion ? 'Lihat Hasil Akhir' : 'Soal Berikutnya'}</span>
            <ArrowRight className="size-4 sm:size-5" />
            <kbd className="hidden rounded bg-white/20 px-1.5 py-0.5 font-mono text-[10px] lg:inline">
              Enter
            </kbd>
          </button>
        </div>
      )}

      {!waitingManualNext && (
        <p className="hidden text-center text-xs text-muted-foreground lg:block">
          Shortcut Keyboard: tekan tombol{' '}
          <kbd className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] font-bold">1 2 3 4</kbd>{' '}
          untuk memilih jawaban
        </p>
      )}
    </div>
  );
}
