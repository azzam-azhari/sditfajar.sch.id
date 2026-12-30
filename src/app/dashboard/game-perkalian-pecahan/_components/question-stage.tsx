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
}

export function QuestionStage({
  question,
  showVisualAid,
  compact = false,
}: QuestionStageProps) {
  return (
    <div
      key={question.id}
      className={cn(
        'animate-math-pop flex flex-col items-center justify-center rounded-2xl border border-border/70 bg-white/95 text-center shadow-xs dark:bg-card/95',
        compact ? 'gap-2 px-2.5 py-2.5 sm:gap-2.5 sm:p-3.5' : 'gap-3 px-3 py-4 sm:gap-4 sm:p-6'
      )}
    >
      <p
        className={cn(
          'max-w-xl font-extrabold leading-snug text-foreground',
          compact ? 'text-xs min-[400px]:text-sm sm:text-base' : 'text-base sm:text-xl lg:text-2xl'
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
        />
      )}

      {question.kind === 'mul_advanced' && (
        <MulAdvancedVisual
          rows={question.rows}
          cols={question.cols}
          showVisualAid={showVisualAid}
          compact={compact}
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
        />
      )}

      {question.kind === 'fraction_read' && (
        <div className="flex flex-col items-center justify-center">
          {question.shape === 'pizza' && (
            <FractionPizzaSvg
              numerator={question.fraction.numerator}
              denominator={question.fraction.denominator}
              compact={compact}
            />
          )}
          {question.shape === 'bar' && (
            <FractionBarSvg
              denominator={question.fraction.denominator}
              shadedCount={question.fraction.numerator}
              compact={compact}
            />
          )}
          {question.shape === 'grid' && (
            <FractionGridSvg
              numerator={question.fraction.numerator}
              denominator={question.fraction.denominator}
              compact={compact}
            />
          )}
        </div>
      )}

      {question.kind === 'fraction_add' && (
        <div className="flex w-full flex-col items-center gap-2">
          <div
            className={cn(
              'flex items-center gap-2 font-black tabular-nums',
              compact ? 'text-base sm:text-lg' : 'text-2xl sm:text-3xl'
            )}
          >
            <span className="rounded-xl border border-sky-300 bg-sky-100 px-2.5 py-0.5 text-sky-800 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-200">
              {formatFraction(question.leftNumerator, question.denominator)}
            </span>
            <span className="text-muted-foreground">+</span>
            <span className="rounded-xl border border-orange-300 bg-orange-100 px-2.5 py-0.5 text-orange-800 dark:border-orange-700 dark:bg-orange-950/60 dark:text-orange-200">
              {formatFraction(question.rightNumerator, question.denominator)}
            </span>
            <span className="text-muted-foreground">= ?</span>
          </div>
          <FractionBarSvg
            denominator={question.denominator}
            shadedCount={question.leftNumerator}
            secondShadedCount={question.rightNumerator}
            compact={compact}
          />
        </div>
      )}

      {question.kind === 'fraction_extrema' && (
        <FractionExtremaVisual
          items={question.items}
          showVisualAid={showVisualAid}
          compact={compact}
        />
      )}

      {showVisualAid && question.helperFormula && (
        <div
          className={cn(
            'inline-flex flex-wrap items-center justify-center rounded-xl border border-emerald-300/80 bg-emerald-50 font-extrabold text-emerald-900 tabular-nums dark:border-emerald-700/70 dark:bg-emerald-950/50 dark:text-emerald-200',
            compact ? 'px-2 py-0.5 text-[11px] sm:text-xs' : 'px-3.5 py-1.5 text-xs sm:text-sm md:text-base'
          )}
        >
          <span>{question.helperFormula}</span>
        </div>
      )}
    </div>
  );
}
