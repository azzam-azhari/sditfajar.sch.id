'use client';

import { formatCm } from '@/lib/games/solid-stats-grade6';
import { cn } from '@/lib/utils';

interface IsometricBoxSvgProps {
  length: number;
  width: number;
  height: number;
  isCube?: boolean;
  badgeText?: string;
  missingAxis?: 'length' | 'width' | 'height';
  showVisualAid: boolean;
  compact?: boolean;
  fullscreen?: boolean;
}

function DimPill({
  x,
  y,
  text,
  missing = false,
}: {
  x: number;
  y: number;
  text: string;
  missing?: boolean;
}) {
  const pillW = Math.max(36, text.length * 7.6 + 12);
  const pillH = 20;
  return (
    <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}>
      <rect
        x={-pillW / 2}
        y={-pillH / 2}
        width={pillW}
        height={pillH}
        rx={6}
        strokeWidth={1.5}
        className={
          missing
            ? 'fill-amber-400 stroke-amber-600 dark:fill-amber-500 dark:stroke-amber-300'
            : 'fill-white stroke-slate-300 dark:fill-slate-900 dark:stroke-slate-600'
        }
      />
      <text
        x={0}
        y={1}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={11.5}
        className={cn(
          'tabular-nums select-none',
          missing
            ? 'fill-amber-950 font-black'
            : 'fill-slate-800 font-extrabold dark:fill-slate-100'
        )}
      >
        {text}
      </text>
    </g>
  );
}

export function IsometricBoxSvg({
  length,
  width,
  height,
  isCube = false,
  badgeText,
  missingAxis,
  showVisualAid,
  compact = false,
  fullscreen = false,
}: IsometricBoxSvgProps) {
  const viewW = 320;
  const viewH = 212;
  const ux = 0.86;
  const uy = 0.42;
  const vx = -0.78;
  const vy = 0.44;
  const hz = 0.96;

  // Proyeksi mentah tanpa skala untuk menghitung bounding box eksak
  const rawProject = (x: number, y: number, z: number) => ({
    x: x * ux + y * vx,
    y: x * uy + y * vy - z * hz,
  });

  const corners = [
    rawProject(0, 0, 0),
    rawProject(length, 0, 0),
    rawProject(length, width, 0),
    rawProject(0, width, 0),
    rawProject(0, 0, height),
    rawProject(length, 0, height),
    rawProject(length, width, height),
    rawProject(0, width, height),
  ];

  const minX = Math.min(...corners.map((c) => c.x));
  const maxX = Math.max(...corners.map((c) => c.x));
  const minY = Math.min(...corners.map((c) => c.y));
  const maxY = Math.max(...corners.map((c) => c.y));

  const rawW = Math.max(1, maxX - minX);
  const rawH = Math.max(1, maxY - minY);
  const scale = Math.min(184 / rawW, 128 / rawH);

  const drawW = rawW * scale;
  const drawH = rawH * scale;
  const offsetX = (viewW - drawW) / 2 - minX * scale - 6;
  const offsetY = (viewH - drawH) / 2 - minY * scale + (badgeText ? 10 : 0);

  const pt = (x: number, y: number, z: number) => {
    const r = rawProject(x, y, z);
    return { x: offsetX + r.x * scale, y: offsetY + r.y * scale };
  };

  const pStr = (p: { x: number; y: number }) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`;

  const backBot = pt(0, 0, 0);
  const rightBot = pt(length, 0, 0);
  const frontBot = pt(length, width, 0);
  const leftBot = pt(0, width, 0);

  const backTop = pt(0, 0, height);
  const rightTop = pt(length, 0, height);
  const frontTop = pt(length, width, height);
  const leftTop = pt(0, width, height);

  const showUnitGrid = showVisualAid && Math.max(length, width, height) <= 5;

  const pLabel = missingAxis === 'length' ? '?' : formatCm(length);
  const wLabel = missingAxis === 'width' ? '?' : formatCm(width);
  const hLabel = missingAxis === 'height' ? '?' : formatCm(height);

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      role="img"
      aria-label={`Bangun ruang ${isCube ? 'kubus' : 'balok'} 3D ukuran ${length} kali ${width} kali ${height} cm`}
      className={cn(
        'w-full select-none',
        compact
          ? fullscreen
            ? 'max-w-[300px] h-32 min-[400px]:h-36 sm:h-40 lg:h-50 lg:max-w-[400px] xl:h-58 xl:max-w-[470px] 2xl:h-66 2xl:max-w-[540px]'
            : 'max-w-[300px] h-32 min-[400px]:h-34 sm:h-38'
          : fullscreen
            ? 'max-w-[320px] h-44 sm:h-54 sm:max-w-[400px] lg:h-64 lg:max-w-[480px] xl:h-76 xl:max-w-[560px] 2xl:h-84 2xl:max-w-[640px]'
            : 'max-w-[320px] h-44 sm:h-52'
      )}
    >
      {/* Badge Volume di atas bila ada (soal sisi hilang) */}
      {badgeText && (
        <g transform={`translate(${viewW / 2}, 18)`}>
          <rect
            x={-Math.max(54, badgeText.length * 4.4 + 14)}
            y={-12}
            width={Math.max(108, badgeText.length * 8.8 + 28)}
            height={24}
            rx={9}
            className="fill-sky-100 stroke-sky-400 dark:fill-sky-950/80 dark:stroke-sky-600"
            strokeWidth={1.6}
          />
          <text
            x={0}
            y={1}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={12}
            className="fill-sky-900 font-black tabular-nums dark:fill-sky-100"
          >
            {badgeText}
          </text>
        </g>
      )}

      {/* Sisi depan-kiri (sedang) */}
      <polygon
        points={`${pStr(leftBot)} ${pStr(frontBot)} ${pStr(frontTop)} ${pStr(leftTop)}`}
        className={
          isCube
            ? 'fill-emerald-400/80 stroke-emerald-700 dark:fill-emerald-600/80 dark:stroke-emerald-300'
            : 'fill-sky-400/80 stroke-sky-700 dark:fill-sky-600/80 dark:stroke-sky-300'
        }
        strokeWidth={2}
        strokeLinejoin="round"
      />

      {/* Sisi depan-kanan (gelap) */}
      <polygon
        points={`${pStr(rightBot)} ${pStr(frontBot)} ${pStr(frontTop)} ${pStr(rightTop)}`}
        className={
          isCube
            ? 'fill-emerald-600/80 stroke-emerald-800 dark:fill-emerald-800/85 dark:stroke-emerald-300'
            : 'fill-sky-600/80 stroke-sky-800 dark:fill-sky-800/85 dark:stroke-sky-300'
        }
        strokeWidth={2}
        strokeLinejoin="round"
      />

      {/* Sisi atas (terang) */}
      <polygon
        points={`${pStr(backTop)} ${pStr(rightTop)} ${pStr(frontTop)} ${pStr(leftTop)}`}
        className={
          isCube
            ? 'fill-emerald-200/90 stroke-emerald-700 dark:fill-emerald-400/75 dark:stroke-emerald-200'
            : 'fill-sky-200/90 stroke-sky-700 dark:fill-sky-400/75 dark:stroke-sky-200'
        }
        strokeWidth={2}
        strokeLinejoin="round"
      />

      {/* Garis rusuk dalam putus-putus saat Alat Bantu Visual aktif */}
      {showVisualAid && (
        <g
          strokeWidth={1.6}
          strokeDasharray="4 4"
          className="stroke-slate-900/45 dark:stroke-white/50"
        >
          <line x1={backBot.x} y1={backBot.y} x2={backTop.x} y2={backTop.y} />
          <line x1={backBot.x} y1={backBot.y} x2={leftBot.x} y2={leftBot.y} />
          <line x1={backBot.x} y1={backBot.y} x2={rightBot.x} y2={rightBot.y} />
        </g>
      )}

      {/* Kisi kubus satuan saat ukuran kecil + Alat Bantu Visual aktif */}
      {showUnitGrid && (
        <g strokeWidth={0.9} className="stroke-white/65 dark:stroke-slate-900/45">
          {/* Garis pada sisi atas */}
          {Array.from({ length: length - 1 }, (_, i) => {
            const a = pt(i + 1, 0, height);
            const b = pt(i + 1, width, height);
            return <line key={`tx-${i}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
          })}
          {Array.from({ length: width - 1 }, (_, i) => {
            const a = pt(0, i + 1, height);
            const b = pt(length, i + 1, height);
            return <line key={`ty-${i}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
          })}
          {/* Garis pada sisi depan-kiri */}
          {Array.from({ length: length - 1 }, (_, i) => {
            const a = pt(i + 1, width, 0);
            const b = pt(i + 1, width, height);
            return <line key={`lx-${i}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
          })}
          {Array.from({ length: height - 1 }, (_, i) => {
            const a = pt(0, width, i + 1);
            const b = pt(length, width, i + 1);
            return <line key={`lz-${i}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
          })}
          {/* Garis pada sisi depan-kanan */}
          {Array.from({ length: width - 1 }, (_, i) => {
            const a = pt(length, i + 1, 0);
            const b = pt(length, i + 1, height);
            return <line key={`ry-${i}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
          })}
          {Array.from({ length: height - 1 }, (_, i) => {
            const a = pt(length, 0, i + 1);
            const b = pt(length, width, i + 1);
            return <line key={`rz-${i}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
          })}
        </g>
      )}

      {/* Label dimensi: panjang (kiri bawah), lebar (kanan bawah), tinggi (kanan vertikal) */}
      <DimPill
        x={(leftBot.x + frontBot.x) / 2 - 20}
        y={(leftBot.y + frontBot.y) / 2 + 16}
        text={pLabel}
        missing={missingAxis === 'length'}
      />
      {!isCube && (
        <>
          <DimPill
            x={(rightBot.x + frontBot.x) / 2 + 20}
            y={(rightBot.y + frontBot.y) / 2 + 16}
            text={wLabel}
            missing={missingAxis === 'width'}
          />
          <DimPill
            x={rightBot.x + 28}
            y={(rightBot.y + rightTop.y) / 2}
            text={hLabel}
            missing={missingAxis === 'height'}
          />
        </>
      )}
    </svg>
  );
}
