'use client';

import { getFactors } from '@/lib/games/fraction-kpk-grade5';
import { cn } from '@/lib/utils';

interface KpkJumpVisualProps {
  a: number;
  b: number;
  kpk: number;
  showVisualAid: boolean;
  compact?: boolean;
  fullscreen?: boolean;
}

export function KpkJumpVisual({
  a,
  b,
  kpk,
  showVisualAid,
  compact = false,
  fullscreen = false,
}: KpkJumpVisualProps) {
  const viewW = 360;
  const viewH = 128;
  const leftX = 28;
  const rightX = 332;
  const lineY = 66;
  const span = rightX - leftX;
  const toX = (val: number) => leftX + (val / Math.max(1, kpk)) * span;

  const hopsA: number[] = [];
  for (let v = 0; v < kpk; v += a) hopsA.push(v);

  const hopsB: number[] = [];
  for (let v = 0; v < kpk; v += b) hopsB.push(v);

  return (
    <div className="flex w-full flex-col items-center gap-1.5">
      <div
        className={cn(
          'flex flex-wrap items-center justify-center gap-2 font-bold',
          compact ? 'text-[10px] sm:text-xs' : 'text-xs sm:text-sm',
          fullscreen && (!compact ? 'xl:text-base' : 'lg:text-xs xl:text-sm')
        )}
      >
        <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-sky-800 dark:bg-sky-950/70 dark:text-sky-200">
          <span className="inline-block size-2 rounded-full bg-sky-500" aria-hidden="true" />
          Jadwal A (+{a})
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2.5 py-0.5 text-orange-800 dark:bg-orange-950/70 dark:text-orange-200">
          <span className="inline-block size-2 rounded-full bg-orange-500" aria-hidden="true" />
          Jadwal B (+{b})
        </span>
      </div>

      {showVisualAid && (
        <svg
          viewBox={`0 0 ${viewW} ${viewH}`}
          role="img"
          aria-label={`Garis bilangan lompatan kelipatan ${a} dan ${b} bertemu di titik KPK`}
          className={cn(
            'w-full select-none',
            compact
              ? fullscreen
                ? 'max-w-[360px] h-24 sm:h-28 lg:h-34 lg:max-w-[460px] xl:h-38 xl:max-w-[540px]'
                : 'max-w-[340px] h-24 sm:h-26'
              : fullscreen
                ? 'max-w-[380px] h-28 sm:h-34 sm:max-w-[480px] lg:h-40 lg:max-w-[580px] xl:h-44 xl:max-w-[680px]'
                : 'max-w-[380px] h-28 sm:h-32'
          )}
        >
          {/* Garis utama */}
          <line
            x1={leftX}
            y1={lineY}
            x2={rightX}
            y2={lineY}
            strokeWidth={3}
            strokeLinecap="round"
            className="stroke-slate-400 dark:stroke-slate-500"
          />

          {/* Lengkungan lompatan A (atas, biru) */}
          {hopsA.map((start) => {
            const x1 = toX(start);
            const x2 = toX(Math.min(start + a, kpk));
            const midX = (x1 + x2) / 2;
            return (
              <path
                key={`a-${start}`}
                d={`M ${x1.toFixed(1)} ${lineY} Q ${midX.toFixed(1)} ${lineY - 40} ${x2.toFixed(1)} ${lineY}`}
                fill="none"
                strokeWidth={2.4}
                strokeLinecap="round"
                className="stroke-sky-500 dark:stroke-sky-400"
              />
            );
          })}

          {/* Lengkungan lompatan B (bawah, oranye) */}
          {hopsB.map((start) => {
            const x1 = toX(start);
            const x2 = toX(Math.min(start + b, kpk));
            const midX = (x1 + x2) / 2;
            return (
              <path
                key={`b-${start}`}
                d={`M ${x1.toFixed(1)} ${lineY} Q ${midX.toFixed(1)} ${lineY + 40} ${x2.toFixed(1)} ${lineY}`}
                fill="none"
                strokeWidth={2.4}
                strokeLinecap="round"
                className="stroke-orange-500 dark:stroke-orange-400"
              />
            );
          })}

          {/* Titik awal 0 */}
          <circle cx={leftX} cy={lineY} r={5} className="fill-slate-700 dark:fill-slate-200" />
          <text
            x={leftX}
            y={lineY + 18}
            textAnchor="middle"
            fontSize={10.5}
            className="fill-slate-700 font-black tabular-nums dark:fill-slate-200"
          >
            0
          </text>

          {/* Label lompatan antara A (hanya kelipatan < kpk) */}
          {hopsA
            .filter((v) => v > 0)
            .map((v) => (
              <g key={`ta-${v}`}>
                <circle cx={toX(v)} cy={lineY} r={3.5} className="fill-sky-500" />
                {hopsA.length <= 7 && (
                  <text
                    x={toX(v)}
                    y={lineY - 26}
                    textAnchor="middle"
                    fontSize={9.5}
                    className="fill-sky-700 font-bold tabular-nums dark:fill-sky-300"
                  >
                    {v}
                  </text>
                )}
              </g>
            ))}

          {/* Label lompatan antara B (hanya kelipatan < kpk) */}
          {hopsB
            .filter((v) => v > 0)
            .map((v) => (
              <g key={`tb-${v}`}>
                <circle cx={toX(v)} cy={lineY} r={3.5} className="fill-orange-500" />
                {hopsB.length <= 7 && (
                  <text
                    x={toX(v)}
                    y={lineY + 34}
                    textAnchor="middle"
                    fontSize={9.5}
                    className="fill-orange-700 font-bold tabular-nums dark:fill-orange-300"
                  >
                    {v}
                  </text>
                )}
              </g>
            ))}

          {/* Titik temu KPK diberi tanda ? agar tidak membocorkan jawaban */}
          <circle
            cx={rightX}
            cy={lineY}
            r={12}
            strokeWidth={2.5}
            className="fill-emerald-500 stroke-white dark:fill-emerald-500 dark:stroke-slate-900"
          />
          <text
            x={rightX}
            y={lineY + 1}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={12}
            className="fill-white font-black"
          >
            ?
          </text>
        </svg>
      )}
    </div>
  );
}

interface FpbShareVisualProps {
  a: number;
  b: number;
  itemA: { name: string; emoji: string };
  itemB: { name: string; emoji: string };
  showVisualAid: boolean;
  compact?: boolean;
  fullscreen?: boolean;
}

export function FpbShareVisual({
  a,
  b,
  itemA,
  itemB,
  showVisualAid,
  compact = false,
  fullscreen = false,
}: FpbShareVisualProps) {
  const factorsA = getFactors(a);
  const factorsB = getFactors(b);
  const setB = new Set(factorsB);
  const setA = new Set(factorsA);

  const renderCard = (
    count: number,
    item: { name: string; emoji: string },
    factors: number[],
    otherSet: Set<number>,
    accentClass: string
  ) => (
    <div
      className={cn(
        'flex min-w-0 flex-1 flex-col items-center gap-1.5 rounded-2xl border-2 bg-white/95 shadow-xs dark:bg-slate-900/80',
        compact
          ? fullscreen
            ? 'p-2.5 lg:p-3.5 xl:p-4'
            : 'p-2'
          : fullscreen
            ? 'p-3.5 sm:p-4 xl:p-6'
            : 'p-3',
        accentClass
      )}
    >
      <div className="flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className={cn(
            compact ? 'text-xl' : 'text-2xl sm:text-3xl',
            fullscreen && (!compact ? 'xl:text-4xl' : 'lg:text-2xl xl:text-3xl')
          )}
        >
          {item.emoji}
        </span>
        <span
          className={cn(
            'font-black text-foreground tabular-nums',
            compact ? 'text-sm sm:text-base' : 'text-base sm:text-xl',
            fullscreen && (!compact ? 'xl:text-2xl' : 'lg:text-lg xl:text-xl')
          )}
        >
          {count} {item.name}
        </span>
      </div>

      {showVisualAid && (
        <div className="flex flex-wrap items-center justify-center gap-1">
          {factors.map((f) => {
            const isCommon = otherSet.has(f);
            return (
              <span
                key={f}
                className={cn(
                  'rounded-md px-1.5 py-0.5 font-extrabold tabular-nums',
                  compact ? 'text-[10px]' : 'text-[11px] sm:text-xs',
                  fullscreen && (!compact ? 'xl:px-2 xl:text-sm' : 'lg:text-xs'),
                  isCommon
                    ? 'bg-emerald-500 text-white'
                    : 'bg-muted text-muted-foreground'
                )}
              >
                {f}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div
      className={cn(
        'flex w-full flex-col gap-2 sm:flex-row',
        fullscreen
          ? compact
            ? 'max-w-lg lg:max-w-xl'
            : 'max-w-xl lg:max-w-2xl xl:max-w-3xl xl:gap-4'
          : 'max-w-lg'
      )}
    >
      {renderCard(a, itemA, factorsA, setB, 'border-sky-300 dark:border-sky-700')}
      {renderCard(b, itemB, factorsB, setA, 'border-amber-300 dark:border-amber-700')}
    </div>
  );
}
