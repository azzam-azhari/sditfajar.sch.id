'use client';

import * as React from 'react';
import {
  ArrowLeft,
  Check,
  Crown,
  Flame,
  Loader2,
  Search,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import {
  getKahootAvatar,
  KAHOOT_AVATARS,
  KAHOOT_CONFETTI_PIECES,
  KAHOOT_COUNTDOWN_MS,
  KAHOOT_FLOATING_SHAPES,
  KAHOOT_OPTIONS_STYLE,
  playKahootSound,
} from '@/lib/kahoot';
import type {
  KahootAvatarKey,
  KahootJoinMode,
  KahootPhase,
  KahootPointsMode,
} from '@/validations/kahoot.schema';

const STORAGE_KEY = 'sdit-fajar-kahoot-player';

interface LookupResponse {
  sessionId: string;
  title: string;
  joinMode: KahootJoinMode;
  isLocked: boolean;
  phase: KahootPhase;
  playerCount: number;
  classroomStudents: Array<{ studentId: string; name: string; taken: boolean }>;
}

interface PlayerStatePayload {
  status: 'ok' | 'kicked' | 'not_found';
  serverTime?: number;
  session?: {
    id: string;
    title: string;
    phase: KahootPhase;
    currentQuestionIndex: number;
    totalQuestions: number;
    phaseStartedAt: string;
    questionEndsAt: string | null;
  };
  player?: {
    id: string;
    nickname: string;
    avatarKey: KahootAvatarKey;
    totalScore: number;
    streak: number;
    correctCount: number;
    rank: number;
    totalPlayers: number;
    aheadNickname: string | null;
    pointsBehind: number;
  };
  currentQuestion?: {
    id: string;
    prompt: string;
    options: [string, string, string, string];
    timeLimitSec: number;
    pointsMode: KahootPointsMode;
    correctIndex?: number;
  } | null;
  myAnswer?: {
    selectedOption: number;
    isCorrect?: boolean;
    pointsAwarded?: number;
  } | null;
}

interface StoredPlayerSession {
  sessionId: string;
  playerToken: string;
  nickname: string;
  avatarKey: KahootAvatarKey;
}

function FloatingShapes() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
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

export function KahootPlayerClient({
  initialPin,
  defaultStudentName,
}: {
  initialPin: string;
  defaultStudentName: string;
}) {
  const [step, setStep] = React.useState<'pin' | 'name' | 'play'>('pin');
  const [pinDigits, setPinDigits] = React.useState<string[]>(() => {
    const clean = initialPin.replace(/\D/g, '').slice(0, 6);
    return Array.from({ length: 6 }, (_, i) => clean[i] ?? '');
  });
  const [lookup, setLookup] = React.useState<LookupResponse | null>(null);
  const [nickname, setNickname] = React.useState(defaultStudentName);
  const [selectedStudentId, setSelectedStudentId] = React.useState<string | null>(null);
  const [studentSearch, setStudentSearch] = React.useState('');
  const [avatarKey, setAvatarKey] = React.useState<KahootAvatarKey>('lion');
  const [errorMsg, setErrorMsg] = React.useState('');
  const [shakeKey, setShakeKey] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(false);
  const [soundEnabled, setSoundEnabled] = React.useState(true);

  const [sessionAuth, setSessionAuth] = React.useState<StoredPlayerSession | null>(null);
  const [gameState, setGameState] = React.useState<PlayerStatePayload | null>(null);
  const [submittingOpt, setSubmittingOpt] = React.useState<number | null>(null);
  const [localLockedOpt, setLocalLockedOpt] = React.useState<number | null>(null);
  const [tickNow, setTickNow] = React.useState<number>(0);

  const inputRefs = React.useRef<Array<HTMLInputElement | null>>([]);
  const prevPhaseRef = React.useRef<KahootPhase | null>(null);
  const prevQuestionIdxRef = React.useRef<number>(-1);
  const autoLookedUpRef = React.useRef(false);

  const pinValue = pinDigits.join('');

  const triggerError = (msg: string) => {
    setErrorMsg(msg);
    setShakeKey((k) => k + 1);
  };

  const performLookup = React.useCallback(async (pin: string) => {
    const clean = pin.replace(/\D/g, '');
    if (clean.length !== 6) {
      triggerError('Masukkan 6 angka PIN game dari layar guru ya!');
      return;
    }
    setErrorMsg('');
    setIsLoading(true);
    try {
      const res = await fetch('/api/kahoot/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: clean }),
      });
      const data = await res.json();
      if (!res.ok) {
        triggerError(data.error ?? 'PIN tidak ditemukan.');
        return;
      }
      setLookup(data as LookupResponse);
      setStep('name');
      playKahootSound('join', soundEnabled);
    } catch {
      triggerError('Koneksi sedang sibuk. Coba tekan Masuk lagi ya.');
    } finally {
      setIsLoading(false);
    }
  }, [soundEnabled]);

  // Restore active session from sessionStorage or auto-lookup QR ?pin= on mount
  React.useEffect(() => {
    if (autoLookedUpRef.current) return;
    autoLookedUpRef.current = true;
    let cancelled = false;

    const bootstrap = async () => {
      try {
        const raw = window.sessionStorage.getItem(STORAGE_KEY);
        if (raw) {
          const saved = JSON.parse(raw) as StoredPlayerSession;
          if (saved?.sessionId && saved?.playerToken) {
            await Promise.resolve();
            if (!cancelled) {
              setSessionAuth(saved);
              setStep('play');
            }
            return;
          }
        }
      } catch {
        // Ignore storage error
      }

      if (initialPin.length === 6 && !cancelled) {
        setIsLoading(true);
        try {
          const res = await fetch('/api/kahoot/lookup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pin: initialPin }),
          });
          const data = await res.json();
          if (cancelled) return;
          if (!res.ok) {
            triggerError(data.error ?? 'PIN tidak ditemukan.');
          } else {
            setLookup(data as LookupResponse);
            setStep('name');
            playKahootSound('join', soundEnabled);
          }
        } catch {
          if (!cancelled) triggerError('Koneksi sedang sibuk. Coba tekan Masuk lagi ya.');
        } finally {
          if (!cancelled) setIsLoading(false);
        }
      }
    };

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [initialPin, soundEnabled]);

  // Poll player game state
  React.useEffect(() => {
    if (step !== 'play' || !sessionAuth) return;
    let cancelled = false;

    const poll = async () => {
      try {
        const res = await fetch(
          `/api/kahoot/state?sessionId=${encodeURIComponent(sessionAuth.sessionId)}&token=${encodeURIComponent(sessionAuth.playerToken)}`,
          { cache: 'no-store' }
        );
        const data = (await res.json()) as PlayerStatePayload;
        if (cancelled) return;

        if (data.status === 'kicked' || data.status === 'not_found') {
          window.sessionStorage.removeItem(STORAGE_KEY);
          setSessionAuth(null);
          setGameState(null);
          setStep('pin');
          triggerError(
            data.status === 'kicked'
              ? 'Kamu telah dikeluarkan oleh guru dari ruangan.'
              : 'Sesi permainan sudah berakhir.'
          );
          return;
        }

        setGameState(data);
        setTickNow(Date.now());

        const phase = data.session?.phase ?? 'lobby';
        const qIdx = data.session?.currentQuestionIndex ?? -1;
        if (qIdx !== prevQuestionIdxRef.current) {
          prevQuestionIdxRef.current = qIdx;
          setLocalLockedOpt(null);
          setSubmittingOpt(null);
        }

        if (prevPhaseRef.current && prevPhaseRef.current !== phase) {
          if (phase === 'countdown') playKahootSound('countdown', soundEnabled);
          else if (phase === 'reveal') {
            if (data.myAnswer?.isCorrect) playKahootSound('correct', soundEnabled);
            else playKahootSound('wrong', soundEnabled);
          } else if (phase === 'podium') playKahootSound('podium', soundEnabled);
        }
        prevPhaseRef.current = phase;
      } catch {
        // Ignore transient network hiccup
      }
    };

    void poll();
    const timer = window.setInterval(() => {
      void poll();
    }, 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [sessionAuth, soundEnabled, step]);

  // Smooth local countdown ticking
  React.useEffect(() => {
    const phase = gameState?.session?.phase;
    if (step !== 'play' || (phase !== 'countdown' && phase !== 'question')) return;
    const t = window.setInterval(() => setTickNow(Date.now()), 120);
    return () => window.clearInterval(t);
  }, [gameState?.session?.phase, step]);

  const handleDigitChange = (idx: number, raw: string) => {
    const digits = raw.replace(/\D/g, '');
    if (digits.length > 1) {
      const next = Array.from({ length: 6 }, (_, i) => digits[i] ?? '');
      setPinDigits(next);
      const focusIdx = Math.min(digits.length, 5);
      inputRefs.current[focusIdx]?.focus();
      return;
    }
    setPinDigits((prev) => {
      const next = prev.slice();
      next[idx] = digits;
      return next;
    });
    if (digits && idx < 5) {
      inputRefs.current[idx + 1]?.focus();
    }
    if (errorMsg) setErrorMsg('');
  };

  const handleDigitKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !pinDigits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookup) return;
    if (lookup.joinMode === 'classroom_pick' && !selectedStudentId) {
      triggerError('Pilih namamu terlebih dahulu ya!');
      return;
    }
    if (lookup.joinMode === 'free_name' && !nickname.trim()) {
      triggerError('Ketik namamu terlebih dahulu ya!');
      return;
    }

    setErrorMsg('');
    setIsLoading(true);
    try {
      const res = await fetch('/api/kahoot/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pin: pinValue,
          nickname: nickname.trim(),
          avatarKey,
          studentId: lookup.joinMode === 'classroom_pick' ? selectedStudentId : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        triggerError(data.error ?? 'Gagal masuk ke ruangan.');
        return;
      }
      const saved: StoredPlayerSession = {
        sessionId: data.sessionId,
        playerToken: data.playerToken,
        nickname: data.nickname,
        avatarKey: data.avatarKey,
      };
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
      setSessionAuth(saved);
      prevPhaseRef.current = 'lobby';
      prevQuestionIdxRef.current = -1;
      setLocalLockedOpt(null);
      setStep('play');
      playKahootSound('join', soundEnabled);
    } catch {
      triggerError('Koneksi gagal. Coba lagi sebentar ya.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAnswer = async (optionIdx: number) => {
    if (!sessionAuth || !gameState?.session || localLockedOpt !== null || gameState.myAnswer) return;
    setSubmittingOpt(optionIdx);
    setLocalLockedOpt(optionIdx);
    playKahootSound('lock', soundEnabled);

    try {
      const res = await fetch('/api/kahoot/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: sessionAuth.sessionId,
          token: sessionAuth.playerToken,
          questionIndex: gameState.session.currentQuestionIndex,
          selectedOption: optionIdx,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setLocalLockedOpt(null);
        setSubmittingOpt(null);
        triggerError(data.error ?? 'Waktu sudah habis!');
      }
    } catch {
      setLocalLockedOpt(null);
      setSubmittingOpt(null);
      triggerError('Jawaban gagal terkirim. Coba tap lagi!');
    }
  };

  const leaveGame = () => {
    window.sessionStorage.removeItem(STORAGE_KEY);
    setSessionAuth(null);
    setGameState(null);
    setLookup(null);
    setLocalLockedOpt(null);
    setSubmittingOpt(null);
    setSelectedStudentId(null);
    setErrorMsg('');
    setPinDigits(['', '', '', '', '', '']);
    setStep('pin');
  };

  const filteredStudents = React.useMemo(() => {
    if (!lookup?.classroomStudents) return [];
    const q = studentSearch.trim().toLowerCase();
    if (!q) return lookup.classroomStudents;
    return lookup.classroomStudents.filter((s) => s.name.toLowerCase().includes(q));
  }, [lookup, studentSearch]);

  const phase = gameState?.session?.phase ?? 'lobby';
  const isCorrectReveal = (phase === 'reveal' || phase === 'leaderboard') && gameState?.myAnswer?.isCorrect === true;
  const isWrongReveal = (phase === 'reveal' || phase === 'leaderboard') && gameState?.myAnswer?.isCorrect !== true;

  const bgGradient =
    step === 'play' && isCorrectReveal
      ? 'from-emerald-600 via-emerald-500 to-teal-700'
      : step === 'play' && isWrongReveal
        ? 'from-rose-700 via-rose-600 to-orange-700'
        : 'from-[#2b0d6b] via-[#46178f] to-[#1e1b4b]';

  return (
    <div
      className={cn(
        'relative flex min-h-[100dvh] w-full flex-col overflow-x-hidden bg-gradient-to-br text-white transition-colors duration-500',
        bgGradient
      )}
    >
      <FloatingShapes />

      {/* Confetti on Podium */}
      {step === 'play' && phase === 'podium' && (
        <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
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

      {/* Top Mini Bar */}
      <header className="relative z-10 flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 text-sm font-black tracking-tight backdrop-blur-sm">
            <Zap className="size-4 text-amber-300 fill-amber-300" />
            <span>Kahoot!</span>
          </div>
          {step === 'play' && gameState?.player && (
            <div className="inline-flex items-center gap-1.5 rounded-xl bg-black/25 px-2.5 py-1 text-xs font-bold backdrop-blur-sm">
              <span>{getKahootAvatar(gameState.player.avatarKey).emoji}</span>
              <span className="max-w-[110px] truncate">{gameState.player.nickname}</span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          {step === 'play' && gameState?.player && (
            <div className="rounded-xl bg-black/30 px-3 py-1 font-mono text-xs font-black text-amber-300">
              {gameState.player.totalScore.toLocaleString('id-ID')}
            </div>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-9 rounded-xl text-white hover:bg-white/15 hover:text-white"
            onClick={() => setSoundEnabled((v) => !v)}
            aria-label={soundEnabled ? 'Matikan suara' : 'Nyalakan suara'}
          >
            {soundEnabled ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 pb-8 pt-2">
        {/* STEP 1: ENTER 6-DIGIT PIN */}
        {step === 'pin' && (
          <div className="w-full max-w-md space-y-6 text-center animate-kahoot-option-in">
            <div className="space-y-2">
              <div className="mx-auto inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-xs font-bold text-amber-200 backdrop-blur-sm">
                <Sparkles className="size-3.5" />
                SDIT Fajar · Kuis Interaktif
              </div>
              <h1 className="text-4xl sm:text-5xl font-black tracking-tight drop-shadow">
                Kahoot!
              </h1>
              <p className="text-sm font-medium text-white/80">
                Masukkan 6 angka PIN game yang tampil di layar guru
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void performLookup(pinValue);
              }}
              key={`pin-form-${shakeKey}`}
              className={cn(
                'rounded-3xl bg-white p-5 sm:p-6 shadow-2xl space-y-4 text-[#1e1b4b]',
                errorMsg && 'animate-math-shake'
              )}
            >
              <div className="grid grid-cols-6 gap-2">
                {pinDigits.map((digit, i) => (
                  <input
                    key={i}
                    ref={(el) => {
                      inputRefs.current[i] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    autoFocus={i === 0}
                    value={digit}
                    onChange={(e) => handleDigitChange(i, e.target.value)}
                    onKeyDown={(e) => handleDigitKeyDown(i, e)}
                    aria-label={`Angka PIN ke-${i + 1}`}
                    className="h-14 sm:h-16 w-full rounded-xl border-2 border-slate-200 bg-slate-50 text-center font-mono text-2xl sm:text-3xl font-black text-[#2b0d6b] outline-none transition-all focus:border-[#46178f] focus:bg-white focus:ring-4 focus:ring-[#46178f]/20"
                  />
                ))}
              </div>

              {errorMsg && (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
                  {errorMsg}
                </p>
              )}

              <Button
                type="submit"
                disabled={isLoading || pinValue.length !== 6}
                className="h-13 w-full rounded-2xl bg-[#2b0d6b] text-lg font-black text-white shadow-lg transition-transform hover:scale-[1.01] hover:bg-[#3d1494] active:scale-[0.98] disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 size-5 animate-spin" />
                    Mencari Game...
                  </>
                ) : (
                  'Masuk!'
                )}
              </Button>
            </form>
          </div>
        )}

        {/* STEP 2: PICK AVATAR & NAME */}
        {step === 'name' && lookup && (
          <div className="w-full max-w-md space-y-4 animate-kahoot-option-in">
            <button
              type="button"
              onClick={() => {
                setStep('pin');
                setErrorMsg('');
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white hover:bg-white/25"
            >
              <ArrowLeft className="size-3.5" />
              Ganti PIN
            </button>

            <form
              onSubmit={(e) => void handleJoin(e)}
              key={`join-form-${shakeKey}`}
              className={cn(
                'rounded-3xl bg-white p-5 sm:p-6 shadow-2xl space-y-5 text-[#1e1b4b]',
                errorMsg && 'animate-math-shake'
              )}
            >
              <div className="text-center space-y-0.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#46178f]">
                  {lookup.title}
                </p>
                <h2 className="text-2xl font-black">Pilih Avatar &amp; Namamu!</h2>
              </div>

              {/* Avatar Picker */}
              <div className="grid grid-cols-5 gap-2">
                {KAHOOT_AVATARS.map((av) => {
                  const selected = avatarKey === av.key;
                  return (
                    <button
                      key={av.key}
                      type="button"
                      onClick={() => setAvatarKey(av.key)}
                      title={av.label}
                      className={cn(
                        'flex aspect-square items-center justify-center rounded-2xl bg-gradient-to-br text-2xl sm:text-3xl transition-all',
                        av.bgClass,
                        selected
                          ? 'scale-110 ring-4 ring-[#46178f] shadow-lg'
                          : 'opacity-70 hover:opacity-100 hover:scale-105'
                      )}
                    >
                      {av.emoji}
                    </button>
                  );
                })}
              </div>

              {lookup.joinMode === 'classroom_pick' && lookup.classroomStudents.length > 0 ? (
                <div className="space-y-2.5">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                    <Input
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      placeholder="Cari namamu..."
                      className="h-10 pl-9 rounded-xl border-slate-200 bg-slate-50 text-sm text-[#1e1b4b]"
                    />
                  </div>
                  <div className="grid max-h-52 grid-cols-1 gap-1.5 overflow-y-auto pr-1">
                    {filteredStudents.map((s) => {
                      const picked = selectedStudentId === s.studentId;
                      return (
                        <button
                          key={s.studentId}
                          type="button"
                          disabled={s.taken}
                          onClick={() => {
                            setSelectedStudentId(s.studentId);
                            setNickname(s.name);
                            if (errorMsg) setErrorMsg('');
                          }}
                          className={cn(
                            'flex items-center justify-between rounded-xl border-2 px-3.5 py-2.5 text-left text-sm font-bold transition-all',
                            s.taken
                              ? 'cursor-not-allowed border-slate-100 bg-slate-100 text-slate-400'
                              : picked
                                ? 'border-[#46178f] bg-[#46178f]/10 text-[#2b0d6b]'
                                : 'border-slate-200 bg-white hover:border-[#46178f]/50'
                          )}
                        >
                          <span className="truncate">{s.name}</span>
                          {s.taken ? (
                            <span className="text-[11px] font-semibold">Sudah masuk</span>
                          ) : picked ? (
                            <Check className="size-4 text-[#46178f] stroke-[3]" />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Input
                    required
                    maxLength={40}
                    autoFocus
                    value={nickname}
                    onChange={(e) => {
                      setNickname(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder="Ketik nama panggilanmu..."
                    className="h-13 rounded-2xl border-2 border-slate-200 bg-slate-50 text-center text-lg font-black text-[#2b0d6b] focus-visible:border-[#46178f]"
                  />
                </div>
              )}

              {errorMsg && (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 text-center">
                  {errorMsg}
                </p>
              )}

              <Button
                type="submit"
                disabled={isLoading}
                className="h-13 w-full rounded-2xl bg-emerald-600 text-lg font-black text-white shadow-lg transition-transform hover:scale-[1.01] hover:bg-emerald-500 active:scale-[0.98]"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 size-5 animate-spin" />
                    Bergabung...
                  </>
                ) : (
                  'Ayo Main! 🚀'
                )}
              </Button>
            </form>
          </div>
        )}

        {/* STEP 3: LIVE PLAYING */}
        {step === 'play' && (
          <div className="flex w-full max-w-2xl flex-1 flex-col items-center justify-center">
            {!gameState?.session ? (
              <div className="flex flex-col items-center gap-3 text-center">
                <Loader2 className="size-8 animate-spin text-amber-300" />
                <p className="text-sm font-bold">Menghubungkan ke permainan...</p>
              </div>
            ) : phase === 'lobby' ? (
              <div className="animate-kahoot-player-join flex flex-col items-center gap-4 text-center">
                <div className="relative">
                  <span className="animate-kahoot-pulse-ring absolute inset-0 rounded-full bg-white/30" />
                  <div
                    className={cn(
                      'relative flex size-28 items-center justify-center rounded-full bg-gradient-to-br text-6xl shadow-2xl ring-4 ring-white/50',
                      getKahootAvatar(gameState.player?.avatarKey ?? avatarKey).bgClass
                    )}
                  >
                    {getKahootAvatar(gameState.player?.avatarKey ?? avatarKey).emoji}
                  </div>
                </div>
                <h2 className="text-3xl sm:text-4xl font-black">
                  Kamu Sudah Masuk!
                </h2>
                <p className="rounded-full bg-white/15 px-5 py-1.5 text-lg font-extrabold backdrop-blur-sm">
                  {gameState.player?.nickname}
                </p>
                <p className="max-w-xs text-sm text-white/80">
                  Lihat namamu di layar depan kelas ya! Permainan akan segera dimulai oleh guru.
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={leaveGame}
                  className="mt-4 text-xs text-white/70 hover:bg-white/15 hover:text-white"
                >
                  Keluar dari ruangan
                </Button>
              </div>
            ) : phase === 'countdown' ? (
              (() => {
                const elapsed = Math.max(
                  0,
                  tickNow - new Date(gameState.session.phaseStartedAt).getTime()
                );
                const num = Math.max(1, Math.ceil((KAHOOT_COUNTDOWN_MS - elapsed) / 1000));
                return (
                  <div className="flex flex-col items-center gap-5 text-center">
                    <p className="text-sm font-bold uppercase tracking-widest text-amber-300">
                      Soal {gameState.session.currentQuestionIndex + 1} dari{' '}
                      {gameState.session.totalQuestions}
                    </p>
                    <div
                      key={`pcd-${gameState.session.currentQuestionIndex}-${num}`}
                      className="animate-kahoot-countdown-pop flex size-32 items-center justify-center rounded-3xl bg-white text-[#46178f] text-7xl font-black shadow-2xl"
                    >
                      {num}
                    </div>
                    <p className="text-xl font-black">Bersiap! 👀</p>
                  </div>
                );
              })()
            ) : phase === 'question' ? (
              (() => {
                const q = gameState.currentQuestion;
                const locked = localLockedOpt !== null || Boolean(gameState.myAnswer);
                const endsMs = gameState.session.questionEndsAt
                  ? new Date(gameState.session.questionEndsAt).getTime()
                  : tickNow;
                const leftMs = Math.max(0, endsMs - tickNow);
                const pct = q
                  ? Math.min(100, Math.max(0, (leftMs / (q.timeLimitSec * 1000)) * 100))
                  : 0;

                if (locked) {
                  const picked = gameState.myAnswer?.selectedOption ?? localLockedOpt ?? 0;
                  const optStyle = KAHOOT_OPTIONS_STYLE[picked] ?? KAHOOT_OPTIONS_STYLE[0];
                  return (
                    <div className="flex flex-col items-center gap-5 text-center animate-kahoot-option-in">
                      <div className="relative">
                        <span className="animate-kahoot-pulse-ring absolute inset-0 rounded-full bg-white/30" />
                        <div
                          className={cn(
                            'relative flex size-24 items-center justify-center rounded-2xl border-b-4 text-5xl font-black shadow-xl',
                            optStyle.bgClass
                          )}
                        >
                          {optStyle.symbol}
                        </div>
                      </div>
                      <h2 className="text-2xl sm:text-3xl font-black">
                        Jawabanmu Terkunci!
                      </h2>
                      <p className="text-sm text-white/80">
                        Menunggu teman-teman lain selesai menjawab...
                      </p>
                    </div>
                  );
                }

                return (
                  <div className="flex w-full flex-1 flex-col gap-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span>
                          Soal {gameState.session.currentQuestionIndex + 1} /{' '}
                          {gameState.session.totalQuestions}
                        </span>
                        <span className="font-mono text-amber-300">
                          {Math.ceil(leftMs / 1000)} dtk
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/20">
                        <div
                          className={cn(
                            'h-full rounded-full transition-all duration-100',
                            leftMs <= 5000 ? 'bg-rose-400' : 'bg-amber-300'
                          )}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="rounded-2xl bg-white px-4 py-3 text-center text-[#1e1b4b] shadow-lg">
                      <p className="text-base sm:text-xl font-black leading-snug">{q?.prompt}</p>
                    </div>

                    <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2 min-h-[280px]">
                      {KAHOOT_OPTIONS_STYLE.map((opt, idx) => (
                        <button
                          key={opt.index}
                          type="button"
                          disabled={submittingOpt !== null}
                          onClick={() => void handleAnswer(opt.index)}
                          style={{ animationDelay: `${idx * 60}ms` }}
                          className={cn(
                            'animate-kahoot-option-in flex min-h-[76px] items-center gap-3 rounded-2xl border-b-[6px] px-4 py-4 text-left shadow-xl transition-transform active:translate-y-1 active:border-b-2',
                            opt.bgClass
                          )}
                        >
                          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-black/20 text-2xl font-black">
                            {opt.symbol}
                          </span>
                          <span className="flex-1 text-base sm:text-lg font-extrabold leading-tight">
                            {q?.options[idx]}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()
            ) : phase === 'reveal' || phase === 'leaderboard' ? (
              <div className="flex flex-col items-center gap-4 text-center">
                {gameState.myAnswer?.isCorrect ? (
                  <>
                    <div className="animate-kahoot-countdown-pop flex size-24 items-center justify-center rounded-full bg-white text-emerald-600 shadow-2xl">
                      <Check className="size-14 stroke-[3.5]" />
                    </div>
                    <h2 className="text-4xl font-black">BENAR! 🎉</h2>
                    <div className="animate-kahoot-score-burst rounded-2xl bg-black/25 px-6 py-2 font-mono text-3xl font-black text-amber-300 shadow">
                      +{(gameState.myAnswer.pointsAwarded ?? 0).toLocaleString('id-ID')}
                    </div>
                    {(gameState.player?.streak ?? 0) >= 2 && (
                      <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-4 py-1 text-sm font-black text-[#2b0d6b]">
                        <Flame className="size-4 fill-[#2b0d6b]" />
                        Streak {gameState.player?.streak}×!
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="animate-math-shake flex size-24 items-center justify-center rounded-full bg-white text-rose-600 shadow-2xl">
                      <X className="size-14 stroke-[3.5]" />
                    </div>
                    <h2 className="text-3xl sm:text-4xl font-black">
                      {gameState.myAnswer ? 'Hampir Benar! 💪' : 'Waktu Habis! ⏰'}
                    </h2>
                    {typeof gameState.currentQuestion?.correctIndex === 'number' && (
                      <p className="rounded-xl bg-black/25 px-4 py-2 text-sm font-bold">
                        Jawaban benar:{' '}
                        <span className="text-amber-300">
                          {gameState.currentQuestion.options[gameState.currentQuestion.correctIndex]}
                        </span>
                      </p>
                    )}
                  </>
                )}

                {gameState.player && (
                  <div className="mt-2 rounded-2xl bg-black/20 px-5 py-3 text-sm font-bold backdrop-blur-sm space-y-0.5">
                    <p>
                      Kamu di peringkat{' '}
                      <span className="font-mono text-lg text-amber-300">
                        #{gameState.player.rank}
                      </span>{' '}
                      dari {gameState.player.totalPlayers} pemain
                    </p>
                    {gameState.player.aheadNickname && gameState.player.pointsBehind > 0 && (
                      <p className="text-xs text-white/80">
                        Selisih {gameState.player.pointsBehind.toLocaleString('id-ID')} poin di belakang{' '}
                        {gameState.player.aheadNickname}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ) : (
              /* PODIUM / ENDED */
              <div className="animate-kahoot-player-join flex flex-col items-center gap-4 text-center">
                {gameState.player?.rank === 1 ? (
                  <Crown className="size-16 text-amber-300 fill-amber-300 animate-bounce" />
                ) : (
                  <Trophy className="size-16 text-amber-300" />
                )}
                <h2 className="text-3xl sm:text-4xl font-black">
                  {gameState.player?.rank === 1
                    ? 'JUARA 1! LUAR BIASA!'
                    : (gameState.player?.rank ?? 99) <= 3
                      ? `SELAMAT! JUARA ${gameState.player?.rank}!`
                      : 'KEREN BANGET! 👏'}
                </h2>
                <div className="w-full max-w-xs rounded-3xl bg-white/15 p-5 backdrop-blur-md space-y-2 border border-white/25">
                  <div className="text-4xl">
                    {getKahootAvatar(gameState.player?.avatarKey ?? avatarKey).emoji}
                  </div>
                  <div className="text-xl font-black">{gameState.player?.nickname}</div>
                  <div className="font-mono text-3xl font-black text-amber-300">
                    {(gameState.player?.totalScore ?? 0).toLocaleString('id-ID')} Poin
                  </div>
                  <div className="text-xs font-bold text-white/80">
                    Peringkat #{gameState.player?.rank} dari {gameState.player?.totalPlayers} ·{' '}
                    {gameState.player?.correctCount} / {gameState.session.totalQuestions} Benar
                  </div>
                </div>
                <Button
                  type="button"
                  size="lg"
                  onClick={leaveGame}
                  className="mt-2 h-12 rounded-2xl bg-white px-8 text-base font-black text-[#2b0d6b] hover:bg-white/90"
                >
                  Gabung Game Lain
                </Button>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
