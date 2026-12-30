'use client';

import { Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { MathOperator, VisualTheme } from '@/lib/games/math-grade1';

interface VisualCounterProps {
  a: number;
  b: number;
  operator: MathOperator;
  theme: VisualTheme;
  expanded?: boolean;
}

const THEME_LABELS: Record<VisualTheme, string> = {
  apple: 'apel',
  star: 'bintang',
  balloon: 'balon',
  flower: 'bunga',
  cupcake: 'kue',
};

function CounterIcon({
  theme,
  secondary = false,
}: {
  theme: VisualTheme;
  secondary?: boolean;
}) {
  switch (theme) {
    case 'apple':
      return (
        <svg viewBox="0 0 36 36" className="h-full w-full" aria-hidden="true">
          <path d="M18 9 C18 5 22 4 24 4" stroke="#65A30D" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <ellipse cx="22.5" cy="8.5" rx="4" ry="2.2" fill="#4ADE80" transform="rotate(-25 22.5 8.5)" />
          <path
            d="M18 11 C13 9 7 12.5 7 20 C7 27.5 12.5 32 16 32 C17.3 32 17.8 31 18 31 C18.2 31 18.7 32 20 32 C23.5 32 29 27.5 29 20 C29 12.5 23 9 18 11 Z"
            fill={secondary ? '#4ADE80' : '#FB7185'}
            stroke={secondary ? '#15803D' : '#BE123C'}
            strokeWidth="2"
          />
          <ellipse cx="13" cy="17" rx="2" ry="3.5" fill="#FFFFFF" opacity="0.5" transform="rotate(15 13 17)" />
        </svg>
      );
    case 'star':
      return (
        <svg viewBox="0 0 36 36" className="h-full w-full" aria-hidden="true">
          <path
            d="M18 3.5 L22.2 12.2 L31.8 13.6 L24.9 20.3 L26.5 29.8 L18 25.3 L9.5 29.8 L11.1 20.3 L4.2 13.6 L13.8 12.2 Z"
            fill={secondary ? '#38BDF8' : '#FBBF24'}
            stroke={secondary ? '#0369A1' : '#B45309'}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="15" cy="14" r="2" fill="#FFFFFF" opacity="0.6" />
        </svg>
      );
    case 'balloon':
      return (
        <svg viewBox="0 0 36 36" className="h-full w-full" aria-hidden="true">
          <path d="M18 25 Q16 29 19 33" stroke="#64748B" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <path d="M16 24 L20 24 L18 26.5 Z" fill={secondary ? '#A78BFA' : '#38BDF8'} />
          <ellipse
            cx="18"
            cy="14"
            rx="9"
            ry="10.5"
            fill={secondary ? '#A78BFA' : '#38BDF8'}
            stroke={secondary ? '#6D28D9' : '#0369A1'}
            strokeWidth="2"
          />
          <ellipse cx="14.5" cy="10" rx="2" ry="3.5" fill="#FFFFFF" opacity="0.55" transform="rotate(18 14.5 10)" />
        </svg>
      );
    case 'flower':
      return (
        <svg viewBox="0 0 36 36" className="h-full w-full" aria-hidden="true">
          <g fill={secondary ? '#34D399' : '#F472B6'} stroke={secondary ? '#047857' : '#BE185D'} strokeWidth="1.6">
            <circle cx="18" cy="10" r="5" />
            <circle cx="25.5" cy="15.5" r="5" />
            <circle cx="22.8" cy="24" r="5" />
            <circle cx="13.2" cy="24" r="5" />
            <circle cx="10.5" cy="15.5" r="5" />
          </g>
          <circle cx="18" cy="18" r="5.2" fill="#FDE047" stroke="#CA8A04" strokeWidth="1.8" />
        </svg>
      );
    case 'cupcake':
      return (
        <svg viewBox="0 0 36 36" className="h-full w-full" aria-hidden="true">
          <path
            d="M10 21 L26 21 L24 31 C23.8 32 22.8 32.5 21.8 32.5 L14.2 32.5 C13.2 32.5 12.2 32 12 31 Z"
            fill="#FCD34D"
            stroke="#B45309"
            strokeWidth="1.8"
          />
          <path
            d="M8 19 C8 14.5 11.5 13 13 13 C13.8 9.5 16 8 18 8 C20 8 22.2 9.5 23 13 C24.5 13 28 14.5 28 19 C28 20.8 26.8 21.5 25 21.5 L11 21.5 C9.2 21.5 8 20.8 8 19 Z"
            fill={secondary ? '#67E8F9' : '#F9A8D4'}
            stroke={secondary ? '#0E7490' : '#BE185D'}
            strokeWidth="1.8"
          />
          <circle cx="18" cy="6.5" r="2.6" fill="#F43F5E" />
        </svg>
      );
  }
}

export function VisualCounter({ a, b, operator, theme, expanded = false }: VisualCounterProps) {
  const itemLabel = THEME_LABELS[theme];

  if (operator === '+') {
    return (
      <div
        className={cn(
          'grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 rounded-2xl border-2 border-dashed border-sky-200 bg-sky-50/70 p-2 sm:flex sm:items-center sm:justify-center sm:gap-4 sm:p-4 dark:border-sky-800/60 dark:bg-sky-950/25',
          expanded && 'lg:gap-6 xl:gap-8 xl:p-5'
        )}
        aria-label={`Bantuan gambar: ${a} ${itemLabel} ditambah ${b} ${itemLabel}`}
      >
        {/* Kelompok Pertama */}
        <div className="flex min-w-0 flex-col items-center gap-1">
          <span
            className={cn(
              'inline-flex max-w-full items-center truncate rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700 min-[390px]:px-2.5 min-[390px]:text-[11px] sm:text-xs dark:bg-rose-900/50 dark:text-rose-200',
              expanded && 'xl:px-3.5 xl:py-1 xl:text-sm'
            )}
          >
            {a} {itemLabel}
          </span>
          <div
            className={cn(
              'grid grid-cols-5 gap-0.5 rounded-xl bg-white/85 p-1 shadow-xs min-[390px]:gap-1 min-[390px]:p-1.5 sm:gap-1.5 sm:p-2 dark:bg-card/80',
              expanded && 'lg:gap-2 lg:p-2.5 xl:gap-2.5 xl:p-3'
            )}
          >
            {Array.from({ length: a }).map((_, idx) => (
              <div
                key={`a-${idx}`}
                className={cn(
                  'animate-math-pop',
                  expanded
                    ? 'size-4 min-[390px]:size-5 sm:size-7 lg:size-9 xl:size-11 2xl:size-12'
                    : 'size-4 min-[390px]:size-5 sm:size-7 lg:size-8'
                )}
                style={{ animationDelay: `${Math.min(idx * 25, 280)}ms` }}
              >
                <CounterIcon theme={theme} />
              </div>
            ))}
          </div>
        </div>

        {/* Simbol Tambah */}
        <div
          className={cn(
            'flex size-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm sm:size-9',
            expanded && 'lg:size-10 xl:size-12'
          )}
        >
          <Plus className={cn('size-3.5 stroke-[3] sm:size-5', expanded && 'lg:size-6 xl:size-7')} />
        </div>

        {/* Kelompok Kedua */}
        <div className="flex min-w-0 flex-col items-center gap-1">
          <span
            className={cn(
              'inline-flex max-w-full items-center truncate rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 min-[390px]:px-2.5 min-[390px]:text-[11px] sm:text-xs dark:bg-emerald-900/50 dark:text-emerald-200',
              expanded && 'xl:px-3.5 xl:py-1 xl:text-sm'
            )}
          >
            {b} {itemLabel}
          </span>
          <div
            className={cn(
              'grid grid-cols-5 gap-0.5 rounded-xl bg-white/85 p-1 shadow-xs min-[390px]:gap-1 min-[390px]:p-1.5 sm:gap-1.5 sm:p-2 dark:bg-card/80',
              expanded && 'lg:gap-2 lg:p-2.5 xl:gap-2.5 xl:p-3'
            )}
          >
            {Array.from({ length: b }).map((_, idx) => (
              <div
                key={`b-${idx}`}
                className={cn(
                  'animate-math-pop',
                  expanded
                    ? 'size-4 min-[390px]:size-5 sm:size-7 lg:size-9 xl:size-11 2xl:size-12'
                    : 'size-4 min-[390px]:size-5 sm:size-7 lg:size-8'
                )}
                style={{ animationDelay: `${Math.min((a + idx) * 25, 340)}ms` }}
              >
                <CounterIcon theme={theme} secondary />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Pengurangan: tampilkan semua benda `a`, tandai/coret `b` benda terakhir
  const keepCount = Math.max(0, a - b);

  return (
    <div
      className={cn(
        'flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-amber-200 bg-amber-50/70 p-2 sm:p-4 dark:border-amber-800/60 dark:bg-amber-950/25',
        expanded && 'xl:gap-3 xl:p-5'
      )}
      aria-label={`Bantuan gambar: ${a} ${itemLabel}, diambil ${b} ${itemLabel}`}
    >
      <div
        className={cn(
          'flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-bold sm:gap-2 sm:text-xs',
          expanded && 'xl:text-sm'
        )}
      >
        <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
          Mula-mula {a} {itemLabel}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-rose-700 dark:bg-rose-900/50 dark:text-rose-200">
          <Minus className="size-3.5 stroke-[3]" /> diambil {b} (dicoret)
        </span>
      </div>
      <div
        className={cn(
          'grid grid-cols-5 gap-1.5 rounded-xl bg-white/85 p-2 shadow-xs sm:grid-cols-10 sm:gap-2 sm:p-2.5 dark:bg-card/80',
          expanded && 'lg:gap-2.5 xl:gap-3 xl:p-3.5'
        )}
      >
        {Array.from({ length: a }).map((_, idx) => {
          const isRemoved = idx >= keepCount;
          return (
            <div
              key={`s-${idx}`}
              className={cn(
                'animate-math-pop relative',
                expanded
                  ? 'size-5 min-[390px]:size-6 sm:size-7 lg:size-9 xl:size-11 2xl:size-12'
                  : 'size-5 min-[390px]:size-6 sm:size-7 lg:size-8',
                isRemoved && 'opacity-45 grayscale-[35%]'
              )}
              style={{ animationDelay: `${Math.min(idx * 22, 320)}ms` }}
            >
              <CounterIcon theme={theme} />
              {isRemoved && (
                <svg
                  viewBox="0 0 36 36"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  aria-hidden="true"
                >
                  <line
                    x1="5"
                    y1="5"
                    x2="31"
                    y2="31"
                    stroke="#E11D48"
                    strokeWidth="4.2"
                    strokeLinecap="round"
                  />
                  <line
                    x1="31"
                    y1="5"
                    x2="5"
                    y2="31"
                    stroke="#E11D48"
                    strokeWidth="4.2"
                    strokeLinecap="round"
                  />
                </svg>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
