'use client';

import { formatMeasure, type MeasureUnit } from '@/lib/games/geometry-angle-grade4';
import { cn } from '@/lib/utils';

interface CompositeLVisualProps {
  outerWidth: number;
  outerHeight: number;
  topWidth: number;
  bottomHeight: number;
  unit: MeasureUnit;
  showVisualAid: boolean;
  compact?: boolean;
  fullscreen?: boolean;
}

function LabelBadge({
  x,
  y,
  text,
}: {
  x: number;
  y: number;
  text: string;
}) {
  const pillW = Math.max(36, text.length * 7.8 + 12);
  const pillH = 20;
  return (
    <g transform={`translate(${x}, ${y})`}>
      <rect
        x={-pillW / 2}
        y={-pillH / 2}
        width={pillW}
        height={pillH}
        rx={6}
        strokeWidth={1.4}
        className="fill-white stroke-slate-300 dark:fill-slate-900 dark:stroke-slate-600"
      />
      <text
        x={0}
        y={1}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={11.5}
        className="fill-slate-800 font-extrabold tabular-nums select-none dark:fill-slate-100"
      >
        {text}
      </text>
    </g>
  );
}

export function CompositeLVisual({
  outerWidth,
  outerHeight,
  topWidth,
  bottomHeight,
  unit,
  showVisualAid,
  compact = false,
  fullscreen = false,
}: CompositeLVisualProps) {
  const viewW = 300;
  const viewH = 206;
  const maxDrawW = 176;
  const maxDrawH = 126;

  const cell = Math.min(maxDrawW / outerWidth, maxDrawH / outerHeight);
  const totalW = outerWidth * cell;
  const totalH = outerHeight * cell;
  const originX = (viewW - totalW) / 2;
  const originY = (viewH - totalH) / 2;

  const topHeight = outerHeight - bottomHeight;
  const topWpx = topWidth * cell;
  const topHpx = topHeight * cell;
  const bottomHpx = bottomHeight * cell;
  const cutY = originY + topHpx;

  // 6 titik poligon L (searah jarum jam dari kiri atas)
  const points = [
    `${originX},${originY}`,
    `${originX + topWpx},${originY}`,
    `${originX + topWpx},${cutY}`,
    `${originX + totalW},${cutY}`,
    `${originX + totalW},${originY + totalH}`,
    `${originX},${originY + totalH}`,
  ].join(' ');

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      role="img"
      aria-label={`Bangun gabungan huruf L ukuran luar ${outerWidth} kali ${outerHeight} ${unit}`}
      className={cn(
        'w-full select-none',
        compact
          ? fullscreen
            ? 'max-w-[300px] h-30 min-[400px]:h-34 sm:h-38 lg:h-48 lg:max-w-[400px] xl:h-56 xl:max-w-[460px] 2xl:h-64 2xl:max-w-[520px]'
            : 'max-w-[300px] h-30 min-[400px]:h-34 sm:h-38'
          : fullscreen
            ? 'max-w-[320px] h-44 sm:h-52 sm:max-w-[380px] lg:h-60 lg:max-w-[460px] xl:h-72 xl:max-w-[540px] 2xl:h-80 2xl:max-w-[600px]'
            : 'max-w-[300px] h-44 sm:h-50 lg:h-54'
      )}
    >
      {/* Bayangan */}
      <polygon
        points={points}
        transform="translate(3, 4)"
        className="fill-slate-900/10 dark:fill-black/35"
      />

      {/* Isi dasar ketika Alat Bantu Visual mati */}
      {!showVisualAid && (
        <polygon
          points={points}
          className="fill-violet-100/85 dark:fill-violet-950/55"
        />
      )}

      {/* Dekomposisi Bagian A (atas) & Bagian B (bawah) saat Alat Bantu Visual aktif */}
      {showVisualAid && (
        <>
          <rect
            x={originX}
            y={originY}
            width={topWpx}
            height={topHpx}
            className="fill-sky-200/80 dark:fill-sky-900/55"
          />
          <rect
            x={originX}
            y={cutY}
            width={totalW}
            height={bottomHpx}
            className="fill-amber-200/80 dark:fill-amber-900/55"
          />

          {/* Grid petak satuan */}
          {Array.from({ length: outerWidth - 1 }, (_, i) => {
            const gx = originX + (i + 1) * cell;
            const yStart = i + 1 < topWidth ? originY : cutY;
            return (
              <line
                key={`gx-${i}`}
                x1={gx}
                y1={yStart}
                x2={gx}
                y2={originY + totalH}
                strokeWidth={0.9}
                className="stroke-slate-700/25 dark:stroke-slate-200/25"
              />
            );
          })}
          {Array.from({ length: outerHeight - 1 }, (_, i) => {
            const gy = originY + (i + 1) * cell;
            const xEnd = i + 1 < topHeight ? originX + topWpx : originX + totalW;
            return (
              <line
                key={`gy-${i}`}
                x1={originX}
                y1={gy}
                x2={xEnd}
                y2={gy}
                strokeWidth={0.9}
                className="stroke-slate-700/25 dark:stroke-slate-200/25"
              />
            );
          })}

          {/* Garis potong pemisah A & B */}
          <line
            x1={originX}
            y1={cutY}
            x2={originX + topWpx}
            y2={cutY}
            strokeWidth={2.2}
            strokeDasharray="5 3"
            className="stroke-violet-700 dark:stroke-violet-300"
          />

          <text
            x={originX + topWpx / 2}
            y={originY + topHpx / 2}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={13}
            className="fill-sky-900 font-black dark:fill-sky-100"
          >
            A
          </text>
          <text
            x={originX + totalW / 2}
            y={cutY + bottomHpx / 2}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={13}
            className="fill-amber-900 font-black dark:fill-amber-100"
          >
            B
          </text>
        </>
      )}

      {/* Garis tepi luar poligon L */}
      <polygon
        points={points}
        fill="none"
        strokeWidth={2.6}
        strokeLinejoin="round"
        className="stroke-violet-600 dark:stroke-violet-400"
      />

      {/* 4 label dimensi yang tidak bertabrakan */}
      <LabelBadge
        x={originX + topWpx / 2}
        y={originY - 18}
        text={formatMeasure(topWidth, unit)}
      />
      <LabelBadge
        x={originX + totalW / 2}
        y={originY + totalH + 18}
        text={formatMeasure(outerWidth, unit)}
      />
      <LabelBadge
        x={originX - 28}
        y={originY + totalH / 2}
        text={formatMeasure(outerHeight, unit)}
      />
      <LabelBadge
        x={originX + totalW + 28}
        y={cutY + bottomHpx / 2}
        text={formatMeasure(bottomHeight, unit)}
      />
    </svg>
  );
}
