'use client';

import {
  SPINNER_COLOR_MAP,
  getDiceMatchingFaces,
  type DiceConditionId,
  type SpinnerColorId,
  type SpinnerColorMeta,
} from '@/lib/games/solid-stats-grade6';
import { cn } from '@/lib/utils';

interface SpinnerWheelSvgProps {
  sectors: SpinnerColorId[];
  targetColor: SpinnerColorMeta;
  showVisualAid: boolean;
  compact?: boolean;
  fullscreen?: boolean;
}

function wheelPolar(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

export function SpinnerWheelSvg({
  sectors,
  targetColor,
  showVisualAid,
  compact = false,
  fullscreen = false,
}: SpinnerWheelSvgProps) {
  const viewW = 190;
  const viewH = 200;
  const cx = 95;
  const cy = 108;
  const r = 78;
  const step = 360 / Math.max(1, sectors.length);

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      role="img"
      aria-label={`Roda putar ${sectors.length} bagian`}
      className={cn(
        'w-full select-none drop-shadow-xs',
        compact
          ? fullscreen
            ? 'max-w-[140px] sm:max-w-[155px] lg:max-w-[190px] xl:max-w-[225px] 2xl:max-w-[250px]'
            : 'max-w-[130px] sm:max-w-[148px]'
          : fullscreen
            ? 'max-w-[180px] sm:max-w-[210px] lg:max-w-[240px] xl:max-w-[280px] 2xl:max-w-[310px]'
            : 'max-w-[180px] sm:max-w-[205px]'
      )}
    >
      {/* Jarum penunjuk atas */}
      <polygon
        points={`${cx - 10},12 ${cx + 10},12 ${cx},28`}
        className="fill-slate-800 dark:fill-slate-100"
      />

      {/* Lingkaran dasar */}
      <circle cx={cx} cy={cy} r={r + 3} className="fill-slate-700 dark:fill-slate-200" />

      {sectors.map((colorId, idx) => {
        const meta = SPINNER_COLOR_MAP[colorId];
        const isTarget = colorId === targetColor.id;
        const targetIndex = isTarget
          ? sectors.slice(0, idx + 1).filter((c) => c === targetColor.id).length
          : 0;
        const start = wheelPolar(cx, cy, r, idx * step);
        const end = wheelPolar(cx, cy, r, (idx + 1) * step);
        const mid = wheelPolar(cx, cy, r * 0.62, idx * step + step / 2);
        const largeArc = step > 180 ? 1 : 0;
        const d = `M ${cx} ${cy} L ${start.x.toFixed(1)} ${start.y.toFixed(1)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(1)} ${end.y.toFixed(1)} Z`;

        return (
          <g key={idx}>
            <path
              d={d}
              fill={meta.fillHex}
              stroke={showVisualAid && isTarget ? '#0f172a' : '#ffffff'}
              strokeWidth={showVisualAid && isTarget ? 3.2 : 2}
              strokeLinejoin="round"
            />
            <text
              x={mid.x}
              y={mid.y + 1}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={12.5}
              fill="#0f172a"
              fontWeight="900"
            >
              {showVisualAid && isTarget ? `${meta.code}${targetIndex}` : meta.code}
            </text>
          </g>
        );
      })}

      {/* Poros tengah */}
      <circle cx={cx} cy={cy} r={10} fill="#ffffff" stroke="#0f172a" strokeWidth={2.5} />
    </svg>
  );
}

const DIE_DOTS: Record<number, readonly [number, number][]> = {
  1: [[16, 16]],
  2: [[9, 9], [23, 23]],
  3: [[9, 9], [16, 16], [23, 23]],
  4: [[9, 9], [23, 9], [9, 23], [23, 23]],
  5: [[9, 9], [23, 9], [16, 16], [9, 23], [23, 23]],
  6: [[9, 8], [23, 8], [9, 16], [23, 16], [9, 24], [23, 24]],
};

interface MarbleBagVisualProps {
  mode: 'marbles' | 'dice';
  marbleCounts?: { color: SpinnerColorMeta; count: number }[];
  targetColor?: SpinnerColorMeta;
  diceConditionId?: DiceConditionId;
  total: number;
  showVisualAid: boolean;
  compact?: boolean;
  fullscreen?: boolean;
}

export function MarbleBagVisual({
  mode,
  marbleCounts,
  targetColor,
  diceConditionId,
  total,
  showVisualAid,
  compact = false,
  fullscreen = false,
}: MarbleBagVisualProps) {
  if (mode === 'dice') {
    const matched = new Set(diceConditionId ? getDiceMatchingFaces(diceConditionId) : []);
    return (
      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
        {[1, 2, 3, 4, 5, 6].map((face) => {
          const isMatch = showVisualAid && matched.has(face);
          return (
            <div
              key={face}
              className={cn(
                'flex items-center justify-center rounded-xl border-2 bg-white shadow-xs transition-all dark:bg-slate-900',
                compact
                  ? fullscreen
                    ? 'size-10 lg:size-12 xl:size-14'
                    : 'size-9 sm:size-10'
                  : fullscreen
                    ? 'size-13 sm:size-15 lg:size-17 xl:size-20'
                    : 'size-12 sm:size-14',
                isMatch
                  ? 'border-violet-500 bg-violet-50 ring-2 ring-violet-300/80 dark:border-violet-400 dark:bg-violet-950/60'
                  : 'border-slate-300 dark:border-slate-700'
              )}
              aria-label={`Dadu sisi ${face}`}
            >
              <svg viewBox="0 0 32 32" className="h-[82%] w-[82%]">
                {DIE_DOTS[face].map(([dx, dy], idx) => (
                  <circle
                    key={idx}
                    cx={dx}
                    cy={dy}
                    r={3.2}
                    className={
                      isMatch
                        ? 'fill-violet-700 dark:fill-violet-300'
                        : 'fill-slate-800 dark:fill-slate-100'
                    }
                  />
                ))}
              </svg>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-violet-200 bg-violet-50/70 shadow-xs dark:border-violet-800/70 dark:bg-violet-950/35',
        compact
          ? fullscreen
            ? 'max-w-md p-2.5 lg:max-w-lg lg:p-3.5'
            : 'max-w-sm p-2'
          : fullscreen
            ? 'max-w-lg p-4 lg:max-w-xl xl:max-w-2xl xl:p-5'
            : 'max-w-md p-3.5'
      )}
    >
      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
        {(marbleCounts ?? []).map(({ color, count }) => {
          const isTarget = targetColor?.id === color.id;
          return (
            <div
              key={color.id}
              className={cn(
                'flex flex-col items-center gap-1 rounded-xl border bg-white/90 px-2.5 py-2 dark:bg-slate-900/80',
                showVisualAid && isTarget
                  ? 'border-slate-800 ring-2 ring-violet-300 dark:border-slate-200'
                  : 'border-border/70'
              )}
            >
              <div className="flex max-w-[90px] flex-wrap items-center justify-center gap-1">
                {Array.from({ length: count }, (_, idx) => (
                  <span
                    key={idx}
                    className={cn(
                      'inline-block rounded-full border border-black/15 shadow-xs',
                      compact
                        ? fullscreen
                          ? 'size-4 lg:size-5'
                          : 'size-3.5 sm:size-4'
                        : fullscreen
                          ? 'size-5 xl:size-6'
                          : 'size-4 sm:size-5'
                    )}
                    style={{ backgroundColor: color.fillHex }}
                    aria-hidden="true"
                  />
                ))}
              </div>
              <span
                className={cn(
                  'font-extrabold text-foreground tabular-nums',
                  compact ? 'text-[10px] sm:text-xs' : 'text-xs sm:text-sm'
                )}
              >
                {count} {color.name}
              </span>
            </div>
          );
        })}
      </div>

      {showVisualAid && (
        <span className="rounded-full bg-white px-3 py-0.5 text-xs font-extrabold text-violet-800 tabular-nums dark:bg-slate-900 dark:text-violet-200">
          Total = {total} kelereng
        </span>
      )}
    </div>
  );
}
