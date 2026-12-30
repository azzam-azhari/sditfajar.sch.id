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

export type Grade3LevelId =
  | 'mul_basic'
  | 'mul_advanced'
  | 'div_fair'
  | 'fraction_read'
  | 'fraction_compare_add'
  | 'mixed_grade3';

export type FractionShape = 'pizza' | 'bar' | 'grid';

export interface FractionValue {
  numerator: number;
  denominator: number;
}

export interface GardenItem {
  id: string;
  name: string;
  emoji: string;
  colorClass: string;
}

export interface KitchenItem {
  id: string;
  name: string;
  emoji: string;
}

export interface QuestionChoice {
  value: string;
  label: string;
}

export interface Grade3LevelConfig {
  id: Grade3LevelId;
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

export interface MulBasicQuestion extends QuestionBase {
  kind: 'mul_basic';
  groups: number;
  perGroup: number;
  item: GardenItem;
}

export interface MulAdvancedQuestion extends QuestionBase {
  kind: 'mul_advanced';
  rows: number;
  cols: number;
  item: GardenItem;
}

export interface DivFairQuestion extends QuestionBase {
  kind: 'div_fair';
  dividend: number;
  divisor: number;
  quotient: number;
  item: KitchenItem;
}

export interface FractionReadQuestion extends QuestionBase {
  kind: 'fraction_read';
  fraction: FractionValue;
  shape: FractionShape;
}

export interface FractionAddQuestion extends QuestionBase {
  kind: 'fraction_add';
  leftNumerator: number;
  rightNumerator: number;
  denominator: number;
}

export interface FractionExtremaQuestion extends QuestionBase {
  kind: 'fraction_extrema';
  target: 'largest' | 'smallest';
  subMode: 'same_denominator' | 'unit_fraction';
  items: FractionValue[];
}

export type Grade3Question =
  | MulBasicQuestion
  | MulAdvancedQuestion
  | DivFairQuestion
  | FractionReadQuestion
  | FractionAddQuestion
  | FractionExtremaQuestion;

export interface Grade3AnswerRecord {
  question: Grade3Question;
  selectedValue: string;
  selectedLabel: string;
  isCorrect: boolean;
  pointsEarned: number;
}

export const GARDEN_ITEMS: readonly GardenItem[] = [
  { id: 'jeruk', name: 'Jeruk', emoji: '🍊', colorClass: 'bg-orange-400' },
  { id: 'apel', name: 'Apel', emoji: '🍎', colorClass: 'bg-rose-400' },
  { id: 'mangga', name: 'Mangga', emoji: '🥭', colorClass: 'bg-amber-400' },
  { id: 'kurma', name: 'Kurma', emoji: '🌴', colorClass: 'bg-emerald-500' },
  { id: 'stroberi', name: 'Stroberi', emoji: '🍓', colorClass: 'bg-pink-400' },
];

export const KITCHEN_ITEMS: readonly KitchenItem[] = [
  { id: 'kurma', name: 'Kurma', emoji: '🌴' },
  { id: 'roti', name: 'Roti', emoji: '🍞' },
  { id: 'kue', name: 'Kue', emoji: '🧁' },
  { id: 'jeruk', name: 'Jeruk', emoji: '🍊' },
  { id: 'apel', name: 'Apel', emoji: '🍎' },
  { id: 'onigiri', name: 'Onigiri', emoji: '🍙' },
];

export const GRADE3_LEVELS: readonly Grade3LevelConfig[] = [
  {
    id: 'mul_basic',
    title: 'Perkalian Dasar (×2–×5)',
    subtitle: 'Menghitung kelompok keranjang buah di kebun',
    badge: 'Pemula',
    example: '4 × 3 = ?',
    accentClass:
      'from-emerald-400/20 to-teal-400/20 border-emerald-400/50 text-emerald-700 dark:text-emerald-300',
  },
  {
    id: 'mul_advanced',
    title: 'Perkalian Lanjutan (×6–×10)',
    subtitle: 'Susunan petak kebun untuk tabel perkalian inti',
    badge: 'Mahir',
    example: '7 × 6 = ?',
    accentClass:
      'from-sky-400/20 to-blue-400/20 border-sky-400/50 text-sky-700 dark:text-sky-300',
  },
  {
    id: 'div_fair',
    title: 'Pembagian Adil (÷)',
    subtitle: 'Membagi kue & kurma sama rata ke beberapa piring',
    badge: 'Pemula',
    example: '18 ÷ 3 = ?',
    accentClass:
      'from-amber-400/20 to-orange-400/20 border-amber-400/50 text-amber-700 dark:text-amber-300',
  },
  {
    id: 'fraction_read',
    title: 'Kenal Pecahan Visual',
    subtitle: 'Membaca potongan pizza, batang kue & loyang kotak',
    badge: 'Pemula',
    example: '3/4',
    accentClass:
      'from-rose-400/20 to-pink-400/20 border-rose-400/50 text-rose-700 dark:text-rose-300',
  },
  {
    id: 'fraction_compare_add',
    title: 'Bandingkan & Jumlah Pecahan',
    subtitle: 'Pilih terbesar/terkecil & jumlah penyebut sama',
    badge: 'Mahir',
    example: '1/4 + 2/4',
    accentClass:
      'from-violet-400/20 to-purple-400/20 border-violet-400/50 text-violet-700 dark:text-violet-300',
  },
  {
    id: 'mixed_grade3',
    title: 'Campuran Kelas 3',
    subtitle: 'Gabungan seru perkalian, pembagian & pecahan',
    badge: 'Tantangan',
    example: '× ÷ & ½',
    accentClass:
      'from-indigo-400/20 to-cyan-400/20 border-indigo-400/50 text-indigo-700 dark:text-indigo-300',
  },
];

export function getLevelConfig(level: Grade3LevelId): Grade3LevelConfig {
  return GRADE3_LEVELS.find((item) => item.id === level) ?? GRADE3_LEVELS[0];
}

export function formatFraction(numerator: number, denominator: number): string {
  return `${Math.round(numerator)}/${Math.round(denominator)}`;
}

/** Perbandingan eksak pecahan via perkalian silang (bebas error floating point). */
export function compareFractions(a: FractionValue, b: FractionValue): number {
  return a.numerator * b.denominator - b.numerator * a.denominator;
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
  preferredOffsets: readonly number[],
  rng: () => number
): QuestionChoice[] {
  const picked = new Set<number>([answer]);
  const offsets = shuffle(preferredOffsets, rng);

  for (const offset of offsets) {
    if (picked.size >= 4) break;
    const candidate = answer + offset;
    if (candidate >= minValue) {
      picked.add(candidate);
    }
  }

  let step = 1;
  while (picked.size < 4) {
    if (answer + step >= minValue) picked.add(answer + step);
    if (picked.size < 4 && answer - step >= minValue) picked.add(answer - step);
    step += 1;
  }

  return shuffle(
    Array.from(picked).map((val) => ({ value: String(val), label: String(val) })),
    rng
  );
}

function buildMulBasicQuestion(sequenceIndex: number, rng: () => number): MulBasicQuestion {
  const groups = randomInt(2, 5, rng);
  const perGroup = randomInt(2, 5, rng);
  const answer = groups * perGroup;
  const item = pickRandom(GARDEN_ITEMS, rng);
  const repeatedAdd = Array.from({ length: groups }, () => String(perGroup)).join(' + ');

  const offsets = [perGroup, -perGroup, groups, -groups, 1, -1, 2, -2, perGroup * 2];
  const choices = buildIntChoices(answer, 2, offsets, rng);

  return {
    id: `${sequenceIndex}-mul-basic-${groups}x${perGroup}-${Math.floor(rng() * 100000)}`,
    key: `mul_basic:${groups}x${perGroup}`,
    kind: 'mul_basic',
    groups,
    perGroup,
    item,
    prompt: `Ada ${groups} keranjang, masing-masing berisi ${perGroup} ${item.name}. Berapa seluruhnya?`,
    shortSummary: `${item.emoji} ${groups} × ${perGroup}`,
    helperFormula: `${repeatedAdd} = ?`,
    explanation: `${groups} keranjang × ${perGroup} ${item.name} = ${repeatedAdd} = ${answer}.`,
    answerValue: String(answer),
    answerLabel: String(answer),
    choices,
  };
}

function buildMulAdvancedQuestion(sequenceIndex: number, rng: () => number): MulAdvancedQuestion {
  const bigFactor = randomInt(6, 10, rng);
  const smallFactor = randomInt(2, 9, rng);
  const swap = rng() < 0.5;
  const rows = swap ? smallFactor : bigFactor;
  const cols = swap ? bigFactor : smallFactor;
  const answer = rows * cols;
  const item = pickRandom(GARDEN_ITEMS, rng);

  const offsets = [rows, -rows, cols, -cols, 1, -1, 2, -2, 6, -6, 10, -10];
  const choices = buildIntChoices(answer, 4, offsets, rng);

  return {
    id: `${sequenceIndex}-mul-adv-${rows}x${cols}-${Math.floor(rng() * 100000)}`,
    key: `mul_adv:${rows}x${cols}`,
    kind: 'mul_advanced',
    rows,
    cols,
    item,
    prompt: `Di kebun ada ${rows} baris petak, tiap baris berisi ${cols} kotak. Berapa total ${rows} × ${cols}?`,
    shortSummary: `🧮 ${rows} × ${cols}`,
    helperFormula: `${rows} baris × ${cols} kotak = ?`,
    explanation: `Perkalian ${rows} × ${cols} = ${answer}.`,
    answerValue: String(answer),
    answerLabel: String(answer),
    choices,
  };
}

function buildDivFairQuestion(sequenceIndex: number, rng: () => number): DivFairQuestion {
  const divisor = randomInt(2, 6, rng);
  const quotient = randomInt(2, 9, rng);
  const dividend = divisor * quotient;
  const item = pickRandom(KITCHEN_ITEMS, rng);

  const picked = new Set<number>([quotient]);
  const candidates = shuffle(
    [quotient + 1, quotient - 1, quotient + 2, quotient - 2, divisor, quotient + 3, quotient - 3],
    rng
  );
  for (const cand of candidates) {
    if (picked.size >= 4) break;
    if (cand >= 1) picked.add(cand);
  }
  let step = 1;
  while (picked.size < 4) {
    picked.add(quotient + step);
    if (picked.size < 4 && quotient - step >= 1) picked.add(quotient - step);
    step += 1;
  }

  const choices = shuffle(
    Array.from(picked).map((val) => ({ value: String(val), label: String(val) })),
    rng
  );

  return {
    id: `${sequenceIndex}-div-fair-${dividend}/${divisor}-${Math.floor(rng() * 100000)}`,
    key: `div_fair:${dividend}/${divisor}`,
    kind: 'div_fair',
    dividend,
    divisor,
    quotient,
    item,
    prompt: `${dividend} ${item.name} dibagi adil ke ${divisor} piring. Berapa isi setiap piring?`,
    shortSummary: `${item.emoji} ${dividend} ÷ ${divisor}`,
    helperFormula: `${divisor} × ? = ${dividend}`,
    explanation: `${dividend} ÷ ${divisor} = ${quotient}, karena ${divisor} × ${quotient} = ${dividend}.`,
    answerValue: String(quotient),
    answerLabel: String(quotient),
    choices,
  };
}

function buildFractionReadChoices(
  numerator: number,
  denominator: number,
  rng: () => number
): QuestionChoice[] {
  const answer = formatFraction(numerator, denominator);
  const picked = new Set<string>([answer]);

  const candidates: Array<{ n: number; d: number }> = [
    // Jebakan klasik Kelas 3: komplemen bagian yang TIDAK diarsir
    { n: denominator - numerator, d: denominator },
    // Salah pembilang ±1
    { n: numerator + 1, d: denominator },
    { n: numerator - 1, d: denominator },
    // Salah penyebut ±1
    { n: numerator, d: denominator + 1 },
    { n: numerator, d: denominator - 1 },
    // Pembilang & penyebut terbalik atau variasi kecil
    { n: numerator + 1, d: denominator + 1 },
    { n: numerator + 2, d: denominator },
    { n: numerator, d: denominator + 2 },
  ];

  // Prioritaskan komplemen agar sering menjadi distraktor bermakna jika valid & unik
  const complement = denominator - numerator;
  if (complement >= 1 && complement < denominator && complement !== numerator) {
    picked.add(formatFraction(complement, denominator));
  }

  for (const cand of shuffle(candidates, rng)) {
    if (picked.size >= 4) break;
    if (cand.n >= 1 && cand.d >= 2 && cand.n <= cand.d) {
      picked.add(formatFraction(cand.n, cand.d));
    }
  }

  // Fallback aman untuk kasus kecil seperti 1/2
  const fallbackPool = [
    { n: 1, d: 2 },
    { n: 1, d: 3 },
    { n: 2, d: 3 },
    { n: 1, d: 4 },
    { n: 3, d: 4 },
    { n: 2, d: 5 },
    { n: 3, d: 5 },
    { n: 1, d: 6 },
    { n: 5, d: 6 },
    { n: 3, d: 8 },
  ];
  for (const fb of fallbackPool) {
    if (picked.size >= 4) break;
    picked.add(formatFraction(fb.n, fb.d));
  }

  return shuffle(
    Array.from(picked).map((val) => ({ value: val, label: val })),
    rng
  );
}

const READ_DENOMINATORS = [2, 3, 4, 5, 6, 8] as const;

function buildFractionReadQuestion(
  sequenceIndex: number,
  rng: () => number
): FractionReadQuestion {
  const denominator = pickRandom(READ_DENOMINATORS, rng);
  const numerator = randomInt(1, denominator - 1, rng);
  const allowedShapes: FractionShape[] =
    denominator === 4 || denominator === 6 || denominator === 8
      ? ['pizza', 'bar', 'grid']
      : ['pizza', 'bar'];
  const shape = pickRandom(allowedShapes, rng);
  const shapeLabel =
    shape === 'pizza' ? 'pizza' : shape === 'bar' ? 'batang kue' : 'loyang kotak';
  const answer = formatFraction(numerator, denominator);

  return {
    id: `${sequenceIndex}-frac-read-${numerator}-${denominator}-${shape}-${Math.floor(rng() * 100000)}`,
    key: `frac_read:${numerator}/${denominator}:${shape}`,
    kind: 'fraction_read',
    fraction: { numerator, denominator },
    shape,
    prompt: `Berapa nilai pecahan bagian yang diwarnai pada ${shapeLabel} ini?`,
    shortSummary: `🍰 Pecahan ${shapeLabel} (${answer})`,
    helperFormula: `${numerator} dari ${denominator} bagian sama besar`,
    explanation: `Ada ${numerator} bagian yang diwarnai dari seluruh ${denominator} bagian sama besar, jadi pecahannya ${answer}.`,
    answerValue: answer,
    answerLabel: answer,
    choices: buildFractionReadChoices(numerator, denominator, rng),
  };
}

const ADD_DENOMINATORS = [3, 4, 5, 6, 8] as const;

function buildFractionAddQuestion(
  sequenceIndex: number,
  rng: () => number
): FractionAddQuestion {
  const denominator = pickRandom(ADD_DENOMINATORS, rng);
  const leftNumerator = randomInt(1, denominator - 1, rng);
  const rightNumerator = randomInt(1, denominator - leftNumerator, rng);
  const sum = leftNumerator + rightNumerator;
  const answer = formatFraction(sum, denominator);

  const picked = new Set<string>([answer]);
  // Jebakan klasik Kelas 3: penyebut ikut dijumlahkan (a+b)/(d+d)
  const wrongAddDenom = formatFraction(sum, denominator * 2);
  if (wrongAddDenom !== answer) {
    picked.add(wrongAddDenom);
  }

  const candidates = shuffle(
    [
      formatFraction(sum + 1, denominator),
      sum > 1 ? formatFraction(sum - 1, denominator) : formatFraction(sum + 2, denominator),
      formatFraction(sum, denominator + 1),
      formatFraction(leftNumerator, denominator),
      formatFraction(rightNumerator, denominator),
      formatFraction(Math.max(1, denominator - sum), denominator),
      formatFraction(sum, denominator * 2 + 1),
    ],
    rng
  );

  for (const cand of candidates) {
    if (picked.size >= 4) break;
    const [nStr, dStr] = cand.split('/');
    const n = Number(nStr);
    const d = Number(dStr);
    if (n >= 1 && d >= 2 && (d === denominator * 2 || n <= d)) {
      picked.add(cand);
    }
  }

  let extraN = 1;
  while (picked.size < 4) {
    const candidate = formatFraction(extraN, denominator + (extraN % 2 === 0 ? 1 : 2));
    picked.add(candidate);
    extraN += 1;
  }

  const leftStr = formatFraction(leftNumerator, denominator);
  const rightStr = formatFraction(rightNumerator, denominator);

  return {
    id: `${sequenceIndex}-frac-add-${leftNumerator}+${rightNumerator}/${denominator}-${Math.floor(rng() * 100000)}`,
    key: `frac_add:${leftNumerator}+${rightNumerator}/${denominator}`,
    kind: 'fraction_add',
    leftNumerator,
    rightNumerator,
    denominator,
    prompt: `Berapa hasil penjumlahan ${leftStr} + ${rightStr}?`,
    shortSummary: `➕ ${leftStr} + ${rightStr}`,
    helperFormula: `${leftStr} + ${rightStr} = (${leftNumerator} + ${rightNumerator})/${denominator}`,
    explanation: `Karena penyebut sama (${denominator}), jumlahkan pembilangnya saja: ${leftNumerator} + ${rightNumerator} = ${sum}, hasilnya ${answer}.`,
    answerValue: answer,
    answerLabel: answer,
    choices: shuffle(
      Array.from(picked).map((val) => ({ value: val, label: val })),
      rng
    ),
  };
}

const COMPARE_SAME_DENOMINATORS = [5, 6, 8] as const;
const UNIT_DENOMINATORS = [2, 3, 4, 5, 6, 8] as const;

function buildFractionExtremaQuestion(
  sequenceIndex: number,
  rng: () => number
): FractionExtremaQuestion {
  const target: 'largest' | 'smallest' = rng() < 0.5 ? 'largest' : 'smallest';
  const subMode: 'same_denominator' | 'unit_fraction' =
    rng() < 0.5 ? 'same_denominator' : 'unit_fraction';

  let rawItems: FractionValue[];
  if (subMode === 'same_denominator') {
    const denominator = pickRandom(COMPARE_SAME_DENOMINATORS, rng);
    const allNums = Array.from({ length: denominator - 1 }, (_, idx) => idx + 1);
    const selectedNums = shuffle(allNums, rng).slice(0, 4);
    rawItems = selectedNums.map((numerator) => ({ numerator, denominator }));
  } else {
    const selectedDens = shuffle(UNIT_DENOMINATORS, rng).slice(0, 4);
    rawItems = selectedDens.map((denominator) => ({ numerator: 1, denominator }));
  }

  const items = shuffle(rawItems, rng);

  let winner = items[0];
  for (let i = 1; i < items.length; i += 1) {
    const cmp = compareFractions(items[i], winner);
    if (target === 'largest' ? cmp > 0 : cmp < 0) {
      winner = items[i];
    }
  }

  const answer = formatFraction(winner.numerator, winner.denominator);
  const choices: QuestionChoice[] = items.map((frac) => {
    const formatted = formatFraction(frac.numerator, frac.denominator);
    return { value: formatted, label: formatted };
  });

  const sortedSummary = items
    .map((f) => formatFraction(f.numerator, f.denominator))
    .join(', ');
  const keyItems = [...items]
    .sort((a, b) => compareFractions(a, b))
    .map((f) => formatFraction(f.numerator, f.denominator))
    .join('|');

  const prompt =
    target === 'largest'
      ? 'Manakah pecahan yang PALING BESAR?'
      : 'Manakah pecahan yang PALING KECIL?';

  const helperFormula =
    subMode === 'same_denominator'
      ? target === 'largest'
        ? 'Penyebut sama: pembilang terbesar berarti nilainya paling besar'
        : 'Penyebut sama: pembilang terkecil berarti nilainya paling kecil'
      : target === 'largest'
        ? 'Pembilang sama (1): potongan makin sedikit berarti bagian makin besar'
        : 'Pembilang sama (1): potongan makin banyak berarti bagian makin kecil';

  const explanation =
    subMode === 'same_denominator'
      ? `Karena penyebut sama (${winner.denominator}), bandingkan pembilangnya. Pecahan yang ${target === 'largest' ? 'paling besar' : 'paling kecil'} dari ${sortedSummary} adalah ${answer}.`
      : `Untuk pecahan satuan (pembilang 1), makin kecil penyebut maka nilainya makin besar. Jadi yang ${target === 'largest' ? 'paling besar' : 'paling kecil'} adalah ${answer}.`;

  return {
    id: `${sequenceIndex}-frac-ext-${target}-${subMode}-${Math.floor(rng() * 100000)}`,
    key: `frac_ext:${target}:${subMode}:${keyItems}`,
    kind: 'fraction_extrema',
    target,
    subMode,
    items,
    prompt,
    shortSummary: `${target === 'largest' ? '📈 Paling Besar' : '📉 Paling Kecil'} (${sortedSummary})`,
    helperFormula,
    explanation,
    answerValue: answer,
    answerLabel: answer,
    choices,
  };
}

function generateForConcreteLevel(
  level: Exclude<Grade3LevelId, 'mixed_grade3'>,
  sequenceIndex: number,
  rng: () => number
): Grade3Question {
  switch (level) {
    case 'mul_basic':
      return buildMulBasicQuestion(sequenceIndex, rng);
    case 'mul_advanced':
      return buildMulAdvancedQuestion(sequenceIndex, rng);
    case 'div_fair':
      return buildDivFairQuestion(sequenceIndex, rng);
    case 'fraction_read':
      return buildFractionReadQuestion(sequenceIndex, rng);
    case 'fraction_compare_add':
      return rng() < 0.5
        ? buildFractionAddQuestion(sequenceIndex, rng)
        : buildFractionExtremaQuestion(sequenceIndex, rng);
  }
}

const MIXED_POOL: readonly Exclude<Grade3LevelId, 'mixed_grade3'>[] = [
  'mul_basic',
  'mul_advanced',
  'div_fair',
  'fraction_read',
  'fraction_compare_add',
];

export function generateQuestion(
  level: Grade3LevelId,
  previousKey?: string,
  sequenceIndex = 0,
  rng: () => number = Math.random
): Grade3Question {
  const resolveLevel = (): Exclude<Grade3LevelId, 'mixed_grade3'> =>
    level === 'mixed_grade3' ? pickRandom(MIXED_POOL, rng) : level;

  let question = generateForConcreteLevel(resolveLevel(), sequenceIndex, rng);

  for (let attempt = 0; attempt < 16 && previousKey && question.key === previousKey; attempt += 1) {
    question = generateForConcreteLevel(resolveLevel(), sequenceIndex, rng);
  }

  return question;
}

export function generateQuestionDeck(
  level: Grade3LevelId,
  count: number,
  startPreviousKey?: string,
  startIndex = 1,
  rng: () => number = Math.random
): Grade3Question[] {
  const safeCount = Math.max(0, Math.floor(count));
  const deck: Grade3Question[] = [];
  let prevKey = startPreviousKey;

  for (let i = 0; i < safeCount; i += 1) {
    const question = generateQuestion(level, prevKey, startIndex + i, rng);
    deck.push(question);
    prevKey = question.key;
  }

  return deck;
}
