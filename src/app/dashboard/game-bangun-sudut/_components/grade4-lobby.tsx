'use client';

import {
  Check,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  PauseCircle,
  Play,
  Star,
  Swords,
  Trash2,
  Trophy,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { MascotCompanion, type MascotMood } from '@/components/games/mascot-companion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  GAME_MODES,
  GRADE4_LEVELS,
  getLevelConfig,
  type GameModeId,
  type Grade4LevelId,
  type PlayerMode,
} from '@/lib/games/geometry-angle-grade4';
import { cn } from '@/lib/utils';

export interface Grade4ScoreEntry {
  id: string;
  playerName: string;
  levelId: Grade4LevelId;
  modeId: GameModeId;
  score: number;
  correctCount: number;
  totalAnswered: number;
  stars: 1 | 2 | 3;
  playedAt: string;
  isDuel?: boolean;
}

interface Grade4LobbyProps {
  teacherName: string;
  playerMode: PlayerMode;
  onSelectPlayerMode: (mode: PlayerMode) => void;
  selectedLevel: Grade4LevelId;
  onSelectLevel: (level: Grade4LevelId) => void;
  selectedMode: GameModeId;
  onSelectMode: (mode: GameModeId) => void;
  showVisualAid: boolean;
  onToggleVisualAid: () => void;
  teacherPauseMode: boolean;
  onToggleTeacherPause: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  playerName: string;
  onChangePlayerName: (name: string) => void;
  player2Name: string;
  onChangePlayer2Name: (name: string) => void;
  mascotMood: MascotMood;
  mascotMessage: string;
  leaderboard: Grade4ScoreEntry[];
  onResetScores: () => void;
  onStart: () => void;
}

const LEVEL_LIST_STYLES: Record<
  Grade4LevelId,
  { bar: string; activeRow: string; check: string; badge: string }
> = {
  perimeter_rect: {
    bar: 'bg-emerald-500',
    activeRow:
      'border-emerald-500/70 bg-emerald-500/10 dark:border-emerald-400/60 dark:bg-emerald-500/15',
    check: 'border-emerald-500 bg-emerald-500 text-white',
    badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  },
  area_grid: {
    bar: 'bg-sky-500',
    activeRow:
      'border-sky-500/70 bg-sky-500/10 dark:border-sky-400/60 dark:bg-sky-500/15',
    check: 'border-sky-500 bg-sky-500 text-white',
    badge: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  },
  angle_type: {
    bar: 'bg-amber-500',
    activeRow:
      'border-amber-500/70 bg-amber-500/10 dark:border-amber-400/60 dark:bg-amber-500/15',
    check: 'border-amber-500 bg-amber-500 text-white',
    badge: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
  },
  angle_measure: {
    bar: 'bg-rose-500',
    activeRow:
      'border-rose-500/70 bg-rose-500/10 dark:border-rose-400/60 dark:bg-rose-500/15',
    check: 'border-rose-500 bg-rose-500 text-white',
    badge: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  },
  missing_side_composite: {
    bar: 'bg-violet-500',
    activeRow:
      'border-violet-500/70 bg-violet-500/10 dark:border-violet-400/60 dark:bg-violet-500/15',
    check: 'border-violet-500 bg-violet-500 text-white',
    badge: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  },
  mixed_grade4: {
    bar: 'bg-indigo-500',
    activeRow:
      'border-indigo-500/70 bg-indigo-500/10 dark:border-indigo-400/60 dark:bg-indigo-500/15',
    check: 'border-indigo-500 bg-indigo-500 text-white',
    badge: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300',
  },
};

function medalForRank(index: number): string {
  if (index === 0) return '🥇';
  if (index === 1) return '🥈';
  if (index === 2) return '🥉';
  return `${index + 1}.`;
}

export function Grade4Lobby({
  teacherName,
  playerMode,
  onSelectPlayerMode,
  selectedLevel,
  onSelectLevel,
  selectedMode,
  onSelectMode,
  showVisualAid,
  onToggleVisualAid,
  teacherPauseMode,
  onToggleTeacherPause,
  soundEnabled,
  onToggleSound,
  isFullscreen,
  onToggleFullscreen,
  playerName,
  onChangePlayerName,
  player2Name,
  onChangePlayer2Name,
  mascotMood,
  mascotMessage,
  leaderboard,
  onResetScores,
  onStart,
}: Grade4LobbyProps) {
  const isPracticeMode = selectedMode !== 'timed_60';
  const showTeacherPauseOption = playerMode === 'solo' && isPracticeMode;

  const modeLabelFor = (modeId: GameModeId, defaultLabel: string) => {
    if (playerMode !== 'multiplayer') return defaultLabel;
    if (modeId === 'timed_60') return 'Lomba 60 Detik';
    if (modeId === 'practice_10') return 'Balap 10 Benar';
    return 'Balap 15 Benar';
  };

  return (
    <div
      className={cn(
        'animate-math-pop w-full min-w-0 space-y-4 sm:space-y-5',
        isFullscreen && 'mx-auto my-auto max-w-[1800px]'
      )}
    >
      {/* Header Maskot & Mode Proyektor */}
      <div className="flex flex-col gap-3 rounded-2xl border border-emerald-200/80 bg-white/85 p-3 shadow-xs backdrop-blur-xs sm:flex-row sm:items-center sm:justify-between sm:p-4 dark:border-emerald-800/50 dark:bg-card/85">
        <MascotCompanion mood={mascotMood} message={mascotMessage} />
        <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0 sm:items-center">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onToggleSound}
            className={cn('rounded-xl', isFullscreen && 'xl:h-10 xl:px-4')}
          >
            {soundEnabled ? (
              <Volume2 className="size-4 text-emerald-600" />
            ) : (
              <VolumeX className="size-4 text-muted-foreground" />
            )}
            <span>{soundEnabled ? 'Suara Aktif' : 'Suara Mati'}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onToggleFullscreen}
            className={cn('rounded-xl', isFullscreen && 'xl:h-10 xl:px-4')}
            title="Mode Proyektor / Layar Penuh"
          >
            {isFullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
            <span>{isFullscreen ? 'Keluar' : 'Layar Penuh'}</span>
          </Button>
        </div>
      </div>

      <div
        className={cn(
          'grid grid-cols-1 gap-4 lg:gap-5',
          isFullscreen
            ? 'lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_420px] xl:gap-6 2xl:grid-cols-[minmax(0,1fr)_460px]'
            : 'lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_360px]'
        )}
      >
        {/* Kolom Kiri: Mode Pemain, 6 Materi & 3 Mode Waktu/Soal */}
        <div className="min-w-0 space-y-4 sm:space-y-5">
          {/* Selector Solo vs Duel 2 Pemain */}
          <div className="grid grid-cols-2 gap-2 pb-1 sm:gap-3">
            <button
              type="button"
              onClick={() => onSelectPlayerMode('solo')}
              className={cn(
                'game-btn-3d game-btn-3d-sm flex min-w-0 items-center gap-2 rounded-2xl border-2 px-2.5 py-2.5 text-left sm:gap-2.5 sm:px-4 sm:py-3',
                playerMode === 'solo'
                  ? 'game-btn-3d-primary border-primary bg-primary/10 text-primary'
                  : 'game-btn-3d-neutral border-border bg-white/90 text-foreground hover:bg-muted/40 dark:bg-card'
              )}
            >
              <span
                className={cn(
                  'inline-flex size-9 shrink-0 items-center justify-center rounded-xl',
                  playerMode === 'solo' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                )}
              >
                <User className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-black sm:text-base">1 Pemain</p>
                <p className="truncate text-[11px] font-medium text-muted-foreground">Latihan Solo</p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => onSelectPlayerMode('multiplayer')}
              className={cn(
                'game-btn-3d game-btn-3d-sm flex min-w-0 items-center gap-2 rounded-2xl border-2 px-2.5 py-2.5 text-left sm:gap-2.5 sm:px-4 sm:py-3',
                playerMode === 'multiplayer'
                  ? 'game-btn-3d-orange border-orange-400 bg-gradient-to-r from-sky-50 to-orange-50 text-foreground dark:border-orange-600 dark:from-sky-950/50 dark:to-orange-950/50'
                  : 'game-btn-3d-neutral border-border bg-white/90 text-foreground hover:bg-muted/40 dark:bg-card'
              )}
            >
              <span
                className={cn(
                  'inline-flex size-9 shrink-0 items-center justify-center rounded-xl',
                  playerMode === 'multiplayer'
                    ? 'bg-gradient-to-br from-sky-500 to-orange-500 text-white'
                    : 'bg-muted text-muted-foreground'
                )}
              >
                <Swords className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-black sm:text-base">2 Pemain</p>
                <p className="truncate text-[11px] font-medium text-muted-foreground">Lomba Duel!</p>
              </div>
            </button>
          </div>

          {/* Pilihan 6 Materi Kelas 4 */}
          <section className="space-y-2.5">
            <h2 className="flex items-center gap-2 text-base font-bold text-foreground sm:text-lg">
              <span className="inline-flex size-7 items-center justify-center rounded-full bg-primary text-xs font-extrabold text-primary-foreground">
                1
              </span>
              Pilih Materi Bangun Datar &amp; Sudut
            </h2>
            <div
              role="radiogroup"
              aria-label="Pilih Materi Arsitek dan Taman Sekolah Kelas 4"
              className={cn(
                'flex flex-col gap-2',
                isFullscreen && 'xl:grid xl:grid-cols-2 xl:gap-3'
              )}
            >
              {GRADE4_LEVELS.map((level) => {
                const isSelected = selectedLevel === level.id;
                const style = LEVEL_LIST_STYLES[level.id];
                return (
                  <button
                    key={level.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => onSelectLevel(level.id)}
                    className={cn(
                      'group relative flex w-full min-w-0 items-center gap-2.5 overflow-hidden rounded-xl border px-3 py-2.5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-3.5 sm:px-4 sm:py-3',
                      isSelected
                        ? cn(style.activeRow, 'shadow-xs')
                        : 'border-border/80 bg-white/85 hover:border-border hover:bg-muted/40 dark:bg-slate-900/50 dark:hover:bg-slate-800/70'
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'absolute inset-y-2 left-1 w-1 rounded-full transition-all duration-200',
                        isSelected ? cn(style.bar, 'scale-y-100 opacity-100') : 'scale-y-50 bg-transparent opacity-0'
                      )}
                    />
                    <span
                      className={cn(
                        'ml-1 inline-flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
                        isSelected
                          ? style.check
                          : 'border-muted-foreground/35 bg-transparent text-transparent'
                      )}
                    >
                      <Check className="size-3 stroke-[3]" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-extrabold text-foreground sm:text-base">
                          {level.title}
                        </span>
                        <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-bold', style.badge)}>
                          {level.badge}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">{level.subtitle}</p>
                    </div>
                    <Badge
                      variant="outline"
                      className="hidden shrink-0 rounded-lg bg-white/80 font-mono text-xs font-bold tabular-nums sm:inline-flex dark:bg-slate-900/80"
                    >
                      {level.example}
                    </Badge>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Pilihan Mode Permainan */}
          <section className="space-y-2.5">
            <h2 className="flex items-center gap-2 text-base font-bold text-foreground sm:text-lg">
              <span className="inline-flex size-7 items-center justify-center rounded-full bg-primary text-xs font-extrabold text-primary-foreground">
                2
              </span>
              Pilih Mode Permainan
            </h2>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-2.5">
              {GAME_MODES.map((mode) => {
                const isSelected = selectedMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => onSelectMode(mode.id)}
                    className={cn(
                      'flex items-center gap-2.5 rounded-xl border-2 px-3 py-2.5 text-left transition-all duration-150 sm:flex-col sm:items-start sm:gap-1',
                      isSelected
                        ? 'border-primary bg-primary/10 text-primary shadow-xs ring-2 ring-primary/15'
                        : 'border-border/80 bg-white/85 text-foreground hover:bg-muted/40 dark:bg-slate-900/50'
                    )}
                  >
                    <span aria-hidden="true" className="text-xl sm:text-2xl">
                      {mode.emoji}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold leading-tight">
                        {modeLabelFor(mode.id, mode.label)}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {mode.durationSeconds !== null
                          ? 'Skor tertinggi menang'
                          : playerMode === 'multiplayer'
                            ? `Tercepat ${mode.targetQuestions} benar`
                            : `${mode.targetQuestions} soal terarah`}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Kolom Kanan: Nama Pemain, Opsi Mengajar, Tombol Mulai & Papan Skor */}
        <div className="flex min-w-0 flex-col gap-4">
          <Card className="rounded-2xl border-2 border-border/80 bg-white/95 shadow-xs dark:bg-card/95">
            <CardContent className="space-y-3.5 p-4">
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold text-foreground">Pengaturan Pemain</h3>
                <p className="text-[11px] text-muted-foreground">
                  Dipandu {teacherName} · Bisa dimainkan di proyektor kelas.
                </p>
              </div>

              {playerMode === 'solo' ? (
                <div className="space-y-1.5">
                  <label htmlFor="g4-p1-name" className="text-xs font-bold text-foreground">
                    Nama Pemain (Opsional)
                  </label>
                  <Input
                    id="g4-p1-name"
                    value={playerName}
                    onChange={(e) => onChangePlayerName(e.target.value)}
                    placeholder="Contoh: Zaid / Kelas 4A"
                    maxLength={28}
                    className="h-10 select-text rounded-xl bg-white dark:bg-slate-950/60"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
                  <div className="space-y-1">
                    <label
                      htmlFor="g4-duel-p1"
                      className="flex items-center gap-1.5 text-xs font-bold text-sky-700 dark:text-sky-300"
                    >
                      <span className="inline-flex size-4 items-center justify-center rounded bg-sky-500 text-[10px] font-black text-white">
                        1
                      </span>
                      Pemain 1 (Klik / Q W A S)
                    </label>
                    <Input
                      id="g4-duel-p1"
                      value={playerName}
                      onChange={(e) => onChangePlayerName(e.target.value)}
                      placeholder="Pemain 1"
                      maxLength={24}
                      className="h-10 select-text rounded-xl border-sky-200 bg-sky-50/40 dark:border-sky-800 dark:bg-sky-950/30"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="g4-duel-p2"
                      className="flex items-center gap-1.5 text-xs font-bold text-orange-700 dark:text-orange-300"
                    >
                      <span className="inline-flex size-4 items-center justify-center rounded bg-orange-500 text-[10px] font-black text-white">
                        2
                      </span>
                      Pemain 2 (Klik / I O K L)
                    </label>
                    <Input
                      id="g4-duel-p2"
                      value={player2Name}
                      onChange={(e) => onChangePlayer2Name(e.target.value)}
                      placeholder="Pemain 2"
                      maxLength={24}
                      className="h-10 select-text rounded-xl border-orange-200 bg-orange-50/40 dark:border-orange-800 dark:bg-orange-950/30"
                    />
                  </div>
                </div>
              )}

              {/* Toggle Alat Bantu Visual */}
              <button
                type="button"
                role="switch"
                aria-checked={showVisualAid}
                onClick={onToggleVisualAid}
                className={cn(
                  'flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors',
                  showVisualAid
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-foreground'
                    : 'border-border bg-muted/35 text-muted-foreground hover:bg-muted/55'
                )}
              >
                <span className="flex min-w-0 items-center gap-2">
                  {showVisualAid ? (
                    <Eye className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <EyeOff className="size-4 shrink-0" />
                  )}
                  <span className="leading-tight">Alat Bantu Visual (Grid, Garis Siku &amp; Rumus)</span>
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    'inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors',
                    showVisualAid ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
                  )}
                >
                  <span
                    className={cn(
                      'block size-4 rounded-full bg-white shadow-sm transition-transform',
                      showVisualAid ? 'translate-x-4' : 'translate-x-0'
                    )}
                  />
                </span>
              </button>

              {/* Toggle Jeda Bahas Guru (khusus Solo Latihan 10/15) */}
              {showTeacherPauseOption && (
                <button
                  type="button"
                  role="switch"
                  aria-checked={teacherPauseMode}
                  onClick={onToggleTeacherPause}
                  className={cn(
                    'flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors',
                    teacherPauseMode
                      ? 'border-violet-500/40 bg-violet-500/10 text-foreground'
                      : 'border-border bg-muted/35 text-muted-foreground hover:bg-muted/55'
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <PauseCircle
                      className={cn(
                        'size-4 shrink-0',
                        teacherPauseMode ? 'text-violet-600 dark:text-violet-400' : ''
                      )}
                    />
                    <span className="leading-tight">Jeda Bahas Guru (Lanjut Manual)</span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      'inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors',
                      teacherPauseMode ? 'bg-violet-500' : 'bg-slate-300 dark:bg-slate-700'
                    )}
                  >
                    <span
                      className={cn(
                        'block size-4 rounded-full bg-white shadow-sm transition-transform',
                        teacherPauseMode ? 'translate-x-4' : 'translate-x-0'
                      )}
                    />
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={onStart}
                className={cn(
                  'game-btn-3d mb-1 inline-flex h-13 w-full items-center justify-center gap-2 rounded-2xl border-2 px-5 text-base font-black text-white hover:brightness-105',
                  playerMode === 'multiplayer'
                    ? 'game-btn-3d-orange-solid border-orange-500 bg-gradient-to-r from-sky-500 to-orange-500'
                    : 'game-btn-3d-emerald border-emerald-500 bg-emerald-500'
                )}
              >
                {playerMode === 'multiplayer' ? (
                  <Swords className="size-5" />
                ) : (
                  <Play className="size-5 fill-current" />
                )}
                <span>{playerMode === 'multiplayer' ? 'Mulai Duel!' : 'Mulai Bermain!'}</span>
              </button>
            </CardContent>
          </Card>

          {/* Papan Skor Lokal */}
          <Card className="rounded-2xl border border-border/80 bg-white/90 dark:bg-card/90">
            <CardContent className="space-y-2.5 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Trophy className="size-4 text-amber-500" />
                  <h3 className="text-sm font-extrabold text-foreground">Skor Terbaik Kelas</h3>
                </div>
                {leaderboard.length > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={onResetScores}
                    title="Hapus Papan Skor Lokal"
                    aria-label="Hapus Papan Skor Lokal"
                    className="h-7 w-7 rounded-lg text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                )}
              </div>

              {leaderboard.length === 0 ? (
                <p className="rounded-xl border border-dashed p-3 text-center text-xs text-muted-foreground">
                  Belum ada skor tersimpan di perangkat ini. Yuk jadi juara pertama!
                </p>
              ) : (
                <div className="space-y-1.5">
                  {leaderboard.map((entry, idx) => (
                    <div
                      key={entry.id}
                      className="flex items-center gap-2 rounded-xl border border-border/70 bg-muted/30 px-2.5 py-2"
                    >
                      <span className="w-6 shrink-0 text-center text-sm font-black">
                        {medalForRank(idx)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          <p className="truncate text-xs font-extrabold text-foreground">
                            {entry.playerName}
                          </p>
                          {entry.isDuel && (
                            <span className="rounded bg-orange-100 px-1 py-0.5 text-[9px] font-black text-orange-800 dark:bg-orange-950/60 dark:text-orange-300">
                              DUEL
                            </span>
                          )}
                        </div>
                        <p className="truncate text-[10px] text-muted-foreground">
                          {getLevelConfig(entry.levelId).title} · {entry.correctCount}/
                          {entry.totalAnswered} benar
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end">
                        <span className="text-sm font-black text-primary tabular-nums">
                          {entry.score}
                        </span>
                        <span className="flex items-center">
                          {[1, 2, 3].map((n) => (
                            <Star
                              key={n}
                              className={cn(
                                'size-2.5',
                                n <= entry.stars
                                  ? 'fill-amber-400 text-amber-500'
                                  : 'fill-muted text-muted-foreground/30'
                              )}
                            />
                          ))}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
