'use client';

import {
  formatCm2,
  formatCm3,
  type Grade6Question,
} from '@/lib/games/solid-stats-grade6';
import { cn } from '@/lib/utils';
import { MarbleBagVisual, SpinnerWheelSvg } from './probability-visual';
import { IsometricBoxSvg } from './solid-3d-visual';
import { DataChipsVisual, MeanBarChartSvg } from './stats-visual';

interface QuestionStageProps {
  question: Grade6Question;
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

      {question.kind === 'cube_vol' && (
        <IsometricBoxSvg
          length={question.side}
          width={question.side}
          height={question.side}
          isCube
          showVisualAid={showVisualAid}
          compact={compact}
          fullscreen={fullscreen}
        />
      )}

      {question.kind === 'cuboid_vol' && (
        <IsometricBoxSvg
          length={question.length}
          width={question.width}
          height={question.height}
          showVisualAid={showVisualAid}
          compact={compact}
          fullscreen={fullscreen}
        />
      )}

      {question.kind === 'surface_area' && (
        <IsometricBoxSvg
          length={question.length}
          width={question.width}
          height={question.height}
          isCube={question.isCube}
          badgeText={`Cari LP (${formatCm2(0).replace('0 ', '')})`}
          showVisualAid={showVisualAid}
          compact={compact}
          fullscreen={fullscreen}
        />
      )}

      {question.kind === 'missing_dim_3d' && (
        <IsometricBoxSvg
          length={question.length}
          width={question.width}
          height={question.height}
          badgeText={`V = ${formatCm3(question.volume)}`}
          missingAxis={question.missingAxis}
          showVisualAid={showVisualAid}
          compact={compact}
          fullscreen={fullscreen}
        />
      )}

      {question.kind === 'mean_data' && (
        <MeanBarChartSvg
          labels={question.labels}
          values={question.values}
          sum={question.sum}
          unitLabel={question.unitLabel}
          showVisualAid={showVisualAid}
          compact={compact}
          fullscreen={fullscreen}
        />
      )}

      {question.kind === 'median_data' && (
        <DataChipsVisual
          kind="median"
          values={question.values}
          sortedValues={question.sortedValues}
          showVisualAid={showVisualAid}
          compact={compact}
          fullscreen={fullscreen}
        />
      )}

      {question.kind === 'mode_data' && (
        <DataChipsVisual
          kind="mode"
          values={question.values}
          showVisualAid={showVisualAid}
          compact={compact}
          fullscreen={fullscreen}
        />
      )}

      {question.kind === 'prob_spinner' && (
        <SpinnerWheelSvg
          sectors={question.sectors}
          targetColor={question.targetColor}
          showVisualAid={showVisualAid}
          compact={compact}
          fullscreen={fullscreen}
        />
      )}

      {question.kind === 'prob_bag' && (
        <MarbleBagVisual
          mode={question.mode}
          marbleCounts={question.marbleCounts}
          targetColor={question.targetColor}
          diceConditionId={question.diceConditionId}
          total={question.total}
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
