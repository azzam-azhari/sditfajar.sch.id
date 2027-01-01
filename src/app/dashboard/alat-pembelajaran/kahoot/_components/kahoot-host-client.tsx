'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  Check,
  Copy,
  Crown,
  Download,
  Flame,
  Lock,
  Maximize2,
  Minimize2,
  Pencil,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  Users,
  Volume2,
  VolumeX,
  Zap,
  CopyPlus,
  X,
  SkipForward,
  Trophy,
  BarChart3,
  Power,
  Loader2,
} from 'lucide-react';
import {
  advanceKahootSessionAction,
  createKahootSessionAction,
  deleteKahootQuizAction,
  duplicateKahootQuizAction,
  importKahootQuestionsAction,
  kickKahootPlayerAction,
  saveKahootQuizAction,
  toggleKahootLockAction,
} from '@/actions/kahoot.actions';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { cn } from '@/lib/utils';
import {
  formatGamePin,
  getKahootAvatar,
  KAHOOT_CONFETTI_PIECES,
  KAHOOT_COUNTDOWN_MS,
  KAHOOT_FLOATING_SHAPES,
  KAHOOT_OPTIONS_STYLE,
  KAHOOT_TEMPLATES,
  playKahootSound,
} from '@/lib/kahoot';
import type {
  KahootAvatarKey,
  KahootHostAction,
  KahootJoinMode,
  KahootPhase,
  KahootPointsMode,
  KahootQuestion,
  KahootTimeLimit,
} from '@/validations/kahoot.schema';
import { KAHOOT_TIME_LIMITS } from '@/validations/kahoot.schema';
import type { KahootLeaderboardEntry, KahootQuizRecord } from '@/lib/data/kahoot-server';

interface HostClassroomOption {
  id: string;
  name: string;
  studentCount: number;
}

interface HostLiveState {
  serverTime: number;
  session: {
    id: string;
    quizId: string | null;
    gamePin: string;
    title: string;
    joinMode: KahootJoinMode;
    classroomId: string | null;
    phase: KahootPhase;
    currentQuestionIndex: number;
    totalQuestions: number;
    phaseStartedAt: string;
    questionEndsAt: string | null;
    isLocked: boolean;
  };
  currentQuestion: {
    id: string;
    prompt: string;
    options: [string, string, string, string];
    timeLimitSec: number;
    pointsMode: KahootPointsMode;
    correctIndex: number;
  } | null;
  players: Array<{
    id: string;
    nickname: string;
    avatarKey: KahootAvatarKey;
    totalScore: number;
    streak: number;
    correctCount: number;
    joinedAt: string;
  }>;
  answeredCount: number;
  correctAnsweredCount: number;
  distribution: [number, number, number, number];
  leaderboard: KahootLeaderboardEntry[];
}

function makeEmptyQuestion(idx: number): KahootQuestion {
  return {
    id: `q-${Date.now()}-${idx}`,
    prompt: '',
    options: ['', '', '', ''],
    correct_index: 0,
    time_limit_sec: 15,
    points_mode: 'standard',
  };
}

function FloatingStageShapes() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {KAHOOT_FLOATING_SHAPES.map((shape, i) => (
        <span
          key={i}
          className={cn(
            'absolute select-none font-black leading-none',
            shape.size,
            shape.color,
            shape.reverse ? 'animate-kahoot-float-reverse' : 'animate-kahoot-float-slow'
          )}
          style={{
            top: 'top' in shape ? shape.top : undefined,
            bottom: 'bottom' in shape ? shape.bottom : undefined,
            left: 'left' in shape ? shape.left : undefined,
            right: 'right' in shape ? shape.right : undefined,
            animationDuration: shape.duration,
          }}
        >
          {shape.symbol}
        </span>
      ))}
    </div>
  );
}

export function KahootHostClient({
  initialQuizzes,
  initialActiveSession,
  classrooms,
  academicYearName,
}: {
  initialQuizzes: KahootQuizRecord[];
  initialActiveSession: { id: string; game_pin: string; title: string; phase: KahootPhase } | null;
  classrooms: HostClassroomOption[];
  academicYearName: string | null;
}) {
  const router = useRouter();
  const [quizzes, setQuizzes] = React.useState<KahootQuizRecord[]>(initialQuizzes);
  const [activeSessionId, setActiveSessionId] = React.useState<string | null>(null);
  const [resumeBanner, setResumeBanner] = React.useState(initialActiveSession);
  const [liveState, setLiveState] = React.useState<HostLiveState | null>(null);
  const [soundEnabled, setSoundEnabled] = React.useState(true);
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();
  const [qrState, setQrState] = React.useState<{ url: string; dataUrl: string } | null>(null);
  const joinOrigin = React.useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => ''
  );
  const [tickNow, setTickNow] = React.useState<number>(0);

  // Quiz editor state
  const [editorOpen, setEditorOpen] = React.useState(false);
  const [editingQuizId, setEditingQuizId] = React.useState<string | null>(null);
  const [quizTitle, setQuizTitle] = React.useState('');
  const [quizDesc, setQuizDesc] = React.useState('');
  const [quizSubject, setQuizSubject] = React.useState('');
  const [quizGrade, setQuizGrade] = React.useState('');
  const [questions, setQuestions] = React.useState<KahootQuestion[]>([makeEmptyQuestion(1)]);
  const [isImporting, setIsImporting] = React.useState(false);
  const [importError, setImportError] = React.useState('');
  const importInputRef = React.useRef<HTMLInputElement | null>(null);
  const questionsEndRef = React.useRef<HTMLDivElement | null>(null);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = React.useState<KahootQuizRecord | null>(null);

  // Launch modal
  const [launchQuiz, setLaunchQuiz] = React.useState<KahootQuizRecord | null>(null);
  const [joinMode, setJoinMode] = React.useState<KahootJoinMode>(
    classrooms.length > 0 ? 'classroom_pick' : 'free_name'
  );
  const [selectedClassroomId, setSelectedClassroomId] = React.useState<string>(
    classrooms[0]?.id ?? ''
  );
  const [shuffleQuestions, setShuffleQuestions] = React.useState(false);

  const stageRef = React.useRef<HTMLDivElement | null>(null);
  const prevPlayerCountRef = React.useRef<number>(0);
  const prevPhaseRef = React.useRef<KahootPhase | null>(null);
  const lastBeepSecRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen((prev) => (prev ? false : prev));
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen && !document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen]);

  const toggleFullscreen = async () => {
    if (isFullscreen) {
      if (document.fullscreenElement) {
        await document.exitFullscreen().catch(() => {});
      }
      setIsFullscreen(false);
      return;
    }
    setIsFullscreen(true);
    try {
      const el = stageRef.current as (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> }) | null;
      if (el?.requestFullscreen) {
        await el.requestFullscreen();
      } else if (el?.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
      }
    } catch {
      // Fallback overlay 100dvh tetap aktif di iOS Safari / webview.
    }
  };

  // Build QR SVG locally whenever gamePin is active
  const activePin = liveState?.session.gamePin ?? '';
  const joinUrl = joinOrigin && activePin ? `${joinOrigin}/kahoot?pin=${activePin}` : '';
  const qrSvg = qrState && qrState.url === joinUrl ? qrState.dataUrl : '';

  React.useEffect(() => {
    if (!joinUrl) return;
    let cancelled = false;
    void QRCode.toDataURL(joinUrl, {
      margin: 1,
      width: 240,
      color: { dark: '#1e1b4b', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setQrState({ url: joinUrl, dataUrl: url });
      })
      .catch(() => {
        if (!cancelled) setQrState(null);
      });
    return () => {
      cancelled = true;
    };
  }, [joinUrl]);

  // Poll host live state
  React.useEffect(() => {
    if (!activeSessionId) return;
    let cancelled = false;

    const fetchState = async () => {
      try {
        const res = await fetch(`/api/kahoot/host-state?sessionId=${encodeURIComponent(activeSessionId)}`, {
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = (await res.json()) as HostLiveState;
        if (cancelled) return;
        setLiveState(data);
        setTickNow(Date.now());

        if (data.session.phase === 'lobby' && data.players.length > prevPlayerCountRef.current) {
          playKahootSound('join', soundEnabled);
        }
        prevPlayerCountRef.current = data.players.length;

        if (prevPhaseRef.current && prevPhaseRef.current !== data.session.phase) {
          if (data.session.phase === 'countdown') playKahootSound('countdown', soundEnabled);
          else if (data.session.phase === 'reveal') playKahootSound('reveal', soundEnabled);
          else if (data.session.phase === 'podium') playKahootSound('podium', soundEnabled);
        }
        prevPhaseRef.current = data.session.phase;
      } catch {
        // Jaringan sesaat — lanjut polling berikutnya.
      }
    };

    void fetchState();
    const timer = window.setInterval(() => {
      void fetchState();
    }, 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [activeSessionId, soundEnabled]);

  // Smooth local countdown ticking (100ms) for timer bar & 3-2-1
  React.useEffect(() => {
    if (!liveState) return;
    if (liveState.session.phase !== 'countdown' && liveState.session.phase !== 'question') return;
    const t = window.setInterval(() => {
      const now = Date.now();
      setTickNow(now);
      if (liveState.session.phase === 'question' && liveState.session.questionEndsAt) {
        const secLeft = Math.ceil((new Date(liveState.session.questionEndsAt).getTime() - now) / 1000);
        if (secLeft >= 1 && secLeft <= 5 && lastBeepSecRef.current !== secLeft) {
          lastBeepSecRef.current = secLeft;
          playKahootSound('tick', soundEnabled);
        }
      }
    }, 100);
    return () => window.clearInterval(t);
  }, [liveState, soundEnabled]);

  // Reset beep marker on question change
  React.useEffect(() => {
    lastBeepSecRef.current = null;
  }, [liveState?.session.currentQuestionIndex, liveState?.session.phase]);

  const openNewQuiz = () => {
    setEditingQuizId(null);
    setQuizTitle('');
    setQuizDesc('');
    setQuizSubject('');
    setQuizGrade('');
    setQuestions([makeEmptyQuestion(1), makeEmptyQuestion(2)]);
    setImportError('');
    setEditorOpen(true);
  };

  const openEditQuiz = (quiz: KahootQuizRecord) => {
    setEditingQuizId(quiz.id);
    setQuizTitle(quiz.title);
    setQuizDesc(quiz.description ?? '');
    setQuizSubject(quiz.subject_name ?? '');
    setQuizGrade(quiz.target_grade ?? '');
    setQuestions(quiz.questions.map((q) => ({ ...q, options: [...q.options] as [string, string, string, string] })));
    setImportError('');
    setEditorOpen(true);
  };

  const handleAddQuestion = () => {
    if (questions.length >= 50) return;
    setQuestions((prev) => [...prev, makeEmptyQuestion(prev.length + 1)]);
    window.requestAnimationFrame(() => {
      questionsEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    });
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImportError('');
    setIsImporting(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await importKahootQuestionsAction(formData);
      if (!res.success) {
        setImportError(res.error ?? 'Gagal mengimpor berkas Excel.');
        toast.error('Impor soal gagal. Periksa pesan kesalahan di form.');
        return;
      }

      const imported = res.data.questions;
      let capped = false;
      setQuestions((prev) => {
        const allBlank = prev.every(
          (q) => !q.prompt.trim() && q.options.every((opt) => !opt.trim())
        );
        const merged = allBlank ? imported : [...prev, ...imported];
        if (merged.length > 50) {
          capped = true;
          return merged.slice(0, 50);
        }
        return merged;
      });
      toast.success(
        capped
          ? `${imported.length} soal dibaca; daftar disesuaikan hingga batas maksimal 50 soal.`
          : res.message
      );
      window.requestAnimationFrame(() => {
        questionsEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
      });
    } catch {
      setImportError('Terjadi kesalahan saat mengunggah berkas Excel.');
    } finally {
      setIsImporting(false);
    }
  };

  const handleImportTemplate = (templateKey: string) => {
    const tpl = KAHOOT_TEMPLATES.find((t) => t.key === templateKey);
    if (!tpl) return;
    startTransition(async () => {
      const res = await saveKahootQuizAction({
        ...tpl.quiz,
        questions: tpl.quiz.questions.map((q, idx) => ({
          ...q,
          id: `${templateKey}-${Date.now()}-${idx}`,
        })),
      });
      if (!res.success) {
        toast.error(res.error ?? 'Gagal menambahkan template.');
        return;
      }
      setQuizzes((prev) => [res.data, ...prev]);
      toast.success(`Template "${tpl.label}" siap dimainkan!`);
    });
  };

  const handleSaveQuiz = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveKahootQuizAction(
        {
          title: quizTitle,
          description: quizDesc || null,
          subject_name: quizSubject || null,
          target_grade: quizGrade || null,
          questions,
        },
        editingQuizId
      );
      if (!res.success) {
        toast.error(res.error ?? 'Gagal menyimpan kuis.');
        return;
      }
      if (editingQuizId) {
        setQuizzes((prev) => prev.map((q) => (q.id === res.data.id ? res.data : q)));
      } else {
        setQuizzes((prev) => [res.data, ...prev]);
      }
      setEditorOpen(false);
      toast.success(res.message);
    });
  };

  const handleDuplicate = (quiz: KahootQuizRecord) => {
    startTransition(async () => {
      const res = await duplicateKahootQuizAction(quiz.id);
      if (!res.success) {
        toast.error(res.error ?? 'Gagal menduplikat kuis.');
        return;
      }
      setQuizzes((prev) => [res.data, ...prev]);
      toast.success(res.message);
    });
  };

  const handleDeleteQuiz = () => {
    if (!deleteTarget) return;
    startTransition(async () => {
      const res = await deleteKahootQuizAction(deleteTarget.id);
      if (!res.success) {
        toast.error(res.error ?? 'Gagal menghapus kuis.');
        return;
      }
      setQuizzes((prev) => prev.filter((q) => q.id !== deleteTarget.id));
      setDeleteTarget(null);
      toast.success(res.message);
    });
  };

  const handleStartSession = () => {
    if (!launchQuiz) return;
    startTransition(async () => {
      const res = await createKahootSessionAction({
        quiz_id: launchQuiz.id,
        join_mode: joinMode,
        classroom_id: joinMode === 'classroom_pick' ? selectedClassroomId || null : null,
        shuffle_questions: shuffleQuestions,
      });
      if (!res.success) {
        toast.error(res.error ?? 'Gagal memulai sesi.');
        return;
      }
      prevPlayerCountRef.current = 0;
      prevPhaseRef.current = 'lobby';
      setLaunchQuiz(null);
      setResumeBanner(null);
      setActiveSessionId(res.data.sessionId);
      toast.success(res.message);
    });
  };

  const handleHostAction = (action: KahootHostAction) => {
    if (!activeSessionId) return;
    startTransition(async () => {
      const res = await advanceKahootSessionAction(activeSessionId, action);
      if (!res.success) {
        toast.error(res.error ?? 'Gagal memperbarui sesi.');
        return;
      }
      if (action === 'end') {
        setActiveSessionId(null);
        setLiveState(null);
        setResumeBanner(null);
        if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
        setIsFullscreen(false);
        router.refresh();
        toast.success('Permainan selesai.');
      }
    });
  };

  const handleToggleLock = () => {
    if (!liveState) return;
    startTransition(async () => {
      const res = await toggleKahootLockAction(liveState.session.id, !liveState.session.isLocked);
      if (!res.success) {
        toast.error(res.error ?? 'Gagal mengubah status kunci.');
        return;
      }
      setLiveState((prev) =>
        prev ? { ...prev, session: { ...prev.session, isLocked: res.data.isLocked } } : prev
      );
      toast.success(res.message);
    });
  };

  const handleKick = (playerId: string) => {
    if (!liveState) return;
    startTransition(async () => {
      const res = await kickKahootPlayerAction(liveState.session.id, playerId);
      if (!res.success) {
        toast.error(res.error ?? 'Gagal mengeluarkan pemain.');
        return;
      }
      setLiveState((prev) =>
        prev ? { ...prev, players: prev.players.filter((p) => p.id !== playerId) } : prev
      );
    });
  };

  const copyText = (text: string, label: string) => {
    void navigator.clipboard
      .writeText(text)
      .then(() => toast.success(`${label} disalin!`))
      .catch(() => toast.error(`Gagal menyalin ${label}.`));
  };

  // --- LIVE HOST STAGE VIEW ---
  if (activeSessionId) {
    const session = liveState?.session;
    const question = liveState?.currentQuestion;
    const phase = session?.phase ?? 'lobby';
    const totalQ = session?.totalQuestions ?? 0;
    const qIdx = session?.currentQuestionIndex ?? 0;
    const timeLimitSec = question?.timeLimitSec ?? 15;

    const remainingMs =
      phase === 'question' && session?.questionEndsAt
        ? Math.max(0, new Date(session.questionEndsAt).getTime() - tickNow)
        : 0;
    const remainingSec = Math.ceil(remainingMs / 1000);
    const timerPct =
      phase === 'question'
        ? Math.min(100, Math.max(0, (remainingMs / (timeLimitSec * 1000)) * 100))
        : 0;

    const countdownElapsed =
      phase === 'countdown' && session?.phaseStartedAt
        ? Math.max(0, tickNow - new Date(session.phaseStartedAt).getTime())
        : 0;
    const countdownNumber = Math.max(
      1,
      Math.ceil((KAHOOT_COUNTDOWN_MS - countdownElapsed) / 1000)
    );

    const distribution = liveState?.distribution ?? [0, 0, 0, 0];
    const maxCount = Math.max(1, ...distribution);
    const leaderboard = liveState?.leaderboard ?? [];
    const topFive = leaderboard.slice(0, 5);
    const podiumTop3 = [leaderboard[1], leaderboard[0], leaderboard[2]]; // 2nd, 1st, 3rd layout

    return (
      <div
        ref={stageRef}
        className={cn(
          'relative flex flex-col overflow-hidden bg-gradient-to-br from-[#2b0d6b] via-[#46178f] to-[#1e1b4b] text-white shadow-2xl',
          isFullscreen
            ? 'fixed inset-0 z-50 h-[100dvh] w-screen rounded-none'
            : 'min-h-[calc(100dvh-7rem)] rounded-2xl border border-white/15'
        )}
      >
        <FloatingStageShapes />

        {/* Confetti on Podium */}
        {phase === 'podium' && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {KAHOOT_CONFETTI_PIECES.map((p) => (
              <span
                key={p.id}
                className="animate-kahoot-confetti absolute -top-4 rounded-sm"
                style={{
                  left: p.left,
                  width: p.size,
                  height: p.size,
                  backgroundColor: p.color,
                  animationDelay: p.delay,
                  animationDuration: p.duration,
                }}
              />
            ))}
          </div>
        )}

        {/* Top Control Bar */}
        <header className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-white/15 bg-black/25 px-4 py-2.5 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-1 text-sm font-black tracking-tight">
              <Zap className="size-4 text-amber-300 fill-amber-300" />
              <span>Kahoot!</span>
            </div>
            {session && (
              <button
                type="button"
                onClick={() => copyText(session.gamePin, 'PIN')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 font-mono text-sm font-black text-[#2b0d6b] shadow-sm transition-transform hover:scale-[1.02]"
                title="Klik untuk menyalin PIN"
              >
                <span className="text-[10px] font-bold uppercase text-[#46178f]">PIN</span>
                <span>{formatGamePin(session.gamePin)}</span>
              </button>
            )}
            <span className="hidden truncate text-xs font-medium text-white/80 md:inline">
              {session?.title}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1 font-mono text-xs font-bold">
              <Users className="size-3.5 text-emerald-300" />
              {liveState?.players.length ?? 0}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 text-white hover:bg-white/15 hover:text-white"
              onClick={() => setSoundEnabled((v) => !v)}
              title={soundEnabled ? 'Matikan suara' : 'Nyalakan suara'}
            >
              {soundEnabled ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 text-white hover:bg-white/15 hover:text-white"
              onClick={() => void toggleFullscreen()}
              title={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh TV/Proyektor'}
            >
              {isFullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 gap-1 text-xs text-rose-200 hover:bg-rose-500/20 hover:text-white"
              onClick={() => handleHostAction('end')}
              disabled={isPending}
            >
              <Power className="size-3.5" />
              <span className="hidden sm:inline">Akhiri</span>
            </Button>
          </div>
        </header>

        {/* Main Stage Content */}
        <main className="relative z-10 flex flex-1 flex-col justify-between p-4 sm:p-6 overflow-y-auto">
          {!liveState ? (
            <div className="flex flex-1 items-center justify-center gap-2 text-white/80">
              <Loader2 className="size-5 animate-spin" />
              <span className="text-sm font-medium">Menyiapkan panggung kuis...</span>
            </div>
          ) : phase === 'lobby' ? (
            <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6">
              {/* Join Banner */}
              <div className="grid grid-cols-1 items-center gap-4 rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur-md md:grid-cols-[minmax(0,1fr)_auto]">
                <div className="space-y-2 text-center md:text-left">
                  <p className="text-xs font-bold uppercase tracking-widest text-amber-300">
                    Buka di HP / Laptop Siswa:
                  </p>
                  <p className="font-mono text-lg sm:text-2xl font-bold text-white break-all">
                    {joinOrigin ? `${joinOrigin.replace(/^https?:\/\//, '')}/kahoot` : '/kahoot'}
                  </p>
                  <div className="pt-1">
                    <span className="text-xs font-semibold uppercase tracking-wider text-white/75 block">
                      Game PIN:
                    </span>
                    <div className="font-mono text-5xl sm:text-7xl font-black tracking-wider text-white drop-shadow-lg">
                      {formatGamePin(liveState.session.gamePin)}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-2 md:justify-start">
                    <Button
                      type="button"
                      size="sm"
                      className="h-9 bg-white text-[#2b0d6b] hover:bg-white/90 font-bold"
                      onClick={() => copyText(liveState.session.gamePin, 'PIN')}
                    >
                      <Copy className="mr-1.5 size-3.5" />
                      Salin PIN
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-9 border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                      onClick={() => copyText(joinUrl, 'Link gabung')}
                    >
                      <Copy className="mr-1.5 size-3.5" />
                      Salin Link
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-9 border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                      onClick={handleToggleLock}
                      disabled={isPending}
                    >
                      {liveState.session.isLocked ? (
                        <>
                          <Lock className="mr-1.5 size-3.5 text-amber-300" />
                          Terkunci
                        </>
                      ) : (
                        <>
                          <Unlock className="mr-1.5 size-3.5 text-emerald-300" />
                          Terbuka
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                {qrSvg && (
                  <div className="mx-auto flex flex-col items-center gap-1.5 rounded-xl bg-white p-3 shadow-lg">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={qrSvg} alt="QR Code Gabung Kahoot" className="size-36 sm:size-44" />
                    <span className="text-[11px] font-bold text-[#2b0d6b]">Scan untuk langsung main!</span>
                  </div>
                )}
              </div>

              {/* Start Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Badge className="bg-white/15 text-white border-white/20 text-xs font-bold px-3 py-1">
                    {liveState.players.length} Pemain Siap
                  </Badge>
                  <Badge className="bg-amber-400/20 text-amber-200 border-amber-300/30 text-xs">
                    {liveState.session.joinMode === 'classroom_pick'
                      ? 'Mode: Pilih Nama Kelas'
                      : 'Mode: Ketik Nama Bebas'}
                  </Badge>
                </div>

                <Button
                  type="button"
                  size="lg"
                  disabled={liveState.players.length === 0 || isPending}
                  onClick={() => handleHostAction('start')}
                  className="h-12 px-8 rounded-xl bg-emerald-500 text-white text-base font-black shadow-lg shadow-emerald-900/40 transition-transform hover:scale-[1.03] hover:bg-emerald-400 disabled:opacity-50"
                >
                  <Play className="mr-2 size-5 fill-white" />
                  Mulai Kuis!
                </Button>
              </div>

              {/* Joined Players Grid */}
              <div className="flex-1">
                {liveState.players.length === 0 ? (
                  <div className="flex h-36 flex-col items-center justify-center rounded-2xl border border-dashed border-white/25 bg-white/5 text-center">
                    <Sparkles className="mb-2 size-7 text-amber-300 animate-pulse" />
                    <p className="text-base font-bold">Menunggu siswa bergabung...</p>
                    <p className="text-xs text-white/70">
                      Minta siswa membuka <span className="font-mono font-bold">/kahoot</span> atau memindai QR Code.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-wrap justify-center gap-2.5">
                    {liveState.players.map((p) => {
                      const avatar = getKahootAvatar(p.avatarKey);
                      return (
                        <div
                          key={p.id}
                          className="animate-kahoot-player-join group inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/15 py-1.5 pl-2 pr-3.5 shadow-md backdrop-blur-sm"
                        >
                          <span
                            className={cn(
                              'flex size-8 items-center justify-center rounded-full bg-gradient-to-br text-base shadow-sm',
                              avatar.bgClass
                            )}
                          >
                            {avatar.emoji}
                          </span>
                          <span className="text-sm sm:text-base font-bold text-white">
                            {p.nickname}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleKick(p.id)}
                            className="ml-0.5 hidden rounded-full p-0.5 text-white/70 hover:bg-rose-500/40 hover:text-white group-hover:inline-flex"
                            title={`Keluarkan ${p.nickname}`}
                          >
                            <X className="size-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : phase === 'countdown' ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
              <Badge className="bg-white/15 text-white border-white/25 px-4 py-1 text-sm font-bold">
                Soal {qIdx + 1} dari {totalQ}
              </Badge>
              <div
                key={`cd-${qIdx}-${countdownNumber}`}
                className="animate-kahoot-countdown-pop flex size-36 sm:size-44 items-center justify-center rounded-3xl bg-white text-[#46178f] text-7xl sm:text-8xl font-black shadow-2xl"
              >
                {countdownNumber}
              </div>
              <p className="max-w-2xl text-xl sm:text-3xl font-black tracking-tight text-white/95">
                {question?.prompt}
              </p>
              {question?.pointsMode === 'double' && (
                <Badge className="bg-amber-400 text-[#2b0d6b] font-black text-sm px-4 py-1 animate-bounce">
                  ⚡ POIN GANDA 2×!
                </Badge>
              )}
            </div>
          ) : phase === 'question' || phase === 'reveal' ? (
            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5">
              {/* Prompt Header */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Badge className="bg-white/15 text-white border-white/25 text-xs font-bold px-3 py-1">
                    Soal {qIdx + 1} / {totalQ}
                  </Badge>
                  {question?.pointsMode === 'double' && (
                    <Badge className="bg-amber-400 text-[#2b0d6b] font-black text-xs px-3 py-1">
                      ⚡ 2× Poin
                    </Badge>
                  )}
                </div>

                {phase === 'question' ? (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => handleHostAction('reveal')}
                    disabled={isPending}
                    className="h-9 bg-white text-[#2b0d6b] font-bold hover:bg-white/90"
                  >
                    <BarChart3 className="mr-1.5 size-4" />
                    Tampilkan Jawaban
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() =>
                      handleHostAction(qIdx + 1 < totalQ ? 'leaderboard' : 'podium')
                    }
                    disabled={isPending}
                    className="h-9 bg-emerald-500 text-white font-bold hover:bg-emerald-400"
                  >
                    {qIdx + 1 < totalQ ? (
                      <>
                        <SkipForward className="mr-1.5 size-4" />
                        Lihat Peringkat
                      </>
                    ) : (
                      <>
                        <Trophy className="mr-1.5 size-4" />
                        Tampilkan Podium Juara!
                      </>
                    )}
                  </Button>
                )}
              </div>

              {/* Question Card */}
              <div className="rounded-2xl bg-white p-6 sm:p-8 text-center text-[#1e1b4b] shadow-xl">
                <h2 className="text-xl sm:text-3xl lg:text-4xl font-black leading-snug text-balance">
                  {question?.prompt}
                </h2>
              </div>

              {/* Middle Row: Timer + Live Answer Count OR Distribution Chart */}
              {phase === 'question' ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <div
                      className={cn(
                        'flex size-16 sm:size-20 items-center justify-center rounded-full border-4 font-mono text-2xl sm:text-3xl font-black shadow-lg transition-colors',
                        remainingSec <= 5
                          ? 'border-rose-300 bg-rose-600 text-white animate-pulse'
                          : 'border-white/40 bg-indigo-900/80 text-white'
                      )}
                    >
                      {remainingSec}
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-3xl sm:text-4xl font-black text-white">
                        {liveState.answeredCount} / {liveState.players.length}
                      </div>
                      <div className="text-xs font-bold uppercase tracking-wider text-white/75">
                        Jawaban Masuk
                      </div>
                    </div>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-white/15">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all duration-100',
                        remainingSec <= 5 ? 'bg-rose-400' : 'bg-amber-300'
                      )}
                      style={{ width: `${timerPct}%` }}
                    />
                  </div>
                </div>
              ) : (
                <div className="mx-auto grid w-full max-w-3xl grid-cols-4 items-end gap-3 sm:gap-5 rounded-2xl border border-white/15 bg-black/20 p-5 backdrop-blur-sm h-48 sm:h-56">
                  {KAHOOT_OPTIONS_STYLE.map((opt) => {
                    const count = distribution[opt.index];
                    const heightPct = count > 0 ? Math.max(16, (count / maxCount) * 100) : 6;
                    const isRight = question?.correctIndex === opt.index;
                    return (
                      <div key={opt.index} className="flex h-full flex-col items-center justify-end gap-1.5">
                        <div className="flex items-center gap-1 text-sm sm:text-base font-black">
                          {isRight && <Check className="size-4 text-emerald-300" />}
                          <span className="font-mono">{count}</span>
                        </div>
                        <div
                          className={cn(
                            'animate-kahoot-bar-grow w-full rounded-t-xl shadow-md transition-opacity',
                            opt.barClass,
                            !isRight && 'opacity-45'
                          )}
                          style={{ height: `${heightPct}%` }}
                        />
                        <span className="text-xs font-black text-white/90">{opt.symbol}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 4 Colored Options Grid */}
              <div className="mt-auto grid grid-cols-1 gap-3 sm:grid-cols-2">
                {KAHOOT_OPTIONS_STYLE.map((opt, idx) => {
                  const text = question?.options[idx] ?? '';
                  const isCorrect = phase === 'reveal' && question?.correctIndex === idx;
                  const isWrongReveal = phase === 'reveal' && question?.correctIndex !== idx;
                  return (
                    <div
                      key={opt.index}
                      style={{ animationDelay: `${idx * 70}ms` }}
                      className={cn(
                        'animate-kahoot-option-in flex min-h-20 sm:min-h-24 items-center gap-4 rounded-xl border-b-4 px-5 py-4 shadow-lg transition-all',
                        opt.bgClass,
                        isWrongReveal && 'opacity-35 grayscale-[30%]',
                        isCorrect && 'ring-4 ring-white scale-[1.01]'
                      )}
                    >
                      <span className="flex size-10 sm:size-12 shrink-0 items-center justify-center rounded-lg bg-black/20 text-2xl sm:text-3xl font-black">
                        {opt.symbol}
                      </span>
                      <span className="flex-1 text-base sm:text-xl font-extrabold leading-tight">
                        {text}
                      </span>
                      {isCorrect && (
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-emerald-700 shadow">
                          <Check className="size-6 stroke-[3]" />
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : phase === 'leaderboard' ? (
            <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-6">
              <div className="text-center space-y-1">
                <p className="text-xs font-bold uppercase tracking-widest text-amber-300">
                  Papan Peringkat Sementara
                </p>
                <h2 className="text-3xl sm:text-4xl font-black">Top 5 Skor Tertinggi 🏆</h2>
              </div>

              <div className="w-full space-y-2.5">
                {topFive.map((entry, idx) => {
                  const avatar = getKahootAvatar(entry.avatarKey);
                  return (
                    <div
                      key={entry.playerId}
                      style={{ animationDelay: `${idx * 90}ms` }}
                      className={cn(
                        'animate-kahoot-option-in flex items-center gap-3 rounded-2xl border px-4 py-3 shadow-lg backdrop-blur-md',
                        idx === 0
                          ? 'border-amber-300/70 bg-gradient-to-r from-amber-400/30 to-yellow-500/20'
                          : 'border-white/20 bg-white/10'
                      )}
                    >
                      <span className="w-8 text-center font-mono text-xl font-black text-amber-300">
                        #{entry.rank}
                      </span>
                      <span
                        className={cn(
                          'flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-xl shadow',
                          avatar.bgClass
                        )}
                      >
                        {avatar.emoji}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-base sm:text-lg font-black text-white">
                          {entry.nickname}
                        </div>
                        {entry.streak >= 2 && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300">
                            <Flame className="size-3.5 fill-amber-300" />
                            Streak {entry.streak}× beruntun!
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-xl sm:text-2xl font-black text-white">
                        {entry.totalScore.toLocaleString('id-ID')}
                      </span>
                    </div>
                  );
                })}
              </div>

              <Button
                type="button"
                size="lg"
                onClick={() => handleHostAction('next')}
                disabled={isPending}
                className="h-12 px-8 rounded-xl bg-emerald-500 text-white text-base font-black hover:bg-emerald-400 shadow-lg"
              >
                <SkipForward className="mr-2 size-5" />
                {qIdx + 1 < totalQ ? 'Soal Berikutnya' : 'Lihat Podium Juara!'}
              </Button>
            </div>
          ) : (
            /* PODIUM */
            <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center gap-6">
              <div className="text-center space-y-1">
                <p className="text-xs font-bold uppercase tracking-widest text-amber-300">
                  Selamat Kepada Para Juara!
                </p>
                <h2 className="text-3xl sm:text-5xl font-black">{liveState.session.title}</h2>
              </div>

              {/* 3-Step Podium */}
              <div className="grid w-full max-w-2xl grid-cols-3 items-end gap-3 sm:gap-5 pt-8">
                {podiumTop3.map((entry, colIdx) => {
                  const isFirst = colIdx === 1;
                  const isSecond = colIdx === 0;
                  const heightClass = isFirst ? 'h-48 sm:h-56' : isSecond ? 'h-36 sm:h-44' : 'h-28 sm:h-32';
                  const barBg = isFirst
                    ? 'from-amber-400 to-yellow-600'
                    : isSecond
                      ? 'from-slate-300 to-slate-500'
                      : 'from-orange-400 to-amber-700';
                  const medal = isFirst ? '1' : isSecond ? '2' : '3';
                  const delay = isFirst ? '500ms' : isSecond ? '250ms' : '0ms';
                  const avatar = entry ? getKahootAvatar(entry.avatarKey) : null;

                  return (
                    <div key={colIdx} className="flex flex-col items-center gap-2">
                      {entry && avatar ? (
                        <>
                          {isFirst && (
                            <Crown className="size-9 text-amber-300 fill-amber-300 animate-bounce" />
                          )}
                          <span
                            className={cn(
                              'flex size-14 sm:size-16 items-center justify-center rounded-full bg-gradient-to-br text-3xl shadow-xl ring-4 ring-white/40',
                              avatar.bgClass
                            )}
                          >
                            {avatar.emoji}
                          </span>
                          <span className="max-w-full truncate text-center text-sm sm:text-base font-black text-white">
                            {entry.nickname}
                          </span>
                          <span className="font-mono text-xs sm:text-sm font-bold text-amber-200">
                            {entry.totalScore.toLocaleString('id-ID')} poin
                          </span>
                        </>
                      ) : (
                        <span className="text-xs text-white/40">-</span>
                      )}
                      <div
                        style={{ animationDelay: delay }}
                        className={cn(
                          'animate-kahoot-podium-rise flex w-full items-start justify-center rounded-t-2xl bg-gradient-to-b pt-4 text-4xl sm:text-5xl font-black text-white shadow-2xl',
                          heightClass,
                          barBg
                        )}
                      >
                        {medal}
                      </div>
                    </div>
                  );
                })}
              </div>

              {leaderboard.length > 3 && (
                <div className="w-full max-w-2xl rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md">
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {leaderboard.slice(3, 13).map((e) => (
                      <div
                        key={e.playerId}
                        className="flex items-center justify-between rounded-lg bg-black/20 px-3 py-1.5 text-xs"
                      >
                        <span className="truncate font-semibold">
                          <span className="mr-2 font-mono text-amber-300">#{e.rank}</span>
                          {e.nickname}
                        </span>
                        <span className="font-mono font-bold">
                          {e.totalScore.toLocaleString('id-ID')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Button
                  type="button"
                  size="lg"
                  onClick={() => handleHostAction('end')}
                  disabled={isPending}
                  className="h-11 px-7 rounded-xl bg-white text-[#2b0d6b] font-black hover:bg-white/90"
                >
                  <ArrowLeft className="mr-2 size-4" />
                  Kembali ke Bank Kuis
                </Button>
              </div>
            </div>
          )}
        </main>
      </div>
    );
  }

  // --- QUIZ BANK & EDITOR VIEW ---
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#46178f] text-white shadow-sm">
            <Zap className="size-5 fill-amber-300 text-amber-300" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Kahoot! Kuis Interaktif</h1>
            <p className="text-sm text-muted-foreground">
              Buat kuis seru dan mainkan live di proyektor kelas. Siswa bergabung dari{' '}
              <span className="font-mono font-semibold text-foreground">/kahoot</span>.
              {academicYearName ? ` · TA ${academicYearName}` : ''}
            </p>
          </div>
        </div>
        <Button type="button" onClick={openNewQuiz} className="bg-[#46178f] hover:bg-[#3a1276] text-white gap-1.5">
          <Plus className="size-4" />
          Buat Kuis Baru
        </Button>
      </div>

      {resumeBanner && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-300/70 bg-amber-50 p-4 dark:border-amber-700 dark:bg-amber-950/30 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
              Sesi aktif ditemukan: {resumeBanner.title}
            </p>
            <p className="text-xs text-amber-800/80 dark:text-amber-300/80">
              PIN <span className="font-mono font-bold">{formatGamePin(resumeBanner.game_pin)}</span> · Status:{' '}
              {resumeBanner.phase}
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => setActiveSessionId(resumeBanner.id)}
              className="bg-amber-600 text-white hover:bg-amber-700"
            >
              <Play className="mr-1.5 size-3.5" />
              Lanjutkan Sesi
            </Button>
          </div>
        </div>
      )}

      {/* Quick SDIT Templates */}
      <Card className="border-border/80">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            <Sparkles className="size-4 text-[#46178f]" />
            Template Kuis SDIT Siap Pakai (1 Klik)
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {KAHOOT_TEMPLATES.map((tpl) => (
            <button
              key={tpl.key}
              type="button"
              disabled={isPending}
              onClick={() => handleImportTemplate(tpl.key)}
              className="group flex items-start gap-3 rounded-xl border border-border/80 bg-muted/20 p-3.5 text-left transition-all hover:border-[#46178f]/50 hover:bg-[#46178f]/5"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-background text-xl shadow-xs border">
                {tpl.emoji}
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-foreground group-hover:text-[#46178f]">
                  {tpl.label}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {tpl.quiz.questions.length} soal · {tpl.quiz.target_grade}
                </div>
              </div>
              <Plus className="mt-1 size-4 shrink-0 text-muted-foreground group-hover:text-[#46178f]" />
            </button>
          ))}
        </CardContent>
      </Card>

      {/* Quiz List */}
      {quizzes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center space-y-2">
          <Zap className="mx-auto size-8 text-muted-foreground/60" />
          <h3 className="text-base font-semibold">Belum ada kuis Kahoot</h3>
          <p className="text-xs text-muted-foreground">
            Klik <strong>Buat Kuis Baru</strong> atau pilih salah satu template SDIT di atas untuk langsung bermain!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {quizzes.map((quiz) => (
            <Card key={quiz.id} className="flex flex-col border-border/80 transition-shadow hover:shadow-md">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base font-bold leading-snug">{quiz.title}</CardTitle>
                  <Badge variant="secondary" className="shrink-0 font-mono text-[11px]">
                    {quiz.questions.length} Soal
                  </Badge>
                </div>
                {(quiz.subject_name || quiz.target_grade) && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {quiz.subject_name && (
                      <Badge variant="outline" className="text-[11px]">
                        {quiz.subject_name}
                      </Badge>
                    )}
                    {quiz.target_grade && (
                      <Badge variant="outline" className="text-[11px]">
                        {quiz.target_grade}
                      </Badge>
                    )}
                  </div>
                )}
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-4 pt-1">
                <p className="line-clamp-2 text-xs text-muted-foreground">
                  {quiz.description || 'Siap dimainkan bersama siswa secara interaktif.'}
                </p>
                <div className="mt-auto flex items-center gap-2 pt-2 border-t border-border/60">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setLaunchQuiz(quiz)}
                    className="flex-1 bg-[#46178f] hover:bg-[#3a1276] text-white font-bold gap-1.5"
                  >
                    <Play className="size-3.5 fill-white" />
                    Mulai Live
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="size-8"
                    title="Edit kuis"
                    onClick={() => openEditQuiz(quiz)}
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="size-8"
                    title="Duplikat kuis"
                    disabled={isPending}
                    onClick={() => handleDuplicate(quiz)}
                  >
                    <CopyPlus className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="size-8 text-destructive hover:text-destructive"
                    title="Hapus kuis"
                    onClick={() => setDeleteTarget(quiz)}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* DIALOG: BUAT / EDIT KUIS */}
      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="flex max-h-[92vh] flex-col p-0 gap-0 sm:max-w-3xl overflow-hidden">
          <DialogHeader className="shrink-0 border-b px-5 py-4">
            <DialogTitle>{editingQuizId ? 'Edit Kuis Kahoot' : 'Buat Kuis Kahoot Baru'}</DialogTitle>
            <DialogDescription>
              Isi pertanyaan, 4 pilihan jawaban berwarna, lalu centang jawaban yang benar.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveQuiz} className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="kq-title">Judul Kuis *</Label>
                  <Input
                    id="kq-title"
                    required
                    maxLength={140}
                    value={quizTitle}
                    onChange={(e) => setQuizTitle(e.target.value)}
                    placeholder="Contoh: Kuis Seru Perkalian Kelas 3"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="kq-subject">Mata Pelajaran</Label>
                  <Input
                    id="kq-subject"
                    maxLength={80}
                    value={quizSubject}
                    onChange={(e) => setQuizSubject(e.target.value)}
                    placeholder="Matematika / PAI / IPAS"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="kq-grade">Sasaran Kelas</Label>
                  <Input
                    id="kq-grade"
                    maxLength={40}
                    value={quizGrade}
                    onChange={(e) => setQuizGrade(e.target.value)}
                    placeholder="Kelas 3"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="kq-desc">Deskripsi Singkat</Label>
                  <Textarea
                    id="kq-desc"
                    rows={2}
                    maxLength={400}
                    value={quizDesc}
                    onChange={(e) => setQuizDesc(e.target.value)}
                    placeholder="Penjelasan singkat tentang kuis ini..."
                  />
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-sm font-bold">Daftar Soal ({questions.length} / 50)</h3>
                    <p className="text-[11px] text-muted-foreground">
                      Tulis manual atau impor banyak soal sekaligus memakai template Excel.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button asChild type="button" size="sm" variant="outline" className="h-8 text-xs">
                      <a href="/api/kahoot/template" download>
                        <Download className="mr-1.5 size-3.5" />
                        Template Excel
                      </a>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs"
                      disabled={isImporting || questions.length >= 50}
                      onClick={() => importInputRef.current?.click()}
                    >
                      {isImporting ? (
                        <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                      ) : (
                        <Upload className="mr-1.5 size-3.5" />
                      )}
                      {isImporting ? 'Mengimpor...' : 'Import Excel'}
                    </Button>
                    <input
                      ref={importInputRef}
                      type="file"
                      accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                      className="hidden"
                      onChange={(e) => void handleImportFileChange(e)}
                    />
                  </div>
                </div>

                {importError && (
                  <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive whitespace-pre-line">
                    {importError}
                  </div>
                )}

                {questions.map((q, qIdx) => (
                  <div key={q.id} className="rounded-xl border border-border/80 bg-muted/20 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <Badge className="bg-[#46178f] text-white">Soal {qIdx + 1}</Badge>
                      <div className="flex items-center gap-2">
                        <Select
                          value={String(q.time_limit_sec)}
                          onValueChange={(v) =>
                            setQuestions((prev) =>
                              prev.map((item, i) =>
                                i === qIdx ? { ...item, time_limit_sec: Number(v) as KahootTimeLimit } : item
                              )
                            )
                          }
                        >
                          <SelectTrigger className="h-8 w-24 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {KAHOOT_TIME_LIMITS.map((sec) => (
                              <SelectItem key={sec} value={String(sec)} className="text-xs">
                                {sec} detik
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button
                          type="button"
                          size="sm"
                          variant={q.points_mode === 'double' ? 'default' : 'outline'}
                          className={cn(
                            'h-8 text-xs',
                            q.points_mode === 'double' && 'bg-amber-500 text-black hover:bg-amber-400'
                          )}
                          onClick={() =>
                            setQuestions((prev) =>
                              prev.map((item, i) =>
                                i === qIdx
                                  ? { ...item, points_mode: item.points_mode === 'double' ? 'standard' : 'double' }
                                  : item
                              )
                            )
                          }
                        >
                          2× Poin
                        </Button>
                        {questions.length > 1 && (
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="size-8 text-destructive"
                            onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== qIdx))}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>

                    <Input
                      required
                      maxLength={240}
                      value={q.prompt}
                      onChange={(e) =>
                        setQuestions((prev) =>
                          prev.map((item, i) => (i === qIdx ? { ...item, prompt: e.target.value } : item))
                        )
                      }
                      placeholder="Tulis pertanyaan di sini..."
                      className="bg-background font-medium"
                    />

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {KAHOOT_OPTIONS_STYLE.map((opt) => {
                        const isCorrect = q.correct_index === opt.index;
                        return (
                          <div
                            key={opt.index}
                            className={cn(
                              'flex items-center gap-2 rounded-lg border p-1.5 bg-background',
                              isCorrect && 'ring-2 ring-emerald-500 border-emerald-500'
                            )}
                          >
                            <span
                              className={cn(
                                'flex size-8 shrink-0 items-center justify-center rounded-md text-sm font-black',
                                opt.barClass,
                                'text-white'
                              )}
                            >
                              {opt.symbol}
                            </span>
                            <Input
                              required
                              maxLength={120}
                              value={q.options[opt.index]}
                              onChange={(e) =>
                                setQuestions((prev) =>
                                  prev.map((item, i) => {
                                    if (i !== qIdx) return item;
                                    const nextOpts = [...item.options] as [string, string, string, string];
                                    nextOpts[opt.index] = e.target.value;
                                    return { ...item, options: nextOpts };
                                  })
                                )
                              }
                              placeholder={`Pilihan ${opt.letter} (${opt.colorName})`}
                              className="h-8 border-0 shadow-none focus-visible:ring-0 px-1.5 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setQuestions((prev) =>
                                  prev.map((item, i) =>
                                    i === qIdx ? { ...item, correct_index: opt.index } : item
                                  )
                                )
                              }
                              title="Tandai sebagai jawaban benar"
                              className={cn(
                                'flex size-7 shrink-0 items-center justify-center rounded-full border transition-colors',
                                isCorrect
                                  ? 'border-emerald-600 bg-emerald-600 text-white'
                                  : 'border-border text-muted-foreground hover:bg-muted'
                              )}
                            >
                              <Check className="size-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}

                <div ref={questionsEndRef} className="pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={questions.length >= 50}
                    onClick={handleAddQuestion}
                    className="h-11 w-full border-2 border-dashed border-border/90 text-xs font-semibold hover:border-[#46178f] hover:bg-[#46178f]/5 hover:text-[#46178f]"
                  >
                    <Plus className="mr-1.5 size-4" />
                    {questions.length >= 50
                      ? 'Batas Maksimal 50 Soal Tercapai'
                      : `Tambah Soal (Soal ke-${questions.length + 1})`}
                  </Button>
                </div>
              </div>
            </div>

            <DialogFooter className="shrink-0 border-t px-5 py-3">
              <Button type="button" variant="outline" onClick={() => setEditorOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={isPending} className="bg-[#46178f] hover:bg-[#3a1276] text-white">
                {isPending ? 'Menyimpan...' : 'Simpan Kuis'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* DIALOG: MULAI SESI LIVE */}
      <Dialog open={Boolean(launchQuiz)} onOpenChange={(open) => !open && setLaunchQuiz(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Mulai Sesi Live</DialogTitle>
            <DialogDescription>{launchQuiz?.title}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-1">
            <div className="space-y-1.5">
              <Label>Cara Siswa Bergabung</Label>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  disabled={classrooms.length === 0}
                  onClick={() => setJoinMode('classroom_pick')}
                  className={cn(
                    'rounded-xl border p-3 text-left transition-all disabled:opacity-50',
                    joinMode === 'classroom_pick'
                      ? 'border-[#46178f] bg-[#46178f]/5 ring-1 ring-[#46178f]/30'
                      : 'hover:bg-muted/40'
                  )}
                >
                  <div className="text-sm font-semibold">Tap Nama dari Daftar Kelas (Mudah untuk SD)</div>
                  <div className="text-xs text-muted-foreground">
                    Siswa cukup memilih namanya sendiri dari rombel, tanpa takut salah ketik.
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setJoinMode('free_name')}
                  className={cn(
                    'rounded-xl border p-3 text-left transition-all',
                    joinMode === 'free_name'
                      ? 'border-[#46178f] bg-[#46178f]/5 ring-1 ring-[#46178f]/30'
                      : 'hover:bg-muted/40'
                  )}
                >
                  <div className="text-sm font-semibold">Ketik Nama Bebas (Ala Kahoot.it)</div>
                  <div className="text-xs text-muted-foreground">
                    Siswa mengetik sendiri nama panggilannya setelah memasukkan PIN.
                  </div>
                </button>
              </div>
            </div>

            {joinMode === 'classroom_pick' && classrooms.length > 0 && (
              <div className="space-y-1.5">
                <Label>Pilih Kelas</Label>
                <Select value={selectedClassroomId} onValueChange={setSelectedClassroomId}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Pilih kelas" />
                  </SelectTrigger>
                  <SelectContent>
                    {classrooms.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name} ({c.studentCount} siswa)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <label className="flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2.5">
              <div>
                <div className="text-xs font-semibold">Acak Urutan Soal</div>
                <div className="text-[11px] text-muted-foreground">Urutan pertanyaan diacak otomatis</div>
              </div>
              <Checkbox
                checked={shuffleQuestions}
                onCheckedChange={(checked) => setShuffleQuestions(checked === true)}
              />
            </label>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setLaunchQuiz(null)}>
              Batal
            </Button>
            <Button
              type="button"
              disabled={isPending || (joinMode === 'classroom_pick' && !selectedClassroomId)}
              onClick={handleStartSession}
              className="bg-[#46178f] hover:bg-[#3a1276] text-white font-bold"
            >
              <Play className="mr-1.5 size-4 fill-white" />
              {isPending ? 'Membuka...' : 'Buka Lobby!'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Hapus Kuis?"
        description={`Kuis "${deleteTarget?.title ?? ''}" akan dihapus permanen.`}
        confirmLabel="Hapus"
        onConfirm={handleDeleteQuiz}
        pending={isPending}
      />
    </div>
  );
}
