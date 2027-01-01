import type {
  KahootAvatarKey,
  KahootPointsMode,
  KahootQuestion,
  KahootQuizInput,
} from '@/validations/kahoot.schema';

export interface KahootAvatarConfig {
  key: KahootAvatarKey;
  label: string;
  emoji: string;
  bgClass: string;
}

export const KAHOOT_AVATARS: readonly KahootAvatarConfig[] = [
  { key: 'lion', label: 'Singa', emoji: '🦁', bgClass: 'from-amber-400 to-orange-500' },
  { key: 'panda', label: 'Panda', emoji: '🐼', bgClass: 'from-slate-300 to-slate-500' },
  { key: 'cat', label: 'Kucing', emoji: '🐱', bgClass: 'from-orange-300 to-rose-400' },
  { key: 'rabbit', label: 'Kelinci', emoji: '🐰', bgClass: 'from-pink-300 to-fuchsia-400' },
  { key: 'fox', label: 'Rubah', emoji: '🦊', bgClass: 'from-orange-400 to-red-500' },
  { key: 'owl', label: 'Burung Hantu', emoji: '🦉', bgClass: 'from-amber-500 to-yellow-700' },
  { key: 'koala', label: 'Koala', emoji: '🐨', bgClass: 'from-teal-300 to-cyan-500' },
  { key: 'rocket', label: 'Roket', emoji: '🚀', bgClass: 'from-indigo-400 to-violet-600' },
  { key: 'star', label: 'Bintang', emoji: '⭐', bgClass: 'from-yellow-300 to-amber-500' },
  { key: 'butterfly', label: 'Kupu-kupu', emoji: '🦋', bgClass: 'from-sky-400 to-blue-600' },
] as const;

export const KAHOOT_AVATAR_MAP: Record<KahootAvatarKey, KahootAvatarConfig> =
  Object.fromEntries(KAHOOT_AVATARS.map((a) => [a.key, a])) as Record<
    KahootAvatarKey,
    KahootAvatarConfig
  >;

export function getKahootAvatar(key: string): KahootAvatarConfig {
  return (
    KAHOOT_AVATAR_MAP[key as KahootAvatarKey] ?? KAHOOT_AVATARS[0]
  );
}

export interface KahootOptionStyle {
  index: 0 | 1 | 2 | 3;
  letter: 'A' | 'B' | 'C' | 'D';
  colorName: string;
  shape: 'triangle' | 'diamond' | 'circle' | 'square';
  symbol: string;
  bgClass: string;
  barClass: string;
  hex: string;
}

export const KAHOOT_OPTIONS_STYLE: readonly KahootOptionStyle[] = [
  {
    index: 0,
    letter: 'A',
    colorName: 'Merah',
    shape: 'triangle',
    symbol: '▲',
    bgClass: 'bg-[#E21B3C] hover:bg-[#c81633] border-[#a31029] text-white',
    barClass: 'bg-[#E21B3C]',
    hex: '#E21B3C',
  },
  {
    index: 1,
    letter: 'B',
    colorName: 'Biru',
    shape: 'diamond',
    symbol: '◆',
    bgClass: 'bg-[#1368CE] hover:bg-[#0f58b0] border-[#0b4386] text-white',
    barClass: 'bg-[#1368CE]',
    hex: '#1368CE',
  },
  {
    index: 2,
    letter: 'C',
    colorName: 'Kuning',
    shape: 'circle',
    symbol: '●',
    bgClass: 'bg-[#D89E00] hover:bg-[#bf8b00] border-[#966d00] text-white',
    barClass: 'bg-[#D89E00]',
    hex: '#D89E00',
  },
  {
    index: 3,
    letter: 'D',
    colorName: 'Hijau',
    shape: 'square',
    symbol: '■',
    bgClass: 'bg-[#26890C] hover:bg-[#1f7209] border-[#175707] text-white',
    barClass: 'bg-[#26890C]',
    hex: '#26890C',
  },
] as const;

export const KAHOOT_COUNTDOWN_MS = 3200;
export const KAHOOT_ANSWER_GRACE_MS = 1500;

/** Hitung poin bergaya Kahoot berdasarkan kecepatan jawab, streak beruntun, dan mode poin ganda. */
export function calculateKahootPoints(params: {
  isCorrect: boolean;
  responseMs: number;
  timeLimitSec: number;
  pointsMode: KahootPointsMode;
  previousStreak: number;
}): { points: number; nextStreak: number } {
  if (!params.isCorrect) {
    return { points: 0, nextStreak: 0 };
  }
  const maxMs = Math.max(1000, params.timeLimitSec * 1000);
  const clampedMs = Math.min(Math.max(params.responseMs, 0), maxMs);
  const speedFactor = 1 - (clampedMs / maxMs) * 0.5;
  const basePoints = Math.round(1000 * speedFactor);
  const nextStreak = Math.max(0, params.previousStreak) + 1;
  const streakBonus = nextStreak >= 2 ? Math.min((nextStreak - 1) * 100, 300) : 0;
  const multiplier = params.pointsMode === 'double' ? 2 : 1;
  return {
    points: (basePoints + streakBonus) * multiplier,
    nextStreak,
  };
}

/** Buat PIN game 6 digit secara acak (100000–999999). */
export function generateGamePin(): string {
  const min = 100000;
  const max = 999999;
  const range = max - min + 1;
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    globalThis.crypto.getRandomValues(arr);
    return String(min + (arr[0] % range));
  }
  return String(Math.floor(min + Math.random() * range));
}

/** Format "123456" -> "123 456" agar mudah dibaca siswa di layar proyektor. */
export function formatGamePin(pin: string): string {
  const digits = pin.replace(/\D/g, '').slice(0, 6);
  if (digits.length <= 3) return digits;
  return `${digits.slice(0, 3)} ${digits.slice(3)}`;
}

/** Acak urutan array secara adil (Fisher-Yates). */
export function shuffleKahootQuestions(questions: KahootQuestion[]): KahootQuestion[] {
  const copy = questions.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export interface KahootTemplate {
  key: string;
  label: string;
  emoji: string;
  quiz: KahootQuizInput;
}

export const KAHOOT_TEMPLATES: readonly KahootTemplate[] = [
  {
    key: 'islami',
    label: 'Cerdas Cermat Islami SDIT',
    emoji: '🕌',
    quiz: {
      title: 'Cerdas Cermat Islami SDIT',
      description: 'Kuis seru seputar Rukun Islam, adab sehari-hari, kisah nabi, dan Al-Qur’an.',
      subject_name: 'PAI & Adab',
      target_grade: 'Kelas 1–6',
      questions: [
        {
          id: 'isl-1',
          prompt: 'Berapakah jumlah Rukun Islam?',
          options: ['3 perkara', '4 perkara', '5 perkara', '6 perkara'],
          correct_index: 2,
          time_limit_sec: 15,
          points_mode: 'standard',
        },
        {
          id: 'isl-2',
          prompt: 'Shalat wajib yang memiliki jumlah rakaat 3 adalah...',
          options: ['Subuh', 'Zuhur', 'Maghrib', 'Isya'],
          correct_index: 2,
          time_limit_sec: 15,
          points_mode: 'standard',
        },
        {
          id: 'isl-3',
          prompt: 'Surat pertama di dalam Al-Qur’an adalah...',
          options: ['An-Nas', 'Al-Fatihah', 'Al-Ikhlas', 'Al-Falaq'],
          correct_index: 1,
          time_limit_sec: 15,
          points_mode: 'standard',
        },
        {
          id: 'isl-4',
          prompt: 'Doa yang kita ucapkan sebelum makan adalah dimulai dengan...',
          options: ['Alhamdulillah', 'Bismillah', 'Astaghfirullah', 'Subhanallah'],
          correct_index: 1,
          time_limit_sec: 15,
          points_mode: 'standard',
        },
        {
          id: 'isl-5',
          prompt: 'Siapakah Nabi yang menerima wahyu kitab Al-Qur’an?',
          options: ['Nabi Musa AS', 'Nabi Isa AS', 'Nabi Daud AS', 'Nabi Muhammad SAW'],
          correct_index: 3,
          time_limit_sec: 20,
          points_mode: 'double',
        },
      ],
    },
  },
  {
    key: 'matematika',
    label: 'Hitung Cepat Matematika Seru',
    emoji: '🧮',
    quiz: {
      title: 'Hitung Cepat Matematika Seru',
      description: 'Latihan berhitung cepat penjumlahan, perkalian, pecahan, dan bangun datar.',
      subject_name: 'Matematika',
      target_grade: 'Kelas 2–5',
      questions: [
        {
          id: 'mtk-1',
          prompt: 'Berapakah hasil dari 27 + 15?',
          options: ['32', '42', '43', '52'],
          correct_index: 1,
          time_limit_sec: 15,
          points_mode: 'standard',
        },
        {
          id: 'mtk-2',
          prompt: 'Hasil dari 8 × 7 adalah...',
          options: ['54', '56', '64', '48'],
          correct_index: 1,
          time_limit_sec: 15,
          points_mode: 'standard',
        },
        {
          id: 'mtk-3',
          prompt: 'Bangun datar yang memiliki 3 sisi dan 3 sudut disebut...',
          options: ['Persegi', 'Lingkaran', 'Segitiga', 'Trapesium'],
          correct_index: 2,
          time_limit_sec: 15,
          points_mode: 'standard',
        },
        {
          id: 'mtk-4',
          prompt: '1/2 dari 20 buah apel adalah...',
          options: ['5 apel', '8 apel', '10 apel', '12 apel'],
          correct_index: 2,
          time_limit_sec: 20,
          points_mode: 'standard',
        },
        {
          id: 'mtk-5',
          prompt: 'Keliling persegi dengan panjang sisi 6 cm adalah...',
          options: ['12 cm', '18 cm', '24 cm', '36 cm'],
          correct_index: 2,
          time_limit_sec: 20,
          points_mode: 'double',
        },
      ],
    },
  },
  {
    key: 'ipa',
    label: 'Pengetahuan Umum & IPA Ceria',
    emoji: '🌍',
    quiz: {
      title: 'Pengetahuan Umum & IPA Ceria',
      description: 'Tantangan seru seputar tata surya, tumbuhan, hewan, dan tanah air Indonesia.',
      subject_name: 'IPAS',
      target_grade: 'Kelas 3–6',
      questions: [
        {
          id: 'ipa-1',
          prompt: 'Planet terbesar di dalam tata surya kita adalah...',
          options: ['Bumi', 'Mars', 'Jupiter', 'Saturnus'],
          correct_index: 2,
          time_limit_sec: 15,
          points_mode: 'standard',
        },
        {
          id: 'ipa-2',
          prompt: 'Bagian tumbuhan yang berfungsi menyerap air dari tanah adalah...',
          options: ['Daun', 'Akar', 'Bunga', 'Buah'],
          correct_index: 1,
          time_limit_sec: 15,
          points_mode: 'standard',
        },
        {
          id: 'ipa-3',
          prompt: 'Proses tumbuhan membuat makanan dengan bantuan cahaya matahari disebut...',
          options: ['Respirasi', 'Fotosintesis', 'Evaporasi', 'Fermentasi'],
          correct_index: 1,
          time_limit_sec: 20,
          points_mode: 'standard',
        },
        {
          id: 'ipa-4',
          prompt: 'Hewan yang hanya memakan tumbuhan disebut...',
          options: ['Karnivora', 'Omnivora', 'Herbivora', 'Insektivora'],
          correct_index: 2,
          time_limit_sec: 15,
          points_mode: 'standard',
        },
        {
          id: 'ipa-5',
          prompt: 'Hari Kemerdekaan Republik Indonesia diperingati setiap tanggal...',
          options: ['1 Juni', '10 November', '17 Agustus', '28 Oktober'],
          correct_index: 2,
          time_limit_sec: 20,
          points_mode: 'double',
        },
      ],
    },
  },
] as const;

export type KahootSoundEffect =
  | 'join'
  | 'countdown'
  | 'tick'
  | 'lock'
  | 'correct'
  | 'wrong'
  | 'reveal'
  | 'podium';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'triangle',
  volume = 0.09
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
  gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffset);
  gain.gain.exponentialRampToValueAtTime(volume, ctx.currentTime + startOffset + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startOffset + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startOffset);
  osc.stop(ctx.currentTime + startOffset + duration + 0.02);
}

/** Efek suara ringan berbasis WebAudio (tanpa aset eksternal). */
export function playKahootSound(effect: KahootSoundEffect, enabled = true): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    switch (effect) {
      case 'join':
        playTone(ctx, 523.25, 0, 0.12, 'sine', 0.08);
        playTone(ctx, 659.25, 0.07, 0.14, 'sine', 0.08);
        break;
      case 'countdown':
        playTone(ctx, 440, 0, 0.16, 'triangle', 0.1);
        break;
      case 'tick':
        playTone(ctx, 880, 0, 0.06, 'sine', 0.05);
        break;
      case 'lock':
        playTone(ctx, 392, 0, 0.09, 'triangle', 0.08);
        playTone(ctx, 587.33, 0.06, 0.12, 'triangle', 0.08);
        break;
      case 'correct':
        playTone(ctx, 523.25, 0, 0.12, 'triangle', 0.1);
        playTone(ctx, 659.25, 0.09, 0.12, 'triangle', 0.1);
        playTone(ctx, 783.99, 0.18, 0.24, 'triangle', 0.11);
        break;
      case 'wrong':
        playTone(ctx, 260, 0, 0.18, 'sawtooth', 0.05);
        playTone(ctx, 200, 0.14, 0.24, 'sawtooth', 0.05);
        break;
      case 'reveal':
        playTone(ctx, 440, 0, 0.1, 'triangle', 0.08);
        playTone(ctx, 554.37, 0.08, 0.1, 'triangle', 0.08);
        playTone(ctx, 659.25, 0.16, 0.22, 'triangle', 0.1);
        break;
      case 'podium':
        playTone(ctx, 523.25, 0, 0.14, 'triangle', 0.1);
        playTone(ctx, 659.25, 0.11, 0.14, 'triangle', 0.1);
        playTone(ctx, 783.99, 0.22, 0.14, 'triangle', 0.1);
        playTone(ctx, 1046.5, 0.34, 0.42, 'triangle', 0.12);
        break;
    }
  } catch {
    // Abaikan bila browser memblokir autoplay audio.
  }
}

/** Konfeti deterministik agar SSR dan hydration klien selalu identik. */
export const KAHOOT_CONFETTI_PIECES = Array.from({ length: 28 }, (_, i) => ({
  id: i,
  left: `${((i * 37) % 100).toFixed(1)}%`,
  delay: `${((i * 0.17) % 2.2).toFixed(2)}s`,
  duration: `${(2.6 + (i % 5) * 0.4).toFixed(2)}s`,
  color: ['#E21B3C', '#1368CE', '#FFD000', '#26890C', '#A855F7', '#F97316'][i % 6],
  size: `${7 + (i % 4) * 2}px`,
}));

export const KAHOOT_FLOATING_SHAPES = [
  { symbol: '▲', top: '8%', left: '5%', size: 'text-5xl sm:text-7xl', color: 'text-white/10', reverse: false, duration: '11s' },
  { symbol: '◆', top: '18%', right: '7%', size: 'text-6xl sm:text-8xl', color: 'text-white/10', reverse: true, duration: '13s' },
  { symbol: '●', bottom: '16%', left: '8%', size: 'text-5xl sm:text-7xl', color: 'text-white/10', reverse: true, duration: '12s' },
  { symbol: '■', bottom: '10%', right: '6%', size: 'text-5xl sm:text-7xl', color: 'text-white/10', reverse: false, duration: '14s' },
  { symbol: '●', top: '52%', left: '2%', size: 'text-3xl sm:text-5xl', color: 'text-white/8', reverse: false, duration: '9s' },
  { symbol: '▲', top: '46%', right: '3%', size: 'text-3xl sm:text-5xl', color: 'text-white/8', reverse: true, duration: '10s' },
] as const;
