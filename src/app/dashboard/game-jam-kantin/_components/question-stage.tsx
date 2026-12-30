'use client';

import type { ClockCanteenQuestion } from '@/lib/games/clock-canteen-grade2';
import { cn } from '@/lib/utils';
import { AnalogClockSvg } from './analog-clock-svg';
import { CanteenChangeVisual, CanteenTotalVisual } from './canteen-visual';
import { RupiahVisual } from './rupiah-visual';

interface QuestionStageProps {
  question: ClockCanteenQuestion;
  showVisualAid: boolean;
  compact?: boolean;
  fullscreen?: boolean;
}

export function QuestionStage({
  question,
  showVisualAid,
  compact = false,
  fullscreen = false,
}: QuestionStageProps) {
  const helperFormula =
    question.kind === 'money_count' ||
    question.kind === 'canteen_total' ||
    question.kind === 'canteen_change'
      ? question.helperFormula
      : null;

  return (
    <div
      key={question.id}
      className={cn(
        'animate-math-pop flex flex-col items-center justify-center rounded-2xl border border-border/70 bg-white/95 text-center shadow-xs dark:bg-card/95',
        compact
          ? fullscreen
            ? 'flex-1 gap-2 px-2.5 py-2.5 sm:gap-3 sm:p-3.5 xl:gap-4 xl:p-5'
            : 'gap-2 px-2.5 py-2.5 sm:gap-2.5 sm:p-3.5'
          : fullscreen
            ? 'flex-1 gap-3 px-3 py-4 sm:gap-5 sm:p-6 xl:gap-6 xl:px-10 xl:py-7'
            : 'gap-3 px-3 py-4 sm:gap-4 sm:p-6'
      )}
    >
      <p
        className={cn(
          'font-extrabold leading-snug text-foreground',
          compact
            ? fullscreen
              ? 'max-w-2xl text-xs min-[400px]:text-sm sm:text-base lg:text-lg xl:text-xl'
              : 'max-w-xl text-xs min-[400px]:text-sm sm:text-base'
            : fullscreen
              ? 'max-w-4xl text-base sm:text-xl lg:text-2xl xl:text-3xl 2xl:text-4xl'
              : 'max-w-xl text-base sm:text-xl lg:text-2xl'
        )}
      >
        {question.prompt}
      </p>

      {question.kind === 'clock' && (
        <div
          className={cn(
            'flex flex-col items-center justify-center',
            compact
              ? fullscreen
                ? 'gap-2 xl:flex-row xl:gap-5'
                : 'gap-1.5'
              : fullscreen
                ? 'gap-3 sm:flex-row sm:gap-8 lg:gap-12 xl:gap-16'
                : 'gap-2.5 sm:flex-row sm:gap-6'
          )}
        >
          <AnalogClockSvg
            hour={question.hour}
            minute={question.minute}
            showVisualAid={showVisualAid}
            compact={compact}
            fullscreen={fullscreen}
          />
          <div
            className={cn(
              'inline-flex items-center gap-1.5 rounded-2xl border border-sky-200 bg-sky-50/90 font-bold text-sky-900 dark:border-sky-800/70 dark:bg-sky-950/50 dark:text-sky-100',
              compact
                ? fullscreen
                  ? 'px-2.5 py-1 text-[11px] sm:text-xs lg:px-3.5 lg:py-2 lg:text-sm xl:flex-col xl:px-4 xl:py-3 xl:text-base'
                  : 'px-2.5 py-1 text-[11px] sm:text-xs'
                : fullscreen
                  ? 'flex-col gap-1 px-4 py-3 text-sm sm:text-base xl:px-7 xl:py-5 xl:text-xl 2xl:text-2xl'
                  : 'flex-col gap-1 px-4 py-3 text-sm sm:text-base'
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                compact ? 'text-sm' : 'text-3xl',
                fullscreen && (!compact ? 'xl:text-5xl' : 'xl:text-2xl')
              )}
            >
              {question.activityEmoji}
            </span>
            <span>{question.activityLabel}</span>
            <span
              className={cn(
                'rounded-full bg-white px-2 py-0.5 font-extrabold text-sky-700 dark:bg-slate-900 dark:text-sky-300',
                compact ? 'text-[10px]' : 'text-xs',
                fullscreen && (!compact ? 'xl:px-3 xl:py-1 xl:text-sm' : 'xl:text-xs')
              )}
            >
              {question.periodLabel}
            </span>
          </div>
        </div>
      )}

      {question.kind === 'clock_duration' && (
        <div
          className={cn(
            'flex flex-col items-center justify-center',
            compact
              ? fullscreen
                ? 'gap-2 xl:flex-row xl:gap-5'
                : 'gap-1.5'
              : fullscreen
                ? 'gap-3 sm:flex-row sm:gap-8 lg:gap-12 xl:gap-16'
                : 'gap-3 sm:flex-row sm:gap-6'
          )}
        >
          <AnalogClockSvg
            hour={question.hour}
            minute={question.minute}
            showVisualAid={showVisualAid}
            compact={compact}
            fullscreen={fullscreen}
          />
          <div
            className={cn(
              'inline-flex items-center gap-1.5 rounded-2xl border-2 border-violet-300 bg-violet-50 font-black text-violet-900 shadow-xs dark:border-violet-700 dark:bg-violet-950/60 dark:text-violet-100',
              compact
                ? fullscreen
                  ? 'px-2.5 py-1 text-xs sm:text-sm lg:px-3.5 lg:py-2 xl:flex-col xl:px-4 xl:py-3 xl:text-base'
                  : 'px-2.5 py-1 text-xs sm:text-sm'
                : fullscreen
                  ? 'flex-col gap-1 px-5 py-3.5 text-base sm:text-xl xl:px-7 xl:py-5 xl:text-2xl'
                  : 'flex-col gap-1 px-5 py-3.5 text-base sm:text-xl'
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                compact ? 'text-sm' : 'text-3xl',
                fullscreen && (!compact ? 'xl:text-5xl' : 'xl:text-2xl')
              )}
            >
              ⏱️
            </span>
            <span>+ {question.durationLabel} lagi</span>
          </div>
        </div>
      )}

      {question.kind === 'money_count' && (
        <RupiahVisual
          denominations={question.denominations}
          compact={compact}
          fullscreen={fullscreen}
        />
      )}

      {question.kind === 'canteen_total' && (
        <CanteenTotalVisual
          items={question.items}
          compact={compact}
          fullscreen={fullscreen}
        />
      )}

      {question.kind === 'canteen_change' && (
        <CanteenChangeVisual
          item={question.item}
          paidDenomination={question.paidDenomination}
          compact={compact}
          fullscreen={fullscreen}
        />
      )}

      {showVisualAid && helperFormula && (
        <div
          className={cn(
            'inline-flex flex-wrap items-center justify-center rounded-xl border border-emerald-300/80 bg-emerald-50 font-extrabold text-emerald-900 tabular-nums dark:border-emerald-700/70 dark:bg-emerald-950/50 dark:text-emerald-200',
            compact ? 'px-2 py-0.5 text-[11px] sm:text-xs' : 'px-3.5 py-1.5 text-xs sm:text-sm md:text-base',
            fullscreen && (!compact ? 'xl:px-5 xl:py-2 xl:text-lg' : 'lg:px-3 lg:py-1 lg:text-sm')
          )}
        >
          <span>{helperFormula}</span>
        </div>
      )}
    </div>
  );
}
