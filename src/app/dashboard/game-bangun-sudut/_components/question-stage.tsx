'use client';

import type { Grade4Question } from '@/lib/games/geometry-angle-grade4';
import { cn } from '@/lib/utils';
import { AngleTypeSvg, ProtractorAngleSvg } from './angle-visual';
import { CompositeLVisual } from './composite-l-visual';
import { RectBlueprintVisual } from './rect-blueprint-visual';

interface QuestionStageProps {
  question: Grade4Question;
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

      {question.kind === 'perimeter_rect' && (
        <RectBlueprintVisual
          mode="perimeter"
          width={question.width}
          height={question.height}
          unit={question.unit}
          theme={question.context.theme}
          isSquare={question.isSquare}
          showVisualAid={showVisualAid}
          compact={compact}
          fullscreen={fullscreen}
        />
      )}

      {question.kind === 'area_grid' && (
        <RectBlueprintVisual
          mode="area"
          width={question.width}
          height={question.height}
          unit={question.unit}
          theme={question.context.theme}
          isSquare={question.isSquare}
          showVisualAid={showVisualAid}
          compact={compact}
          fullscreen={fullscreen}
        />
      )}

      {question.kind === 'missing_side' && (
        <RectBlueprintVisual
          mode="missing"
          width={question.width}
          height={question.height}
          unit={question.unit}
          theme={question.context.theme}
          knownMetric={question.knownMetric}
          knownValue={question.knownValue}
          missingAxis={question.missingAxis}
          showVisualAid={showVisualAid}
          compact={compact}
          fullscreen={fullscreen}
        />
      )}

      {question.kind === 'composite_l' && (
        <CompositeLVisual
          outerWidth={question.outerWidth}
          outerHeight={question.outerHeight}
          topWidth={question.topWidth}
          bottomHeight={question.bottomHeight}
          unit={question.unit}
          showVisualAid={showVisualAid}
          compact={compact}
          fullscreen={fullscreen}
        />
      )}

      {question.kind === 'angle_type' && (
        <AngleTypeSvg
          degrees={question.degrees}
          baseRotation={question.baseRotation}
          showVisualAid={showVisualAid}
          compact={compact}
          fullscreen={fullscreen}
        />
      )}

      {question.kind === 'angle_measure' && (
        <ProtractorAngleSvg
          degrees={question.degrees}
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
