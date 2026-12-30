'use client';

import { polarToCartesian } from '@/lib/games/geometry-angle-grade4';
import { cn } from '@/lib/utils';

interface AngleTypeSvgProps {
  degrees: number;
  baseRotation: number;
  showVisualAid: boolean;
  compact?: boolean;
  fullscreen?: boolean;
}

function buildArrowPoints(
  cx: number,
  cy: number,
  radius: number,
  angleDeg: number,
  size = 8
): string {
  const tip = polarToCartesian(cx, cy, radius, angleDeg);
  const baseMid = polarToCartesian(cx, cy, radius - size, angleDeg);
  const radPerp = ((angleDeg + 90) * Math.PI) / 180;
  const wing = size * 0.48;
  const p1 = { x: baseMid.x + wing * Math.cos(radPerp), y: baseMid.y - wing * Math.sin(radPerp) };
  const p2 = { x: baseMid.x - wing * Math.cos(radPerp), y: baseMid.y + wing * Math.sin(radPerp) };
  return `${tip.x.toFixed(1)},${tip.y.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
}

export function AngleTypeSvg({
  degrees,
  baseRotation,
  showVisualAid,
  compact = false,
  fullscreen = false,
}: AngleTypeSvgProps) {
  const viewW = 280;
  const viewH = 190;
  const cx = degrees >= 120 ? 140 : 96;
  const cy = degrees === 180 ? 105 : 138;
  const rayLen = degrees === 180 ? 102 : 106;
  const arcR = 38;

  const endAngle = baseRotation + degrees;
  const pBase = polarToCartesian(cx, cy, rayLen, baseRotation);
  const pArm = polarToCartesian(cx, cy, rayLen, endAngle);

  const arcStart = polarToCartesian(cx, cy, arcR, baseRotation);
  const arcEnd = polarToCartesian(cx, cy, arcR, endAngle);
  const largeArc = degrees > 180 ? 1 : 0;

  // Sektor & busur sudut (counter-clockwise => sweep-flag = 0)
  const sectorPath = `M ${cx} ${cy} L ${arcStart.x.toFixed(1)} ${arcStart.y.toFixed(1)} A ${arcR} ${arcR} 0 ${largeArc} 0 ${arcEnd.x.toFixed(1)} ${arcEnd.y.toFixed(1)} Z`;
  const arcPath = `M ${arcStart.x.toFixed(1)} ${arcStart.y.toFixed(1)} A ${arcR} ${arcR} 0 ${largeArc} 0 ${arcEnd.x.toFixed(1)} ${arcEnd.y.toFixed(1)}`;

  // Garis pembanding 90° tegak lurus untuk Alat Bantu Visual (tidak membocorkan jawaban)
  const ref90Angle = baseRotation + 90;
  const pRef90 = polarToCartesian(cx, cy, rayLen - 8, ref90Angle);
  const sqSize = 14;
  const sqBase = polarToCartesian(cx, cy, sqSize, baseRotation);
  const sqRef = polarToCartesian(cx, cy, sqSize, ref90Angle);
  const sqCorner = {
    x: sqBase.x + (sqRef.x - cx),
    y: sqBase.y + (sqRef.y - cy),
  };

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      role="img"
      aria-label="Gambar sudut untuk menentukan jenis sudut"
      className={cn(
        'w-full select-none',
        compact
          ? fullscreen
            ? 'max-w-[280px] h-28 min-[400px]:h-32 sm:h-38 lg:h-48 lg:max-w-[380px] xl:h-56 xl:max-w-[440px] 2xl:h-64 2xl:max-w-[480px]'
            : 'max-w-[280px] h-28 min-[400px]:h-32 sm:h-36'
          : fullscreen
            ? 'max-w-[300px] h-40 sm:h-52 sm:max-w-[360px] lg:h-60 lg:max-w-[430px] xl:h-72 xl:max-w-[500px] 2xl:h-80 2xl:max-w-[560px]'
            : 'max-w-[280px] h-40 sm:h-48 lg:h-52'
      )}
    >
      {/* Latar halus */}
      <rect
        x={12}
        y={10}
        width={viewW - 24}
        height={viewH - 20}
        rx={16}
        className="fill-amber-50/60 stroke-amber-200/80 dark:fill-amber-950/20 dark:stroke-amber-800/40"
        strokeWidth={1.2}
      />

      {/* Sektor bukaan sudut */}
      <path
        d={sectorPath}
        className="fill-amber-300/45 dark:fill-amber-500/25"
      />
      <path
        d={arcPath}
        fill="none"
        strokeWidth={3}
        className="stroke-amber-500 dark:stroke-amber-400"
      />

      {/* Garis bantu 90° putus-putus */}
      {showVisualAid && (
        <g>
          <polyline
            points={`${sqBase.x.toFixed(1)},${sqBase.y.toFixed(1)} ${sqCorner.x.toFixed(1)},${sqCorner.y.toFixed(1)} ${sqRef.x.toFixed(1)},${sqRef.y.toFixed(1)}`}
            fill="none"
            strokeWidth={1.6}
            strokeDasharray="3 2"
            className="stroke-sky-500/75 dark:stroke-sky-400/75"
          />
          <line
            x1={cx}
            y1={cy}
            x2={pRef90.x}
            y2={pRef90.y}
            strokeWidth={1.8}
            strokeDasharray="5 4"
            className="stroke-sky-500/80 dark:stroke-sky-400/80"
          />
          <text
            x={pRef90.x}
            y={pRef90.y - 9}
            textAnchor="middle"
            fontSize={10.5}
            className="fill-sky-700 font-bold dark:fill-sky-300"
          >
            90°
          </text>
        </g>
      )}

      {/* Sinar dasar */}
      <line
        x1={cx}
        y1={cy}
        x2={pBase.x}
        y2={pBase.y}
        strokeWidth={4}
        strokeLinecap="round"
        className="stroke-slate-800 dark:stroke-slate-100"
      />
      <polygon
        points={buildArrowPoints(cx, cy, rayLen + 4, baseRotation)}
        className="fill-slate-800 dark:fill-slate-100"
      />

      {/* Sinar kedua */}
      <line
        x1={cx}
        y1={cy}
        x2={pArm.x}
        y2={pArm.y}
        strokeWidth={4}
        strokeLinecap="round"
        className="stroke-rose-600 dark:stroke-rose-400"
      />
      <polygon
        points={buildArrowPoints(cx, cy, rayLen + 4, endAngle)}
        className="fill-rose-600 dark:fill-rose-400"
      />

      {/* Titik sudut */}
      <circle
        cx={cx}
        cy={cy}
        r={6}
        strokeWidth={2.5}
        className="fill-white stroke-slate-800 dark:fill-slate-900 dark:stroke-slate-100"
      />
    </svg>
  );
}

interface ProtractorAngleSvgProps {
  degrees: number;
  showVisualAid: boolean;
  compact?: boolean;
  fullscreen?: boolean;
}

const MAJOR_LABELS = [0, 30, 60, 90, 120, 150, 180] as const;

export function ProtractorAngleSvg({
  degrees,
  showVisualAid,
  compact = false,
  fullscreen = false,
}: ProtractorAngleSvgProps) {
  const viewW = 320;
  const viewH = 188;
  const cx = 160;
  const cy = 158;
  const outerR = 132;
  const innerR = 96;
  const wedgeR = 88;

  const baseRight = polarToCartesian(cx, cy, outerR, 0);
  const baseLeft = polarToCartesian(cx, cy, outerR, 180);

  // Setengah lingkaran bodi busur derajat
  const bodyPath = `M ${baseRight.x} ${baseRight.y} A ${outerR} ${outerR} 0 0 0 ${baseLeft.x} ${baseLeft.y} Z`;

  // Sektor sudut dari 0° (kanan) ke degrees (berlawanan jarum jam => sweep-flag = 0)
  const wedgeStart = polarToCartesian(cx, cy, wedgeR, 0);
  const wedgeEnd = polarToCartesian(cx, cy, wedgeR, degrees);
  const wedgePath = `M ${cx} ${cy} L ${wedgeStart.x.toFixed(1)} ${wedgeStart.y.toFixed(1)} A ${wedgeR} ${wedgeR} 0 0 0 ${wedgeEnd.x.toFixed(1)} ${wedgeEnd.y.toFixed(1)} Z`;

  const rayTip = polarToCartesian(cx, cy, outerR - 4, degrees);
  const rimDot = polarToCartesian(cx, cy, outerR - 2, degrees);

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      role="img"
      aria-label="Busur derajat menunjukkan sudut yang harus diukur"
      className={cn(
        'w-full select-none',
        compact
          ? fullscreen
            ? 'max-w-[320px] h-30 min-[400px]:h-34 sm:h-40 lg:h-48 lg:max-w-[420px] xl:h-58 xl:max-w-[490px] 2xl:h-66 2xl:max-w-[560px]'
            : 'max-w-[320px] h-30 min-[400px]:h-34 sm:h-40'
          : fullscreen
            ? 'max-w-[340px] h-44 sm:h-54 sm:max-w-[420px] lg:h-62 lg:max-w-[500px] xl:h-74 xl:max-w-[600px] 2xl:h-84 2xl:max-w-[680px]'
            : 'max-w-[320px] h-44 sm:h-52 lg:h-56'
      )}
    >
      {/* Badan busur derajat */}
      <path
        d={bodyPath}
        strokeWidth={2}
        className="fill-sky-50/90 stroke-slate-400 dark:fill-slate-800/80 dark:stroke-slate-500"
      />

      {/* Sektor sudut yang diukur */}
      <path
        d={wedgePath}
        className={cn(
          showVisualAid
            ? 'fill-rose-400/35 dark:fill-rose-500/35'
            : 'fill-sky-400/25 dark:fill-sky-500/25'
        )}
      />

      {/* Busur pembatas dalam */}
      <path
        d={`M ${cx + innerR} ${cy} A ${innerR} ${innerR} 0 0 0 ${cx - innerR} ${cy}`}
        fill="none"
        strokeWidth={1.2}
        className="stroke-slate-300 dark:stroke-slate-600"
      />

      {/* Skala garis tiap 5°, 10°, dan 30° */}
      {Array.from({ length: 37 }, (_, i) => {
        const deg = i * 5;
        const isMajor = deg % 30 === 0;
        const isTen = deg % 10 === 0;
        const tickLen = isMajor ? 14 : isTen ? 10 : 5;
        const pOuter = polarToCartesian(cx, cy, outerR, deg);
        const pInner = polarToCartesian(cx, cy, outerR - tickLen, deg);
        return (
          <line
            key={deg}
            x1={pOuter.x}
            y1={pOuter.y}
            x2={pInner.x}
            y2={pInner.y}
            strokeWidth={isMajor ? 2 : isTen ? 1.3 : 0.85}
            className={
              isMajor
                ? 'stroke-slate-700 dark:stroke-slate-200'
                : 'stroke-slate-500/80 dark:stroke-slate-400/80'
            }
          />
        );
      })}

      {/* Label angka utama (skala dalam mulai 0° dari kanan) */}
      {MAJOR_LABELS.map((deg) => {
        const pos = polarToCartesian(cx, cy, outerR - 25, deg);
        const posOuter = polarToCartesian(cx, cy, outerR + 12, deg);
        const complement = 180 - deg;
        const isTargetLabel = showVisualAid && deg === degrees;
        return (
          <g key={`lbl-${deg}`}>
            <text
              x={pos.x}
              y={pos.y + 1}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={deg === 90 ? 11.5 : 10.5}
              className={cn(
                'tabular-nums',
                isTargetLabel
                  ? 'fill-rose-600 font-black dark:fill-rose-300'
                  : 'fill-slate-800 font-extrabold dark:fill-slate-100'
              )}
            >
              {deg}
            </text>
            {deg !== 90 && (
              <text
                x={posOuter.x}
                y={posOuter.y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={8.5}
                className="fill-slate-400 font-semibold tabular-nums dark:fill-slate-500"
              >
                {complement}
              </text>
            )}
          </g>
        );
      })}

      {/* Sinar dasar 0° (kanan) */}
      <line
        x1={cx}
        y1={cy}
        x2={cx + outerR - 4}
        y2={cy}
        strokeWidth={3.2}
        strokeLinecap="round"
        className="stroke-emerald-600 dark:stroke-emerald-400"
      />

      {/* Sinar target sudut */}
      <line
        x1={cx}
        y1={cy}
        x2={rayTip.x}
        y2={rayTip.y}
        strokeWidth={3.4}
        strokeLinecap="round"
        className="stroke-rose-600 dark:stroke-rose-400"
      />

      {/* Penanda titik sorot pada skala target saat Alat Bantu Visual aktif */}
      {showVisualAid && (
        <circle
          cx={rimDot.x}
          cy={rimDot.y}
          r={5}
          strokeWidth={2}
          className="fill-rose-500 stroke-white dark:fill-rose-400 dark:stroke-slate-900"
        />
      )}

      {/* Titik pusat busur derajat */}
      <circle
        cx={cx}
        cy={cy}
        r={5}
        strokeWidth={2}
        className="fill-white stroke-slate-800 dark:fill-slate-900 dark:stroke-slate-100"
      />

      {/* Label kecil 0° mulai baca */}
      {showVisualAid && (
        <text
          x={cx + outerR + 12}
          y={cy + 14}
          textAnchor="middle"
          fontSize={9}
          className="fill-emerald-700 font-black dark:fill-emerald-300"
        >
          mulai
        </text>
      )}
    </svg>
  );
}
