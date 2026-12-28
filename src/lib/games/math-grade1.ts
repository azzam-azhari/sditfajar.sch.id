export type MathLevelId = 'add_10' | 'add_20' | 'sub_10' | 'sub_20' | 'mixed_20';
export type GameModeId = 'timed_60' | 'practice_10' | 'practice_15';
export type VisualTheme = 'apple' | 'star' | 'balloon' | 'flower' | 'cupcake';
export type MathOperator = '+' | '-';

export interface MathLevelConfig {
  id: MathLevelId;
  title: string;
  subtitle: string;
  badge: 'Pemula' | 'Mahir' | 'Tantangan';
  example: string;
  accentClass: string;
  maxResult: number;
}

export interface GameModeConfig {
  id: GameModeId;
  label: string;
  shortLabel: string;
  emoji: string;
  durationSeconds: number | null;
  targetQuestions: number | null;
}

export interface MathQuestion {
  id: string;
  key: string;
  a: number;
  b: number;
  operator: MathOperator;
  answer: number;
  choices: number[];
  theme: VisualTheme;
}

export interface AnswerRecord {
  question: MathQuestion;
  selectedAnswer: number;
  isCorrect: boolean;
  pointsEarned: number;
}

export interface GameResultSummary {
  totalAnswered: number;
  correctCount: number;
  wrongCount: number;
  accuracy: number;
  score: number;
  maxStreak: number;
  stars: 1 | 2 | 3;
  headline: string;
  encouragement: string;
}

export const VISUAL_THEMES: readonly VisualTheme[] = [
  'apple',
  'star',
  'balloon',
  'flower',
  'cupcake',
];

export const MATH_LEVELS: readonly MathLevelConfig[] = [
  {
    id: 'add_10',
    title: 'Penjumlahan 1–10',
    subtitle: 'Belajar menjumlahkan benda sampai 10',
    badge: 'Pemula',
    example: '3 + 4 = ?',
    accentClass: 'from-emerald-400/20 to-teal-400/20 border-emerald-400/50 text-emerald-700 dark:text-emerald-300',
    maxResult: 10,
  },
  {
    id: 'add_20',
    title: 'Penjumlahan 1–20',
    subtitle: 'Hitung cepat tambah sampai 20',
    badge: 'Mahir',
    example: '8 + 7 = ?',
    accentClass: 'from-sky-400/20 to-blue-400/20 border-sky-400/50 text-sky-700 dark:text-sky-300',
    maxResult: 20,
  },
  {
    id: 'sub_10',
    title: 'Pengurangan 1–10',
    subtitle: 'Belajar mengambil benda sampai 10',
    badge: 'Pemula',
    example: '9 − 3 = ?',
    accentClass: 'from-amber-400/20 to-orange-400/20 border-amber-400/50 text-amber-700 dark:text-amber-300',
    maxResult: 10,
  },
  {
    id: 'sub_20',
    title: 'Pengurangan 1–20',
    subtitle: 'Hitung cepat kurang sampai 20',
    badge: 'Mahir',
    example: '15 − 6 = ?',
    accentClass: 'from-rose-400/20 to-pink-400/20 border-rose-400/50 text-rose-700 dark:text-rose-300',
    maxResult: 20,
  },
  {
    id: 'mixed_20',
    title: 'Campuran + & −',
    subtitle: 'Gabungan penjumlahan & pengurangan 1–20',
    badge: 'Tantangan',
    example: '12 − 5 = ?',
    accentClass: 'from-violet-400/20 to-purple-400/20 border-violet-400/50 text-violet-700 dark:text-violet-300',
    maxResult: 20,
  },
];

export const GAME_MODES: readonly GameModeConfig[] = [
  {
    id: 'timed_60',
    label: 'Cepat 60 Detik',
    shortLabel: '60 Detik',
    emoji: '⚡',
    durationSeconds: 60,
    targetQuestions: null,
  },
  {
    id: 'practice_10',
    label: 'Latihan 10 Soal',
    shortLabel: '10 Soal',
    emoji: '🎯',
    durationSeconds: null,
    targetQuestions: 10,
  },
  {
    id: 'practice_15',
    label: 'Latihan 15 Soal',
    shortLabel: '15 Soal',
    emoji: '🌟',
    durationSeconds: null,
    targetQuestions: 15,
  },
];

export function getLevelConfig(level: MathLevelId): MathLevelConfig {
  return MATH_LEVELS.find((item) => item.id === level) ?? MATH_LEVELS[0];
}

export function getModeConfig(mode: GameModeId): GameModeConfig {
  return GAME_MODES.find((item) => item.id === mode) ?? GAME_MODES[0];
}

function randomInt(min: number, max: number, rng: () => number): number {
  if (max <= min) return min;
  return Math.floor(rng() * (max - min + 1)) + min;
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function generateChoices(
  answer: number,
  maxBound: number,
  rng: () => number = Math.random
): number[] {
  const safeMax = Math.max(maxBound, answer + 4, 4);
  const picked = new Set<number>([answer]);
  const offsets = shuffle([1, -1, 2, -2, 3, -3, 4, -4], rng);

  for (const offset of offsets) {
    if (picked.size >= 4) break;
    const candidate = answer + offset;
    if (candidate >= 0 && candidate <= safeMax) {
      picked.add(candidate);
    }
  }

  // Fallback jika jawaban sangat dekat ke 0 atau batas atas
  let step = 1;
  while (picked.size < 4) {
    if (answer + step <= safeMax) picked.add(answer + step);
    if (picked.size < 4 && answer - step >= 0) picked.add(answer - step);
    step += 1;
  }

  return shuffle(Array.from(picked), rng);
}

function createOperandPair(
  level: MathLevelId,
  rng: () => number
): { a: number; b: number; operator: MathOperator; maxResult: number } {
  const effectiveLevel: Exclude<MathLevelId, 'mixed_20'> =
    level === 'mixed_20' ? (rng() < 0.5 ? 'add_20' : 'sub_20') : level;

  switch (effectiveLevel) {
    case 'add_10': {
      const a = randomInt(1, 9, rng);
      const b = randomInt(1, Math.max(1, 10 - a), rng);
      return { a, b, operator: '+', maxResult: 10 };
    }
    case 'add_20': {
      // Dorong hasil > 10 minimal setengah waktu agar terasa beda dari add_10
      const preferOverTen = rng() < 0.65;
      if (preferOverTen) {
        const a = randomInt(3, 15, rng);
        const minB = Math.max(1, 11 - a);
        const maxB = Math.min(15, 20 - a);
        const b = randomInt(minB, Math.max(minB, maxB), rng);
        return { a, b, operator: '+', maxResult: 20 };
      }
      const a = randomInt(1, 14, rng);
      const b = randomInt(1, Math.max(1, Math.min(15, 20 - a)), rng);
      return { a, b, operator: '+', maxResult: 20 };
    }
    case 'sub_10': {
      const a = randomInt(2, 10, rng);
      const b = randomInt(1, a, rng);
      return { a, b, operator: '-', maxResult: 10 };
    }
    case 'sub_20': {
      const a = randomInt(6, 20, rng);
      const b = randomInt(1, a, rng);
      return { a, b, operator: '-', maxResult: 20 };
    }
  }
}

export function generateQuestion(
  level: MathLevelId,
  previousKey?: string,
  sequenceIndex = 0,
  rng: () => number = Math.random
): MathQuestion {
  let pair = createOperandPair(level, rng);
  let key = `${pair.a}${pair.operator}${pair.b}`;

  for (let attempt = 0; attempt < 12 && previousKey && key === previousKey; attempt += 1) {
    pair = createOperandPair(level, rng);
    key = `${pair.a}${pair.operator}${pair.b}`;
  }

  const answer = pair.operator === '+' ? pair.a + pair.b : pair.a - pair.b;
  const choices = generateChoices(answer, pair.maxResult, rng);
  const theme = VISUAL_THEMES[Math.abs(sequenceIndex + Math.floor(rng() * VISUAL_THEMES.length)) % VISUAL_THEMES.length];

  return {
    id: `${sequenceIndex}-${key}-${Math.floor(rng() * 100000)}`,
    key,
    a: pair.a,
    b: pair.b,
    operator: pair.operator,
    answer,
    choices,
    theme,
  };
}

export function calculatePointsForCorrect(newStreak: number): number {
  const safeStreak = Math.max(1, Math.floor(newStreak));
  const bonus = safeStreak >= 3 ? Math.min((safeStreak - 2) * 2, 10) : 0;
  return 10 + bonus;
}

export function calculateResultSummary(
  records: AnswerRecord[],
  maxStreak: number
): GameResultSummary {
  const totalAnswered = records.length;
  const correctCount = records.filter((item) => item.isCorrect).length;
  const wrongCount = totalAnswered - correctCount;
  const accuracy = totalAnswered === 0 ? 0 : Math.round((correctCount / totalAnswered) * 100);
  const score = records.reduce((sum, item) => sum + item.pointsEarned, 0);

  let stars: 1 | 2 | 3 = 1;
  let headline = 'Semangat! Yuk Coba Lagi';
  let encouragement = 'Setiap latihan bikin kamu makin pintar berhitung. Coba sekali lagi ya!';

  if (correctCount >= 5 && accuracy >= 80) {
    stars = 3;
    headline = 'MasyaAllah, Hebat Sekali!';
    encouragement = 'Jawabanmu cepat dan tepat sekali. Pertahankan semangat belajarmu!';
  } else if (correctCount >= 3 && accuracy >= 50) {
    stars = 2;
    headline = 'Alhamdulillah, Bagus!';
    encouragement = 'Kamu sudah jago berhitung. Sedikit latihan lagi pasti dapat 3 bintang!';
  }

  return {
    totalAnswered,
    correctCount,
    wrongCount,
    accuracy,
    score,
    maxStreak,
    stars,
    headline,
    encouragement,
  };
}

export type PlayerMode = 'solo' | 'multiplayer';

export interface DuelPlayerStats {
  name: string;
  records: AnswerRecord[];
  maxStreak: number;
}

export interface DuelPlayerSummary extends GameResultSummary {
  name: string;
}

export interface DuelResult {
  winner: 1 | 2 | 'draw';
  reason: 'race_finish' | 'score' | 'correct_count' | 'accuracy' | 'draw';
  headline: string;
  subtext: string;
  p1: DuelPlayerSummary;
  p2: DuelPlayerSummary;
}

export function generateQuestionDeck(
  level: MathLevelId,
  count: number,
  startPreviousKey?: string,
  startIndex = 1,
  rng: () => number = Math.random
): MathQuestion[] {
  const safeCount = Math.max(0, Math.floor(count));
  const deck: MathQuestion[] = [];
  let prevKey = startPreviousKey;

  for (let i = 0; i < safeCount; i += 1) {
    const question = generateQuestion(level, prevKey, startIndex + i, rng);
    deck.push(question);
    prevKey = question.key;
  }

  return deck;
}

export function determineDuelWinner(
  p1: DuelPlayerStats,
  p2: DuelPlayerStats,
  finishedFirst: 1 | 2 | null = null
): DuelResult {
  const p1Summary: DuelPlayerSummary = {
    name: p1.name,
    ...calculateResultSummary(p1.records, p1.maxStreak),
  };
  const p2Summary: DuelPlayerSummary = {
    name: p2.name,
    ...calculateResultSummary(p2.records, p2.maxStreak),
  };

  if (finishedFirst === 1 || finishedFirst === 2) {
    const winnerSummary = finishedFirst === 1 ? p1Summary : p2Summary;
    return {
      winner: finishedFirst,
      reason: 'race_finish',
      headline: `🏆 Selamat ${winnerSummary.name} Menang!`,
      subtext: 'Tercepat mencapai garis finis!',
      p1: p1Summary,
      p2: p2Summary,
    };
  }

  if (p1Summary.score !== p2Summary.score) {
    const winner: 1 | 2 = p1Summary.score > p2Summary.score ? 1 : 2;
    const winnerSummary = winner === 1 ? p1Summary : p2Summary;
    return {
      winner,
      reason: 'score',
      headline: `🏆 Selamat ${winnerSummary.name} Menang!`,
      subtext: `Unggul dengan skor ${winnerSummary.score} poin!`,
      p1: p1Summary,
      p2: p2Summary,
    };
  }

  if (p1Summary.correctCount !== p2Summary.correctCount) {
    const winner: 1 | 2 = p1Summary.correctCount > p2Summary.correctCount ? 1 : 2;
    const winnerSummary = winner === 1 ? p1Summary : p2Summary;
    return {
      winner,
      reason: 'correct_count',
      headline: `🏆 Selamat ${winnerSummary.name} Menang!`,
      subtext: 'Skor sama, unggul jumlah jawaban benar!',
      p1: p1Summary,
      p2: p2Summary,
    };
  }

  if (p1Summary.accuracy !== p2Summary.accuracy) {
    const winner: 1 | 2 = p1Summary.accuracy > p2Summary.accuracy ? 1 : 2;
    const winnerSummary = winner === 1 ? p1Summary : p2Summary;
    return {
      winner,
      reason: 'accuracy',
      headline: `🏆 Selamat ${winnerSummary.name} Menang!`,
      subtext: 'Skor sama, unggul akurasi jawaban!',
      p1: p1Summary,
      p2: p2Summary,
    };
  }

  return {
    winner: 'draw',
    reason: 'draw',
    headline: '🤝 Wah, Seri! Sama Hebat!',
    subtext: 'Keduanya hebat berhitung dengan hasil seimbang!',
    p1: p1Summary,
    p2: p2Summary,
  };
}
