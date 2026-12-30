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

export type Grade4LevelId =
  | 'perimeter_rect'
  | 'area_grid'
  | 'angle_type'
  | 'angle_measure'
  | 'missing_side_composite'
  | 'mixed_grade4';

export type MeasureUnit = 'm' | 'cm';
export type AngleCategory = 'lancip' | 'siku' | 'tumpul' | 'lurus';
export type BlueprintTheme = 'garden' | 'mosque' | 'classroom' | 'library' | 'field';

export interface BlueprintContext {
  id: string;
  name: string;
  emoji: string;
  unit: MeasureUnit;
  theme: BlueprintTheme;
}

export interface QuestionChoice {
  value: string;
  label: string;
}

export interface Grade4LevelConfig {
  id: Grade4LevelId;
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

export interface PerimeterRectQuestion extends QuestionBase {
  kind: 'perimeter_rect';
  width: number;
  height: number;
  isSquare: boolean;
  unit: MeasureUnit;
  context: BlueprintContext;
}

export interface AreaGridQuestion extends QuestionBase {
  kind: 'area_grid';
  width: number;
  height: number;
  isSquare: boolean;
  unit: MeasureUnit;
  context: BlueprintContext;
}

export interface AngleTypeQuestion extends QuestionBase {
  kind: 'angle_type';
  degrees: number;
  category: AngleCategory;
  baseRotation: number;
}

export interface AngleMeasureQuestion extends QuestionBase {
  kind: 'angle_measure';
  degrees: number;
  category: AngleCategory;
}

export interface MissingSideQuestion extends QuestionBase {
  kind: 'missing_side';
  width: number;
  height: number;
  unit: MeasureUnit;
  knownMetric: 'area' | 'perimeter';
  knownValue: number;
  missingAxis: 'width' | 'height';
  context: BlueprintContext;
}

export interface CompositeLQuestion extends QuestionBase {
  kind: 'composite_l';
  outerWidth: number;
  outerHeight: number;
  topWidth: number;
  bottomHeight: number;
  unit: MeasureUnit;
  context: BlueprintContext;
}

export type Grade4Question =
  | PerimeterRectQuestion
  | AreaGridQuestion
  | AngleTypeQuestion
  | AngleMeasureQuestion
  | MissingSideQuestion
  | CompositeLQuestion;

export interface Grade4AnswerRecord {
  question: Grade4Question;
  selectedValue: string;
  selectedLabel: string;
  isCorrect: boolean;
  pointsEarned: number;
}

export const BLUEPRINT_CONTEXTS: readonly BlueprintContext[] = [
  { id: 'taman', name: 'Taman Sekolah', emoji: '🌿', unit: 'm', theme: 'garden' },
  { id: 'mushola', name: 'Karpet Mushola', emoji: '🕌', unit: 'm', theme: 'mosque' },
  { id: 'kelas', name: 'Lantai Kelas', emoji: '🏫', unit: 'm', theme: 'classroom' },
  { id: 'perpus', name: 'Meja Perpustakaan', emoji: '📚', unit: 'cm', theme: 'library' },
  { id: 'lapangan', name: 'Lapangan Bermain', emoji: '⚽', unit: 'm', theme: 'field' },
  { id: 'papan', name: 'Papan Karya', emoji: '🖼️', unit: 'cm', theme: 'classroom' },
];

export const ANGLE_CATEGORIES: readonly AngleCategory[] = ['lancip', 'siku', 'tumpul', 'lurus'];

const ACUTE_DEGREES = [25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75] as const;
const OBTUSE_DEGREES = [105, 110, 115, 120, 125, 130, 135, 140, 150, 160] as const;
const PROTRACTOR_DEGREES = [
  20, 30, 40, 45, 50, 60, 70, 80, 90, 100, 110, 120, 130, 135, 140, 150, 160,
] as const;

export const GRADE4_LEVELS: readonly Grade4LevelConfig[] = [
  {
    id: 'perimeter_rect',
    title: 'Keliling Bangun Datar',
    subtitle: 'Hitung keliling pagar persegi & persegi panjang',
    badge: 'Pemula',
    example: 'K = 24 m',
    accentClass:
      'from-emerald-400/20 to-teal-400/20 border-emerald-400/50 text-emerald-700 dark:text-emerald-300',
  },
  {
    id: 'area_grid',
    title: 'Luas Petak & Bangun',
    subtitle: 'Hitung luas ubin satuan persegi & persegi panjang',
    badge: 'Pemula',
    example: 'L = 24 m²',
    accentClass:
      'from-sky-400/20 to-blue-400/20 border-sky-400/50 text-sky-700 dark:text-sky-300',
  },
  {
    id: 'angle_type',
    title: 'Jenis-Jenis Sudut',
    subtitle: 'Kenali sudut lancip, siku-siku, tumpul & lurus',
    badge: 'Pemula',
    example: 'Siku-siku',
    accentClass:
      'from-amber-400/20 to-orange-400/20 border-amber-400/50 text-amber-700 dark:text-amber-300',
  },
  {
    id: 'angle_measure',
    title: 'Ukur Sudut Busur',
    subtitle: 'Baca besar derajat pada busur derajat 180°',
    badge: 'Mahir',
    example: '120°',
    accentClass:
      'from-rose-400/20 to-pink-400/20 border-rose-400/50 text-rose-700 dark:text-rose-300',
  },
  {
    id: 'missing_side_composite',
    title: 'Sisi Hilang & Bangun L',
    subtitle: 'Cari sisi yang belum diketahui & luas bangun gabungan',
    badge: 'Mahir',
    example: 'Lebar = ?',
    accentClass:
      'from-violet-400/20 to-purple-400/20 border-violet-400/50 text-violet-700 dark:text-violet-300',
  },
  {
    id: 'mixed_grade4',
    title: 'Campuran Kelas 4',
    subtitle: 'Gabungan seru keliling, luas, sisi hilang & sudut',
    badge: 'Tantangan',
    example: 'L, K & ∠',
    accentClass:
      'from-indigo-400/20 to-cyan-400/20 border-indigo-400/50 text-indigo-700 dark:text-indigo-300',
  },
];

export function getLevelConfig(level: Grade4LevelId): Grade4LevelConfig {
  return GRADE4_LEVELS.find((item) => item.id === level) ?? GRADE4_LEVELS[0];
}

export function classifyAngle(degrees: number): AngleCategory {
  if (degrees < 90) return 'lancip';
  if (degrees === 90) return 'siku';
  if (degrees < 180) return 'tumpul';
  return 'lurus';
}

export function getAngleCategoryLabel(category: AngleCategory): string {
  switch (category) {
    case 'lancip':
      return 'Sudut Lancip';
    case 'siku':
      return 'Sudut Siku-siku';
    case 'tumpul':
      return 'Sudut Tumpul';
    case 'lurus':
      return 'Sudut Lurus';
  }
}

export function formatMeasure(value: number, unit: MeasureUnit, isArea = false): string {
  const safeValue = Math.round(value);
  return isArea ? `${safeValue} ${unit}²` : `${safeValue} ${unit}`;
}

export function formatDegree(degrees: number): string {
  return `${Math.round(degrees)}°`;
}

/** Konversi sudut matematika standar (0° ke kanan, 90° ke atas) ke koordinat SVG. */
export function polarToCartesian(
  cx: number,
  cy: number,
  radius: number,
  angleDeg: number
): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy - radius * Math.sin(rad),
  };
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

  for (const candidate of shuffle(preferredCandidates, rng)) {
    if (picked.size >= 4) break;
    const rounded = Math.round(candidate);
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

function buildPerimeterRectQuestion(
  sequenceIndex: number,
  rng: () => number
): PerimeterRectQuestion {
  const isSquare = rng() < 0.35;
  const width = isSquare ? randomInt(3, 12, rng) : randomInt(3, 12, rng);
  let height = isSquare ? width : randomInt(2, 9, rng);
  if (!isSquare && height === width) {
    height = width >= 9 ? width - 2 : width + 1;
  }

  const context = pickRandom(BLUEPRINT_CONTEXTS, rng);
  const answer = 2 * (width + height);
  const answerLabel = formatMeasure(answer, context.unit, false);

  const preferred = [
    width + height, // Jebakan lupa dikali 2
    width * height, // Jebakan tertukar luas
    2 * width + height,
    width + 2 * height,
    answer + 2,
    answer - 2,
    answer + 4,
    answer - 4,
  ];

  const choices = buildIntChoices(
    answer,
    4,
    preferred,
    (val) => formatMeasure(val, context.unit, false),
    rng
  );

  const shapeName = isSquare ? 'persegi' : 'persegi panjang';
  const prompt = isSquare
    ? `Sebuah ${context.name} berbentuk persegi bersisi ${formatMeasure(width, context.unit)}. Berapa kelilingnya?`
    : `Sebuah ${context.name} berukuran ${formatMeasure(width, context.unit)} × ${formatMeasure(height, context.unit)}. Berapa kelilingnya?`;

  const helperFormula = isSquare
    ? `K = 4 × ${width} = ?`
    : `K = 2 × (${width} + ${height}) = ?`;

  const explanation = isSquare
    ? `Keliling persegi = 4 × sisi = 4 × ${width} = ${answerLabel}.`
    : `Keliling persegi panjang = 2 × (${width} + ${height}) = 2 × ${width + height} = ${answerLabel}.`;

  return {
    id: `${sequenceIndex}-perim-${width}x${height}-${context.id}-${Math.floor(rng() * 100000)}`,
    key: `perim:${isSquare ? 'sq' : 'rect'}:${width}x${height}:${context.unit}`,
    kind: 'perimeter_rect',
    width,
    height,
    isSquare,
    unit: context.unit,
    context,
    prompt,
    shortSummary: `${context.emoji} Keliling ${shapeName} ${width}${isSquare ? '' : `×${height}`} ${context.unit}`,
    helperFormula,
    explanation,
    answerValue: String(answer),
    answerLabel,
    choices,
  };
}

function buildAreaGridQuestion(sequenceIndex: number, rng: () => number): AreaGridQuestion {
  const isSquare = rng() < 0.35;
  const width = isSquare ? randomInt(2, 9, rng) : randomInt(3, 9, rng);
  let height = isSquare ? width : randomInt(2, 7, rng);
  if (!isSquare && height === width) {
    height = width >= 7 ? width - 2 : width + 1;
  }

  const context = pickRandom(BLUEPRINT_CONTEXTS, rng);
  const answer = width * height;
  const answerLabel = formatMeasure(answer, context.unit, true);

  const preferred = [
    2 * (width + height), // Jebakan tertukar keliling
    width + height, // Jebakan menjumlah sisi
    (width + 1) * height,
    Math.max(1, (width - 1) * height),
    width * (height + 1),
    Math.max(1, width * (height - 1)),
    answer + 2,
    answer - 2,
  ];

  const choices = buildIntChoices(
    answer,
    1,
    preferred,
    (val) => formatMeasure(val, context.unit, true),
    rng
  );

  const shapeName = isSquare ? 'persegi' : 'persegi panjang';
  const prompt = isSquare
    ? `Hitung luas ${context.name} berbentuk persegi dengan panjang sisi ${formatMeasure(width, context.unit)}!`
    : `Hitung luas ${context.name} berukuran ${formatMeasure(width, context.unit)} × ${formatMeasure(height, context.unit)}!`;

  const helperFormula = isSquare
    ? `L = ${width} × ${width} = ?`
    : `L = ${width} × ${height} = ?`;

  const explanation = isSquare
    ? `Luas persegi = sisi × sisi = ${width} × ${width} = ${answerLabel}.`
    : `Luas persegi panjang = panjang × lebar = ${width} × ${height} = ${answerLabel}.`;

  return {
    id: `${sequenceIndex}-area-${width}x${height}-${context.id}-${Math.floor(rng() * 100000)}`,
    key: `area:${isSquare ? 'sq' : 'rect'}:${width}x${height}:${context.unit}`,
    kind: 'area_grid',
    width,
    height,
    isSquare,
    unit: context.unit,
    context,
    prompt,
    shortSummary: `${context.emoji} Luas ${shapeName} ${width}${isSquare ? '' : `×${height}`} ${context.unit}`,
    helperFormula,
    explanation,
    answerValue: String(answer),
    answerLabel,
    choices,
  };
}

function buildAngleTypeQuestion(sequenceIndex: number, rng: () => number): AngleTypeQuestion {
  const category = pickRandom(ANGLE_CATEGORIES, rng);
  let degrees = 90;
  if (category === 'lancip') {
    degrees = pickRandom(ACUTE_DEGREES, rng);
  } else if (category === 'tumpul') {
    degrees = pickRandom(OBTUSE_DEGREES, rng);
  } else if (category === 'lurus') {
    degrees = 180;
  }

  const baseRotation =
    category === 'lurus'
      ? pickRandom([0, 15, -15] as const, rng)
      : pickRandom([0, 0, 15, -15, 25] as const, rng);

  const answerLabel = getAngleCategoryLabel(category);
  const choices: QuestionChoice[] = shuffle(ANGLE_CATEGORIES, rng).map((cat) => ({
    value: cat,
    label: getAngleCategoryLabel(cat),
  }));

  const helperFormula =
    'Lancip < 90° · Siku-siku = 90° · Tumpul 90°–180° · Lurus = 180°';

  let explanation = '';
  if (category === 'lancip') {
    explanation = `Besar sudut ${formatDegree(degrees)} lebih kecil dari 90° (siku-siku), jadi termasuk ${answerLabel}.`;
  } else if (category === 'siku') {
    explanation = `Sudut ini membuka tepat 90° membentuk huruf L tegak lurus, jadi termasuk ${answerLabel}.`;
  } else if (category === 'tumpul') {
    explanation = `Besar sudut ${formatDegree(degrees)} lebih besar dari 90° namun kurang dari 180°, jadi termasuk ${answerLabel}.`;
  } else {
    explanation = `Dua sinar membentuk garis lurus dengan bukaan tepat 180°, jadi termasuk ${answerLabel}.`;
  }

  return {
    id: `${sequenceIndex}-angletype-${category}-${degrees}-${baseRotation}-${Math.floor(rng() * 100000)}`,
    key: `angle_type:${category}:${degrees}:${baseRotation}`,
    kind: 'angle_type',
    degrees,
    category,
    baseRotation,
    prompt: 'Termasuk jenis apakah sudut yang ditunjukkan gambar ini?',
    shortSummary: `📐 Jenis sudut (${formatDegree(degrees)})`,
    helperFormula,
    explanation,
    answerValue: category,
    answerLabel,
    choices,
  };
}

function buildAngleMeasureQuestion(
  sequenceIndex: number,
  rng: () => number
): AngleMeasureQuestion {
  const degrees = pickRandom(PROTRACTOR_DEGREES, rng);
  const category = classifyAngle(degrees);
  const answerLabel = formatDegree(degrees);

  const picked = new Set<number>([degrees]);

  // Jebakan klasik Kelas 4: salah baca skala luar vs skala dalam (180° - θ)
  if (degrees !== 90) {
    const supplement = 180 - degrees;
    if (supplement >= 10 && supplement <= 170) {
      picked.add(supplement);
    }
  }

  const candidatePool = shuffle(
    [
      degrees + 10,
      degrees - 10,
      degrees + 15,
      degrees - 15,
      degrees + 20,
      degrees - 20,
      degrees + 30,
      degrees - 30,
      90,
    ],
    rng
  );

  for (const cand of candidatePool) {
    if (picked.size >= 4) break;
    if (cand >= 10 && cand <= 170) {
      picked.add(cand);
    }
  }

  let fallback = 20;
  while (picked.size < 4 && fallback <= 170) {
    picked.add(fallback);
    fallback += 10;
  }

  const choices = shuffle(
    Array.from(picked).map((val) => ({
      value: String(val),
      label: formatDegree(val),
    })),
    rng
  );

  return {
    id: `${sequenceIndex}-anglemeas-${degrees}-${Math.floor(rng() * 100000)}`,
    key: `angle_measure:${degrees}`,
    kind: 'angle_measure',
    degrees,
    category,
    prompt: 'Berapa besar sudut yang ditunjukkan oleh busur derajat ini?',
    shortSummary: `🧭 Ukur sudut busur (${answerLabel})`,
    helperFormula: 'Mulai baca dari 0° pada garis dasar kanan ke sinar tujuan',
    explanation: `Dari skala 0° di sebelah kanan, sinar menunjuk tepat ke angka ${answerLabel} (${getAngleCategoryLabel(category)}).`,
    answerValue: String(degrees),
    answerLabel,
    choices,
  };
}

function buildMissingSideQuestion(
  sequenceIndex: number,
  rng: () => number
): MissingSideQuestion {
  const knownMetric: 'area' | 'perimeter' = rng() < 0.5 ? 'area' : 'perimeter';
  const width = knownMetric === 'area' ? randomInt(3, 10, rng) : randomInt(4, 12, rng);
  let height = knownMetric === 'area' ? randomInt(2, 8, rng) : randomInt(2, 9, rng);
  if (height === width) {
    height = height >= 6 ? height - 2 : height + 1;
  }

  const missingAxis: 'width' | 'height' = rng() < 0.5 ? 'width' : 'height';
  const knownSide = missingAxis === 'width' ? height : width;
  const missingValue = missingAxis === 'width' ? width : height;
  const knownValue = knownMetric === 'area' ? width * height : 2 * (width + height);

  const context = pickRandom(BLUEPRINT_CONTEXTS, rng);
  const answerLabel = formatMeasure(missingValue, context.unit, false);
  const missingLabel = missingAxis === 'width' ? 'panjang' : 'lebar';
  const knownLabel = missingAxis === 'width' ? 'lebar' : 'panjang';

  const preferred =
    knownMetric === 'perimeter'
      ? [
          knownValue - knownSide, // Lupa membagi 2 setelah dikurangi sisi
          knownValue - 2 * knownSide, // Lupa membagi 2 dari 2p
          missingValue + 1,
          missingValue - 1,
          missingValue + 2,
          missingValue - 2,
          missingValue + 3,
          missingValue - 3,
        ]
      : [
          Math.max(1, knownValue - knownSide), // Mengurangi luas dengan sisi
          missingValue + 1,
          missingValue - 1,
          missingValue + 2,
          missingValue - 2,
          missingValue + 3,
          knownSide,
        ];

  const choices = buildIntChoices(
    missingValue,
    1,
    preferred,
    (val) => formatMeasure(val, context.unit, false),
    rng
  );

  const prompt =
    knownMetric === 'area'
      ? `Luas ${context.name} adalah ${formatMeasure(knownValue, context.unit, true)} dan ${knownLabel}nya ${formatMeasure(knownSide, context.unit)}. Berapa ${missingLabel}nya?`
      : `Keliling ${context.name} adalah ${formatMeasure(knownValue, context.unit)} dan ${knownLabel}nya ${formatMeasure(knownSide, context.unit)}. Berapa ${missingLabel}nya?`;

  const helperFormula =
    knownMetric === 'area'
      ? `${missingLabel === 'panjang' ? 'p' : 'l'} = L ÷ ${knownSide} = ${knownValue} ÷ ${knownSide}`
      : `${missingLabel === 'panjang' ? 'p' : 'l'} = (K ÷ 2) − ${knownSide} = ${knownValue / 2} − ${knownSide}`;

  const explanation =
    knownMetric === 'area'
      ? `Karena Luas = panjang × lebar, maka ${missingLabel} = ${knownValue} ÷ ${knownSide} = ${answerLabel}.`
      : `Setengah keliling = ${knownValue} ÷ 2 = ${knownValue / 2} ${context.unit}. Jadi ${missingLabel} = ${knownValue / 2} − ${knownSide} = ${answerLabel}.`;

  return {
    id: `${sequenceIndex}-miss-${knownMetric}-${width}x${height}-${missingAxis}-${Math.floor(rng() * 100000)}`,
    key: `missing:${knownMetric}:${width}x${height}:${missingAxis}:${context.unit}`,
    kind: 'missing_side',
    width,
    height,
    unit: context.unit,
    knownMetric,
    knownValue,
    missingAxis,
    context,
    prompt,
    shortSummary: `${context.emoji} Sisi hilang (${knownMetric === 'area' ? `L=${knownValue}` : `K=${knownValue}`}, sisi=${knownSide} ${context.unit})`,
    helperFormula,
    explanation,
    answerValue: String(missingValue),
    answerLabel,
    choices,
  };
}

function buildCompositeLQuestion(
  sequenceIndex: number,
  rng: () => number
): CompositeLQuestion {
  const outerWidth = randomInt(5, 8, rng);
  const outerHeight = randomInt(4, 7, rng);
  const topWidth = randomInt(2, outerWidth - 2, rng);
  const bottomHeight = randomInt(2, outerHeight - 2, rng);
  const topHeight = outerHeight - bottomHeight;
  const areaA = topWidth * topHeight;
  const areaB = outerWidth * bottomHeight;
  const totalArea = areaA + areaB;

  const context = pickRandom(BLUEPRINT_CONTEXTS, rng);
  const answerLabel = formatMeasure(totalArea, context.unit, true);

  const preferred = [
    outerWidth * outerHeight, // Jebakan kotak penuh sebelum dipotong
    areaA,
    areaB,
    totalArea + 2,
    totalArea - 2,
    totalArea + 4,
    totalArea - 4,
    totalArea + topWidth,
  ];

  const choices = buildIntChoices(
    totalArea,
    4,
    preferred,
    (val) => formatMeasure(val, context.unit, true),
    rng
  );

  return {
    id: `${sequenceIndex}-compL-${outerWidth}x${outerHeight}-${topWidth}-${bottomHeight}-${Math.floor(rng() * 100000)}`,
    key: `comp_l:${outerWidth}x${outerHeight}:${topWidth}:${bottomHeight}:${context.unit}`,
    kind: 'composite_l',
    outerWidth,
    outerHeight,
    topWidth,
    bottomHeight,
    unit: context.unit,
    context,
    prompt: `Hitung luas seluruh bangun huruf L (${context.name}) pada denah ini!`,
    shortSummary: `${context.emoji} Luas bangun L (${outerWidth}×${outerHeight} ${context.unit})`,
    helperFormula: `Bagian A (${topWidth}×${topHeight}) + Bagian B (${outerWidth}×${bottomHeight}) = ${areaA} + ${areaB}`,
    explanation: `Bagi menjadi 2 persegi panjang: Bagian A = ${topWidth} × ${topHeight} = ${areaA}, Bagian B = ${outerWidth} × ${bottomHeight} = ${areaB}. Total luas = ${areaA} + ${areaB} = ${answerLabel}.`,
    answerValue: String(totalArea),
    answerLabel,
    choices,
  };
}

function generateForConcreteLevel(
  level: Exclude<Grade4LevelId, 'mixed_grade4'>,
  sequenceIndex: number,
  rng: () => number
): Grade4Question {
  switch (level) {
    case 'perimeter_rect':
      return buildPerimeterRectQuestion(sequenceIndex, rng);
    case 'area_grid':
      return buildAreaGridQuestion(sequenceIndex, rng);
    case 'angle_type':
      return buildAngleTypeQuestion(sequenceIndex, rng);
    case 'angle_measure':
      return buildAngleMeasureQuestion(sequenceIndex, rng);
    case 'missing_side_composite':
      return rng() < 0.5
        ? buildMissingSideQuestion(sequenceIndex, rng)
        : buildCompositeLQuestion(sequenceIndex, rng);
  }
}

const MIXED_POOL: readonly Exclude<Grade4LevelId, 'mixed_grade4'>[] = [
  'perimeter_rect',
  'area_grid',
  'angle_type',
  'angle_measure',
  'missing_side_composite',
];

export function generateQuestion(
  level: Grade4LevelId,
  previousKey?: string,
  sequenceIndex = 0,
  rng: () => number = Math.random
): Grade4Question {
  const resolveLevel = (): Exclude<Grade4LevelId, 'mixed_grade4'> =>
    level === 'mixed_grade4' ? pickRandom(MIXED_POOL, rng) : level;

  let question = generateForConcreteLevel(resolveLevel(), sequenceIndex, rng);

  for (let attempt = 0; attempt < 16 && previousKey && question.key === previousKey; attempt += 1) {
    question = generateForConcreteLevel(resolveLevel(), sequenceIndex, rng);
  }

  return question;
}

export function generateQuestionDeck(
  level: Grade4LevelId,
  count: number,
  startPreviousKey?: string,
  startIndex = 1,
  rng: () => number = Math.random
): Grade4Question[] {
  const safeCount = Math.max(0, Math.floor(count));
  const deck: Grade4Question[] = [];
  let prevKey = startPreviousKey;

  for (let i = 0; i < safeCount; i += 1) {
    const question = generateQuestion(level, prevKey, startIndex + i, rng);
    deck.push(question);
    prevKey = question.key;
  }

  return deck;
}
