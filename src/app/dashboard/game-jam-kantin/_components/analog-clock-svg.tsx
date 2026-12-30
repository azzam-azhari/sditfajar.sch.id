'use client';

import { calculateClockAngles } from '@/lib/games/clock-canteen-grade2';
import { cn } from '@/lib/utils';

interface AnalogClockSvgProps {
  hour: number;
  minute: number;
  showVisualAid: boolean;
  compact?: boolean;
  fullscreen?: boolean;
  className?: string;
}

const CENTER = 110;
const DIAL_RADIUS = 84;
const TICK_OUTER = 80;
const NUMBER_RADIUS = 64;
const OUTER_BADGE_RADIUS_X = 108; // rim 88 + 4 gap + 16 half-width
const OUTER_BADGE_RADIUS_Y = 102; // rim 88 + 4 gap + 10 half-height

const TICKS = Array.from({ length: 60 }, (_, idx) => {
  const angleDeg = idx * 6;
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const isMajor = idx % 5 === 0;
  const inner = isMajor ? 70 : 75;
  return {
    idx,
    isMajor,
    x1: CENTER + inner * Math.cos(rad),
    y1: CENTER + inner * Math.sin(rad),
    x2: CENTER + TICK_OUTER * Math.cos(rad),
    y2: CENTER + TICK_OUTER * Math.sin(rad),
  };
});

const NUMBERS = Array.from({ length: 12 }, (_, idx) => {
  const num = idx + 1;
  const angleDeg = num * 30;
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    num,
    x: CENTER + NUMBER_RADIUS * Math.cos(rad),
    y: CENTER + NUMBER_RADIUS * Math.sin(rad),
  };
});

const MINUTE_BADGES = [
  { label: ':00', angleDeg: 0 },
  { label: ':15', angleDeg: 90 },
  { label: ':30', angleDeg: 180 },
  { label: ':45', angleDeg: 270 },
].map((item) => {
  const rad = ((item.angleDeg - 90) * Math.PI) / 180;
  return {
    ...item,
    x: CENTER + OUTER_BADGE_RADIUS_X * Math.cos(rad),
    y: CENTER + OUTER_BADGE_RADIUS_Y * Math.sin(rad),
  };
});

export function AnalogClockSvg({
  hour,
  minute,
  showVisualAid,
  compact = false,
  fullscreen = false,
  className,
}: AnalogClockSvgProps) {
  const { hourAngle, minuteAngle } = calculateClockAngles(hour, minute);

  return (
    <div className={cn('flex flex-col items-center gap-1.5', className)}>
      <div
        className={cn(
          'relative shrink-0 select-none',
          compact
            ? fullscreen
              ? 'aspect-[260/236] w-32 min-[400px]:w-36 sm:w-44 lg:w-56 xl:w-64 2xl:w-72'
              : 'aspect-[260/236] w-32 min-[400px]:w-36 sm:w-40 lg:w-48'
            : fullscreen
              ? 'aspect-[260/236] w-52 sm:w-64 lg:w-72 xl:w-80 2xl:w-92'
              : 'aspect-[260/236] w-52 sm:w-60 lg:w-64'
        )}
        aria-hidden="true"
      >
        <svg viewBox="-20 -8 260 236" className="h-full w-full drop-shadow-sm">
          {/* Bingkai luar */}
          <circle
            cx={CENTER}
            cy={CENTER}
            r={DIAL_RADIUS + 4}
            className="fill-sky-600 dark:fill-sky-500"
          />
          {/* Permukaan jam */}
          <circle
            cx={CENTER}
            cy={CENTER}
            r={DIAL_RADIUS}
            className="fill-white stroke-sky-100 dark:fill-slate-100 dark:stroke-sky-200"
            strokeWidth="2"
          />

          {/* Garis penanda menit & jam */}
          {TICKS.map((tick) => (
            <line
              key={tick.idx}
              x1={tick.x1}
              y1={tick.y1}
              x2={tick.x2}
              y2={tick.y2}
              stroke={tick.isMajor ? '#0F172A' : '#94A3B8'}
              strokeWidth={tick.isMajor ? 3 : 1.3}
              strokeLinecap="round"
            />
          ))}

          {/* Angka 1–12 */}
          {NUMBERS.map((item) => (
            <text
              key={item.num}
              x={item.x}
              y={item.y}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#0F172A"
              fontSize={item.num % 3 === 0 ? 18 : 15}
              fontWeight="800"
            >
              {item.num}
            </text>
          ))}

          {/* Label bantu menit di luar lingkaran */}
          {showVisualAid &&
            MINUTE_BADGES.map((badge) => (
              <g key={badge.label}>
                <rect
                  x={badge.x - 16}
                  y={badge.y - 10}
                  width="32"
                  height="20"
                  rx="7"
                  fill="#FFE4E6"
                  stroke="#FB7185"
                  strokeWidth="1.5"
                />
                <text
                  x={badge.x}
                  y={badge.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#BE123C"
                  fontSize="11"
                  fontWeight="800"
                >
                  {badge.label}
                </text>
              </g>
            ))}

          {/* Jarum Jam (Biru, pendek & tebal) */}
          <g transform={`rotate(${hourAngle} ${CENTER} ${CENTER})`}>
            <line
              x1={CENTER}
              y1={CENTER + 8}
              x2={CENTER}
              y2={CENTER - 42}
              stroke="#2563EB"
              strokeWidth="7.5"
              strokeLinecap="round"
            />
          </g>

          {/* Jarum Menit (Merah/Rose, panjang) */}
          <g transform={`rotate(${minuteAngle} ${CENTER} ${CENTER})`}>
            <line
              x1={CENTER}
              y1={CENTER + 12}
              x2={CENTER}
              y2={CENTER - 64}
              stroke="#E11D48"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
          </g>

          {/* Poros tengah */}
          <circle cx={CENTER} cy={CENTER} r="7" fill="#0F172A" />
          <circle cx={CENTER} cy={CENTER} r="3" fill="#F8FAFC" />
        </svg>
      </div>

      {showVisualAid && (
        <div
          className={cn(
            'inline-flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 rounded-full border border-slate-200 bg-white/90 px-2.5 py-0.5 font-bold text-slate-700 shadow-2xs dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-200',
            compact ? 'text-[10px]' : 'text-[11px] sm:text-xs',
            fullscreen && (!compact ? 'xl:px-3.5 xl:py-1 xl:text-sm' : 'xl:px-3 xl:py-0.5 xl:text-xs')
          )}
        >
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-1.5 w-3 rounded-full bg-blue-600" aria-hidden="true" />
            Jam
          </span>
          <span className="text-muted-foreground" aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-1.5 w-3 rounded-full bg-rose-600" aria-hidden="true" />
            Menit
          </span>
        </div>
      )}
    </div>
  );
}
