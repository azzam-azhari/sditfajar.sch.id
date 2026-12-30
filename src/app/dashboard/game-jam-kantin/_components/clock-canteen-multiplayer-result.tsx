'use client';

import * as React from 'react';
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
  DuelResult,
} from '@/lib/games/clock-canteen-grade2';
import { cn } from '@/lib/utils';

interface ClockCanteenMultiplayerResultProps {
  result: DuelResult;
  p1Records: ClockCanteenAnswerRecord[];
  p2Records: ClockCanteenAnswerRecord[];
  levelTitle: string;
  modeLabel: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onRematch: () => void;
  onBackToLobby: () => void;
}

const CONFETTI_PIECES = [
  { left: '5%', delay: '0ms', color: 'bg-sky-400', shape: 'h-3 w-2 rounded-xs' },
  { left: '13%', delay: '140ms', color: 'bg-orange-400', shape: 'size-2.5 rounded-full' },
  { left: '22%', delay: '280ms', color: 'bg-emerald-400', shape: 'h-3.5 w-2 rounded-xs' },
  { left: '31%', delay: '70ms', color: 'bg-amber-400', shape: 'size-3 rounded-sm' },
  { left: '41%', delay: '320ms', color: 'bg-violet-400', shape: 'size-2.5 rounded-full' },
  { left: '51%', delay: '180ms', color: 'bg-pink-400', shape: 'h-3 w-2 rounded-xs' },
  { left: '61%', delay: '40ms', color: 'bg-yellow-400', shape: 'size-2.5 rounded-full' },
  { left: '71%', delay: '260ms', color: 'bg-teal-400', shape: 'h-3.5 w-2 rounded-xs' },
  { left: '81%', delay: '110ms', color: 'bg-sky-500', shape: 'size-2.5 rounded-sm' },
  { left: '91%', delay: '220ms', color: 'bg-rose-400', shape: 'size-3 rounded-sm' },
] as const;

export function ClockCanteenMultiplayerResult({
  result,
  p1Records,
  p2Records,
  levelTitle,
  modeLabel,
  soundEnabled,
  onToggleSound,
  isFullscreen,
  onToggleFullscreen,
  onRematch,
  onBackToLobby,
}: ClockCanteenMultiplayerResultProps) {
  const [reviewTab, setReviewTab] = React.useState<1 | 2>(result.winner === 2 ? 2 : 1);
  const activeRecords = reviewTab === 1 ? p1Records : p2Records;

  const renderPlayerCard = (playerNumber: 1 | 2) => {
    const isP1 = playerNumber === 1;
    const summary = isP1 ? result.p1 : result.p2;
    const isWinner = result.winner === playerNumber;
    const isDraw = result.winner === 'draw';

    return (
      <div
        className={cn(
          'relative min-w-0 rounded-2xl border-2 p-4 text-left transition-all sm:p-5',
          isP1
            ? 'border-sky-300 bg-sky-50/75 dark:border-sky-800 dark:bg-sky-950/35'
            : 'border-orange-300 bg-orange-50/75 dark:border-orange-800 dark:bg-orange-950/35',
          isWinner && 'ring-4 ring-amber-300/80 shadow-md dark:ring-amber-600/60'
        )}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={cn(
                'inline-flex size-8 shrink-0 items-center justify-center rounded-xl text-sm font-black text-white shadow-xs',
                isP1 ? 'bg-sky-500' : 'bg-orange-500'
              )}
            >
              P{playerNumber}
            </span>
            <p className="truncate text-base font-extrabold text-foreground sm:text-lg">
              {summary.name}
            </p>
          </div>
          {isWinner && (
            <Badge className="shrink-0 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-black text-amber-950 hover:bg-amber-400">
              🏆 Juara
            </Badge>
          )}
          {isDraw && (
            <Badge variant="secondary" className="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold">
              🤝 Seri
            </Badge>
          )}
        </div>

        <div className="mb-3 flex items-center gap-1">
          {[1, 2, 3].map((n) => (
            <Star
              key={n}
              className={cn(
                'size-5',
                n <= summary.stars
                  ? 'fill-amber-400 text-amber-500'
                  : 'fill-muted text-muted-foreground/30'
              )}
            />
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-white/85 p-2.5 dark:bg-card/80">
            <p className="text-[10px] font-bold uppercase text-muted-foreground">Skor</p>
            <p
              className={cn(
                'text-2xl font-black tabular-nums',
                isP1 ? 'text-sky-700 dark:text-sky-300' : 'text-orange-700 dark:text-orange-300'
              )}
            >
              {summary.score}
            </p>
          </div>
          <div className="rounded-xl bg-white/85 p-2.5 dark:bg-card/80">
            <p className="text-[10px] font-bold uppercase text-muted-foreground">Benar / Salah</p>
            <p className="text-xl font-black text-foreground tabular-nums">
              {summary.correctCount} / {summary.wrongCount}
            </p>
          </div>
          <div className="rounded-xl bg-white/85 p-2.5 dark:bg-card/80">
            <p className="text-[10px] font-bold uppercase text-muted-foreground">Akurasi</p>
            <p className="text-xl font-black text-emerald-700 tabular-nums dark:text-emerald-300">
              {summary.accuracy}%
            </p>
          </div>
          <div className="rounded-xl bg-white/85 p-2.5 dark:bg-card/80">
            <p className="text-[10px] font-bold uppercase text-muted-foreground">Beruntun Terbaik</p>
            <p className="flex items-center gap-1 text-xl font-black text-orange-600 tabular-nums dark:text-orange-300">
              <Flame className="size-4 fill-orange-500 text-orange-600" />
              {summary.maxStreak}
            </p>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      className={cn(
        'animate-math-pop w-full min-w-0 space-y-4 sm:space-y-5',
        isFullscreen && 'mx-auto my-auto max-w-[1760px]'
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200/80 bg-white/85 px-3 py-2 shadow-xs backdrop-blur-xs sm:px-4 dark:border-amber-800/50 dark:bg-card/85">
        <Badge
          variant="outline"
          className="rounded-full border-primary/30 bg-white/80 px-3 py-1 text-xs font-bold text-primary dark:bg-card/80"
        >
          Duel · {levelTitle} · {modeLabel}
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

      <div className="relative overflow-hidden rounded-3xl border-2 border-amber-300 bg-white/95 p-4 text-center shadow-lg sm:p-7 dark:border-amber-700/70 dark:bg-card/95">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-56 overflow-hidden" aria-hidden="true">
          {CONFETTI_PIECES.map((piece, idx) => (
            <span
              key={idx}
              className={cn('animate-math-confetti absolute top-0', piece.color, piece.shape)}
              style={{ left: piece.left, animationDelay: piece.delay }}
            />
          ))}
        </div>

        <div className="relative z-10 mb-3 flex justify-center">
          <div className="animate-math-star-pop inline-flex size-16 items-center justify-center rounded-full bg-amber-100 text-amber-500 shadow-sm sm:size-20 dark:bg-amber-950/60">
            <Trophy className="size-9 fill-amber-400 sm:size-11" />
          </div>
        </div>

        <div className="relative z-10 mx-auto mb-2 flex max-w-xl justify-center">
          <MascotCompanion mood="celebrate" message={result.headline} />
        </div>
        <p className="relative z-10 mb-5 text-sm font-medium text-muted-foreground sm:text-base">
          {result.subtext}
        </p>

        <div
          className={cn(
            'relative z-10 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4',
            isFullscreen && 'xl:gap-6'
          )}
        >
          {renderPlayerCard(1)}
          {renderPlayerCard(2)}
        </div>

        <div className="relative z-10 mt-5 flex flex-wrap items-center justify-center gap-2.5 pb-1 sm:mt-6 sm:gap-3">
          <button
            type="button"
            onClick={onRematch}
            className="game-btn-3d game-btn-3d-emerald inline-flex items-center gap-2 rounded-2xl border-2 border-emerald-500 bg-emerald-500 px-6 py-3 text-base font-black text-white hover:brightness-105"
          >
            <RotateCcw className="size-5" />
            Tanding Ulang!
          </button>
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={onBackToLobby}
            className="rounded-2xl border-2 px-6 font-bold"
          >
            <Settings2 className="size-4" />
            Ganti Pengaturan
          </Button>
        </div>
      </div>

      {(p1Records.length > 0 || p2Records.length > 0) && (
        <Card className="rounded-2xl border-2 border-border/80 bg-white/95 dark:bg-card/95">
          <CardContent className="space-y-4 p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-foreground">Pembahasan Soal</h3>
                <p className="text-xs text-muted-foreground">
                  Pilih tab pemain untuk meninjau hasil jawaban dan penjelasannya.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-muted/60 p-1">
                <button
                  type="button"
                  onClick={() => setReviewTab(1)}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors',
                    reviewTab === 1
                      ? 'bg-sky-500 text-white shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {result.p1.name} ({p1Records.length})
                </button>
                <button
                  type="button"
                  onClick={() => setReviewTab(2)}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors',
                    reviewTab === 2
                      ? 'bg-orange-500 text-white shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {result.p2.name} ({p2Records.length})
                </button>
              </div>
            </div>

            {activeRecords.length === 0 ? (
              <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
                Belum ada soal yang dijawab pemain ini.
              </p>
            ) : (
              <div
                className={cn(
                  'grid grid-cols-1 gap-2.5 sm:grid-cols-2',
                  isFullscreen && 'lg:grid-cols-3 xl:grid-cols-4 xl:gap-3'
                )}
              >
                {activeRecords.map((rec, idx) => (
                  <div
                    key={`${reviewTab}-${rec.question.id}-${idx}`}
                    className={cn(
                      'flex items-start justify-between gap-2.5 rounded-xl border p-3',
                      rec.isCorrect
                        ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-800/60 dark:bg-emerald-950/30'
                        : 'border-rose-200 bg-rose-50/70 dark:border-rose-800/60 dark:bg-rose-950/30'
                    )}
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="text-xs font-extrabold text-foreground sm:text-sm">
                        {idx + 1}. {rec.question.shortSummary}
                      </p>
                      <p className="text-xs font-bold tabular-nums">
                        Dijawab:{' '}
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
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
