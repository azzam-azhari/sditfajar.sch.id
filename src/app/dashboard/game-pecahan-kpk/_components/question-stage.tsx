'use client';

import { formatFraction, type Grade5Question } from '@/lib/games/fraction-kpk-grade5';
import { cn } from '@/lib/utils';
import {
  DecimalColumnVisual,
  DecimalConvertVisual,
  DecimalGridSvg,
  PercentShopVisual,
} from './decimal-percent-visual';
import { FractionDiffOpVisual, FractionEquivVisual } from './fraction-kpk-visual';
import { FpbShareVisual, KpkJumpVisual } from './kpk-fpb-visual';

interface QuestionStageProps {
  question: Grade5Question;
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

      {question.kind === 'kpk' && (
        <KpkJumpVisual
          a={question.a}
          b={question.b}
          kpk={question.kpk}
          showVisualAid={showVisualAid}
          compact={compact}
          fullscreen={fullscreen}
        />
      )}

      {question.kind === 'fpb' && (
        <FpbShareVisual
          a={question.a}
          b={question.b}
          itemA={question.itemA}
          itemB={question.itemB}
          showVisualAid={showVisualAid}
          compact={compact}
          fullscreen={fullscreen}
        />
      )}

      {question.kind === 'frac_equiv' && (
        <FractionEquivVisual
          mode="equiv"
          baseNum={question.baseNum}
          baseDen={question.baseDen}
          targetNum={question.targetNum}
          targetDen={question.targetDen}
          missingPart={question.missingPart}
          showVisualAid={showVisualAid}
          compact={compact}
          fullscreen={fullscreen}
        />
      )}

      {question.kind === 'frac_simplify' && (
        <FractionEquivVisual
          mode="simplify"
          baseNum={question.rawNum}
          baseDen={question.rawDen}
          targetNum={question.simpleNum}
          targetDen={question.simpleDen}
          showVisualAid={showVisualAid}
          compact={compact}
          fullscreen={fullscreen}
        />
      )}

      {question.kind === 'frac_diff_op' && (
        <FractionDiffOpVisual
          operator={question.operator}
          leftNum={question.leftNum}
          leftDen={question.leftDen}
          rightNum={question.rightNum}
          rightDen={question.rightDen}
          commonDen={question.commonDen}
          leftScaled={question.leftScaled}
          rightScaled={question.rightScaled}
          showVisualAid={showVisualAid}
          compact={compact}
          fullscreen={fullscreen}
        />
      )}

      {question.kind === 'decimal_convert' && (
        <DecimalConvertVisual
          numerator={question.numerator}
          denominator={question.denominator}
          hundredths={question.hundredths}
          gridSize={question.gridSize}
          showVisualAid={showVisualAid}
          compact={compact}
          fullscreen={fullscreen}
        />
      )}

      {question.kind === 'decimal_arith' && (
        <DecimalColumnVisual
          operator={question.operator}
          leftHundredths={question.leftHundredths}
          rightHundredths={question.rightHundredths}
          showVisualAid={showVisualAid}
          compact={compact}
          fullscreen={fullscreen}
        />
      )}

      {question.kind === 'percent_grid' && (
        <div
          className={cn(
            'flex flex-col items-center gap-2',
            fullscreen && (!compact ? 'xl:flex-row xl:gap-8' : 'lg:flex-row lg:gap-5')
          )}
        >
          {question.sourceFraction && (
            <div
              className={cn(
                'rounded-2xl border-2 border-violet-300 bg-violet-100 px-4 py-2 font-black text-violet-900 tabular-nums dark:border-violet-700 dark:bg-violet-950/60 dark:text-violet-100',
                compact ? 'text-xl sm:text-2xl' : 'text-3xl sm:text-4xl',
                fullscreen && (!compact ? 'xl:px-6 xl:py-3 xl:text-5xl' : 'lg:text-3xl')
              )}
            >
              {formatFraction(
                question.sourceFraction.numerator,
                question.sourceFraction.denominator
              )}{' '}
              = ?%
            </div>
          )}
          <DecimalGridSvg
            shadedCount={question.shadedCount}
            gridSize={100}
            accent="violet"
            compact={compact}
            fullscreen={fullscreen}
          />
        </div>
      )}

      {question.kind === 'percent_value' && (
        <PercentShopVisual
          percent={question.percent}
          baseValue={question.baseValue}
          isMoney={question.isMoney}
          itemName={question.itemName}
          itemEmoji={question.itemEmoji}
          unitLabel={question.unitLabel}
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
