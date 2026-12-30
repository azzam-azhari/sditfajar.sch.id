export {
  GAME_MODES,
  calculatePointsForCorrect,
  calculateResultSummary,
  createLocalScoreStore,
  determineDuelWinner,
  getModeConfig,
  type BaseAnswerRecord,
  type DuelPlayerStats,
  type DuelPlayerSummary,
  type DuelResult,
  type GameModeConfig,
  type GameModeId,
  type GameResultSummary,
  type LocalScoreStore,
  type PlayerMode,
} from './shared';

export type Grade6LevelId =
  | 'cube_cuboid_vol'
  | 'surface_area_3d'
  | 'mean_average'
  | 'median_mode'
  | 'probability_spin'
  | 'mixed_grade6';

export type SpinnerColorId = 'sky' | 'emerald' | 'amber' | 'rose';
export type DiceConditionId = 'even' | 'odd' | 'gt4' | 'lt3' | 'eq6' | 'lt6' | 'mul3';

export interface SpinnerColorMeta {
  id: SpinnerColorId;
  name: string;
  code: string;
  fillHex: string;
}

export interface QuestionChoice {
  value: string;
  label: string;
}

export interface Grade6LevelConfig {
  id: Grade6LevelId;
  title: string;
  subtitle: string;
  badge: 'Pemula' | 'Mahir' | 'Tantangan';
  example: string;
  accentClass: string;
}

interface QuestionBase {
  id: string;
  key: string;
  prompt: string;
  shortSummary: string;
  explanation: string;
  helperFormula: string;
  answerValue: string;
  answerLabel: string;
  choices: QuestionChoice[];
}

export interface CubeVolQuestion extends QuestionBase {
  kind: 'cube_vol';
  side: number;
  volume: number;
  contextName: string;
  contextEmoji: string;
}

export interface CuboidVolQuestion extends QuestionBase {
  kind: 'cuboid_vol';
  length: number;
  width: number;
  height: number;
  volume: number;
  contextName: string;
  contextEmoji: string;
}

export interface SurfaceAreaQuestion extends QuestionBase {
  kind: 'surface_area';
  isCube: boolean;
  length: number;
  width: number;
  height: number;
  surfaceArea: number;
  contextName: string;
  contextEmoji: string;
}

export interface MissingDim3dQuestion extends QuestionBase {
  kind: 'missing_dim_3d';
  length: number;
  width: number;
  height: number;
  volume: number;
  missingAxis: 'length' | 'width' | 'height';
  contextName: string;
  contextEmoji: string;
}

export interface MeanDataQuestion extends QuestionBase {
  kind: 'mean_data';
  labels: string[];
  values: number[];
  sum: number;
  mean: number;
  topicName: string;
  topicEmoji: string;
  unitLabel: string;
}

export interface MedianDataQuestion extends QuestionBase {
  kind: 'median_data';
  values: number[];
  sortedValues: number[];
  median: number;
  topicName: string;
  topicEmoji: string;
}

export interface ModeDataQuestion extends QuestionBase {
  kind: 'mode_data';
  values: number[];
  mode: number;
  modeFrequency: number;
  topicName: string;
  topicEmoji: string;
}

export interface ProbSpinnerQuestion extends QuestionBase {
  kind: 'prob_spinner';
  sectors: SpinnerColorId[];
  targetColor: SpinnerColorMeta;
  targetCount: number;
  totalSectors: number;
  simpleNum: number;
  simpleDen: number;
}

export interface ProbBagQuestion extends QuestionBase {
  kind: 'prob_bag';
  mode: 'marbles' | 'dice';
  marbleCounts?: { color: SpinnerColorMeta; count: number }[];
  targetColor?: SpinnerColorMeta;
  diceConditionId?: DiceConditionId;
  diceConditionLabel?: string;
  favorable: number;
  total: number;
  simpleNum: number;
  simpleDen: number;
}

export type Grade6Question =
  | CubeVolQuestion
  | CuboidVolQuestion
  | SurfaceAreaQuestion
  | MissingDim3dQuestion
  | MeanDataQuestion
  | MedianDataQuestion
  | ModeDataQuestion
  | ProbSpinnerQuestion
  | ProbBagQuestion;

export interface Grade6AnswerRecord {
  question: Grade6Question;
  selectedValue: string;
  selectedLabel: string;
  isCorrect: boolean;
  pointsEarned: number;
}

export const SPINNER_COLORS: readonly SpinnerColorMeta[] = [
  { id: 'sky', name: 'Biru', code: 'B', fillHex: '#38bdf8' },
  { id: 'emerald', name: 'Hijau', code: 'H', fillHex: '#34d399' },
  { id: 'amber', name: 'Kuning', code: 'K', fillHex: '#fbbf24' },
  { id: 'rose', name: 'Merah', code: 'M', fillHex: '#fb7185' },
];

export const SPINNER_COLOR_MAP: Record<SpinnerColorId, SpinnerColorMeta> = {
  sky: SPINNER_COLORS[0],
  emerald: SPINNER_COLORS[1],
  amber: SPINNER_COLORS[2],
  rose: SPINNER_COLORS[3],
};

export const GRADE6_LEVELS: readonly Grade6LevelConfig[] = [
  {
    id: 'cube_cuboid_vol',
    title: 'Volume Kubus & Balok 3D',
    subtitle: 'Hitung isi kubus (s³) & balok (p × l × t) dalam cm³',
    badge: 'Pemula',
    example: 'V = 60 cm³',
    accentClass:
      'from-emerald-400/20 to-teal-400/20 border-emerald-400/50 text-emerald-700 dark:text-emerald-300',
  },
  {
    id: 'surface_area_3d',
    title: 'Luas Permukaan & Sisi 3D',
    subtitle: 'Hitung luas permukaan & cari rusuk/tinggi hilang balok',
    badge: 'Mahir',
    example: 'LP = 96 cm²',
    accentClass:
      'from-sky-400/20 to-blue-400/20 border-sky-400/50 text-sky-700 dark:text-sky-300',
  },
  {
    id: 'mean_average',
    title: 'Rata-Rata (Mean)',
    subtitle: 'Membaca diagram batang & menghitung rata-rata data',
    badge: 'Pemula',
    example: 'Mean = 8',
    accentClass:
      'from-amber-400/20 to-orange-400/20 border-amber-400/50 text-amber-700 dark:text-amber-300',
  },
  {
    id: 'median_mode',
    title: 'Median & Modus',
    subtitle: 'Menentukan nilai tengah & nilai paling sering muncul',
    badge: 'Pemula',
    example: 'Median = 7',
    accentClass:
      'from-rose-400/20 to-pink-400/20 border-rose-400/50 text-rose-700 dark:text-rose-300',
  },
  {
    id: 'probability_spin',
    title: 'Peluang & Roda Putar',
    subtitle: 'Hitung peluang roda putar, kantong kelereng & dadu',
    badge: 'Mahir',
    example: 'P = 3/8',
    accentClass:
      'from-violet-400/20 to-purple-400/20 border-violet-400/50 text-violet-700 dark:text-violet-300',
  },
  {
    id: 'mixed_grade6',
    title: 'Campuran Kelas 6',
    subtitle: 'Gabungan seru 3D, mean, median, modus & peluang',
    badge: 'Tantangan',
    example: '3D, Mean & P',
    accentClass:
      'from-indigo-400/20 to-cyan-400/20 border-indigo-400/50 text-indigo-700 dark:text-indigo-300',
  },
];

export function getLevelConfig(level: Grade6LevelId): Grade6LevelConfig {
  return GRADE6_LEVELS.find((item) => item.id === level) ?? GRADE6_LEVELS[0];
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return Math.max(1, x);
}

export function simplifyFraction(
  numerator: number,
  denominator: number
): { numerator: number; denominator: number } {
  const d = gcd(numerator, denominator);
  return {
    numerator: Math.round(numerator / d),
    denominator: Math.round(denominator / d),
  };
}

export function formatFraction(numerator: number, denominator: number): string {
  return `${Math.round(numerator)}/${Math.round(denominator)}`;
}

export function computeCubeVolume(side: number): number {
  return Math.round(side ** 3);
}

export function computeCuboidVolume(length: number, width: number, height: number): number {
  return Math.round(length * width * height);
}

export function computeCubeSurfaceArea(side: number): number {
  return Math.round(6 * side * side);
}

export function computeCuboidSurfaceArea(length: number, width: number, height: number): number {
  return Math.round(2 * (length * width + length * height + width * height));
}

export function computeMean(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const total = values.reduce((acc, v) => acc + v, 0);
  return total / values.length;
}

export function computeMedian(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

export function computeUniqueMode(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const counts = new Map<number, number>();
  for (const v of values) {
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  let bestVal = values[0];
  let bestCount = 0;
  counts.forEach((count, val) => {
    if (count > bestCount) {
      bestCount = count;
      bestVal = val;
    }
  });
  return bestVal;
}

export function formatCm(value: number): string {
  return `${Math.round(value)} cm`;
}

export function formatCm2(value: number): string {
  return `${Math.round(value)} cm²`;
}

export function formatCm3(value: number): string {
  return `${Math.round(value)} cm³`;
}

export function getDiceMatchingFaces(conditionId: DiceConditionId): number[] {
  switch (conditionId) {
    case 'even':
      return [2, 4, 6];
    case 'odd':
      return [1, 3, 5];
    case 'gt4':
      return [5, 6];
    case 'lt3':
      return [1, 2];
    case 'eq6':
      return [6];
    case 'lt6':
      return [1, 2, 3, 4, 5];
    case 'mul3':
      return [3, 6];
  }
}

function randomInt(min: number, max: number, rng: () => number): number {
  if (max <= min) return min;
  return Math.floor(rng() * (max - min + 1)) + min;
}

function pickRandom<T>(items: readonly T[], rng: () => number): T {
  return items[randomInt(0, items.length - 1, rng)];
}

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildIntChoices(
  answer: number,
  minValue: number,
  preferredCandidates: readonly number[],
  formatLabel: (val: number) => string,
  rng: () => number
): QuestionChoice[] {
  const picked = new Set<number>([answer]);

  for (const cand of shuffle(preferredCandidates, rng)) {
    if (picked.size >= 4) break;
    const rounded = Math.round(cand);
    if (Number.isInteger(rounded) && rounded >= minValue) {
      picked.add(rounded);
    }
  }

  let step = 1;
  while (picked.size < 4) {
    if (answer + step >= minValue) picked.add(answer + step);
    if (picked.size < 4 && answer - step >= minValue) picked.add(answer - step);
    step += 1;
  }

  return shuffle(
    Array.from(picked).map((val) => ({
      value: String(val),
      label: formatLabel(val),
    })),
    rng
  );
}

function isSameRational(n1: number, d1: number, n2: number, d2: number): boolean {
  return n1 * d2 === n2 * d1;
}

function buildProbabilityChoices(
  simpleNum: number,
  simpleDen: number,
  favorable: number,
  total: number,
  rng: () => number
): QuestionChoice[] {
  const answer = formatFraction(simpleNum, simpleDen);
  const picked = new Set<string>([answer]);

  const tryAdd = (rawN: number, rawD: number) => {
    if (picked.size >= 4) return;
    if (rawN < 1 || rawD < 2 || rawN >= rawD) return;
    const s = simplifyFraction(rawN, rawD);
    if (s.numerator >= s.denominator) return;
    const alreadyEq = Array.from(picked).some((existing) => {
      const [en, ed] = existing.split('/').map(Number);
      return isSameRational(s.numerator, s.denominator, en, ed);
    });
    if (!alreadyEq) picked.add(formatFraction(s.numerator, s.denominator));
  };

  // Jebakan klasik peluang: komplemen (1 - P) & rasio odds (k / (n - k))
  tryAdd(total - favorable, total);
  if (favorable < total - favorable) {
    tryAdd(favorable, total - favorable);
  }
  tryAdd(favorable + 1, total);
  tryAdd(favorable - 1, total);
  tryAdd(favorable, total + 2);
  tryAdd(simpleNum + 1, simpleDen + 1);

  const fallbacks: readonly [number, number][] = [
    [1, 2],
    [1, 3],
    [2, 3],
    [1, 4],
    [3, 4],
    [1, 5],
    [2, 5],
    [3, 5],
    [4, 5],
    [1, 6],
    [5, 6],
    [1, 8],
    [3, 8],
    [5, 8],
    [7, 8],
  ];

  for (const [n, d] of shuffle(fallbacks, rng)) {
    tryAdd(n, d);
  }

  return shuffle(
    Array.from(picked).map((val) => ({ value: val, label: val })),
    rng
  );
}

const CUBE_CONTEXTS = [
  { name: 'Kotak Kado', emoji: '🎁' },
  { name: 'Kubus Rubik', emoji: '🧊' },
  { name: 'Wadah Infak', emoji: '📦' },
  { name: 'Bak Kecil', emoji: '💧' },
] as const;

const CUBOID_CONTEXTS = [
  { name: 'Akuarium Kelas', emoji: '🐠' },
  { name: 'Kotak Buku', emoji: '📚' },
  { name: 'Lemari Mini', emoji: '🗄️' },
  { name: 'Kotak Bekal', emoji: '🍱' },
] as const;

function buildCubeVolQuestion(sequenceIndex: number, rng: () => number): CubeVolQuestion {
  const side = randomInt(2, 8, rng);
  const volume = computeCubeVolume(side);
  const ctx = pickRandom(CUBE_CONTEXTS, rng);
  const answerLabel = formatCm3(volume);

  const preferred = [
    computeCubeSurfaceArea(side), // Jebakan tertukar luas permukaan
    side * 3, // Jebakan s × 3
    side * side, // Jebakan luas satu sisi
    computeCubeVolume(side + 1),
    Math.max(1, computeCubeVolume(side - 1)),
    volume + 4,
  ];

  const choices = buildIntChoices(volume, 4, preferred, formatCm3, rng);

  return {
    id: `${sequenceIndex}-cubevol-${side}-${Math.floor(rng() * 100000)}`,
    key: `cube_vol:${side}`,
    kind: 'cube_vol',
    side,
    volume,
    contextName: ctx.name,
    contextEmoji: ctx.emoji,
    prompt: `Sebuah ${ctx.name} berbentuk kubus dengan panjang rusuk ${formatCm(side)}. Berapa volumenya?`,
    shortSummary: `${ctx.emoji} Volume kubus s = ${formatCm(side)}`,
    helperFormula: `V = s × s × s = ${side} × ${side} × ${side}`,
    explanation: `Volume kubus = ${side} × ${side} × ${side} = ${answerLabel}.`,
    answerValue: String(volume),
    answerLabel,
    choices,
  };
}

function buildCuboidVolQuestion(sequenceIndex: number, rng: () => number): CuboidVolQuestion {
  const length = randomInt(3, 9, rng);
  const width = randomInt(2, 6, rng);
  let height = randomInt(2, 6, rng);
  if (length === width && width === height) {
    height = height >= 5 ? height - 1 : height + 1;
  }
  const volume = computeCuboidVolume(length, width, height);
  const ctx = pickRandom(CUBOID_CONTEXTS, rng);
  const answerLabel = formatCm3(volume);

  const preferred = [
    length * width, // Lupa mengali tinggi
    length + width + height, // Menjumlah semua sisi
    computeCuboidSurfaceArea(length, width, height), // Tertukar luas permukaan
    (length + 1) * width * height,
    length * width * (height + 1),
    Math.max(4, length * width * (height - 1)),
  ];

  const choices = buildIntChoices(volume, 4, preferred, formatCm3, rng);

  return {
    id: `${sequenceIndex}-cuboidvol-${length}x${width}x${height}-${Math.floor(rng() * 100000)}`,
    key: `cuboid_vol:${length}x${width}x${height}`,
    kind: 'cuboid_vol',
    length,
    width,
    height,
    volume,
    contextName: ctx.name,
    contextEmoji: ctx.emoji,
    prompt: `Hitung volume ${ctx.name} berbentuk balok (${length} cm × ${width} cm × ${height} cm)!`,
    shortSummary: `${ctx.emoji} Volume balok ${length}×${width}×${height} cm`,
    helperFormula: `V = p × l × t = ${length} × ${width} × ${height}`,
    explanation: `Volume balok = ${length} × ${width} × ${height} = ${answerLabel}.`,
    answerValue: String(volume),
    answerLabel,
    choices,
  };
}

function buildSurfaceAreaQuestion(
  sequenceIndex: number,
  rng: () => number
): SurfaceAreaQuestion {
  const isCube = rng() < 0.45;
  if (isCube) {
    const side = randomInt(2, 8, rng);
    const surfaceArea = computeCubeSurfaceArea(side);
    const ctx = pickRandom(CUBE_CONTEXTS, rng);
    const answerLabel = formatCm2(surfaceArea);

    const preferred = [
      computeCubeVolume(side), // Tertukar volume
      4 * side * side, // Hanya 4 sisi tegak
      side * side, // Satu sisi saja
      computeCubeSurfaceArea(side + 1),
      surfaceArea + 6,
    ];

    const choices = buildIntChoices(surfaceArea, 6, preferred, formatCm2, rng);

    return {
      id: `${sequenceIndex}-sacube-${side}-${Math.floor(rng() * 100000)}`,
      key: `sa_cube:${side}`,
      kind: 'surface_area',
      isCube: true,
      length: side,
      width: side,
      height: side,
      surfaceArea,
      contextName: ctx.name,
      contextEmoji: ctx.emoji,
      prompt: `Berapa luas permukaan ${ctx.name} berbentuk kubus dengan rusuk ${formatCm(side)}?`,
      shortSummary: `${ctx.emoji} Luas permukaan kubus s = ${formatCm(side)}`,
      helperFormula: `LP = 6 × s² = 6 × (${side} × ${side})`,
      explanation: `Kubus punya 6 sisi sama besar: 6 × (${side} × ${side}) = 6 × ${side * side} = ${answerLabel}.`,
      answerValue: String(surfaceArea),
      answerLabel,
      choices,
    };
  }

  const length = randomInt(3, 6, rng);
  const width = randomInt(2, 5, rng);
  let height = randomInt(2, 4, rng);
  if (length === width && width === height) {
    height = height >= 4 ? height - 1 : height + 1;
  }
  const halfArea = length * width + length * height + width * height;
  const surfaceArea = 2 * halfArea;
  const ctx = pickRandom(CUBOID_CONTEXTS, rng);
  const answerLabel = formatCm2(surfaceArea);

  const preferred = [
    computeCuboidVolume(length, width, height), // Tertukar volume
    halfArea, // Jebakan lupa dikali 2
    surfaceArea + 4,
    surfaceArea - 4,
    surfaceArea + 8,
    surfaceArea + 6,
  ];

  const choices = buildIntChoices(surfaceArea, 10, preferred, formatCm2, rng);

  return {
    id: `${sequenceIndex}-sacuboid-${length}x${width}x${height}-${Math.floor(rng() * 100000)}`,
    key: `sa_cuboid:${length}x${width}x${height}`,
    kind: 'surface_area',
    isCube: false,
    length,
    width,
    height,
    surfaceArea,
    contextName: ctx.name,
    contextEmoji: ctx.emoji,
    prompt: `Hitung luas permukaan balok ${ctx.name} berukuran ${length} × ${width} × ${height} cm!`,
    shortSummary: `${ctx.emoji} LP balok ${length}×${width}×${height} cm`,
    helperFormula: `LP = 2 × (${length}×${width} + ${length}×${height} + ${width}×${height})`,
    explanation: `LP = 2 × (${length * width} + ${length * height} + ${width * height}) = 2 × ${halfArea} = ${answerLabel}.`,
    answerValue: String(surfaceArea),
    answerLabel,
    choices,
  };
}

function buildMissingDim3dQuestion(
  sequenceIndex: number,
  rng: () => number
): MissingDim3dQuestion {
  const length = randomInt(3, 9, rng);
  const width = randomInt(2, 6, rng);
  const height = randomInt(2, 7, rng);
  const volume = computeCuboidVolume(length, width, height);
  const roll = rng();
  const missingAxis: 'length' | 'width' | 'height' =
    roll < 0.5 ? 'height' : roll < 0.75 ? 'width' : 'length';

  const missingVal =
    missingAxis === 'length' ? length : missingAxis === 'width' ? width : height;
  const axisLabel =
    missingAxis === 'length' ? 'panjang' : missingAxis === 'width' ? 'lebar' : 'tinggi';
  const knownA = missingAxis === 'length' ? width : length;
  const knownB = missingAxis === 'height' ? width : height;
  const knownProduct = knownA * knownB;

  const ctx = pickRandom(CUBOID_CONTEXTS, rng);
  const answerLabel = formatCm(missingVal);

  const preferred = [
    Math.max(1, Math.round(volume / knownA)), // Lupa membagi sisi kedua
    missingVal + 1,
    missingVal - 1,
    missingVal + 2,
    missingVal - 2,
    missingVal + 3,
  ];

  const choices = buildIntChoices(missingVal, 1, preferred, formatCm, rng);

  return {
    id: `${sequenceIndex}-miss3d-${length}x${width}x${height}-${missingAxis}-${Math.floor(rng() * 100000)}`,
    key: `miss3d:${length}x${width}x${height}:${missingAxis}`,
    kind: 'missing_dim_3d',
    length,
    width,
    height,
    volume,
    missingAxis,
    contextName: ctx.name,
    contextEmoji: ctx.emoji,
    prompt: `Volume ${ctx.name} adalah ${formatCm3(volume)} dengan ukuran lain ${knownA} cm dan ${knownB} cm. Berapa ${axisLabel}nya?`,
    shortSummary: `${ctx.emoji} Cari ${axisLabel} balok (V=${volume} cm³)`,
    helperFormula: `${axisLabel[0]} = V ÷ (${knownA} × ${knownB}) = ${volume} ÷ ${knownProduct}`,
    explanation: `Hasil kali dua sisi diketahui = ${knownA} × ${knownB} = ${knownProduct}. Maka ${axisLabel} = ${volume} ÷ ${knownProduct} = ${answerLabel}.`,
    answerValue: String(missingVal),
    answerLabel,
    choices,
  };
}

const MEAN_TOPICS = [
  {
    name: 'Halaman Tilawah',
    emoji: '📖',
    unit: 'hlm',
    labels: ['Sen', 'Sel', 'Rab', 'Kam', 'Jum'],
  },
  {
    name: 'Buku Dibaca',
    emoji: '📚',
    unit: 'buku',
    labels: ['Tim A', 'Tim B', 'Tim C', 'Tim D', 'Tim E'],
  },
  {
    name: 'Skor Kuis Harian',
    emoji: '📝',
    unit: 'poin',
    labels: ['Uji 1', 'Uji 2', 'Uji 3', 'Uji 4', 'Uji 5'],
  },
] as const;

function buildMeanDataQuestion(sequenceIndex: number, rng: () => number): MeanDataQuestion {
  const count = rng() < 0.5 ? 4 : 5;
  const mean = randomInt(5, 11, rng);
  const baseOffsets =
    count === 4
      ? pickRandom(
          [
            [-2, -1, 1, 2],
            [-3, -1, 2, 2],
            [-2, 0, 0, 2],
            [-1, -1, 0, 2],
            [-3, 0, 1, 2],
          ] as const,
          rng
        )
      : pickRandom(
          [
            [-2, -1, 0, 1, 2],
            [-3, -1, 0, 2, 2],
            [-2, -2, 1, 1, 2],
            [-1, -1, 0, 0, 2],
            [-2, -1, 0, 0, 3],
          ] as const,
          rng
        );

  const values = shuffle(
    baseOffsets.map((off) => mean + off),
    rng
  );
  const sum = values.reduce((acc, v) => acc + v, 0);
  const topic = pickRandom(MEAN_TOPICS, rng);
  const labels = topic.labels.slice(0, count);

  const preferred = [
    sum, // Jebakan menjawab jumlah total
    Math.max(...values),
    Math.min(...values),
    mean + 1,
    mean - 1,
    mean + 2,
    mean - 2,
  ];

  const choices = buildIntChoices(mean, 1, preferred, (v) => String(v), rng);

  return {
    id: `${sequenceIndex}-mean-${count}-${mean}-${values.join(',')}-${Math.floor(rng() * 100000)}`,
    key: `mean:${values.join(',')}`,
    kind: 'mean_data',
    labels,
    values,
    sum,
    mean,
    topicName: topic.name,
    topicEmoji: topic.emoji,
    unitLabel: topic.unit,
    prompt: `Berapa rata-rata (mean) dari data ${topic.name} pada diagram batang ini?`,
    shortSummary: `${topic.emoji} Mean (${values.join(', ')})`,
    helperFormula: `Mean = Total ÷ Banyak data = ${sum} ÷ ${count}`,
    explanation: `Jumlah data = ${values.join(' + ')} = ${sum}. Rata-rata (mean) = ${sum} ÷ ${count} = ${mean}.`,
    answerValue: String(mean),
    answerLabel: String(mean),
    choices,
  };
}

const STATS_TOPICS = [
  { name: 'Nilai Latihan', emoji: '🎯' },
  { name: 'Jumlah Poin Kelompok', emoji: '🏆' },
  { name: 'Setoran Ayat', emoji: '📖' },
] as const;

function buildMedianDataQuestion(sequenceIndex: number, rng: () => number): MedianDataQuestion {
  const count = rng() < 0.55 ? 5 : 7;
  const rawValues: number[] = [];
  for (let i = 0; i < count; i += 1) {
    rawValues.push(randomInt(3, 15, rng));
  }

  const sortedValues = [...rawValues].sort((a, b) => a - b);
  const median = sortedValues[Math.floor(count / 2)];
  const midIdx = Math.floor(count / 2);

  // Acak agar tidak langsung terurut & sebisa mungkin elemen tengah belum sama dengan median
  let values = shuffle(rawValues, rng);
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const isSorted = values.every((v, i) => i === 0 || v >= values[i - 1]);
    if (!isSorted && values[midIdx] !== median) break;
    values = shuffle(rawValues, rng);
  }

  const topic = pickRandom(STATS_TOPICS, rng);
  const preferred = [
    values[midIdx], // Jebakan klasik: belum diurutkan!
    median + 1,
    median - 1,
    median + 2,
    median - 2,
    Math.max(...values),
    Math.min(...values),
  ];

  const choices = buildIntChoices(median, 1, preferred, (v) => String(v), rng);

  return {
    id: `${sequenceIndex}-median-${count}-${median}-${Math.floor(rng() * 100000)}`,
    key: `median:${values.join(',')}`,
    kind: 'median_data',
    values,
    sortedValues,
    median,
    topicName: topic.name,
    topicEmoji: topic.emoji,
    prompt: `Tentukan nilai tengah (MEDIAN) dari data ${topic.name} berikut!`,
    shortSummary: `${topic.emoji} Median (${values.join(', ')})`,
    helperFormula: `Urutkan dari terkecil ke terbesar, ambil posisi ke-${midIdx + 1}`,
    explanation: `Setelah diurutkan: ${sortedValues.join(', ')}. Nilai yang tepat di tengah (posisi ke-${midIdx + 1}) adalah ${median}.`,
    answerValue: String(median),
    answerLabel: String(median),
    choices,
  };
}

function buildModeDataQuestion(sequenceIndex: number, rng: () => number): ModeDataQuestion {
  const count = pickRandom([6, 7, 8] as const, rng);
  const mode = randomInt(4, 12, rng);
  const modeFrequency = count === 8 ? (rng() < 0.5 ? 4 : 3) : 3;

  const poolValues = shuffle(
    [4, 5, 6, 7, 8, 9, 10, 11, 12].filter((v) => v !== mode),
    rng
  );

  const slotsLeft = count - modeFrequency;
  const values: number[] = Array.from({ length: modeFrequency }, () => mode);
  const otherCounts = new Map<number, number>();
  let idx = 0;

  while (values.length < count) {
    const candidate = poolValues[idx % poolValues.length];
    const currCount = otherCounts.get(candidate) ?? 0;
    // Pastikan tiap angka lain muncul strictly < modeFrequency agar modus dijamin unik!
    if (currCount < modeFrequency - 1) {
      values.push(candidate);
      otherCounts.set(candidate, currCount + 1);
    }
    idx += 1;
    if (idx > slotsLeft * 4 + 10) {
      values.push(poolValues[values.length % poolValues.length]);
    }
  }

  const shuffled = shuffle(values, rng);
  const topic = pickRandom(STATS_TOPICS, rng);

  const preferred = [
    Math.max(...shuffled), // Jebakan nilai terbesar bukan terbanyak
    modeFrequency, // Jebakan menjawab frekuensi bukan nilainya
    ...Array.from(otherCounts.keys()),
    mode + 1,
    mode - 1,
  ];

  const choices = buildIntChoices(mode, 1, preferred, (v) => String(v), rng);

  return {
    id: `${sequenceIndex}-mode-${mode}-${modeFrequency}-${Math.floor(rng() * 100000)}`,
    key: `mode:${mode}:${shuffled.join(',')}`,
    kind: 'mode_data',
    values: shuffled,
    mode,
    modeFrequency,
    topicName: topic.name,
    topicEmoji: topic.emoji,
    prompt: `Manakah nilai yang paling sering muncul (MODUS) dari data ${topic.name} berikut?`,
    shortSummary: `${topic.emoji} Modus (${shuffled.join(', ')})`,
    helperFormula: `Hitung berapa kali tiap angka muncul, pilih yang terbanyak`,
    explanation: `Nilai ${mode} muncul paling sering yaitu sebanyak ${modeFrequency} kali. Jadi modusnya adalah ${mode}.`,
    answerValue: String(mode),
    answerLabel: String(mode),
    choices,
  };
}

function buildProbSpinnerQuestion(
  sequenceIndex: number,
  rng: () => number
): ProbSpinnerQuestion {
  const totalSectors = pickRandom([4, 6, 8] as const, rng);
  const colorCount = totalSectors === 4 ? 3 : pickRandom([3, 4] as const, rng);
  const chosenColors = shuffle(SPINNER_COLORS, rng).slice(0, colorCount);

  // Beri minimal 1 juring tiap warna
  const rawSectors: SpinnerColorId[] = chosenColors.map((c) => c.id);
  while (rawSectors.length < totalSectors) {
    rawSectors.push(pickRandom(chosenColors, rng).id);
  }

  const sectors = shuffle(rawSectors, rng);
  const targetColor = pickRandom(chosenColors, rng);
  const targetCount = sectors.filter((id) => id === targetColor.id).length;
  const simple = simplifyFraction(targetCount, totalSectors);
  const answer = formatFraction(simple.numerator, simple.denominator);

  const choices = buildProbabilityChoices(
    simple.numerator,
    simple.denominator,
    targetCount,
    totalSectors,
    rng
  );

  return {
    id: `${sequenceIndex}-spin-${totalSectors}-${targetColor.id}-${targetCount}-${Math.floor(rng() * 100000)}`,
    key: `prob_spin:${totalSectors}:${targetColor.id}:${targetCount}`,
    kind: 'prob_spinner',
    sectors,
    targetColor,
    targetCount,
    totalSectors,
    simpleNum: simple.numerator,
    simpleDen: simple.denominator,
    prompt: `Berapa peluang jarum berhenti di warna ${targetColor.name} (${targetColor.code}) dalam bentuk paling sederhana?`,
    shortSummary: `🎡 Peluang ${targetColor.name} (${targetCount}/${totalSectors})`,
    helperFormula: `P = Bagian ${targetColor.name} ÷ Total juring (${totalSectors})`,
    explanation: `Ada ${targetCount} juring ${targetColor.name} dari ${totalSectors} juring sama besar. Peluang = ${targetCount}/${totalSectors}${formatFraction(targetCount, totalSectors) !== answer ? ` = ${answer}` : ''}.`,
    answerValue: answer,
    answerLabel: answer,
    choices,
  };
}

const DICE_CONDITIONS: readonly {
  id: DiceConditionId;
  label: string;
  favorable: number;
}[] = [
  { id: 'even', label: 'bilangan genap', favorable: 3 },
  { id: 'odd', label: 'bilangan ganjil', favorable: 3 },
  { id: 'gt4', label: 'angka lebih dari 4', favorable: 2 },
  { id: 'lt3', label: 'angka kurang dari 3', favorable: 2 },
  { id: 'eq6', label: 'angka 6', favorable: 1 },
  { id: 'lt6', label: 'angka kurang dari 6', favorable: 5 },
  { id: 'mul3', label: 'kelipatan 3', favorable: 2 },
];

function buildProbBagQuestion(sequenceIndex: number, rng: () => number): ProbBagQuestion {
  const isMarble = rng() < 0.6;
  if (isMarble) {
    const total = pickRandom([6, 8, 10, 12] as const, rng);
    const chosenColors = shuffle(SPINNER_COLORS, rng).slice(0, 3);
    const counts = [1, 1, 1];
    let remaining = total - 3;
    while (remaining > 0) {
      counts[randomInt(0, 2, rng)] += 1;
      remaining -= 1;
    }

    const marbleCounts = chosenColors.map((color, idx) => ({ color, count: counts[idx] }));
    const targetEntry = pickRandom(marbleCounts, rng);
    const simple = simplifyFraction(targetEntry.count, total);
    const answer = formatFraction(simple.numerator, simple.denominator);
    const choices = buildProbabilityChoices(
      simple.numerator,
      simple.denominator,
      targetEntry.count,
      total,
      rng
    );

    return {
      id: `${sequenceIndex}-bag-${total}-${targetEntry.color.id}-${targetEntry.count}-${Math.floor(rng() * 100000)}`,
      key: `prob_bag:${total}:${targetEntry.color.id}:${targetEntry.count}`,
      kind: 'prob_bag',
      mode: 'marbles',
      marbleCounts,
      targetColor: targetEntry.color,
      favorable: targetEntry.count,
      total,
      simpleNum: simple.numerator,
      simpleDen: simple.denominator,
      prompt: `Dari kantong berisi ${total} kelereng, berapa peluang terambil kelereng ${targetEntry.color.name}?`,
      shortSummary: `🎒 Peluang kelereng ${targetEntry.color.name} (${targetEntry.count}/${total})`,
      helperFormula: `P = Kelereng ${targetEntry.color.name} ÷ Total kelereng (${total})`,
      explanation: `Kelereng ${targetEntry.color.name} ada ${targetEntry.count} dari ${total}. Peluang = ${targetEntry.count}/${total}${formatFraction(targetEntry.count, total) !== answer ? ` = ${answer}` : ''}.`,
      answerValue: answer,
      answerLabel: answer,
      choices,
    };
  }

  const cond = pickRandom(DICE_CONDITIONS, rng);
  const simple = simplifyFraction(cond.favorable, 6);
  const answer = formatFraction(simple.numerator, simple.denominator);
  const choices = buildProbabilityChoices(simple.numerator, simple.denominator, cond.favorable, 6, rng);
  const faces = getDiceMatchingFaces(cond.id);

  return {
    id: `${sequenceIndex}-dice-${cond.id}-${Math.floor(rng() * 100000)}`,
    key: `prob_dice:${cond.id}`,
    kind: 'prob_bag',
    mode: 'dice',
    diceConditionId: cond.id,
    diceConditionLabel: cond.label,
    favorable: cond.favorable,
    total: 6,
    simpleNum: simple.numerator,
    simpleDen: simple.denominator,
    prompt: `Sebuah dadu 6 sisi dilempar sekali. Berapa peluang muncul ${cond.label}?`,
    shortSummary: `🎲 Peluang dadu ${cond.label}`,
    helperFormula: `P = Banyak sisi cocok ÷ 6`,
    explanation: `Sisi yang cocok: {${faces.join(', ')}} (${cond.favorable} sisi dari 6). Peluang = ${cond.favorable}/6${formatFraction(cond.favorable, 6) !== answer ? ` = ${answer}` : ''}.`,
    answerValue: answer,
    answerLabel: answer,
    choices,
  };
}

function generateForConcreteLevel(
  level: Exclude<Grade6LevelId, 'mixed_grade6'>,
  sequenceIndex: number,
  rng: () => number
): Grade6Question {
  switch (level) {
    case 'cube_cuboid_vol':
      return rng() < 0.35
        ? buildCubeVolQuestion(sequenceIndex, rng)
        : buildCuboidVolQuestion(sequenceIndex, rng);
    case 'surface_area_3d':
      return rng() < 0.5
        ? buildSurfaceAreaQuestion(sequenceIndex, rng)
        : buildMissingDim3dQuestion(sequenceIndex, rng);
    case 'mean_average':
      return buildMeanDataQuestion(sequenceIndex, rng);
    case 'median_mode':
      return rng() < 0.5
        ? buildMedianDataQuestion(sequenceIndex, rng)
        : buildModeDataQuestion(sequenceIndex, rng);
    case 'probability_spin':
      return rng() < 0.6
        ? buildProbSpinnerQuestion(sequenceIndex, rng)
        : buildProbBagQuestion(sequenceIndex, rng);
  }
}

const MIXED_POOL: readonly Exclude<Grade6LevelId, 'mixed_grade6'>[] = [
  'cube_cuboid_vol',
  'surface_area_3d',
  'mean_average',
  'median_mode',
  'probability_spin',
];

export function generateQuestion(
  level: Grade6LevelId,
  previousKey?: string,
  sequenceIndex = 0,
  rng: () => number = Math.random
): Grade6Question {
  const resolveLevel = (): Exclude<Grade6LevelId, 'mixed_grade6'> =>
    level === 'mixed_grade6' ? pickRandom(MIXED_POOL, rng) : level;

  let question = generateForConcreteLevel(resolveLevel(), sequenceIndex, rng);

  for (let attempt = 0; attempt < 16 && previousKey && question.key === previousKey; attempt += 1) {
    question = generateForConcreteLevel(resolveLevel(), sequenceIndex, rng);
  }

  return question;
}

export function generateQuestionDeck(
  level: Grade6LevelId,
  count: number,
  startPreviousKey?: string,
  startIndex = 1,
  rng: () => number = Math.random
): Grade6Question[] {
  const safeCount = Math.max(0, Math.floor(count));
  const deck: Grade6Question[] = [];
  let prevKey = startPreviousKey;

  for (let i = 0; i < safeCount; i += 1) {
    const question = generateQuestion(level, prevKey, startIndex + i, rng);
    deck.push(question);
    prevKey = question.key;
  }

  return deck;
}
