'use client';

import * as React from 'react';
import {
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Disc3,
  History,
  Maximize2,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
  PartyPopper,
  RotateCcw,
  Settings2,
  Sparkles,
  Trash2,
  Trophy,
  Undo2,
  UserMinus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { SearchInput } from '@/components/common/search-input';
import { cn } from '@/lib/utils';
import {
  computeTargetRotation,
  getShortStudentLabel,
  resolveWheelWinnerIndex,
  type LearningToolClassroom,
  type LearningToolStudent,
} from '@/lib/learning-tools';

const WHEEL_COLORS = [
  '#2563EB', // Royal Blue
  '#7C3AED', // Vivid Violet
  '#DB2777', // Magenta Pink
  '#DC2626', // Crimson Red
  '#EA580C', // Warm Orange
  '#D97706', // Amber Gold
  '#059669', // Emerald Green
  '#0891B2', // Cyan Teal
  '#4F46E5', // Indigo
  '#0D9488', // Deep Teal
  '#65A30D', // Fresh Lime
  '#9333EA', // Bright Purple
];

const WHEEL_CENTER = 210;
const WHEEL_RADIUS = 190;
const BULB_COUNT = 24;

type SpinDurationKey = 'fast' | 'normal' | 'dramatic';

const SPIN_DURATIONS: Record<SpinDurationKey, { label: string; ms: number }> = {
  fast: { label: 'Cepat (3 dtk)', ms: 3000 },
  normal: { label: 'Normal (5 dtk)', ms: 4800 },
  dramatic: { label: 'Dramatis (7 dtk)', ms: 7000 },
};

interface ConfettiPiece {
  id: number;
  left: string;
  delay: string;
  duration: string;
  color: string;
  width: number;
  height: number;
  rotate: number;
}

// Konfeti deterministik (bebas Math.random() saat render)
const CONFETTI_COLORS = [
  '#FACC15',
  '#F472B6',
  '#38BDF8',
  '#34D399',
  '#A78BFA',
  '#FB923C',
  '#F87171',
];

const CONFETTI_PIECES: ConfettiPiece[] = Array.from({ length: 28 }, (_, i) => ({
  id: i,
  left: `${(((i * 3.7 + (i % 5) * 2.1) % 94) + 3).toFixed(2)}%`,
  delay: `${((i % 7) * 0.08).toFixed(2)}s`,
  duration: `${(1.8 + (i % 4) * 0.28).toFixed(2)}s`,
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  width: 6 + (i % 3) * 3,
  height: 10 + (i % 4) * 3,
  rotate: (i * 47) % 360,
}));

interface HistoryEntry {
  id: string;
  student: LearningToolStudent;
  classroomName: string;
  pickedAt: string;
}

function roundSvg(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: roundSvg(cx + r * Math.cos(rad)),
    y: roundSvg(cy + r * Math.sin(rad)),
  };
}

function buildSlicePath(index: number, total: number): string {
  const sliceAngle = 360 / total;
  const startAngle = index * sliceAngle;
  const endAngle = startAngle + sliceAngle;
  const start = polarToCartesian(WHEEL_CENTER, WHEEL_CENTER, WHEEL_RADIUS, startAngle);
  const end = polarToCartesian(WHEEL_CENTER, WHEEL_CENTER, WHEEL_RADIUS, endAngle);
  const largeArc = sliceAngle > 180 ? 1 : 0;
  return [
    `M ${WHEEL_CENTER} ${WHEEL_CENTER}`,
    `L ${start.x.toFixed(3)} ${start.y.toFixed(3)}`,
    `A ${WHEEL_RADIUS} ${WHEEL_RADIUS} 0 ${largeArc} 1 ${end.x.toFixed(3)} ${end.y.toFixed(3)}`,
    'Z',
  ].join(' ');
}

function playTick(ctx: AudioContext | null) {
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(680, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(300, ctx.currentTime + 0.032);
    gain.gain.setValueAtTime(0.085, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.05);
  } catch {
    // Abaikan jika browser memblokir AudioContext.
  }
}

function playChime(ctx: AudioContext | null) {
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((freq, idx) => {
      const start = ctx.currentTime + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === notes.length - 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.48);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.5);
    });
  } catch {
    // Abaikan jika browser memblokir AudioContext.
  }
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function ConfettiLayer({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-0 overflow-hidden',
        className
      )}
    >
      {CONFETTI_PIECES.map((piece) => (
        <span
          key={piece.id}
          className="animate-math-confetti absolute -top-4 rounded-[2px] opacity-0"
          style={{
            left: piece.left,
            width: `${piece.width}px`,
            height: `${piece.height}px`,
            backgroundColor: piece.color,
            animationDelay: piece.delay,
            animationDuration: piece.duration,
            transform: `rotate(${piece.rotate}deg)`,
          }}
        />
      ))}
    </div>
  );
}

export function SpinWheelClient({
  classrooms,
  academicYearName,
}: {
  classrooms: LearningToolClassroom[];
  academicYearName: string;
}) {
  const [selectedClassId, setSelectedClassId] = React.useState<string>(
    () => classrooms[0]?.id ?? ''
  );
  const [excludedIds, setExcludedIds] = React.useState<Set<string>>(() => new Set());
  const [removedWinnerIds, setRemovedWinnerIds] = React.useState<Set<string>>(
    () => new Set()
  );
  const [autoRemoveWinner, setAutoRemoveWinner] = React.useState(true);
  const [soundEnabled, setSoundEnabled] = React.useState(true);
  const [spinDurationKey, setSpinDurationKey] =
    React.useState<SpinDurationKey>('normal');
  const [isNativeFullscreen, setIsNativeFullscreen] = React.useState(false);
  const [isPseudoFullscreen, setIsPseudoFullscreen] = React.useState(false);
  const isFullscreen = isNativeFullscreen || isPseudoFullscreen;
  const [showFsSidebar, setShowFsSidebar] = React.useState(true);
  const [mobileHistoryOpen, setMobileHistoryOpen] = React.useState(false);
  const [fsClassMenuOpen, setFsClassMenuOpen] = React.useState(false);
  const [rightTab, setRightTab] = React.useState<'riwayat' | 'peserta'>('riwayat');
  const [participantSearch, setParticipantSearch] = React.useState('');

  const [rotationDeg, setRotationDeg] = React.useState(0);
  const [isSpinning, setIsSpinning] = React.useState(false);
  const [highlightedIndex, setHighlightedIndex] = React.useState<number | null>(null);
  const [liveStudentIndex, setLiveStudentIndex] = React.useState<number | null>(null);
  const [pointerTickCount, setPointerTickCount] = React.useState(0);
  const [history, setHistory] = React.useState<HistoryEntry[]>([]);
  const [winner, setWinner] = React.useState<LearningToolStudent | null>(null);
  const [winnerDialogOpen, setWinnerDialogOpen] = React.useState(false);

  const stageRef = React.useRef<HTMLDivElement | null>(null);
  const audioCtxRef = React.useRef<AudioContext | null>(null);
  const rafRef = React.useRef<number | null>(null);
  const respinTimerRef = React.useRef<number | null>(null);
  const rotationRef = React.useRef(0);
  const lastTickIndexRef = React.useRef<number>(-1);
  const handleSpinRef = React.useRef<() => void>(() => {});

  const selectedClassroomIndex = React.useMemo(
    () => Math.max(0, classrooms.findIndex((c) => c.id === selectedClassId)),
    [classrooms, selectedClassId]
  );

  const selectedClassroom = classrooms[selectedClassroomIndex] ?? null;

  const activeStudents = React.useMemo(() => {
    if (!selectedClassroom) return [];
    return selectedClassroom.students.filter(
      (student) => !excludedIds.has(student.id) && !removedWinnerIds.has(student.id)
    );
  }, [selectedClassroom, excludedIds, removedWinnerIds]);

  const filteredParticipants = React.useMemo(() => {
    if (!selectedClassroom) return [];
    const q = participantSearch.trim().toLowerCase();
    if (!q) return selectedClassroom.students;
    return selectedClassroom.students.filter(
      (student) =>
        student.name.toLowerCase().includes(q) ||
        (student.nickname?.toLowerCase().includes(q) ?? false) ||
        student.nis.toLowerCase().includes(q)
    );
  }, [selectedClassroom, participantSearch]);

  const liveStudent =
    isSpinning && liveStudentIndex !== null ? activeStudents[liveStudentIndex] ?? null : null;

  const stopAnimation = React.useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  React.useEffect(() => {
    const getFsElement = () =>
      document.fullscreenElement ||
      (document as unknown as { webkitFullscreenElement?: Element | null })
        .webkitFullscreenElement ||
      null;

    const onFsChange = () => {
      const active = getFsElement() === stageRef.current;
      setIsNativeFullscreen(active);
      if (!active) {
        setFsClassMenuOpen(false);
        setMobileHistoryOpen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
      stopAnimation();
      if (respinTimerRef.current !== null) {
        window.clearTimeout(respinTimerRef.current);
        respinTimerRef.current = null;
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [stopAnimation]);

  // Kunci scroll body saat fallback viewport fullscreen (iOS Safari / mobile webview) aktif
  React.useEffect(() => {
    if (!isPseudoFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (winnerDialogOpen) {
        setWinnerDialogOpen(false);
        return;
      }
      if (mobileHistoryOpen) {
        setMobileHistoryOpen(false);
        return;
      }
      if (fsClassMenuOpen) {
        setFsClassMenuOpen(false);
        return;
      }
      setIsPseudoFullscreen(false);
    };
    window.addEventListener('keydown', onEscape);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onEscape);
    };
  }, [isPseudoFullscreen, winnerDialogOpen, mobileHistoryOpen, fsClassMenuOpen]);

  const ensureAudioContext = React.useCallback(() => {
    if (!soundEnabled || typeof window === 'undefined') return null;
    if (!audioCtxRef.current) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtor) {
        audioCtxRef.current = new AudioCtor();
      }
    }
    return audioCtxRef.current;
  }, [soundEnabled]);

  const handleClassChange = (nextClassId: string) => {
    if (isSpinning) return;
    stopAnimation();
    setSelectedClassId(nextClassId);
    setExcludedIds(new Set());
    setRemovedWinnerIds(new Set());
    setParticipantSearch('');
    setRotationDeg(0);
    rotationRef.current = 0;
    setHighlightedIndex(null);
    setLiveStudentIndex(null);
    setWinner(null);
    setWinnerDialogOpen(false);
    setFsClassMenuOpen(false);
  };

  const handleStepClassroom = (dir: -1 | 1) => {
    if (isSpinning || classrooms.length <= 1) return;
    const nextIdx = (selectedClassroomIndex + dir + classrooms.length) % classrooms.length;
    handleClassChange(classrooms[nextIdx].id);
  };

  const handleSpin = () => {
    if (isSpinning || activeStudents.length === 0 || !selectedClassroom) {
      if (activeStudents.length === 0) {
        toast.error('Tidak ada siswa aktif di roda. Aktifkan peserta terlebih dahulu.');
      }
      return;
    }

    setFsClassMenuOpen(false);
    const pool = activeStudents;
    const durationMs = SPIN_DURATIONS[spinDurationKey].ms;
    const targetIndex = Math.floor(Math.random() * pool.length);
    const startRotation = rotationRef.current;
    const targetRotation = computeTargetRotation(
      startRotation,
      targetIndex,
      pool.length
    );
    const ctx = ensureAudioContext();
    const startTime = performance.now();
    const initialIdx = resolveWheelWinnerIndex(startRotation, pool.length);
    lastTickIndexRef.current = initialIdx;
    setLiveStudentIndex(initialIdx >= 0 ? initialIdx : null);
    setIsSpinning(true);
    setHighlightedIndex(null);
    setWinnerDialogOpen(false);

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 4);
      const current = startRotation + (targetRotation - startRotation) * eased;
      rotationRef.current = current;
      setRotationDeg(current);

      const pointerIdx = resolveWheelWinnerIndex(current, pool.length);
      if (pointerIdx !== lastTickIndexRef.current && pointerIdx >= 0) {
        lastTickIndexRef.current = pointerIdx;
        setLiveStudentIndex(pointerIdx);
        setPointerTickCount((prev) => prev + 1);
        if (soundEnabled) playTick(ctx);
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
        return;
      }

      rafRef.current = null;
      const finalIdx = resolveWheelWinnerIndex(targetRotation, pool.length);
      const picked = pool[finalIdx] ?? pool[targetIndex];
      setIsSpinning(false);
      setLiveStudentIndex(null);
      setHighlightedIndex(finalIdx);
      setWinner(picked);
      setWinnerDialogOpen(true);

      const timeLabel = new Intl.DateTimeFormat('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }).format(new Date());

      setHistory((prev) => [
        {
          id: `${picked.id}-${Date.now()}`,
          student: picked,
          classroomName: selectedClassroom.name,
          pickedAt: timeLabel,
        },
        ...prev,
      ]);

      if (autoRemoveWinner) {
        setRemovedWinnerIds((prev) => {
          const next = new Set(prev);
          next.add(picked.id);
          return next;
        });
      }

      if (soundEnabled) playChime(ctx);
    };

    rafRef.current = requestAnimationFrame(step);
  };

  React.useEffect(() => {
    handleSpinRef.current = handleSpin;
  });

  // Pintasan keyboard Space untuk memutar roda (diabaikan saat fokus di input/select/tombol/modal)
  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || event.repeat || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      if (isSpinning || winnerDialogOpen || activeStudents.length === 0) {
        return;
      }
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName ?? '';
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        tag === 'BUTTON' ||
        tag === 'A' ||
        target?.isContentEditable ||
        target?.getAttribute('role') === 'combobox' ||
        target?.getAttribute('role') === 'tab'
      ) {
        return;
      }
      event.preventDefault();
      handleSpinRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSpinning, winnerDialogOpen, activeStudents.length]);

  const handleReset = () => {
    stopAnimation();
    setIsSpinning(false);
    setLiveStudentIndex(null);
    setRotationDeg(0);
    rotationRef.current = 0;
    setHighlightedIndex(null);
    setRemovedWinnerIds(new Set());
    setExcludedIds(new Set());
    setWinner(null);
    setWinnerDialogOpen(false);
    toast.success('Roda dan daftar peserta telah direset.');
  };

  const handleToggleFullscreen = async () => {
    const el = stageRef.current as
      | (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> | void })
      | null;
    if (!el) return;

    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };

    const currentFs = doc.fullscreenElement || doc.webkitFullscreenElement || null;

    if (currentFs === el || isPseudoFullscreen) {
      setIsPseudoFullscreen(false);
      setFsClassMenuOpen(false);
      setMobileHistoryOpen(false);
      if (currentFs === el) {
        try {
          if (doc.exitFullscreen) await doc.exitFullscreen();
          else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
        } catch {
          // Abaikan error keluar fullscreen.
        }
      }
      return;
    }

    try {
      if (el.requestFullscreen) {
        await el.requestFullscreen();
      } else if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
      } else {
        setIsPseudoFullscreen(true);
      }
    } catch {
      // Fallback bersih ke viewport fullscreen overlay untuk iOS Safari / mobile webview.
      setIsPseudoFullscreen(true);
    }
  };

  const toggleExcluded = (studentId: string) => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
    setHighlightedIndex(null);
  };

  const restoreWinner = (studentId: string) => {
    setRemovedWinnerIds((prev) => {
      const next = new Set(prev);
      next.delete(studentId);
      return next;
    });
    setHighlightedIndex(null);
  };

  const restoreAllWinners = () => {
    setRemovedWinnerIds(new Set());
    setHighlightedIndex(null);
    toast.success('Seluruh pemenang telah dikembalikan ke roda.');
  };

  const removeCurrentWinner = () => {
    if (!winner) return;
    setRemovedWinnerIds((prev) => {
      const next = new Set(prev);
      next.add(winner.id);
      return next;
    });
    setHighlightedIndex(null);
    setWinnerDialogOpen(false);
    toast.success(`${winner.name} dikeluarkan sementara dari roda.`);
  };

  const handleSpinAgain = () => {
    setWinnerDialogOpen(false);
    if (respinTimerRef.current !== null) {
      window.clearTimeout(respinTimerRef.current);
    }
    respinTimerRef.current = window.setTimeout(() => {
      respinTimerRef.current = null;
      handleSpinRef.current();
    }, 150);
  };

  const count = activeStudents.length;
  const sliceFontSize =
    count > 30
      ? 8.5
      : count > 24
        ? 9.8
        : count > 18
          ? 11.2
          : count > 12
            ? 12.8
            : count > 6
              ? 14.5
              : 16.5;
  const maxLabelChars =
    count > 28 ? 11 : count > 20 ? 13 : count > 12 ? 15 : 18;

  const bulbPhase = pointerTickCount % 2;

  const renderWheelVisual = (fullscreenMode: boolean) => (
    <div
      className={cn(
        'relative flex aspect-square shrink-0 items-center justify-center',
        fullscreenMode
          ? showFsSidebar
            ? 'h-[min(92vw,64dvh)] w-[min(92vw,64dvh)] sm:h-[min(86vw,68dvh)] sm:w-[min(86vw,68dvh)] lg:h-[min(76dvh,64vw)] lg:w-[min(76dvh,64vw)] xl:h-[min(80dvh,68vw)] xl:w-[min(80dvh,68vw)] pt-4 sm:pt-5'
            : 'h-[min(92vw,64dvh)] w-[min(92vw,64dvh)] sm:h-[min(86vw,68dvh)] sm:w-[min(86vw,68dvh)] lg:h-[min(80dvh,86vw)] lg:w-[min(80dvh,86vw)] xl:h-[min(82dvh,88vw)] xl:w-[min(82dvh,88vw)] pt-4 sm:pt-5'
          : 'w-full max-w-[440px] pt-4'
      )}
    >
      {/* Top Red Flapper Pointer */}
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute top-0 left-1/2 z-20 -translate-x-1/2 drop-shadow-lg',
          fullscreenMode ? 'scale-95 sm:scale-110 lg:scale-125' : ''
        )}
      >
        <div
          key={pointerTickCount}
          className={isSpinning || pointerTickCount > 0 ? 'animate-wheel-pointer-kick' : undefined}
        >
          <svg width="40" height="36" viewBox="0 0 40 36" fill="none">
            <path
              d="M20 33L4 5H36L20 33Z"
              fill="#EF4444"
              stroke="#FFFFFF"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <circle cx="20" cy="10" r="3" fill="#FEF08A" />
          </svg>
        </div>
      </div>

      {/* Wheel Container */}
      <div className="relative h-full w-full p-2">
        {count === 0 ? (
          <div
            className={cn(
              'flex h-full w-full flex-col items-center justify-center rounded-full border-4 border-dashed p-8 text-center',
              fullscreenMode
                ? 'border-white/25 bg-white/5 text-white'
                : 'border-border bg-muted/30'
            )}
          >
            <Users
              className={cn(
                'mb-2 size-10',
                fullscreenMode ? 'text-white/70' : 'text-muted-foreground/70'
              )}
            />
            <p className="text-sm font-semibold">Tidak ada peserta aktif</p>
            <p
              className={cn(
                'mt-1 text-xs',
                fullscreenMode ? 'text-white/70' : 'text-muted-foreground'
              )}
            >
              Klik Reset atau aktifkan kembali siswa di tab Peserta.
            </p>
          </div>
        ) : (
          <svg
            viewBox="0 0 420 420"
            className={cn(
              'h-full w-full',
              fullscreenMode
                ? 'drop-shadow-[0_24px_60px_rgba(99,102,241,0.35)]'
                : 'drop-shadow-xl'
            )}
            style={{
              transform: `rotate(${rotationDeg}deg)`,
              willChange: isSpinning ? 'transform' : 'auto',
            }}
          >
            <defs>
              <radialGradient id="wheel-depth-shade" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(255,255,255,0.18)" />
                <stop offset="68%" stopColor="rgba(255,255,255,0)" />
                <stop offset="100%" stopColor="rgba(15,23,42,0.22)" />
              </radialGradient>
            </defs>

            {/* Outer Carnival Stage Rim */}
            <circle
              cx={WHEEL_CENTER}
              cy={WHEEL_CENTER}
              r={WHEEL_RADIUS + 14}
              fill="#0F172A"
              stroke="#334155"
              strokeWidth="2.5"
            />
            <circle
              cx={WHEEL_CENTER}
              cy={WHEEL_CENTER}
              r={WHEEL_RADIUS + 2}
              fill="none"
              stroke="#F59E0B"
              strokeWidth="2"
              opacity="0.7"
            />

            {/* Slices */}
            {count === 1 ? (
              <g>
                <circle
                  cx={WHEEL_CENTER}
                  cy={WHEEL_CENTER}
                  r={WHEEL_RADIUS}
                  fill={WHEEL_COLORS[0]}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                <text
                  x={WHEEL_CENTER}
                  y={WHEEL_CENTER - 76}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#FFFFFF"
                  stroke="rgba(15,23,42,0.5)"
                  strokeWidth="2.6"
                  paintOrder="stroke"
                  fontSize="17"
                  fontWeight="800"
                >
                  {getShortStudentLabel(activeStudents[0], 20)}
                </text>
              </g>
            ) : (
              activeStudents.map((student, idx) => {
                const sliceAngle = 360 / count;
                const midAngle = idx * sliceAngle + sliceAngle / 2;
                const textPos = polarToCartesian(
                  WHEEL_CENTER,
                  WHEEL_CENTER,
                  WHEEL_RADIUS - 16,
                  midAngle
                );
                const fill = WHEEL_COLORS[idx % WHEEL_COLORS.length];
                const isWinnerSlice = highlightedIndex === idx && !isSpinning;
                return (
                  <g key={student.id}>
                    <path
                      d={buildSlicePath(idx, count)}
                      fill={fill}
                      stroke={isWinnerSlice ? '#FDE047' : '#FFFFFF'}
                      strokeWidth={isWinnerSlice ? 3.5 : 1.75}
                      opacity={
                        highlightedIndex !== null && !isSpinning && !isWinnerSlice
                          ? 0.68
                          : 1
                      }
                    />
                    <text
                      x={textPos.x}
                      y={textPos.y}
                      fill="#FFFFFF"
                      stroke="rgba(15,23,42,0.52)"
                      strokeWidth="2.4"
                      paintOrder="stroke"
                      fontSize={sliceFontSize}
                      fontWeight="800"
                      textAnchor="end"
                      dominantBaseline="central"
                      transform={`rotate(${roundSvg(midAngle - 90)}, ${textPos.x}, ${textPos.y})`}
                      style={{ userSelect: 'none' }}
                    >
                      {getShortStudentLabel(student, maxLabelChars)}
                    </text>
                  </g>
                );
              })
            )}

            {/* 3D Depth Overlay */}
            <circle
              cx={WHEEL_CENTER}
              cy={WHEEL_CENTER}
              r={WHEEL_RADIUS}
              fill="url(#wheel-depth-shade)"
              pointerEvents="none"
            />

            {/* 24 Perimeter Stage Bulbs */}
            {Array.from({ length: BULB_COUNT }, (_, idx) => {
              const pos = polarToCartesian(
                WHEEL_CENTER,
                WHEEL_CENTER,
                WHEEL_RADIUS + 8,
                idx * (360 / BULB_COUNT)
              );
              const isLit = isSpinning ? idx % 2 === bulbPhase : idx % 2 === 0;
              return (
                <circle
                  key={`bulb-${idx}`}
                  cx={pos.x}
                  cy={pos.y}
                  r={isLit ? 3.6 : 2.8}
                  fill={isLit ? '#FEF08A' : '#64748B'}
                  opacity={isLit ? 1 : 0.72}
                />
              );
            })}
          </svg>
        )}

        {/* Proportional Center SPIN Button */}
        <button
          type="button"
          onClick={handleSpin}
          disabled={isSpinning || count === 0}
          aria-label="Putar roda untuk memilih siswa"
          className={cn(
            'absolute top-1/2 left-1/2 z-10 flex size-[21%] min-h-12 min-w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-4 border-white bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 font-extrabold tracking-widest text-white shadow-[0_0_0_4px_rgba(245,158,11,0.55),0_12px_28px_rgba(15,23,42,0.55)] transition-transform duration-150',
            fullscreenMode ? 'text-xs sm:text-base lg:text-xl xl:text-2xl' : 'text-sm',
            !isSpinning && count > 0 && 'hover:scale-105 active:scale-95',
            'disabled:cursor-not-allowed disabled:opacity-65 disabled:hover:scale-100',
            'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300/60'
          )}
        >
          {isSpinning ? (
            <Disc3 className={cn('animate-spin', fullscreenMode ? 'size-5 sm:size-7 lg:size-8' : 'size-6')} />
          ) : (
            'SPIN'
          )}
        </button>
      </div>
    </div>
  );

  const renderLiveTicker = (fullscreenMode: boolean) => {
    const label = liveStudent
      ? liveStudent.name
      : winner && !isSpinning
        ? winner.name
        : 'Siap diputar';
    const isActiveWinner = Boolean(winner && !isSpinning);

    return (
      <div
        className={cn(
          'flex min-w-0 max-w-full items-center gap-2 rounded-full border px-3 sm:px-4 transition-all',
          fullscreenMode ? 'py-1 text-sm sm:py-1.5 sm:text-lg lg:text-xl' : 'py-1.5 text-sm',
          isSpinning
            ? fullscreenMode
              ? 'border-amber-300/60 bg-amber-500/20 text-amber-100 shadow-lg'
              : 'border-amber-400/70 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
            : isActiveWinner
              ? fullscreenMode
                ? 'border-emerald-300/60 bg-emerald-500/20 text-emerald-100 shadow-lg'
                : 'border-emerald-400/70 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
              : fullscreenMode
                ? 'border-white/15 bg-white/10 text-white/85'
                : 'border-border bg-background/90 text-muted-foreground'
        )}
      >
        {isSpinning ? (
          <Disc3 className={cn('shrink-0 animate-spin', fullscreenMode ? 'size-6' : 'size-4')} />
        ) : isActiveWinner ? (
          <Trophy className={cn('shrink-0 text-amber-500', fullscreenMode ? 'size-6' : 'size-4')} />
        ) : (
          <Sparkles className={cn('shrink-0 opacity-80', fullscreenMode ? 'size-5' : 'size-4')} />
        )}
        <span className="truncate font-bold">{label}</span>
      </div>
    );
  };

  return (
    <div
      ref={stageRef}
      className={cn(
        isFullscreen
          ? 'fixed inset-0 z-50 flex h-[100dvh] w-screen flex-col overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-white'
          : 'space-y-5'
      )}
    >
      {isFullscreen ? (
        <>
          {/* Fullscreen Top Bar (kompak 1 baris di mobile, lega di TV/proyektor) */}
          <header className="relative z-30 flex shrink-0 flex-nowrap items-center justify-between gap-1.5 border-b border-white/10 bg-slate-950/60 px-3 py-2 backdrop-blur-md sm:gap-3 sm:px-5 sm:py-2.5 lg:px-8">
            <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-3">
              <div className="hidden size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-white shadow-md sm:flex lg:size-10">
                <Disc3 className="size-5" />
              </div>

              <div className="relative min-w-0">
                <ButtonGroup aria-label="Navigasi kelas" className="max-w-full">
                  {classrooms.length > 1 && (
                    <button
                      type="button"
                      disabled={isSpinning}
                      onClick={() => handleStepClassroom(-1)}
                      aria-label="Kelas sebelumnya"
                      className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white hover:bg-white/20 disabled:opacity-40 sm:size-8"
                    >
                      <ChevronLeft className="size-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isSpinning || classrooms.length <= 1}
                    onClick={() => setFsClassMenuOpen((prev) => !prev)}
                    className="flex min-w-0 items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2 py-1 text-left transition-colors hover:bg-white/20 disabled:hover:bg-white/10 sm:gap-2 sm:px-2.5"
                  >
                    <span className="truncate text-sm font-extrabold tracking-tight sm:text-xl lg:text-2xl 2xl:text-3xl">
                      {selectedClassroom?.name ?? 'Spin Wheel'}
                    </span>
                    {classrooms.length > 1 && (
                      <ChevronDown className="size-3.5 shrink-0 text-white/75 sm:size-4" />
                    )}
                  </button>
                  {classrooms.length > 1 && (
                    <button
                      type="button"
                      disabled={isSpinning}
                      onClick={() => handleStepClassroom(1)}
                      aria-label="Kelas berikutnya"
                      className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white hover:bg-white/20 disabled:opacity-40 sm:size-8"
                    >
                      <ChevronRight className="size-4" />
                    </button>
                  )}
                </ButtonGroup>

                {/* In-Stage Class Switcher Panel (non-portal, anti-overflow mobile) */}
                {fsClassMenuOpen && classrooms.length > 1 && (
                  <div className="absolute left-0 top-full mt-2 max-h-72 w-[min(280px,calc(100vw-1.5rem))] overflow-y-auto rounded-xl border border-white/20 bg-slate-900/95 p-1.5 shadow-2xl backdrop-blur-md">
                    {classrooms.map((room) => {
                      const active = room.id === selectedClassroom?.id;
                      return (
                        <button
                          key={room.id}
                          type="button"
                          onClick={() => handleClassChange(room.id)}
                          className={cn(
                            'flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors',
                            active
                              ? 'bg-indigo-600 text-white'
                              : 'text-white/85 hover:bg-white/10'
                          )}
                        >
                          <span className="truncate">
                            {room.name}
                            {room.isMyClass ? ' (Kelas Saya)' : ''}
                          </span>
                          <span className="ml-2 text-xs opacity-75">
                            {room.students.length}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {selectedClassroom && (
                <span className="hidden shrink-0 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-white/90 md:inline-flex">
                  {count}/{selectedClassroom.students.length} aktif
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1 sm:gap-2">
              <button
                type="button"
                onClick={() => setAutoRemoveWinner((prev) => !prev)}
                aria-label="Toggle hapus pemenang sementara"
                title={autoRemoveWinner ? 'Hapus Pemenang: Aktif' : 'Hapus Pemenang: Nonaktif'}
                className={cn(
                  'inline-flex size-8 items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors sm:h-9 sm:w-auto sm:px-3 sm:text-sm',
                  autoRemoveWinner
                    ? 'border-amber-300/60 bg-amber-500/25 text-amber-100'
                    : 'border-white/15 bg-white/10 text-white/85 hover:bg-white/20'
                )}
              >
                <UserMinus className="size-4" />
                <span className="hidden xl:inline">
                  {autoRemoveWinner ? 'Hapus: Aktif' : 'Hapus Pemenang'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setSoundEnabled((prev) => !prev)}
                aria-label={soundEnabled ? 'Matikan suara' : 'Nyalakan suara'}
                title={soundEnabled ? 'Suara Aktif' : 'Suara Mati'}
                className="inline-flex size-8 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/10 text-xs font-semibold text-white hover:bg-white/20 sm:h-9 sm:w-auto sm:px-3 sm:text-sm"
              >
                {soundEnabled ? (
                  <Volume2 className="size-4 text-emerald-300" />
                ) : (
                  <VolumeX className="size-4 text-white/60" />
                )}
                <span className="hidden xl:inline">
                  {soundEnabled ? 'Suara' : 'Mati'}
                </span>
              </button>
              <button
                type="button"
                disabled={isSpinning}
                onClick={handleReset}
                aria-label="Reset roda"
                title="Reset"
                className="inline-flex size-8 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/10 text-xs font-semibold text-white hover:bg-white/20 disabled:opacity-50 sm:h-9 sm:w-auto sm:px-3 sm:text-sm"
              >
                <RotateCcw className="size-4" />
                <span className="hidden xl:inline">Reset</span>
              </button>
              {/* Toggle Riwayat (mobile: overlay sheet; desktop/TV: tampil/sembunyikan panel kanan agar roda maksimal) */}
              <button
                type="button"
                onClick={() => setMobileHistoryOpen((prev) => !prev)}
                aria-label="Buka riwayat"
                title="Riwayat"
                className="relative inline-flex size-8 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white hover:bg-white/20 lg:hidden"
              >
                <History className="size-4" />
                {history.length > 0 && (
                  <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-indigo-500 text-[9px] font-bold">
                    {history.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowFsSidebar((prev) => !prev)}
                aria-label={showFsSidebar ? 'Sembunyikan panel riwayat' : 'Tampilkan panel riwayat'}
                title={showFsSidebar ? 'Perbesar Roda (Sembunyikan Riwayat)' : 'Tampilkan Panel Riwayat'}
                className="hidden h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/20 lg:inline-flex sm:text-sm"
              >
                {showFsSidebar ? (
                  <PanelRightClose className="size-4" />
                ) : (
                  <PanelRightOpen className="size-4" />
                )}
                <span className="hidden xl:inline">
                  {showFsSidebar ? 'Fokus Roda' : 'Panel Riwayat'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleToggleFullscreen}
                aria-label="Keluar layar penuh"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-2.5 text-xs font-bold text-slate-900 shadow-sm hover:bg-white/90 sm:h-9 sm:px-3.5 sm:text-sm"
              >
                <Minimize2 className="size-4" />
                <span className="hidden sm:inline">Keluar</span>
                <span className="hidden lg:inline">(Esc)</span>
              </button>
            </div>
          </header>

          {/* Fullscreen Main Responsive Arena (Mobile -> Tablet -> Projector -> 4K TV) */}
          <div
            className={cn(
              'grid min-h-0 flex-1 items-center gap-3 px-3 py-2 sm:gap-5 sm:px-6 sm:py-3 lg:px-8 lg:py-4',
              showFsSidebar
                ? 'grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(270px,22vw)]'
                : 'grid-cols-1'
            )}
          >
            {/* Left Wheel Arena */}
            <div className="flex min-h-0 flex-col items-center justify-center gap-2 sm:gap-3 lg:gap-4">
              {renderLiveTicker(true)}
              {renderWheelVisual(true)}
              <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
                <Button
                  type="button"
                  onClick={handleSpin}
                  disabled={isSpinning || count === 0}
                  className="h-10 min-w-[170px] rounded-xl bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 px-6 text-sm font-extrabold text-white shadow-[0_8px_28px_rgba(139,92,246,0.45)] hover:from-indigo-400 hover:via-violet-400 hover:to-fuchsia-400 sm:h-12 sm:min-w-[210px] sm:px-8 sm:text-lg"
                >
                  <Disc3 className={cn('mr-2 size-4 sm:size-5', isSpinning && 'animate-spin')} />
                  {isSpinning ? 'Berputar...' : 'Putar Roda'}
                </Button>
              </div>
              <p className="hidden text-xs font-medium text-white/55 lg:block">
                Tekan tombol <kbd className="rounded border border-white/25 bg-white/10 px-1.5 py-0.5 text-[11px] text-white/80">Spasi</kbd> untuk memutar roda
              </p>
            </div>

            {/* Right Spotlight Sidebar (TV / Projector) */}
            {showFsSidebar && (
              <aside className="hidden h-full min-h-0 flex-col gap-4 lg:flex">
                <div className="rounded-2xl border border-amber-300/30 bg-gradient-to-br from-amber-500/20 via-violet-500/15 to-slate-900/60 p-5 shadow-xl">
                  <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-300">
                    <Trophy className="size-4" />
                    <span>Siswa Terpilih Terakhir</span>
                  </div>
                  {winner ? (
                    <div>
                      <p className="break-words text-2xl font-extrabold leading-tight text-white xl:text-3xl 2xl:text-4xl">
                        {winner.name}
                      </p>
                      <p className="mt-1.5 text-sm text-white/75">
                        {selectedClassroom?.name} · NIS: {winner.nis}
                      </p>
                    </div>
                  ) : (
                    <p className="text-lg font-medium text-white/60">
                      Belum ada pemenang
                    </p>
                  )}
                </div>

                <div className="flex min-h-0 flex-1 flex-col rounded-2xl border border-white/15 bg-white/5 p-5 backdrop-blur-xs">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-bold text-white/90">
                      <History className="size-4 text-indigo-300" />
                      <span>Riwayat Terbaru</span>
                      {history.length > 0 && (
                        <span className="rounded-full bg-white/15 px-2 py-0.5 text-xs">
                          {history.length}
                        </span>
                      )}
                    </div>
                    {history.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setHistory([])}
                        className="text-xs font-medium text-rose-300 hover:text-rose-200"
                      >
                        Hapus
                      </button>
                    )}
                  </div>

                  <div className="min-h-0 flex-1 overflow-y-auto pr-1">
                    {history.length === 0 ? (
                      <p className="py-8 text-center text-sm text-white/55">
                        Putar roda untuk mulai mencatat riwayat pilihan.
                      </p>
                    ) : (
                      <ol className="space-y-2">
                        {history.map((entry, idx) => (
                          <li
                            key={entry.id}
                            className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5"
                          >
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-indigo-500/35 text-xs font-bold text-indigo-100">
                              {history.length - idx}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-base font-bold text-white xl:text-lg">
                                {entry.student.name}
                              </p>
                              <p className="text-xs text-white/60">
                                {entry.pickedAt}
                              </p>
                            </div>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                </div>
              </aside>
            )}
          </div>

          {/* Mobile In-Stage History Sheet (non-portal) */}
          {mobileHistoryOpen && (
            <div className="absolute inset-0 z-40 flex flex-col justify-end bg-slate-950/75 backdrop-blur-xs lg:hidden">
              <div className="flex max-h-[75dvh] flex-col rounded-t-3xl border-t border-white/20 bg-slate-900 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-white shadow-2xl">
                <div className="mb-3 flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <History className="size-4 text-indigo-300" />
                    <span>Riwayat Pilihan</span>
                    {history.length > 0 && (
                      <span className="rounded-full bg-white/15 px-2 py-0.5 text-xs">
                        {history.length}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {history.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setHistory([])}
                        className="text-xs font-medium text-rose-300 hover:text-rose-200"
                      >
                        Hapus
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setMobileHistoryOpen(false)}
                      aria-label="Tutup riwayat"
                      className="flex size-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto space-y-2">
                  {winner && (
                    <div className="mb-3 rounded-xl border border-amber-300/30 bg-amber-500/15 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                        Terakhir Terpilih
                      </p>
                      <p className="mt-0.5 text-base font-extrabold">{winner.name}</p>
                    </div>
                  )}
                  {history.length === 0 ? (
                    <p className="py-8 text-center text-sm text-white/60">
                      Belum ada riwayat pilihan.
                    </p>
                  ) : (
                    <ol className="space-y-2">
                      {history.map((entry, idx) => (
                        <li
                          key={entry.id}
                          className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2"
                        >
                          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-indigo-500/35 text-xs font-bold text-indigo-100">
                            {history.length - idx}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold text-white">
                              {entry.student.name}
                            </p>
                            <p className="text-[11px] text-white/60">{entry.pickedAt}</p>
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Non-Portal Fullscreen Winner Celebration Overlay */}
          {winnerDialogOpen && winner && (
            <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md sm:p-6">
              <ConfettiLayer />
              <div className="animate-wheel-winner-pop relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/25 bg-gradient-to-br from-indigo-700 via-violet-700 to-fuchsia-700 text-center text-white shadow-2xl">
                <div className="px-5 py-7 sm:px-10 sm:py-10">
                  <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-white/20 ring-8 ring-white/15 sm:mb-5 sm:size-20">
                    <PartyPopper className="size-8 text-amber-200 sm:size-10" />
                  </div>
                  <p className="text-xs font-bold uppercase tracking-[0.25em] text-amber-200 sm:text-sm">
                    Siswa Terpilih
                  </p>
                  <h2 className="mt-2.5 break-words text-3xl font-extrabold leading-tight tracking-tight sm:mt-3 sm:text-5xl xl:text-7xl">
                    {winner.name}
                  </h2>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold sm:mt-5 sm:gap-3 sm:text-base">
                    <span className="rounded-full bg-white/20 px-3 py-1 sm:px-4 sm:py-1.5">
                      {selectedClassroom?.name}
                    </span>
                    <span className="rounded-full bg-white/20 px-3 py-1 sm:px-4 sm:py-1.5">
                      NIS: {winner.nis}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col-reverse flex-wrap items-center justify-center gap-2.5 border-t border-white/20 bg-slate-950/35 px-4 py-4 sm:flex-row sm:gap-3 sm:px-6 sm:py-5">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setWinnerDialogOpen(false)}
                    className="h-11 w-full border-white/30 bg-white/10 px-6 text-sm font-semibold text-white hover:bg-white/20 hover:text-white sm:h-12 sm:w-auto sm:text-base"
                  >
                    Tutup
                  </Button>
                  {!autoRemoveWinner && !removedWinnerIds.has(winner.id) && (
                    <Button
                      type="button"
                      onClick={removeCurrentWinner}
                      className="h-11 w-full bg-amber-500 px-6 text-sm font-bold text-slate-950 hover:bg-amber-400 sm:h-12 sm:w-auto sm:text-base"
                    >
                      <UserMinus className="mr-2 size-4 sm:size-5" />
                      Keluarkan dari Roda
                    </Button>
                  )}
                  <Button
                    type="button"
                    disabled={count === 0}
                    onClick={handleSpinAgain}
                    className="h-11 w-full bg-white px-7 text-sm font-extrabold text-indigo-700 hover:bg-white/90 sm:h-12 sm:w-auto sm:text-base"
                  >
                    <Disc3 className="mr-2 size-4 sm:size-5" />
                    Putar Lagi
                  </Button>
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          {/* Normal Mode Header */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-white shadow-sm">
                <Disc3 className="size-5" />
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight">Spin Wheel</h1>
                <p className="text-sm text-muted-foreground">
                  Pilih siswa secara acak dengan roda berputar · Tahun Ajaran {academicYearName}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant={soundEnabled ? 'outline' : 'secondary'}
                size="sm"
                onClick={() => setSoundEnabled((prev) => !prev)}
                className="gap-2"
              >
                {soundEnabled ? (
                  <Volume2 className="size-4 text-primary" />
                ) : (
                  <VolumeX className="size-4 text-muted-foreground" />
                )}
                <span>{soundEnabled ? 'Efek Suara' : 'Suara Mati'}</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleToggleFullscreen}
                className="gap-2"
              >
                <Maximize2 className="size-4" />
                <span>Layar Penuh (TV / Proyektor)</span>
              </Button>
            </div>
          </div>

          {/* Normal Mode Main Grid */}
          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
            {/* Left Wheel Card */}
            <Card className="overflow-hidden border-border/80 shadow-sm">
              <CardHeader className="border-b pb-4">
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="flex items-center gap-2 text-base font-semibold">
                      <Settings2 className="size-4 text-muted-foreground" />
                      Pengaturan
                    </CardTitle>
                    {selectedClassroom && (
                      <Badge variant="secondary" className="font-medium">
                        {count} / {selectedClassroom.students.length} peserta aktif
                      </Badge>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_175px_auto] md:items-end">
                    <div className="space-y-1.5">
                      <Label htmlFor="spin-classroom-select">Pilih Kelas</Label>
                      <Select
                        value={selectedClassroom?.id ?? ''}
                        onValueChange={handleClassChange}
                        disabled={isSpinning}
                      >
                        <SelectTrigger id="spin-classroom-select" className="w-full">
                          <SelectValue placeholder="Pilih kelas..." />
                        </SelectTrigger>
                        <SelectContent>
                          {classrooms.map((room) => (
                            <SelectItem key={room.id} value={room.id}>
                              {room.name}
                              {room.isMyClass ? ' (Kelas Saya)' : ''} — {room.students.length} siswa
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="spin-duration-select">Durasi Putar</Label>
                      <Select
                        value={spinDurationKey}
                        onValueChange={(val) => setSpinDurationKey(val as SpinDurationKey)}
                        disabled={isSpinning}
                      >
                        <SelectTrigger id="spin-duration-select" className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {(Object.keys(SPIN_DURATIONS) as SpinDurationKey[]).map(
                            (key) => (
                              <SelectItem key={key} value={key}>
                                {SPIN_DURATIONS[key].label}
                              </SelectItem>
                            )
                          )}
                        </SelectContent>
                      </Select>
                    </div>

                    <label className="flex h-9 cursor-pointer items-center gap-2 rounded-md border bg-muted/20 px-3 text-sm select-none transition-colors hover:bg-muted/40">
                      <Checkbox
                        checked={autoRemoveWinner}
                        onCheckedChange={(checked) =>
                          setAutoRemoveWinner(Boolean(checked))
                        }
                      />
                      <span className="whitespace-nowrap">Hapus pemenang sementara</span>
                    </label>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="flex flex-col items-center gap-5 bg-gradient-to-b from-muted/20 via-background to-muted/30 px-4 py-6 sm:px-6">
                {renderLiveTicker(false)}
                {renderWheelVisual(false)}

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <Button
                    type="button"
                    onClick={handleSpin}
                    disabled={isSpinning || count === 0}
                    className="min-w-[172px] bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 text-white shadow-md hover:from-indigo-700 hover:via-violet-700 hover:to-purple-700"
                  >
                    <Disc3 className={cn('mr-2 size-4', isSpinning && 'animate-spin')} />
                    {isSpinning ? 'Berputar...' : 'Putar Roda'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleReset}
                    disabled={isSpinning}
                    className="min-w-[110px]"
                  >
                    <RotateCcw className="mr-2 size-4" />
                    Reset
                  </Button>
                </div>

                <p className="text-xs text-muted-foreground">
                  Tips: Tekan tombol <kbd className="rounded border bg-muted px-1.5 py-0.5 text-[11px] font-medium text-foreground">Spasi</kbd> untuk memutar roda
                </p>
              </CardContent>
            </Card>

            {/* Right Panel: Riwayat / Peserta (Sticky) */}
            <Card className="flex flex-col border-border/80 shadow-sm xl:sticky xl:top-4 xl:max-h-[calc(100vh-8rem)]">
              <CardHeader className="border-b pb-3">
                <div
                  role="tablist"
                  aria-label="Panel Spin Wheel"
                  className="grid grid-cols-2 rounded-lg bg-muted p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={rightTab === 'riwayat'}
                    onClick={() => setRightTab('riwayat')}
                    className={cn(
                      'flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                      rightTab === 'riwayat'
                        ? 'bg-background text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <History className="size-3.5" />
                    <span>Riwayat</span>
                    {history.length > 0 && (
                      <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">
                        {history.length}
                      </Badge>
                    )}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={rightTab === 'peserta'}
                    onClick={() => setRightTab('peserta')}
                    className={cn(
                      'flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                      rightTab === 'peserta'
                        ? 'bg-background text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <Users className="size-3.5" />
                    <span>Peserta</span>
                    {selectedClassroom && (
                      <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">
                        {count}
                      </Badge>
                    )}
                  </button>
                </div>
              </CardHeader>

              <CardContent className="flex-1 overflow-y-auto p-4">
                {rightTab === 'riwayat' ? (
                  history.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-12 text-center">
                      <div className="mb-3 flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                        <History className="size-5" />
                      </div>
                      <p className="text-sm font-medium text-muted-foreground">
                        Belum ada riwayat
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground/80">
                        Putar roda untuk mulai memilih siswa secara acak.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-muted-foreground">
                          Terbaru di atas
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setHistory([])}
                          className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                        >
                          <Trash2 className="mr-1 size-3.5" />
                          Hapus Riwayat
                        </Button>
                      </div>
                      <ol className="space-y-2">
                        {history.map((entry, idx) => (
                          <li
                            key={entry.id}
                            className="flex items-center gap-3 rounded-lg border bg-muted/20 p-2.5"
                          >
                            <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                              {history.length - idx}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-foreground">
                                {entry.student.name}
                              </p>
                              <p className="truncate text-[11px] text-muted-foreground">
                                {entry.classroomName} · {entry.pickedAt}
                              </p>
                            </div>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )
                ) : (
                  <div className="space-y-3">
                    <SearchInput
                      value={participantSearch}
                      onValueChange={setParticipantSearch}
                      placeholder="Cari nama atau NIS..."
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs"
                        disabled={isSpinning}
                        onClick={() => {
                          setExcludedIds(new Set());
                          setRemovedWinnerIds(new Set());
                          setHighlightedIndex(null);
                        }}
                      >
                        <CheckSquare className="mr-1 size-3.5" />
                        Aktifkan Semua
                      </Button>
                      {removedWinnerIds.size > 0 && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          className="h-7 text-xs"
                          disabled={isSpinning}
                          onClick={restoreAllWinners}
                        >
                          <Undo2 className="mr-1 size-3.5" />
                          Pulihkan Pemenang ({removedWinnerIds.size})
                        </Button>
                      )}
                    </div>

                    {filteredParticipants.length === 0 ? (
                      <p className="py-8 text-center text-xs text-muted-foreground">
                        Tidak ada siswa yang sesuai pencarian.
                      </p>
                    ) : (
                      <ul className="space-y-1.5">
                        {filteredParticipants.map((student) => {
                          const isRemoved = removedWinnerIds.has(student.id);
                          const isExcluded = excludedIds.has(student.id);
                          const isActive = !isRemoved && !isExcluded;
                          return (
                            <li
                              key={student.id}
                              className={cn(
                                'flex items-center gap-2.5 rounded-lg border px-2.5 py-2 transition-colors',
                                isActive ? 'bg-background' : 'bg-muted/30 opacity-75'
                              )}
                            >
                              <Checkbox
                                id={`participant-${student.id}`}
                                checked={isActive}
                                disabled={isSpinning}
                                onCheckedChange={() => {
                                  if (isRemoved) restoreWinner(student.id);
                                  else toggleExcluded(student.id);
                                }}
                              />
                              <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
                                {getInitials(student.name)}
                              </div>
                              <label
                                htmlFor={`participant-${student.id}`}
                                className="min-w-0 flex-1 cursor-pointer"
                              >
                                <p
                                  className={cn(
                                    'truncate text-xs font-medium',
                                    !isActive && 'line-through text-muted-foreground'
                                  )}
                                >
                                  {student.name}
                                </p>
                                <p className="text-[10px] text-muted-foreground">
                                  {student.nis}
                                  {student.gender ? ` · ${student.gender}` : ''}
                                </p>
                              </label>
                              {isRemoved && (
                                <Badge variant="secondary" className="px-1.5 text-[10px]">
                                  Terpilih
                                </Badge>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {/* Normal Mode Winner Celebration Dialog (non-fullscreen) */}
      <Dialog
        open={!isFullscreen && winnerDialogOpen}
        onOpenChange={setWinnerDialogOpen}
      >
        <DialogContent className="p-0 gap-0 overflow-hidden sm:max-w-md">
          <div className="relative overflow-hidden bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 px-6 py-8 text-center text-white">
            <ConfettiLayer />
            <div className="animate-wheel-winner-pop relative">
              <div className="mx-auto mb-3 flex size-16 items-center justify-center rounded-full bg-white/20 ring-4 ring-white/30">
                <PartyPopper className="size-8 text-amber-200" />
              </div>
              <DialogHeader className="items-center text-center">
                <DialogDescription className="text-xs font-bold uppercase tracking-[0.2em] text-amber-200">
                  Siswa Terpilih
                </DialogDescription>
                <DialogTitle className="mt-1.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                  {winner?.name ?? '-'}
                </DialogTitle>
              </DialogHeader>
              {winner && (
                <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2 text-xs text-white/95">
                  <span className="rounded-full bg-white/20 px-3 py-1 font-semibold">
                    {selectedClassroom?.name}
                  </span>
                  <span className="rounded-full bg-white/20 px-3 py-1 font-semibold">
                    NIS: {winner.nis}
                  </span>
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="flex-col-reverse gap-2 border-t bg-muted/20 px-5 py-4 sm:flex-row sm:justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={() => setWinnerDialogOpen(false)}
            >
              Tutup
            </Button>
            <div className="flex flex-col gap-2 sm:flex-row">
              {winner && !autoRemoveWinner && !removedWinnerIds.has(winner.id) && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={removeCurrentWinner}
                >
                  <UserMinus className="mr-1.5 size-4" />
                  Keluarkan dari Roda
                </Button>
              )}
              <Button
                type="button"
                disabled={count === 0}
                onClick={handleSpinAgain}
                className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white hover:from-indigo-700 hover:to-purple-700"
              >
                <Disc3 className="mr-1.5 size-4" />
                Putar Lagi
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
