export type GameModeId = 'timed_60' | 'practice_10' | 'practice_15';
export type PlayerMode = 'solo' | 'multiplayer';

export interface GameModeConfig {
  id: GameModeId;
  label: string;
  shortLabel: string;
  emoji: string;
  durationSeconds: number | null;
  targetQuestions: number | null;
}

export interface BaseAnswerRecord {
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

export interface DuelPlayerStats {
  name: string;
  records: readonly BaseAnswerRecord[];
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

export function getModeConfig(mode: GameModeId): GameModeConfig {
  return GAME_MODES.find((item) => item.id === mode) ?? GAME_MODES[0];
}

export function calculatePointsForCorrect(newStreak: number): number {
  const safeStreak = Math.max(1, Math.floor(newStreak));
  const bonus = safeStreak >= 3 ? Math.min((safeStreak - 2) * 2, 10) : 0;
  return 10 + bonus;
}

export function calculateResultSummary(
  records: readonly BaseAnswerRecord[],
  maxStreak: number
): GameResultSummary {
  const totalAnswered = records.length;
  const correctCount = records.filter((item) => item.isCorrect).length;
  const wrongCount = totalAnswered - correctCount;
  const accuracy = totalAnswered === 0 ? 0 : Math.round((correctCount / totalAnswered) * 100);
  const score = records.reduce((sum, item) => sum + item.pointsEarned, 0);

  let stars: 1 | 2 | 3 = 1;
  let headline = 'Semangat! Yuk Coba Lagi';
  let encouragement = 'Setiap latihan bikin kamu makin pintar. Coba sekali lagi ya!';

  if (correctCount >= 5 && accuracy >= 80) {
    stars = 3;
    headline = 'MasyaAllah, Hebat Sekali!';
    encouragement = 'Jawabanmu cepat dan tepat sekali. Pertahankan semangat belajarmu!';
  } else if (correctCount >= 3 && accuracy >= 50) {
    stars = 2;
    headline = 'Alhamdulillah, Bagus!';
    encouragement = 'Kamu sudah semakin jago. Sedikit latihan lagi pasti dapat 3 bintang!';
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
    subtext: 'Keduanya hebat dengan hasil yang seimbang!',
    p1: p1Summary,
    p2: p2Summary,
  };
}

export interface LocalScoreStore<T extends { id: string; score: number }> {
  subscribe: (onChange: () => void) => () => void;
  getSnapshot: () => T[];
  getServerSnapshot: () => T[];
  read: () => T[];
  write: (entries: T[]) => void;
}

export function createLocalScoreStore<T extends { id: string; score: number }>(
  storageKey: string,
  maxEntries = 5
): LocalScoreStore<T> {
  const emptyEntries: T[] = [];
  const listeners = new Set<() => void>();
  let cachedRaw: string | null | undefined = undefined;
  let cachedSnapshot: T[] = emptyEntries;

  const read = (): T[] => {
    if (typeof window === 'undefined') return emptyEntries;
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw === cachedRaw) return cachedSnapshot;
      cachedRaw = raw;
      if (!raw) {
        cachedSnapshot = emptyEntries;
        return cachedSnapshot;
      }
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) {
        cachedSnapshot = emptyEntries;
        return cachedSnapshot;
      }
      cachedSnapshot = parsed
        .filter(
          (item): item is T =>
            typeof item === 'object' &&
            item !== null &&
            typeof (item as T).id === 'string' &&
            typeof (item as T).score === 'number'
        )
        .slice(0, maxEntries);
      return cachedSnapshot;
    } catch {
      return emptyEntries;
    }
  };

  const getServerSnapshot = (): T[] => emptyEntries;

  const subscribe = (onChange: () => void): (() => void) => {
    listeners.add(onChange);
    const handleStorage = (event: StorageEvent) => {
      if (event.key === storageKey || event.key === null) {
        cachedRaw = undefined;
        onChange();
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', handleStorage);
    }
    return () => {
      listeners.delete(onChange);
      if (typeof window !== 'undefined') {
        window.removeEventListener('storage', handleStorage);
      }
    };
  };

  const write = (entries: T[]): void => {
    if (typeof window === 'undefined') return;
    const trimmed = entries.slice(0, maxEntries);
    try {
      const serialized = JSON.stringify(trimmed);
      window.localStorage.setItem(storageKey, serialized);
      cachedRaw = serialized;
      cachedSnapshot = trimmed;
    } catch {
      cachedRaw = undefined;
      cachedSnapshot = trimmed;
    }
    listeners.forEach((listener) => listener());
  };

  return {
    subscribe,
    getSnapshot: read,
    getServerSnapshot,
    read,
    write,
  };
}
