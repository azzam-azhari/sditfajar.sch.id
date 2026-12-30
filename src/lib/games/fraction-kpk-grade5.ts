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

export type Grade5LevelId =
  | 'kpk_fpb'
  | 'frac_equiv_simplify'
  | 'frac_diff_denom'
  | 'decimal_ops'
  | 'percent_shop'
  | 'mixed_grade5';

export interface QuestionChoice {
  value: string;
  label: string;
}

export interface Grade5LevelConfig {
  id: Grade5LevelId;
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

export interface KpkQuestion extends QuestionBase {
  kind: 'kpk';
  a: number;
  b: number;
  kpk: number;
  contextLabel: string;
  contextEmoji: string;
  unitLabel: string;
}

export interface FpbQuestion extends QuestionBase {
  kind: 'fpb';
  a: number;
  b: number;
  fpb: number;
  itemA: { name: string; emoji: string };
  itemB: { name: string; emoji: string };
}

export interface FracEquivQuestion extends QuestionBase {
  kind: 'frac_equiv';
  baseNum: number;
  baseDen: number;
  targetNum: number;
  targetDen: number;
  missingPart: 'numerator' | 'denominator';
}

export interface FracSimplifyQuestion extends QuestionBase {
  kind: 'frac_simplify';
  rawNum: number;
  rawDen: number;
  simpleNum: number;
  simpleDen: number;
  divisor: number;
}

export interface FracDiffOpQuestion extends QuestionBase {
  kind: 'frac_diff_op';
  operator: '+' | '-';
  leftNum: number;
  leftDen: number;
  rightNum: number;
  rightDen: number;
  commonDen: number;
  leftScaled: number;
  rightScaled: number;
  resultNum: number;
  resultDen: number;
}

export interface DecimalConvertQuestion extends QuestionBase {
  kind: 'decimal_convert';
  numerator: number;
  denominator: number;
  hundredths: number;
  gridSize: 10 | 100;
}

export interface DecimalArithQuestion extends QuestionBase {
  kind: 'decimal_arith';
  operator: '+' | '-';
  leftHundredths: number;
  rightHundredths: number;
  resultHundredths: number;
}

export interface PercentGridQuestion extends QuestionBase {
  kind: 'percent_grid';
  percent: number;
  shadedCount: number;
  promptMode: 'read_grid' | 'from_fraction';
  sourceFraction?: { numerator: number; denominator: number };
}

export interface PercentValueQuestion extends QuestionBase {
  kind: 'percent_value';
  percent: number;
  baseValue: number;
  resultValue: number;
  isMoney: boolean;
  itemName: string;
  itemEmoji: string;
  unitLabel: string;
}

export type Grade5Question =
  | KpkQuestion
  | FpbQuestion
  | FracEquivQuestion
  | FracSimplifyQuestion
  | FracDiffOpQuestion
  | DecimalConvertQuestion
  | DecimalArithQuestion
  | PercentGridQuestion
  | PercentValueQuestion;

export interface Grade5AnswerRecord {
  question: Grade5Question;
  selectedValue: string;
  selectedLabel: string;
  isCorrect: boolean;
  pointsEarned: number;
}

export const GRADE5_LEVELS: readonly Grade5LevelConfig[] = [
  {
    id: 'kpk_fpb',
    title: 'KPK & FPB',
    subtitle: 'Jadwal bersama (KPK) & paket berbagi terbanyak (FPB)',
    badge: 'Pemula',
    example: 'KPK(4,6)=12',
    accentClass:
      'from-emerald-400/20 to-teal-400/20 border-emerald-400/50 text-emerald-700 dark:text-emerald-300',
  },
  {
    id: 'frac_equiv_simplify',
    title: 'Senilai & Sederhana',
    subtitle: 'Lengkapi pecahan senilai & bentuk paling sederhana',
    badge: 'Pemula',
    example: '6/8 = 3/4',
    accentClass:
      'from-sky-400/20 to-blue-400/20 border-sky-400/50 text-sky-700 dark:text-sky-300',
  },
  {
    id: 'frac_diff_denom',
    title: 'Pecahan Beda Penyebut',
    subtitle: 'Tambah & kurang pecahan dengan menyamakan penyebut',
    badge: 'Mahir',
    example: '1/2 + 1/3',
    accentClass:
      'from-amber-400/20 to-orange-400/20 border-amber-400/50 text-amber-700 dark:text-amber-300',
  },
  {
    id: 'decimal_ops',
    title: 'Desimal & Konversi',
    subtitle: 'Ubah pecahan ke desimal & hitung tambah/kurang desimal',
    badge: 'Pemula',
    example: '3/4 = 0,75',
    accentClass:
      'from-rose-400/20 to-pink-400/20 border-rose-400/50 text-rose-700 dark:text-rose-300',
  },
  {
    id: 'percent_shop',
    title: 'Persen & Koperasi',
    subtitle: 'Baca grid 100 kotak & hitung persen di Koperasi Sekolah',
    badge: 'Mahir',
    example: '25% × 40',
    accentClass:
      'from-violet-400/20 to-purple-400/20 border-violet-400/50 text-violet-700 dark:text-violet-300',
  },
  {
    id: 'mixed_grade5',
    title: 'Campuran Kelas 5',
    subtitle: 'Gabungan seru KPK, FPB, pecahan, desimal & persen',
    badge: 'Tantangan',
    example: 'KPK, ½ & %',
    accentClass:
      'from-indigo-400/20 to-cyan-400/20 border-indigo-400/50 text-indigo-700 dark:text-indigo-300',
  },
];

export function getLevelConfig(level: Grade5LevelId): Grade5LevelConfig {
  return GRADE5_LEVELS.find((item) => item.id === level) ?? GRADE5_LEVELS[0];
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

export function lcm(a: number, b: number): number {
  const x = Math.abs(Math.round(a));
  const y = Math.abs(Math.round(b));
  if (x === 0 || y === 0) return 0;
  return (x / gcd(x, y)) * y;
}

export function getFactors(n: number): number[] {
  const target = Math.max(1, Math.round(n));
  const factors: number[] = [];
  for (let i = 1; i <= target; i += 1) {
    if (target % i === 0) factors.push(i);
  }
  return factors;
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

/** Format integer perseratusan menjadi desimal Indonesia tanpa nol berlebih (mis. 75 -> "0,75", 50 -> "0,5"). */
export function formatDecimalHundredths(hundredths: number): string {
  const sign = hundredths < 0 ? '-' : '';
  const abs = Math.abs(Math.round(hundredths));
  const whole = Math.floor(abs / 100);
  const rem = abs % 100;
  if (rem === 0) return `${sign}${whole}`;
  const fracStr = String(rem).padStart(2, '0').replace(/0+$/, '');
  return `${sign}${whole},${fracStr}`;
}

export function formatPercent(percent: number): string {
  return `${Math.round(percent)}%`;
}

export function formatRupiah(amount: number): string {
  const safe = Math.max(0, Math.round(amount));
  const formatted = String(safe).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `Rp${formatted}`;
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

const KPK_PAIRS: readonly (readonly [number, number])[] = [
  [2, 3],
  [2, 5],
  [3, 4],
  [3, 5],
  [4, 6],
  [4, 10],
  [5, 6],
  [6, 8],
  [6, 9],
  [6, 10],
  [8, 12],
  [9, 12],
];

const KPK_CONTEXTS = [
  { label: 'Piket kelas & perpustakaan', emoji: '🧹', unit: 'hari' },
  { label: 'Setoran tahfidz dua kelompok', emoji: '📖', unit: 'hari' },
  { label: 'Lampu taman & air mancur', emoji: '💡', unit: 'menit' },
  { label: 'Latihan pramuka & futsal', emoji: '⛺', unit: 'hari' },
] as const;

function buildKpkQuestion(sequenceIndex: number, rng: () => number): KpkQuestion {
  const [a, b] = pickRandom(KPK_PAIRS, rng);
  const kpk = lcm(a, b);
  const fpb = gcd(a, b);
  const ctx = pickRandom(KPK_CONTEXTS, rng);
  const answerLabel = `${kpk} ${ctx.unit}`;

  const preferred = [
    a * b, // Jebakan mengalikan langsung
    fpb, // Jebakan tertukar FPB
    kpk * 2,
    a + b,
    kpk + a,
    kpk - a >= 2 ? kpk - a : kpk + b,
  ];

  const choices = buildIntChoices(
    kpk,
    2,
    preferred,
    (val) => `${val} ${ctx.unit}`,
    rng
  );

  return {
    id: `${sequenceIndex}-kpk-${a}-${b}-${Math.floor(rng() * 100000)}`,
    key: `kpk:${a},${b}`,
    kind: 'kpk',
    a,
    b,
    kpk,
    contextLabel: ctx.label,
    contextEmoji: ctx.emoji,
    unitLabel: ctx.unit,
    prompt: `${ctx.label}: jadwal A tiap ${a} ${ctx.unit} dan jadwal B tiap ${b} ${ctx.unit}. Kapan bertemu lagi bersamaan? (KPK)`,
    shortSummary: `${ctx.emoji} KPK dari ${a} dan ${b}`,
    helperFormula: `Cari kelipatan persekutuan terkecil dari ${a} dan ${b}`,
    explanation: `Kelipatan ${a}: ${a}, ${a * 2}, ${a * 3}... Kelipatan ${b}: ${b}, ${b * 2}... Titik temu terkecil (KPK) = ${answerLabel}.`,
    answerValue: String(kpk),
    answerLabel,
    choices,
  };
}

const FPB_PAIRS: readonly (readonly [number, number])[] = [
  [8, 12],
  [10, 15],
  [12, 16],
  [12, 18],
  [12, 20],
  [14, 21],
  [15, 20],
  [16, 24],
  [18, 24],
  [18, 27],
  [20, 30],
  [24, 36],
];

const FPB_ITEM_PAIRS = [
  { itemA: { name: 'Kurma', emoji: '🌴' }, itemB: { name: 'Jeruk', emoji: '🍊' } },
  { itemA: { name: 'Buku', emoji: '📘' }, itemB: { name: 'Pensil', emoji: '✏️' } },
  { itemA: { name: 'Roti', emoji: '🍞' }, itemB: { name: 'Susu', emoji: '🥛' } },
  { itemA: { name: 'Apel', emoji: '🍎' }, itemB: { name: 'Pisang', emoji: '🍌' } },
] as const;

function buildFpbQuestion(sequenceIndex: number, rng: () => number): FpbQuestion {
  const [a, b] = pickRandom(FPB_PAIRS, rng);
  const fpb = gcd(a, b);
  const kpk = lcm(a, b);
  const items = pickRandom(FPB_ITEM_PAIRS, rng);
  const commonFactors = getFactors(fpb);
  const answerLabel = `${fpb} paket`;

  const preferred = [
    ...commonFactors.filter((f) => f !== fpb && f >= 2),
    kpk <= 60 ? kpk : fpb * 2,
    fpb * 2,
    fpb + 1,
    fpb > 2 ? fpb - 1 : fpb + 3,
    fpb + 2,
  ];

  const choices = buildIntChoices(
    fpb,
    2,
    preferred,
    (val) => `${val} paket`,
    rng
  );

  return {
    id: `${sequenceIndex}-fpb-${a}-${b}-${Math.floor(rng() * 100000)}`,
    key: `fpb:${a},${b}`,
    kind: 'fpb',
    a,
    b,
    fpb,
    itemA: items.itemA,
    itemB: items.itemB,
    prompt: `Ada ${a} ${items.itemA.name} dan ${b} ${items.itemB.name} yang akan dikemas sama banyak. Berapa jumlah paket TERBANYAK? (FPB)`,
    shortSummary: `${items.itemA.emoji}${items.itemB.emoji} FPB dari ${a} dan ${b}`,
    helperFormula: `Faktor persekutuan dari ${a} & ${b} — pilih yang TERBESAR`,
    explanation: `Faktor persekutuan ${a} dan ${b} adalah ${commonFactors.join(', ')}. Yang terbesar (FPB) = ${answerLabel}.`,
    answerValue: String(fpb),
    answerLabel,
    choices,
  };
}

const EQUIV_BASES: readonly (readonly [number, number])[] = [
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
];

function buildFracEquivQuestion(sequenceIndex: number, rng: () => number): FracEquivQuestion {
  const [baseNum, baseDen] = pickRandom(EQUIV_BASES, rng);
  const scale = pickRandom([2, 3, 4] as const, rng);
  const targetNum = baseNum * scale;
  const targetDen = baseDen * scale;
  const missingPart: 'numerator' | 'denominator' = rng() < 0.5 ? 'numerator' : 'denominator';
  const answer = missingPart === 'numerator' ? targetNum : targetDen;

  const preferred =
    missingPart === 'numerator'
      ? [
          baseNum + (targetDen - baseDen), // Jebakan menjumlah bukan mengalikan
          baseNum + scale,
          answer + 1,
          Math.max(1, answer - 1),
          answer + 2,
          Math.max(1, answer - 2),
        ]
      : [
          baseDen + (targetNum - baseNum), // Jebakan menjumlah bukan mengalikan
          baseDen + scale,
          answer + 1,
          Math.max(2, answer - 1),
          answer + 2,
          answer + baseDen,
        ];

  const choices = buildIntChoices(
    answer,
    1,
    preferred,
    (val) => String(val),
    rng
  );

  const leftStr = formatFraction(baseNum, baseDen);
  const rightStr =
    missingPart === 'numerator' ? `?/${targetDen}` : `${targetNum}/?`;

  return {
    id: `${sequenceIndex}-feq-${baseNum}-${baseDen}-${scale}-${missingPart}-${Math.floor(rng() * 100000)}`,
    key: `frac_equiv:${leftStr}=${rightStr}`,
    kind: 'frac_equiv',
    baseNum,
    baseDen,
    targetNum,
    targetDen,
    missingPart,
    prompt: `Lengkapi pecahan senilai berikut: ${leftStr} = ${rightStr}`,
    shortSummary: `⚖️ Pecahan senilai ${leftStr} = ${rightStr}`,
    helperFormula: `Pembilang & penyebut sama-sama dikali ${scale}`,
    explanation: `Agar senilai, kalikan atas & bawah dengan ${scale}: ${baseNum}×${scale} = ${targetNum} dan ${baseDen}×${scale} = ${targetDen}. Jadi angka yang hilang adalah ${answer}.`,
    answerValue: String(answer),
    answerLabel: String(answer),
    choices,
  };
}

const SIMPLIFY_POOL: readonly (readonly [number, number])[] = [
  [4, 10],
  [4, 12],
  [6, 8],
  [6, 9],
  [6, 15],
  [8, 10],
  [8, 12],
  [9, 12],
  [9, 15],
  [10, 12],
  [10, 15],
  [12, 16],
  [14, 21],
  [15, 20],
];

function buildFracSimplifyQuestion(
  sequenceIndex: number,
  rng: () => number
): FracSimplifyQuestion {
  const [rawNum, rawDen] = pickRandom(SIMPLIFY_POOL, rng);
  const divisor = gcd(rawNum, rawDen);
  const simple = simplifyFraction(rawNum, rawDen);
  const answer = formatFraction(simple.numerator, simple.denominator);

  const picked = new Set<string>([answer]);

  // Jika FPB komposit (mis. 4 atau 6), masukkan pecahan setengah sederhana sebagai distraktor
  const subFactors = getFactors(divisor).filter((f) => f > 1 && f < divisor);
  for (const sf of subFactors) {
    if (picked.size >= 4) break;
    const mid = formatFraction(rawNum / sf, rawDen / sf);
    if (mid !== answer) picked.add(mid);
  }

  const candidates = shuffle(
    [
      formatFraction(simple.numerator, rawDen),
      formatFraction(rawNum, simple.denominator),
      formatFraction(Math.max(1, simple.denominator - simple.numerator), simple.denominator),
      formatFraction(simple.numerator + 1, simple.denominator),
      formatFraction(simple.numerator, simple.denominator + 1),
      simple.numerator > 1 ? formatFraction(simple.numerator - 1, simple.denominator) : '',
      formatFraction(simple.numerator + 1, simple.denominator + 2),
    ],
    rng
  );

  for (const cand of candidates) {
    if (picked.size >= 4) break;
    if (!cand) continue;
    const [nStr, dStr] = cand.split('/');
    const n = Number(nStr);
    const d = Number(dStr);
    if (n >= 1 && d >= 2 && n < d) {
      picked.add(cand);
    }
  }

  const fallbacks = ['1/2', '1/3', '2/3', '1/4', '3/4', '2/5', '3/5', '4/5'];
  for (const fb of fallbacks) {
    if (picked.size >= 4) break;
    picked.add(fb);
  }

  const rawStr = formatFraction(rawNum, rawDen);

  return {
    id: `${sequenceIndex}-fsimp-${rawNum}-${rawDen}-${Math.floor(rng() * 100000)}`,
    key: `frac_simp:${rawStr}`,
    kind: 'frac_simplify',
    rawNum,
    rawDen,
    simpleNum: simple.numerator,
    simpleDen: simple.denominator,
    divisor,
    prompt: `Manakah bentuk PALING SEDERHANA dari pecahan ${rawStr}?`,
    shortSummary: `✂️ Sederhanakan ${rawStr}`,
    helperFormula: `Bagi pembilang & penyebut dengan FPB(${rawNum}, ${rawDen}) = ${divisor}`,
    explanation: `FPB dari ${rawNum} dan ${rawDen} adalah ${divisor}. Jadi ${rawNum}÷${divisor} / ${rawDen}÷${divisor} = ${answer}.`,
    answerValue: answer,
    answerLabel: answer,
    choices: shuffle(
      Array.from(picked).map((val) => ({ value: val, label: val })),
      rng
    ),
  };
}

const DIFF_DENOM_PAIRS: readonly (readonly [number, number])[] = [
  [2, 3],
  [2, 4],
  [2, 5],
  [2, 6],
  [2, 8],
  [3, 4],
  [3, 6],
  [3, 9],
  [4, 6],
  [4, 8],
  [4, 12],
  [5, 10],
];

function isSameRational(n1: number, d1: number, n2: number, d2: number): boolean {
  return n1 * d2 === n2 * d1;
}

function buildFracDiffOpQuestion(
  sequenceIndex: number,
  rng: () => number
): FracDiffOpQuestion {
  let operator: '+' | '-' = rng() < 0.55 ? '+' : '-';
  let leftNum = 1;
  let leftDen = 2;
  let rightNum = 1;
  let rightDen = 3;
  let commonDen = 6;
  let leftScaled = 3;
  let rightScaled = 2;
  let rawResNum = 5;

  for (let attempt = 0; attempt < 40; attempt += 1) {
    const pair = pickRandom(DIFF_DENOM_PAIRS, rng);
    const swap = rng() < 0.5;
    const d1 = swap ? pair[1] : pair[0];
    const d2 = swap ? pair[0] : pair[1];
    const n1 = randomInt(1, d1 - 1, rng);
    const n2 = randomInt(1, d2 - 1, rng);
    const cd = lcm(d1, d2);
    const ls = n1 * (cd / d1);
    const rs = n2 * (cd / d2);
    const op: '+' | '-' = rng() < 0.55 ? '+' : '-';
    const res = op === '+' ? ls + rs : ls - rs;

    if (res > 0 && res < cd) {
      operator = op;
      leftNum = n1;
      leftDen = d1;
      rightNum = n2;
      rightDen = d2;
      commonDen = cd;
      leftScaled = ls;
      rightScaled = rs;
      rawResNum = res;
      break;
    }
  }

  const simple = simplifyFraction(rawResNum, commonDen);
  const answer = formatFraction(simple.numerator, simple.denominator);

  const pickedValues = new Set<string>([answer]);
  const tryAddFrac = (n: number, d: number) => {
    if (pickedValues.size >= 4) return;
    if (n >= 1 && d >= 2 && n < d && !isSameRational(n, d, simple.numerator, simple.denominator)) {
      const f = formatFraction(n, d);
      if (!pickedValues.has(f)) {
        // Pastikan tidak ada dua distraktor ekuivalen juga
        const alreadyEq = Array.from(pickedValues).some((existing) => {
          const [en, ed] = existing.split('/').map(Number);
          return isSameRational(n, d, en, ed);
        });
        if (!alreadyEq) pickedValues.add(f);
      }
    }
  };

  // Jebakan klasik Kelas 5: pembilang & penyebut langsung ditambah/dikurang
  if (operator === '+') {
    tryAddFrac(leftNum + rightNum, leftDen + rightDen);
    tryAddFrac(leftNum + rightNum, commonDen);
  } else {
    const absN = Math.abs(leftNum - rightNum);
    const absD = Math.abs(leftDen - rightDen);
    if (absN > 0 && absD > 1 && absN < absD) tryAddFrac(absN, absD);
    if (absN > 0) tryAddFrac(absN, commonDen);
  }

  const offsets = shuffle(
    [
      [rawResNum + 1, commonDen],
      [rawResNum - 1, commonDen],
      [rawResNum + 2, commonDen],
      [rawResNum - 2, commonDen],
      [simple.numerator + 1, simple.denominator + 1],
      [Math.max(1, simple.numerator), simple.denominator + 1],
      [simple.numerator + 1, simple.denominator],
      [1, 2],
      [1, 3],
      [2, 3],
      [1, 4],
      [3, 4],
      [2, 5],
      [3, 5],
      [5, 6],
      [7, 12],
      [5, 12],
    ],
    rng
  );

  for (const [n, d] of offsets) {
    tryAddFrac(n, d);
  }

  const leftStr = formatFraction(leftNum, leftDen);
  const rightStr = formatFraction(rightNum, rightDen);
  const rawResStr = formatFraction(rawResNum, commonDen);
  const opLabel = operator === '+' ? '+' : '−';

  return {
    id: `${sequenceIndex}-fdiff-${leftNum}/${leftDen}${operator}${rightNum}/${rightDen}-${Math.floor(rng() * 100000)}`,
    key: `frac_diff:${leftStr}${operator}${rightStr}`,
    kind: 'frac_diff_op',
    operator,
    leftNum,
    leftDen,
    rightNum,
    rightDen,
    commonDen,
    leftScaled,
    rightScaled,
    resultNum: simple.numerator,
    resultDen: simple.denominator,
    prompt: `Hitung hasil ${leftStr} ${opLabel} ${rightStr} dalam bentuk paling sederhana!`,
    shortSummary: `🧮 ${leftStr} ${opLabel} ${rightStr}`,
    helperFormula: `KPK(${leftDen}, ${rightDen}) = ${commonDen} → ${leftScaled}/${commonDen} ${opLabel} ${rightScaled}/${commonDen}`,
    explanation: `Samakan penyebut ke ${commonDen}: ${leftStr} = ${leftScaled}/${commonDen} dan ${rightStr} = ${rightScaled}/${commonDen}. Maka ${leftScaled} ${opLabel} ${rightScaled} = ${rawResStr}${rawResStr !== answer ? ` = ${answer}` : ''}.`,
    answerValue: answer,
    answerLabel: answer,
    choices: shuffle(
      Array.from(pickedValues).map((val) => ({ value: val, label: val })),
      rng
    ),
  };
}

const DECIMAL_CONVERT_POOL: readonly { n: number; d: number; h: number }[] = [
  { n: 1, d: 2, h: 50 },
  { n: 1, d: 4, h: 25 },
  { n: 3, d: 4, h: 75 },
  { n: 1, d: 5, h: 20 },
  { n: 2, d: 5, h: 40 },
  { n: 3, d: 5, h: 60 },
  { n: 4, d: 5, h: 80 },
  { n: 1, d: 10, h: 10 },
  { n: 3, d: 10, h: 30 },
  { n: 7, d: 10, h: 70 },
  { n: 9, d: 10, h: 90 },
  { n: 1, d: 20, h: 5 },
  { n: 3, d: 20, h: 15 },
  { n: 7, d: 20, h: 35 },
];

function buildDecimalConvertQuestion(
  sequenceIndex: number,
  rng: () => number
): DecimalConvertQuestion {
  const entry = pickRandom(DECIMAL_CONVERT_POOL, rng);
  const gridSize: 10 | 100 = entry.h % 10 === 0 ? 10 : 100;
  const answerLabel = formatDecimalHundredths(entry.h);

  const preferred = [
    entry.d * 10, // mis. 1/4 -> 0,4
    entry.n * 10 + entry.d, // mis. 1/4 -> 0,14 atau 3/4 -> 0,34
    entry.n * 10, // mis. 1/2 -> 0,1
    Math.floor(entry.h / 10), // salah geser koma (0,5 -> 0,05)
    entry.h + 10,
    entry.h - 10,
    entry.h + 25,
    entry.h - 25,
    100 - entry.h,
  ].filter((val) => val >= 1 && val <= 99);

  const choices = buildIntChoices(
    entry.h,
    1,
    preferred,
    (val) => formatDecimalHundredths(val),
    rng
  );

  const fracStr = formatFraction(entry.n, entry.d);

  return {
    id: `${sequenceIndex}-decconv-${entry.n}-${entry.d}-${Math.floor(rng() * 100000)}`,
    key: `dec_conv:${fracStr}`,
    kind: 'decimal_convert',
    numerator: entry.n,
    denominator: entry.d,
    hundredths: entry.h,
    gridSize,
    prompt: `Ubah pecahan ${fracStr} menjadi bilangan desimal!`,
    shortSummary: `🔢 ${fracStr} dalam desimal`,
    helperFormula: `${entry.n} ÷ ${entry.d} = ${entry.h}/100`,
    explanation: `Ubah penyebut ke 100 (atau 10): ${fracStr} = ${entry.h}/100 = ${answerLabel}.`,
    answerValue: String(entry.h),
    answerLabel,
    choices,
  };
}

const TENTHS_POOL = [20, 30, 40, 50, 60, 70, 80, 120, 150, 180, 230, 250] as const;
const HUNDREDTHS_POOL = [15, 25, 35, 45, 55, 65, 75, 125, 135, 145, 175] as const;

function buildDecimalArithQuestion(
  sequenceIndex: number,
  rng: () => number
): DecimalArithQuestion {
  let operator: '+' | '-' = rng() < 0.55 ? '+' : '-';
  let a = 40;
  let b = 35;
  let res = 75;

  for (let attempt = 0; attempt < 30; attempt += 1) {
    const mixPrecision = rng() < 0.7;
    const rawA = mixPrecision
      ? pickRandom(rng() < 0.5 ? TENTHS_POOL : HUNDREDTHS_POOL, rng)
      : pickRandom(TENTHS_POOL, rng);
    const rawB = mixPrecision
      ? rawA % 10 === 0
        ? pickRandom(HUNDREDTHS_POOL, rng)
        : pickRandom(TENTHS_POOL, rng)
      : pickRandom(TENTHS_POOL, rng);
    const op: '+' | '-' = rng() < 0.55 ? '+' : '-';
    const left = op === '-' ? Math.max(rawA, rawB) : rawA;
    const right = op === '-' ? Math.min(rawA, rawB) : rawB;
    const candidate = op === '+' ? left + right : left - right;

    if (candidate >= 15 && candidate <= 450 && left !== right) {
      operator = op;
      a = left;
      b = right;
      res = candidate;
      break;
    }
  }

  const answerLabel = formatDecimalHundredths(res);
  const preferred: number[] = [
    res + 10,
    res - 10,
    res + 5,
    res - 5,
    res + 100,
    res - 100,
    res + 25,
    res - 25,
  ];

  // Jebakan salah meluruskan tanda koma (mis. 0,4 + 0,35 = 0,39)
  if (operator === '+' && (a % 10 === 0) !== (b % 10 === 0)) {
    const tenths = a % 10 === 0 ? Math.floor(a / 10) : Math.floor(b / 10);
    const hundredths = a % 10 === 0 ? b : a;
    preferred.unshift(hundredths + tenths);
  }

  const choices = buildIntChoices(
    res,
    5,
    preferred,
    (val) => formatDecimalHundredths(val),
    rng
  );

  const leftStr = formatDecimalHundredths(a);
  const rightStr = formatDecimalHundredths(b);
  const opLabel = operator === '+' ? '+' : '−';

  return {
    id: `${sequenceIndex}-decarith-${a}${operator}${b}-${Math.floor(rng() * 100000)}`,
    key: `dec_arith:${a}${operator}${b}`,
    kind: 'decimal_arith',
    operator,
    leftHundredths: a,
    rightHundredths: b,
    resultHundredths: res,
    prompt: `Hitung hasil ${leftStr} ${opLabel} ${rightStr} dengan meluruskan tanda koma!`,
    shortSummary: `➕ ${leftStr} ${opLabel} ${rightStr}`,
    helperFormula: `Sejajarkan tanda koma desimal saat menghitung bersusun`,
    explanation: `Luruskan tanda koma: ${leftStr} ${opLabel} ${rightStr} = ${answerLabel}.`,
    answerValue: String(res),
    answerLabel,
    choices,
  };
}

const PERCENT_GRID_VALUES = [10, 15, 20, 25, 30, 40, 50, 60, 75, 80, 90] as const;
const PERCENT_FRACTIONS: readonly { n: number; d: number; p: number }[] = [
  { n: 1, d: 2, p: 50 },
  { n: 1, d: 4, p: 25 },
  { n: 3, d: 4, p: 75 },
  { n: 1, d: 5, p: 20 },
  { n: 2, d: 5, p: 40 },
  { n: 3, d: 5, p: 60 },
  { n: 4, d: 5, p: 80 },
  { n: 3, d: 10, p: 30 },
  { n: 7, d: 10, p: 70 },
];

function buildPercentGridQuestion(
  sequenceIndex: number,
  rng: () => number
): PercentGridQuestion {
  const fromFraction = rng() < 0.45;
  if (fromFraction) {
    const entry = pickRandom(PERCENT_FRACTIONS, rng);
    const answerLabel = formatPercent(entry.p);
    const preferred = [
      100 - entry.p,
      entry.n * 10 + entry.d,
      entry.p + 10,
      entry.p - 10,
      entry.p + 5,
      entry.p - 5,
      entry.p + 15,
    ].filter((v) => v >= 5 && v <= 95);

    const choices = buildIntChoices(entry.p, 5, preferred, formatPercent, rng);
    const fracStr = formatFraction(entry.n, entry.d);

    return {
      id: `${sequenceIndex}-pctfrac-${entry.n}-${entry.d}-${Math.floor(rng() * 100000)}`,
      key: `pct_frac:${fracStr}`,
      kind: 'percent_grid',
      percent: entry.p,
      shadedCount: entry.p,
      promptMode: 'from_fraction',
      sourceFraction: { numerator: entry.n, denominator: entry.d },
      prompt: `Berapa persen (%) nilai dari pecahan ${fracStr} pada kotak 100 ini?`,
      shortSummary: `💯 ${fracStr} dalam persen`,
      helperFormula: `${fracStr} = ${entry.p}/100 = ${entry.p}%`,
      explanation: `Ubah menjadi per seratus: ${fracStr} = ${entry.p}/100, artinya ${answerLabel}.`,
      answerValue: String(entry.p),
      answerLabel,
      choices,
    };
  }

  const percent = pickRandom(PERCENT_GRID_VALUES, rng);
  const answerLabel = formatPercent(percent);
  const preferred = [
    100 - percent, // Komplemen bagian tidak diarsir
    percent + 5,
    percent - 5,
    percent + 10,
    percent - 10,
    percent + 15,
    percent - 15,
    percent + 20,
  ].filter((v) => v >= 5 && v <= 95);

  const choices = buildIntChoices(percent, 5, preferred, formatPercent, rng);

  return {
    id: `${sequenceIndex}-pctgrid-${percent}-${Math.floor(rng() * 100000)}`,
    key: `pct_grid:${percent}`,
    kind: 'percent_grid',
    percent,
    shadedCount: percent,
    promptMode: 'read_grid',
    prompt: 'Berapa persen (%) bagian yang diwarnai pada grid 100 kotak ini?',
    shortSummary: `💯 Persen grid 100 (${answerLabel})`,
    helperFormula: `Hitung baris penuh (×10%) + sisa kotak satuan`,
    explanation: `Ada ${percent} kotak berwarna dari 100 kotak satuan, sehingga nilainya ${answerLabel}.`,
    answerValue: String(percent),
    answerLabel,
    choices,
  };
}

const PERCENT_SHOP_ITEMS = [
  { name: 'Tas Sekolah', emoji: '🎒', price: 80000 },
  { name: 'Buku Paket', emoji: '📚', price: 40000 },
  { name: 'Tempat Pensil', emoji: '🖊️', price: 20000 },
  { name: 'Botol Minum', emoji: '🧴', price: 50000 },
  { name: 'Al-Qur’an Saku', emoji: '📖', price: 40000 },
  { name: 'Seragam Olahraga', emoji: '👕', price: 60000 },
] as const;

const PERCENT_COUNT_SCENARIOS = [
  { name: 'Buku Perpustakaan', emoji: '📚', base: 40, unit: 'buku' },
  { name: 'Siswa Kelas 5', emoji: '🎓', base: 40, unit: 'siswa' },
  { name: 'Bibit Tanaman', emoji: '🌱', base: 60, unit: 'bibit' },
  { name: 'Kue Kotak', emoji: '🧁', base: 80, unit: 'kue' },
  { name: 'Paket Sembako', emoji: '🧺', base: 100, unit: 'paket' },
  { name: 'Alat Tulis', emoji: '✏️', base: 20, unit: 'set' },
] as const;

const CLEAN_SHOP_PERCENTS = [10, 20, 25, 50, 75] as const;

function buildPercentValueQuestion(
  sequenceIndex: number,
  rng: () => number
): PercentValueQuestion {
  const isMoney = rng() < 0.5;
  if (isMoney) {
    const item = pickRandom(PERCENT_SHOP_ITEMS, rng);
    const percent = pickRandom(CLEAN_SHOP_PERCENTS, rng);
    const resultValue = Math.round((item.price * percent) / 100);
    const answerLabel = formatRupiah(resultValue);

    const preferred = [
      item.price - resultValue, // Tertukar potongan dengan harga sisa
      Math.round((item.price * (percent === 25 ? 20 : 25)) / 100),
      Math.round((item.price * (percent === 50 ? 25 : 50)) / 100),
      resultValue + 5000,
      resultValue - 5000 >= 1000 ? resultValue - 5000 : resultValue + 10000,
      resultValue + 2000,
    ].filter((v) => v >= 1000 && v < item.price);

    const choices = buildIntChoices(resultValue, 1000, preferred, formatRupiah, rng);

    return {
      id: `${sequenceIndex}-pctshop-${item.name}-${percent}-${Math.floor(rng() * 100000)}`,
      key: `pct_shop:${item.price}:${percent}`,
      kind: 'percent_value',
      percent,
      baseValue: item.price,
      resultValue,
      isMoney: true,
      itemName: item.name,
      itemEmoji: item.emoji,
      unitLabel: 'rupiah',
      prompt: `Harga ${item.name} ${formatRupiah(item.price)} mendapat diskon ${percent}%. Berapa besar potongannya?`,
      shortSummary: `${item.emoji} Diskon ${percent}% × ${formatRupiah(item.price)}`,
      helperFormula: `${percent}/100 × ${formatRupiah(item.price)} = ?`,
      explanation: `Potongan ${percent}% = ${percent}/100 × ${formatRupiah(item.price)} = ${answerLabel}.`,
      answerValue: String(resultValue),
      answerLabel,
      choices,
    };
  }

  const scenario = pickRandom(PERCENT_COUNT_SCENARIOS, rng);
  const validPercents = CLEAN_SHOP_PERCENTS.filter((p) => (scenario.base * p) % 100 === 0);
  const percent = pickRandom(validPercents, rng);
  const resultValue = Math.round((scenario.base * percent) / 100);
  const answerLabel = `${resultValue} ${scenario.unit}`;

  const preferred = [
    scenario.base - resultValue, // Tertukar sisa
    resultValue + 5,
    resultValue - 5 >= 2 ? resultValue - 5 : resultValue + 10,
    resultValue + 4,
    resultValue - 4 >= 2 ? resultValue - 4 : resultValue + 8,
    resultValue + 10,
    Math.round(scenario.base / 2),
  ].filter((v) => v >= 1 && v < scenario.base);

  const choices = buildIntChoices(
    resultValue,
    1,
    preferred,
    (val) => `${val} ${scenario.unit}`,
    rng
  );

  return {
    id: `${sequenceIndex}-pctval-${scenario.base}-${percent}-${scenario.unit}-${Math.floor(rng() * 100000)}`,
    key: `pct_val:${scenario.base}:${percent}:${scenario.unit}`,
    kind: 'percent_value',
    percent,
    baseValue: scenario.base,
    resultValue,
    isMoney: false,
    itemName: scenario.name,
    itemEmoji: scenario.emoji,
    unitLabel: scenario.unit,
    prompt: `Berapa ${percent}% dari ${scenario.base} ${scenario.unit} (${scenario.name})?`,
    shortSummary: `${scenario.emoji} ${percent}% dari ${scenario.base} ${scenario.unit}`,
    helperFormula: `${percent}/100 × ${scenario.base} = ?`,
    explanation: `${percent}% dari ${scenario.base} = ${percent}/100 × ${scenario.base} = ${answerLabel}.`,
    answerValue: String(resultValue),
    answerLabel,
    choices,
  };
}

function generateForConcreteLevel(
  level: Exclude<Grade5LevelId, 'mixed_grade5'>,
  sequenceIndex: number,
  rng: () => number
): Grade5Question {
  switch (level) {
    case 'kpk_fpb':
      return rng() < 0.5
        ? buildKpkQuestion(sequenceIndex, rng)
        : buildFpbQuestion(sequenceIndex, rng);
    case 'frac_equiv_simplify':
      return rng() < 0.5
        ? buildFracEquivQuestion(sequenceIndex, rng)
        : buildFracSimplifyQuestion(sequenceIndex, rng);
    case 'frac_diff_denom':
      return buildFracDiffOpQuestion(sequenceIndex, rng);
    case 'decimal_ops':
      return rng() < 0.5
        ? buildDecimalConvertQuestion(sequenceIndex, rng)
        : buildDecimalArithQuestion(sequenceIndex, rng);
    case 'percent_shop':
      return rng() < 0.45
        ? buildPercentGridQuestion(sequenceIndex, rng)
        : buildPercentValueQuestion(sequenceIndex, rng);
  }
}

const MIXED_POOL: readonly Exclude<Grade5LevelId, 'mixed_grade5'>[] = [
  'kpk_fpb',
  'frac_equiv_simplify',
  'frac_diff_denom',
  'decimal_ops',
  'percent_shop',
];

export function generateQuestion(
  level: Grade5LevelId,
  previousKey?: string,
  sequenceIndex = 0,
  rng: () => number = Math.random
): Grade5Question {
  const resolveLevel = (): Exclude<Grade5LevelId, 'mixed_grade5'> =>
    level === 'mixed_grade5' ? pickRandom(MIXED_POOL, rng) : level;

  let question = generateForConcreteLevel(resolveLevel(), sequenceIndex, rng);

  for (let attempt = 0; attempt < 16 && previousKey && question.key === previousKey; attempt += 1) {
    question = generateForConcreteLevel(resolveLevel(), sequenceIndex, rng);
  }

  return question;
}

export function generateQuestionDeck(
  level: Grade5LevelId,
  count: number,
  startPreviousKey?: string,
  startIndex = 1,
  rng: () => number = Math.random
): Grade5Question[] {
  const safeCount = Math.max(0, Math.floor(count));
  const deck: Grade5Question[] = [];
  let prevKey = startPreviousKey;

  for (let i = 0; i < safeCount; i += 1) {
    const question = generateQuestion(level, prevKey, startIndex + i, rng);
    deck.push(question);
    prevKey = question.key;
  }

  return deck;
}
