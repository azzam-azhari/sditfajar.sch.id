'use client';

import { formatFraction, type Grade3Question } from '@/lib/games/mul-div-fraction-grade3';
import { cn } from '@/lib/utils';
import {
  FractionBarSvg,
  FractionExtremaVisual,
  FractionGridSvg,
  FractionPizzaSvg,
} from './fraction-visual';
import { MulAdvancedVisual, MulBasicVisual } from './garden-mul-visual';
import { KitchenDivVisual } from './kitchen-div-visual';

interface QuestionStageProps {
  question: Grade3Question;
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

      {question.kind === 'mul_basic' && (
        <MulBasicVisual
          groups={question.groups}
          perGroup={question.perGroup}
          item={question.item}
          showVisualAid={showVisualAid}
          compact={compact}
          fullscreen={fullscreen}
        />
      )}

      {question.kind === 'mul_advanced' && (
        <MulAdvancedVisual
          rows={question.rows}
          cols={question.cols}
          showVisualAid={showVisualAid}
          compact={compact}
          fullscreen={fullscreen}
        />
      )}

      {question.kind === 'div_fair' && (
        <KitchenDivVisual
          dividend={question.dividend}
          divisor={question.divisor}
          quotient={question.quotient}
          item={question.item}
          showVisualAid={showVisualAid}
          compact={compact}
          fullscreen={fullscreen}
        />
      )}

      {question.kind === 'fraction_read' && (
        <div className="flex flex-col items-center justify-center">
          {question.shape === 'pizza' && (
            <FractionPizzaSvg
              numerator={question.fraction.numerator}
              denominator={question.fraction.denominator}
              compact={compact}
              fullscreen={fullscreen}
            />
          )}
          {question.shape === 'bar' && (
            <FractionBarSvg
              denominator={question.fraction.denominator}
              shadedCount={question.fraction.numerator}
              compact={compact}
              fullscreen={fullscreen}
            />
          )}
          {question.shape === 'grid' && (
            <FractionGridSvg
              numerator={question.fraction.numerator}
              denominator={question.fraction.denominator}
              compact={compact}
              fullscreen={fullscreen}
            />
          )}
        </div>
      )}

      {question.kind === 'fraction_add' && (
        <div className={cn('flex w-full flex-col items-center gap-2', fullscreen && 'xl:gap-4')}>
          <div
            className={cn(
              'flex items-center gap-2 font-black tabular-nums',
              compact ? 'text-base sm:text-lg' : 'text-2xl sm:text-3xl',
              fullscreen && (!compact ? 'xl:gap-3 xl:text-4xl 2xl:text-5xl' : 'lg:text-xl xl:text-2xl')
            )}
          >
            <span
              className={cn(
                'rounded-xl border border-sky-300 bg-sky-100 px-2.5 py-0.5 text-sky-800 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-200',
                fullscreen && !compact && 'xl:px-4 xl:py-1.5'
              )}
            >
              {formatFraction(question.leftNumerator, question.denominator)}
            </span>
            <span className="text-muted-foreground">+</span>
            <span
              className={cn(
                'rounded-xl border border-orange-300 bg-orange-100 px-2.5 py-0.5 text-orange-800 dark:border-orange-700 dark:bg-orange-950/60 dark:text-orange-200',
                fullscreen && !compact && 'xl:px-4 xl:py-1.5'
              )}
            >
              {formatFraction(question.rightNumerator, question.denominator)}
            </span>
            <span className="text-muted-foreground">= ?</span>
          </div>
          <FractionBarSvg
            denominator={question.denominator}
            shadedCount={question.leftNumerator}
            secondShadedCount={question.rightNumerator}
            compact={compact}
            fullscreen={fullscreen}
          />
        </div>
      )}

      {question.kind === 'fraction_extrema' && (
        <FractionExtremaVisual
          items={question.items}
          showVisualAid={showVisualAid}
          compact={compact}
          fullscreen={fullscreen}
        />
      )}

      {showVisualAid && question.helperFormula && (
        <div
          className={cn(
            'inline-flex flex-wrap items-center justify-center rounded-xl border border-emerald-300/80 bg-emerald-50 font-extrabold text-emerald-900 tabular-nums dark:border-emerald-700/70 dark:bg-emerald-950/50 dark:text-emerald-200',
            compact ? 'px-2 py-0.5 text-[11px] sm:text-xs' : 'px-3.5 py-1.5 text-xs sm:text-sm md:text-base',
            fullscreen && (!compact ? 'xl:px-5 xl:py-2 xl:text-lg' : 'lg:px-3 lg:py-1 lg:text-sm')
          )}
        >
          <span>{question.helperFormula}</span>
        </div>
      )}
    </div>
  );
}
