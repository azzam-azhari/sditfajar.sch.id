'use client';

import {
  formatMeasure,
  type BlueprintTheme,
  type MeasureUnit,
} from '@/lib/games/geometry-angle-grade4';
import { cn } from '@/lib/utils';

type RectVisualMode = 'perimeter' | 'area' | 'missing';

interface RectBlueprintVisualProps {
  mode: RectVisualMode;
  width: number;
  height: number;
  unit: MeasureUnit;
  theme: BlueprintTheme;
  isSquare?: boolean;
  knownMetric?: 'area' | 'perimeter';
  knownValue?: number;
  missingAxis?: 'width' | 'height';
  showVisualAid: boolean;
  compact?: boolean;
  fullscreen?: boolean;
}

const THEME_FILL: Record<BlueprintTheme, string> = {
  garden: 'fill-emerald-100/85 dark:fill-emerald-950/55',
  mosque: 'fill-teal-100/85 dark:fill-teal-950/55',
  classroom: 'fill-sky-100/85 dark:fill-sky-950/55',
  library: 'fill-amber-100/85 dark:fill-amber-950/55',
  field: 'fill-lime-100/85 dark:fill-lime-950/55',
};

const THEME_STROKE: Record<BlueprintTheme, string> = {
  garden: 'stroke-emerald-600 dark:stroke-emerald-400',
  mosque: 'stroke-teal-600 dark:stroke-teal-400',
  classroom: 'stroke-sky-600 dark:stroke-sky-400',
  library: 'stroke-amber-600 dark:stroke-amber-400',
  field: 'stroke-lime-600 dark:stroke-lime-400',
};

function DimensionPill({
  x,
  y,
  text,
  tone = 'default',
}: {
  x: number;
  y: number;
  text: string;
  tone?: 'default' | 'accent' | 'missing';
}) {
  const pillW = Math.max(38, text.length * 8 + 14);
  const pillH = 22;

  const rectClass =
    tone === 'missing'
      ? 'fill-amber-400 stroke-amber-600 dark:fill-amber-500 dark:stroke-amber-300'
      : tone === 'accent'
        ? 'fill-emerald-500 stroke-emerald-700 dark:fill-emerald-600 dark:stroke-emerald-300'
        : 'fill-white stroke-slate-300 dark:fill-slate-900 dark:stroke-slate-600';

  const textClass =
    tone === 'missing'
      ? 'fill-amber-950 font-black'
      : tone === 'accent'
        ? 'fill-white font-black'
        : 'fill-slate-800 font-extrabold dark:fill-slate-100';

  return (
    <g transform={`translate(${x}, ${y})`}>
      <rect
        x={-pillW / 2}
        y={-pillH / 2}
        width={pillW}
        height={pillH}
        rx={7}
        strokeWidth={1.5}
        className={rectClass}
      />
      <text
        x={0}
        y={1}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={12}
        className={cn('tabular-nums select-none', textClass)}
      >
        {text}
      </text>
    </g>
  );
}

export function RectBlueprintVisual({
  mode,
  width,
  height,
  unit,
  theme,
  isSquare = false,
  knownMetric,
  knownValue,
  missingAxis,
  showVisualAid,
  compact = false,
  fullscreen = false,
}: RectBlueprintVisualProps) {
  const viewW = 300;
  const viewH = 200;
  const maxBoxW = 166;
  const maxBoxH = 114;

  // Hitung ukuran proporsional agar persegi & persegi panjang tidak gepeng
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const cellSize = Math.min(maxBoxW / safeW, maxBoxH / safeH);
  const boxW = Math.max(76, safeW * cellSize);
  const boxH = Math.max(58, safeH * cellSize);
  const x = (viewW - boxW) / 2;
  const y = (viewH - boxH) / 2;

  const wLabel = formatMeasure(width, unit, false);
  const hLabel = formatMeasure(height, unit, false);

  const showTopLabel = true;
  const showLeftLabel =
    mode === 'perimeter' ? (showVisualAid ? true : !isSquare) : true;
  const showBottomLabel = mode === 'perimeter' && showVisualAid;
  const showRightLabel = mode === 'perimeter' && showVisualAid;

  const topText =
    mode === 'missing' && missingAxis === 'width' ? '?' : wLabel;
  const leftText =
    mode === 'missing' && missingAxis === 'height' ? '?' : hLabel;

  const topTone =
    mode === 'missing' && missingAxis === 'width'
      ? 'missing'
      : mode === 'perimeter' && showVisualAid
        ? 'accent'
        : 'default';
  const leftTone =
    mode === 'missing' && missingAxis === 'height'
      ? 'missing'
      : mode === 'perimeter' && showVisualAid
        ? 'accent'
        : 'default';

  const centerBadgeText =
    mode === 'missing' && knownMetric && knownValue !== undefined
      ? knownMetric === 'area'
        ? `L = ${formatMeasure(knownValue, unit, true)}`
        : `K = ${formatMeasure(knownValue, unit, false)}`
      : null;

  const gridCols = mode === 'area' && showVisualAid ? safeW : 0;
  const gridRows = mode === 'area' && showVisualAid ? safeH : 0;

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      role="img"
      aria-label={`Denah bangun ${isSquare ? 'persegi' : 'persegi panjang'} berukuran ${wLabel} kali ${hLabel}`}
      className={cn(
        'w-full select-none',
        compact
          ? fullscreen
            ? 'max-w-[300px] h-28 min-[400px]:h-32 sm:h-38 lg:h-48 lg:max-w-[400px] xl:h-56 xl:max-w-[460px] 2xl:h-64 2xl:max-w-[520px]'
            : 'max-w-[300px] h-28 min-[400px]:h-32 sm:h-36'
          : fullscreen
            ? 'max-w-[320px] h-40 sm:h-52 sm:max-w-[380px] lg:h-60 lg:max-w-[460px] xl:h-72 xl:max-w-[540px] 2xl:h-80 2xl:max-w-[600px]'
            : 'max-w-[300px] h-40 sm:h-48 lg:h-52'
      )}
    >
      {/* Bayangan halus denah */}
      <rect
        x={x + 4}
        y={y + 5}
        width={boxW}
        height={boxH}
        rx={6}
        className="fill-slate-900/10 dark:fill-black/35"
      />

      {/* Bidang utama */}
      <rect
        x={x}
        y={y}
        width={boxW}
        height={boxH}
        rx={5}
        strokeWidth={mode === 'perimeter' ? 4 : 2.5}
        className={cn(THEME_FILL[theme], THEME_STROKE[theme])}
      />

      {/* Grid petak satuan 1×1 saat mode Luas + Alat Bantu Visual */}
      {gridCols > 1 &&
        Array.from({ length: gridCols - 1 }, (_, i) => {
          const lx = x + ((i + 1) * boxW) / gridCols;
          return (
            <line
              key={`vc-${i}`}
              x1={lx}
              y1={y}
              x2={lx}
              y2={y + boxH}
              strokeWidth={1.1}
              className="stroke-sky-600/45 dark:stroke-sky-300/45"
            />
          );
        })}
      {gridRows > 1 &&
        Array.from({ length: gridRows - 1 }, (_, i) => {
          const ly = y + ((i + 1) * boxH) / gridRows;
          return (
            <line
              key={`hr-${i}`}
              x1={x}
              y1={ly}
              x2={x + boxW}
              y2={ly}
              strokeWidth={1.1}
              className="stroke-sky-600/45 dark:stroke-sky-300/45"
            />
          );
        })}

      {/* Sorotan pagar keliling saat mode Keliling + Alat Bantu Visual */}
      {mode === 'perimeter' && showVisualAid && (
        <rect
          x={x - 3}
          y={y - 3}
          width={boxW + 6}
          height={boxH + 6}
          rx={7}
          fill="none"
          strokeWidth={2}
          strokeDasharray="6 4"
          className="stroke-emerald-500 dark:stroke-emerald-300"
        />
      )}

      {/* Tanda sama sisi untuk persegi */}
      {isSquare && mode !== 'missing' && (
        <g className={cn('stroke-slate-700 dark:stroke-slate-200')} strokeWidth={2}>
          <line x1={x + boxW / 2} y1={y - 5} x2={x + boxW / 2} y2={y + 5} />
          <line x1={x + boxW / 2} y1={y + boxH - 5} x2={x + boxW / 2} y2={y + boxH + 5} />
          <line x1={x - 5} y1={y + boxH / 2} x2={x + 5} y2={y + boxH / 2} />
          <line x1={x + boxW - 5} y1={y + boxH / 2} x2={x + boxW + 5} y2={y + boxH / 2} />
        </g>
      )}

      {/* Badge tengah untuk soal sisi hilang */}
      {centerBadgeText && (
        <g transform={`translate(${viewW / 2}, ${viewH / 2})`}>
          <rect
            x={-Math.max(50, centerBadgeText.length * 4.5 + 14)}
            y={-14}
            width={Math.max(100, centerBadgeText.length * 9 + 28)}
            height={28}
            rx={10}
            className="fill-white/95 stroke-violet-400 dark:fill-slate-900/95 dark:stroke-violet-500"
            strokeWidth={1.8}
          />
          <text
            x={0}
            y={1}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={13}
            className="fill-violet-800 font-black tabular-nums dark:fill-violet-200"
          >
            {centerBadgeText}
          </text>
        </g>
      )}

      {/* Label jumlah petak di tengah saat mode Luas + visual aid */}
      {mode === 'area' && !showVisualAid && (
        <text
          x={viewW / 2}
          y={viewH / 2}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={14}
          className="fill-sky-800/70 font-black dark:fill-sky-200/70"
        >
          L = ?
        </text>
      )}

      {/* Label dimensi sisi */}
      {showTopLabel && (
        <DimensionPill x={viewW / 2} y={y - 20} text={topText} tone={topTone} />
      )}
      {showBottomLabel && (
        <DimensionPill x={viewW / 2} y={y + boxH + 20} text={wLabel} tone="accent" />
      )}
      {showLeftLabel && (
        <DimensionPill x={x - 32} y={viewH / 2} text={leftText} tone={leftTone} />
      )}
      {showRightLabel && (
        <DimensionPill x={x + boxW + 32} y={viewH / 2} text={hLabel} tone="accent" />
      )}
    </svg>
  );
}
