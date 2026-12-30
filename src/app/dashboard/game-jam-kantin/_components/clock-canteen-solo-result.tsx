'use client';

import {
  Check,
  Flame,
  Maximize2,
  Minimize2,
  RotateCcw,
  Settings2,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { MascotCompanion } from '@/components/games/mascot-companion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type {
  ClockCanteenAnswerRecord,
  GameResultSummary,
} from '@/lib/games/clock-canteen-grade2';
import { cn } from '@/lib/utils';

interface ClockCanteenSoloResultProps {
  summary: GameResultSummary;
  records: ClockCanteenAnswerRecord[];
  playerName: string;
  levelTitle: string;
  modeLabel: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onPlayAgain: () => void;
  onBackToLobby: () => void;
}

const CONFETTI_PIECES = [
  { left: '6%', delay: '0ms', color: 'bg-sky-400', shape: 'h-3 w-2 rounded-xs' },
  { left: '13%', delay: '140ms', color: 'bg-amber-400', shape: 'size-2.5 rounded-full' },
  { left: '21%', delay: '280ms', color: 'bg-emerald-400', shape: 'h-3.5 w-2 rounded-xs' },
  { left: '29%', delay: '70ms', color: 'bg-violet-400', shape: 'size-3 rounded-sm' },
  { left: '38%', delay: '320ms', color: 'bg-pink-400', shape: 'size-2.5 rounded-full' },
  { left: '47%', delay: '180ms', color: 'bg-yellow-400', shape: 'h-3 w-2 rounded-xs' },
  { left: '56%', delay: '40ms', color: 'bg-teal-400', shape: 'size-2.5 rounded-full' },
  { left: '65%', delay: '260ms', color: 'bg-rose-400', shape: 'h-3.5 w-2 rounded-xs' },
  { left: '74%', delay: '110ms', color: 'bg-sky-500', shape: 'size-2.5 rounded-sm' },
  { left: '83%', delay: '300ms', color: 'bg-orange-400', shape: 'h-3 w-2 rounded-xs' },
  { left: '91%', delay: '90ms', color: 'bg-emerald-400', shape: 'size-2.5 rounded-full' },
] as const;

export function ClockCanteenSoloResult({
  summary,
  records,
  playerName,
  levelTitle,
  modeLabel,
  soundEnabled,
  onToggleSound,
  isFullscreen,
  onToggleFullscreen,
  onPlayAgain,
  onBackToLobby,
}: ClockCanteenSoloResultProps) {
  return (
    <div
      className={cn(
        'animate-math-pop w-full min-w-0 space-y-4 sm:space-y-5',
        isFullscreen && 'mx-auto my-auto max-w-[1760px]'
      )}
    >
      {/* Bar Atas */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200/80 bg-white/85 px-3 py-2 shadow-xs backdrop-blur-xs sm:px-4 dark:border-amber-800/50 dark:bg-card/85">
        <Badge
          variant="outline"
          className="rounded-full border-primary/30 bg-white/80 px-3 py-1 text-xs font-bold text-primary dark:bg-card/80"
        >
          {playerName} · {levelTitle} · {modeLabel}
        </Badge>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onToggleSound} className="h-8 rounded-xl">
            {soundEnabled ? (
              <Volume2 className="size-4 text-emerald-600" />
            ) : (
              <VolumeX className="size-4 text-muted-foreground" />
            )}
            <span className="hidden sm:inline">{soundEnabled ? 'Suara Aktif' : 'Suara Mati'}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onToggleFullscreen}
            className="h-8 rounded-xl"
          >
            {isFullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
            <span>{isFullscreen ? 'Keluar' : 'Layar Penuh'}</span>
          </Button>
        </div>
      </div>

      {/* Kartu Ringkasan Utama */}
      <div className="relative overflow-hidden rounded-3xl border-2 border-amber-300 bg-white/95 p-5 text-center shadow-lg sm:p-7 dark:border-amber-700/70 dark:bg-card/95">
        {summary.stars >= 2 && (
          <div className="pointer-events-none absolute inset-x-0 top-0 h-56 overflow-hidden" aria-hidden="true">
            {CONFETTI_PIECES.map((piece, idx) => (
              <span
                key={idx}
                className={cn('animate-math-confetti absolute top-0', piece.color, piece.shape)}
                style={{ left: piece.left, animationDelay: piece.delay }}
              />
            ))}
          </div>
        )}

        <div className="relative z-10 mb-3 flex items-center justify-center gap-2">
          {[1, 2, 3].map((n) => (
            <Star
              key={n}
              className={cn(
                'animate-math-star-pop transition-transform',
                n === 2 ? 'size-14 sm:size-16' : 'size-10 sm:size-12',
                n <= summary.stars
                  ? 'fill-amber-400 text-amber-500 drop-shadow-sm'
                  : 'fill-muted text-muted-foreground/30'
              )}
              style={{ animationDelay: `${n * 120}ms` }}
            />
          ))}
        </div>

        <div className="relative z-10 mx-auto mb-2 flex max-w-xl justify-center">
          <MascotCompanion mood={summary.stars === 3 ? 'celebrate' : 'happy'} message={summary.headline} />
        </div>
        <p className="relative z-10 mb-5 text-sm font-medium text-muted-foreground sm:text-base">
          {summary.encouragement}
        </p>

        <div
          className={cn(
            'relative z-10 mx-auto grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3',
            isFullscreen ? 'max-w-5xl xl:gap-4' : 'max-w-2xl'
          )}
        >
          <div className="rounded-2xl border border-primary/20 bg-primary/5 p-3">
            <Trophy className="mx-auto mb-1 size-4 text-primary" />
            <p className="text-[10px] font-bold uppercase text-muted-foreground">Skor Akhir</p>
            <p className="text-2xl font-black text-primary tabular-nums">{summary.score}</p>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-800/60 dark:bg-emerald-950/30">
            <Check className="mx-auto mb-1 size-4 text-emerald-600" />
            <p className="text-[10px] font-bold uppercase text-muted-foreground">Benar / Salah</p>
            <p className="text-xl font-black text-foreground tabular-nums">
              {summary.correctCount} / {summary.wrongCount}
            </p>
          </div>
          <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-3 dark:border-sky-800/60 dark:bg-sky-950/30">
            <Star className="mx-auto mb-1 size-4 text-sky-600" />
            <p className="text-[10px] font-bold uppercase text-muted-foreground">Akurasi</p>
            <p className="text-2xl font-black text-sky-700 tabular-nums dark:text-sky-300">
              {summary.accuracy}%
            </p>
          </div>
          <div className="rounded-2xl border border-orange-200 bg-orange-50/70 p-3 dark:border-orange-800/60 dark:bg-orange-950/30">
            <Flame className="mx-auto mb-1 size-4 fill-orange-500 text-orange-600" />
            <p className="text-[10px] font-bold uppercase text-muted-foreground">Beruntun</p>
            <p className="text-2xl font-black text-orange-600 tabular-nums dark:text-orange-300">
              {summary.maxStreak}x
            </p>
          </div>
        </div>

        <div className="relative z-10 mt-6 flex flex-wrap items-center justify-center gap-2.5 pb-1 sm:gap-3">
          <button
            type="button"
            onClick={onPlayAgain}
            className="game-btn-3d game-btn-3d-emerald inline-flex items-center gap-2 rounded-2xl border-2 border-emerald-500 bg-emerald-500 px-6 py-3 text-base font-black text-white hover:brightness-105"
          >
            <RotateCcw className="size-5" />
            Main Lagi!
          </button>
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={onBackToLobby}
            className="rounded-2xl border-2 px-6 font-bold"
          >
            <Settings2 className="size-4" />
            Ganti Materi
          </Button>
        </div>
      </div>

      {/* Pembahasan Lengkap */}
      {records.length > 0 && (
        <Card className="rounded-2xl border-2 border-border/80 bg-white/95 dark:bg-card/95">
          <CardContent className="space-y-3.5 p-4 sm:p-6">
            <div>
              <h3 className="text-base font-extrabold text-foreground">Pembahasan Soal</h3>
              <p className="text-xs text-muted-foreground">
                Ajak siswa mengulas kembali cara membaca jam dan menghitung uang dengan benar.
              </p>
            </div>
            <div
              className={cn(
                'grid grid-cols-1 gap-2.5 sm:grid-cols-2',
                isFullscreen && 'lg:grid-cols-3 xl:grid-cols-4 xl:gap-3'
              )}
            >
              {records.map((rec, idx) => (
                <div
                  key={`${rec.question.id}-${idx}`}
                  className={cn(
                    'flex items-start justify-between gap-2.5 rounded-xl border p-3',
                    rec.isCorrect
                      ? 'border-emerald-200 bg-emerald-50/65 dark:border-emerald-800/60 dark:bg-emerald-950/25'
                      : 'border-rose-200 bg-rose-50/65 dark:border-rose-800/60 dark:bg-rose-950/25'
                  )}
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs font-extrabold text-foreground sm:text-sm">
                      {idx + 1}. {rec.question.shortSummary}
                    </p>
                    <p className="text-xs font-bold tabular-nums">
                      Jawabanmu:{' '}
                      <span
                        className={
                          rec.isCorrect
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-rose-600 line-through dark:text-rose-300'
                        }
                      >
                        {rec.selectedLabel}
                      </span>
                      {!rec.isCorrect && (
                        <>
                          {' '}
                          · Benar:{' '}
                          <span className="text-emerald-700 dark:text-emerald-300">
                            {rec.question.answerLabel}
                          </span>
                        </>
                      )}
                    </p>
                    <p className="text-[11px] leading-snug text-muted-foreground">
                      {rec.question.explanation}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'inline-flex size-6 shrink-0 items-center justify-center rounded-full text-white',
                      rec.isCorrect ? 'bg-emerald-500' : 'bg-rose-500'
                    )}
                  >
                    {rec.isCorrect ? (
                      <Check className="size-3.5 stroke-[3]" />
                    ) : (
                      <X className="size-3.5 stroke-[3]" />
                    )}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
