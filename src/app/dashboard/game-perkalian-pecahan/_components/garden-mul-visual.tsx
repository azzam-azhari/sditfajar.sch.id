'use client';

import type { GardenItem } from '@/lib/games/mul-div-fraction-grade3';
import { cn } from '@/lib/utils';

interface MulBasicVisualProps {
  groups: number;
  perGroup: number;
  item: GardenItem;
  showVisualAid: boolean;
  compact?: boolean;
  fullscreen?: boolean;
}

export function MulBasicVisual({
  groups,
  perGroup,
  item,
  showVisualAid,
  compact = false,
  fullscreen = false,
}: MulBasicVisualProps) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-center',
        compact ? 'gap-1.5 sm:gap-2' : 'gap-2.5 sm:gap-3.5',
        fullscreen && (!compact ? 'lg:gap-4 xl:gap-5' : 'lg:gap-2.5 xl:gap-3')
      )}
    >
      {Array.from({ length: groups }, (_, gIdx) => (
        <div
          key={gIdx}
          className={cn(
            'relative flex flex-col items-center rounded-2xl border-2 border-emerald-300/80 bg-emerald-50/75 shadow-xs dark:border-emerald-700/70 dark:bg-emerald-950/35',
            compact
              ? fullscreen
                ? 'min-w-[58px] px-2 py-1.5 sm:min-w-[68px] sm:px-2.5 sm:py-2 lg:min-w-[84px] lg:px-3 lg:py-2.5 xl:min-w-[100px] xl:px-4 xl:py-3'
                : 'min-w-[58px] px-2 py-1.5 sm:min-w-[68px] sm:px-2.5 sm:py-2'
              : fullscreen
                ? 'min-w-[78px] px-3 py-2.5 sm:min-w-[92px] sm:px-3.5 sm:py-3 lg:min-w-[116px] lg:px-5 lg:py-4 xl:min-w-[136px] xl:px-6 xl:py-5'
                : 'min-w-[78px] px-3 py-2.5 sm:min-w-[92px] sm:px-3.5 sm:py-3'
          )}
        >
          {showVisualAid && (
            <span
              className={cn(
                'mb-1 rounded-full bg-white/90 font-black text-emerald-700 tabular-nums dark:bg-slate-900/90 dark:text-emerald-300',
                compact ? 'px-1.5 py-0 text-[9px]' : 'px-2 py-0.5 text-[10px]',
                fullscreen && (!compact ? 'lg:px-2.5 lg:text-xs xl:text-sm' : 'lg:px-2 lg:text-[11px]')
              )}
            >
              #{gIdx + 1} · {perGroup}
            </span>
          )}
          <div
            className={cn(
              'flex flex-wrap items-center justify-center leading-none',
              compact
                ? fullscreen
                  ? 'max-w-[62px] gap-0.5 text-sm sm:text-base lg:max-w-[88px] lg:gap-1 lg:text-xl xl:max-w-[108px] xl:text-2xl'
                  : 'max-w-[62px] gap-0.5 text-sm sm:text-base'
                : fullscreen
                  ? 'max-w-[96px] gap-1 text-xl sm:text-2xl lg:max-w-[130px] lg:gap-1.5 lg:text-3xl xl:max-w-[156px] xl:text-4xl'
                  : 'max-w-[96px] gap-1 text-xl sm:text-2xl'
            )}
            aria-hidden="true"
          >
            {Array.from({ length: perGroup }, (_, iIdx) => (
              <span key={iIdx}>{item.emoji}</span>
            ))}
          </div>
          <span
            className={cn(
              'mt-1 h-1.5 w-3/4 rounded-full bg-amber-400/70 dark:bg-amber-600/70',
              compact && 'mt-0.5 h-1'
            )}
            aria-hidden="true"
          />
        </div>
      ))}
    </div>
  );
}

interface MulAdvancedVisualProps {
  rows: number;
  cols: number;
  showVisualAid: boolean;
  compact?: boolean;
  fullscreen?: boolean;
}

const ROW_FILL_COLORS = [
  '#0ea5e9',
  '#38bdf8',
  '#14b8a6',
  '#2dd4bf',
  '#10b981',
  '#34d399',
  '#f59e0b',
  '#fbbf24',
  '#8b5cf6',
  '#a78bfa',
] as const;

export function MulAdvancedVisual({
  rows,
  cols,
  showVisualAid,
  compact = false,
  fullscreen = false,
}: MulAdvancedVisualProps) {
  const cellSize = compact ? 16 : 22;
  const gap = compact ? 3 : 4;
  const padLeft = showVisualAid ? (compact ? 22 : 28) : 6;
  const padTop = showVisualAid ? (compact ? 18 : 24) : 6;
  const padRight = 6;
  const padBottom = 6;

  const gridW = cols * cellSize + (cols - 1) * gap;
  const gridH = rows * cellSize + (rows - 1) * gap;
  const svgW = padLeft + gridW + padRight;
  const svgH = padTop + gridH + padBottom;

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="flex items-center justify-center rounded-2xl border border-sky-200/80 bg-sky-50/70 p-2 dark:border-sky-800/60 dark:bg-sky-950/35">
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className={cn(
            'h-auto w-full select-none',
            compact
              ? fullscreen
                ? 'max-h-[145px] max-w-[215px] lg:max-h-[210px] lg:max-w-[300px] xl:max-h-[250px] xl:max-w-[360px]'
                : 'max-h-[145px] max-w-[215px]'
              : fullscreen
                ? 'max-h-[210px] max-w-[300px] lg:max-h-[280px] lg:max-w-[420px] xl:max-h-[340px] xl:max-w-[500px]'
                : 'max-h-[210px] max-w-[300px]'
          )}
          role="img"
          aria-label={`Array perkalian ${rows} baris kali ${cols} kolom`}
        >
          {showVisualAid && (
            <>
              <text
                x={padLeft + gridW / 2}
                y={padTop - (compact ? 6 : 8)}
                textAnchor="middle"
                className="fill-sky-700 font-black dark:fill-sky-300"
                fontSize={compact ? 11 : 13}
              >
                {cols} kolom
              </text>
              <text
                x={padLeft - (compact ? 8 : 10)}
                y={padTop + gridH / 2 + 4}
                textAnchor="middle"
                className="fill-indigo-700 font-black dark:fill-indigo-300"
                fontSize={compact ? 11 : 13}
                transform={`rotate(-90 ${padLeft - (compact ? 8 : 10)} ${padTop + gridH / 2 + 4})`}
              >
                {rows} baris
              </text>
            </>
          )}

          {Array.from({ length: rows }, (_, r) => {
            const fill = ROW_FILL_COLORS[r % ROW_FILL_COLORS.length];
            return Array.from({ length: cols }, (_, c) => (
              <rect
                key={`${r}-${c}`}
                x={padLeft + c * (cellSize + gap)}
                y={padTop + r * (cellSize + gap)}
                width={cellSize}
                height={cellSize}
                rx={compact ? 4 : 5}
                fill={fill}
                fillOpacity={0.85}
                stroke="rgba(255,255,255,0.75)"
                strokeWidth={1.2}
              />
            ));
          })}
        </svg>
      </div>
    </div>
  );
}
