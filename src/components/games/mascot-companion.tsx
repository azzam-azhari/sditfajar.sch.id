'use client';

import { cn } from '@/lib/utils';

export type MascotMood = 'idle' | 'playing' | 'happy' | 'encourage' | 'celebrate';

interface MascotCompanionProps {
  mood: MascotMood;
  message: string;
  compact?: boolean;
  className?: string;
}

export function MascotCompanion({
  mood,
  message,
  compact = false,
  className,
}: MascotCompanionProps) {
  const isJoyful = mood === 'happy' || mood === 'celebrate';
  const showSparkles = mood === 'happy' || mood === 'celebrate';

  return (
    <div className={cn('flex min-w-0 items-center gap-2.5 sm:gap-4', className)}>
      <div
        className={cn(
          'relative shrink-0 select-none',
          compact ? 'size-11 sm:size-14' : 'size-14 sm:size-18',
          mood === 'happy' && 'animate-math-pop',
          (mood === 'idle' || mood === 'playing' || mood === 'celebrate') && 'animate-math-float'
        )}
        aria-hidden="true"
      >
        <svg viewBox="0 0 100 100" className="h-full w-full drop-shadow-sm">
          {/* Halo/Mahkota kecil saat perayaan */}
          {mood === 'celebrate' && (
            <g>
              <path
                d="M36 18 L42 6 L50 15 L58 6 L64 18 Z"
                fill="#F59E0B"
                stroke="#B45309"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              <circle cx="42" cy="6" r="2.2" fill="#FEF3C7" />
              <circle cx="50" cy="12" r="2" fill="#FEF3C7" />
              <circle cx="58" cy="6" r="2.2" fill="#FEF3C7" />
            </g>
          )}

          {/* Sparkles */}
          {showSparkles && (
            <g fill="#FBBF24">
              <path d="M12 22 L14 16 L16 22 L22 24 L16 26 L14 32 L12 26 L6 24 Z" />
              <path d="M84 18 L85.5 13 L87 18 L92 19.5 L87 21 L85.5 26 L84 21 L79 19.5 Z" fill="#38BDF8" />
              <circle cx="18" cy="76" r="3" fill="#34D399" />
              <circle cx="86" cy="72" r="3.5" fill="#F472B6" />
            </g>
          )}

          {/* Badan Bintang Ceria membulat */}
          <path
            d="M50 11 C55 11 59 24 64 27 C69 30 83 28 86 33 C89 38 79 49 79 55 C79 61 87 72 83 77 C79 82 65 78 60 81 C55 84 52 94 46 93 C40 92 37 82 32 79 C27 76 14 81 11 75 C8 69 17 59 17 53 C17 47 9 37 13 31 C17 25 30 29 35 26 C40 23 45 11 50 11 Z"
            fill={mood === 'encourage' ? '#FDE68A' : '#FCD34D'}
            stroke="#D97706"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />

          {/* Highlight lembut di dahi */}
          <ellipse cx="42" cy="30" rx="10" ry="4.5" fill="#FEF3C7" opacity="0.7" transform="rotate(-14 42 30)" />

          {/* Pipi merona */}
          <ellipse cx="32" cy="59" rx="6" ry="3.8" fill="#FB7185" opacity="0.55" />
          <ellipse cx="68" cy="59" rx="6" ry="3.8" fill="#FB7185" opacity="0.55" />

          {/* Mata */}
          {isJoyful ? (
            <g stroke="#1E293B" strokeWidth="3.8" strokeLinecap="round" fill="none">
              <path d="M33 49 Q38.5 41 44 49" />
              <path d="M56 49 Q61.5 41 67 49" />
            </g>
          ) : (
            <g>
              <circle cx="38" cy="48" r="5" fill="#1E293B" />
              <circle cx="36.2" cy="46" r="1.8" fill="#FFFFFF" />
              <circle cx="62" cy="48" r="5" fill="#1E293B" />
              <circle cx="60.2" cy="46" r="1.8" fill="#FFFFFF" />
            </g>
          )}

          {/* Mulut */}
          {mood === 'happy' || mood === 'celebrate' ? (
            <path
              d="M40 59 Q50 72 60 59 Z"
              fill="#E11D48"
              stroke="#9F1239"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          ) : mood === 'encourage' ? (
            <path
              d="M42 61 Q50 66 58 61"
              fill="none"
              stroke="#78350F"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          ) : (
            <path
              d="M41 59 Q50 68 59 59"
              fill="none"
              stroke="#78350F"
              strokeWidth="3.4"
              strokeLinecap="round"
            />
          )}
        </svg>
      </div>

      {/* Gelembung ucapan */}
      <div
        key={message}
        className={cn(
          'animate-math-pop relative min-w-0 rounded-2xl border-2 px-3 py-2 text-xs font-semibold leading-snug shadow-sm sm:px-4 sm:py-2.5 sm:text-sm md:text-base',
          mood === 'happy' && 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-100',
          mood === 'celebrate' && 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-100',
          mood === 'encourage' && 'border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-100',
          (mood === 'idle' || mood === 'playing') && 'border-amber-200 bg-white text-slate-800 dark:border-amber-800/60 dark:bg-card dark:text-foreground'
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            'absolute top-1/2 -left-2 size-3 -translate-y-1/2 rotate-45 border-b-2 border-l-2',
            mood === 'happy' && 'border-emerald-300 bg-emerald-50 dark:border-emerald-700 dark:bg-emerald-950/60',
            mood === 'celebrate' && 'border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950/60',
            mood === 'encourage' && 'border-sky-300 bg-sky-50 dark:border-sky-700 dark:bg-sky-950/60',
            (mood === 'idle' || mood === 'playing') && 'border-amber-200 bg-white dark:border-amber-800/60 dark:bg-card'
          )}
        />
        <span className="relative z-10">{message}</span>
      </div>
    </div>
  );
}
