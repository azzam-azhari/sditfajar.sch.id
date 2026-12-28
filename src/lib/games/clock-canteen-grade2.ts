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

export type ClockCanteenLevelId =
  | 'clock_exact'
  | 'clock_half_quarter'
  | 'clock_duration'
  | 'money_count'
  | 'canteen_buy'
  | 'mixed_grade2';

export type ClockPeriod = 'Pagi' | 'Siang' | 'Sore' | 'Malam';

export type RupiahDenominationId =
  | 'coin_500'
  | 'coin_1000'
  | 'note_1000'
  | 'note_2000'
  | 'note_5000'
  | 'note_10000';

export interface RupiahDenomination {
  id: RupiahDenominationId;
  value: number;
  kind: 'coin' | 'note';
  label: string;
}

export interface CanteenItem {
  id: string;
  name: string;
  price: number;
  emoji: string;
  category: 'jajanan' | 'alat_tulis';
}

export interface QuestionChoice {
  value: string;
  label: string;
}

export interface ClockCanteenLevelConfig {
  id: ClockCanteenLevelId;
  title: string;
  subtitle: string;
  badge: 'Pemula' | 'Mahir' | 'Tantangan';
  example: string;
  accentClass: string;
  isMoneyFocused: boolean;
}

interface QuestionBase {
  id: string;
  key: string;
  prompt: string;
  shortSummary: string;
  explanation: string;
  answerValue: string;
  answerLabel: string;
  choices: QuestionChoice[];
  isMoneyQuestion: boolean;
}

export interface ClockExactOrQuarterQuestion extends QuestionBase {
  kind: 'clock';
  hour: number;
  minute: number;
  activityLabel: string;
  activityEmoji: string;
  periodLabel: ClockPeriod;
}

export interface ClockDurationQuestion extends QuestionBase {
  kind: 'clock_duration';
  hour: number;
  minute: number;
  deltaMinutes: number;
  durationLabel: string;
  endHour: number;
  endMinute: number;
}

export interface MoneyCountQuestion extends QuestionBase {
  kind: 'money_count';
  denominations: RupiahDenomination[];
  helperFormula: string;
}

export interface CanteenTotalQuestion extends QuestionBase {
  kind: 'canteen_total';
  items: [CanteenItem, CanteenItem];
  helperFormula: string;
}

export interface CanteenChangeQuestion extends QuestionBase {
  kind: 'canteen_change';
  item: CanteenItem;
  paidDenomination: RupiahDenomination;
  helperFormula: string;
}

export type ClockCanteenQuestion =
  | ClockExactOrQuarterQuestion
  | ClockDurationQuestion
  | MoneyCountQuestion
  | CanteenTotalQuestion
  | CanteenChangeQuestion;

export interface ClockCanteenAnswerRecord {
  question: ClockCanteenQuestion;
  selectedValue: string;
  selectedLabel: string;
  isCorrect: boolean;
  pointsEarned: number;
}

export const RUPIAH_DENOMINATIONS: readonly RupiahDenomination[] = [
  { id: 'coin_500', value: 500, kind: 'coin', label: 'Rp500' },
  { id: 'coin_1000', value: 1000, kind: 'coin', label: 'Rp1.000' },
  { id: 'note_1000', value: 1000, kind: 'note', label: 'Rp1.000' },
  { id: 'note_2000', value: 2000, kind: 'note', label: 'Rp2.000' },
  { id: 'note_5000', value: 5000, kind: 'note', label: 'Rp5.000' },
  { id: 'note_10000', value: 10000, kind: 'note', label: 'Rp10.000' },
];

const DENOM_BY_ID: Record<RupiahDenominationId, RupiahDenomination> = {
  coin_500: RUPIAH_DENOMINATIONS[0],
  coin_1000: RUPIAH_DENOMINATIONS[1],
  note_1000: RUPIAH_DENOMINATIONS[2],
  note_2000: RUPIAH_DENOMINATIONS[3],
  note_5000: RUPIAH_DENOMINATIONS[4],
  note_10000: RUPIAH_DENOMINATIONS[5],
};

export const CANTEEN_ITEMS: readonly CanteenItem[] = [
  { id: 'air_mineral', name: 'Air Mineral', price: 2000, emoji: '💧', category: 'jajanan' },
  { id: 'roti_cokelat', name: 'Roti Cokelat', price: 3000, emoji: '🍞', category: 'jajanan' },
  { id: 'susu_kotak', name: 'Susu Kotak', price: 4000, emoji: '🥛', category: 'jajanan' },
  { id: 'pisang', name: 'Pisang Segar', price: 1500, emoji: '🍌', category: 'jajanan' },
  { id: 'kurma_cup', name: 'Kurma Cup', price: 3500, emoji: '🌴', category: 'jajanan' },
  { id: 'onigiri', name: 'Onigiri', price: 5000, emoji: '🍙', category: 'jajanan' },
  { id: 'jus_jeruk', name: 'Jus Jeruk', price: 4500, emoji: '🧃', category: 'jajanan' },
  { id: 'apel_segar', name: 'Apel Segar', price: 2500, emoji: '🍎', category: 'jajanan' },
  { id: 'pensil', name: 'Pensil', price: 1500, emoji: '✏️', category: 'alat_tulis' },
  { id: 'penghapus', name: 'Penghapus', price: 1000, emoji: '🧼', category: 'alat_tulis' },
  { id: 'buku_tulis', name: 'Buku Tulis', price: 3500, emoji: '📓', category: 'alat_tulis' },
  { id: 'penggaris', name: 'Penggaris', price: 2500, emoji: '📏', category: 'alat_tulis' },
];

interface ActivityContext {
  label: string;
  emoji: string;
  period: ClockPeriod;
}

const SDIT_HOUR_ACTIVITIES: Record<number, ActivityContext> = {
  1: { label: 'Pulang Sekolah', emoji: '🏠', period: 'Siang' },
  2: { label: 'Tidur Siang', emoji: '😴', period: 'Siang' },
  3: { label: 'Shalat Ashar', emoji: '🕌', period: 'Sore' },
  4: { label: 'Mengaji Sore', emoji: '📚', period: 'Sore' },
  5: { label: 'Shalat Subuh', emoji: '🌅', period: 'Pagi' },
  6: { label: 'Berangkat Sekolah', emoji: '🎒', period: 'Pagi' },
  7: { label: 'Talaqqi Pagi', emoji: '📖', period: 'Pagi' },
  8: { label: 'Belajar di Kelas', emoji: '✏️', period: 'Pagi' },
  9: { label: 'Shalat Dhuha', emoji: '🤲', period: 'Pagi' },
  10: { label: 'Istirahat Kantin', emoji: '🍎', period: 'Pagi' },
  11: { label: 'Belajar Lagi', emoji: '📝', period: 'Siang' },
  12: { label: 'Shalat Dzuhur', emoji: '☀️', period: 'Siang' },
};

const DURATION_OPTIONS = [
  { deltaMinutes: 30, label: '30 menit' },
  { deltaMinutes: 60, label: '1 jam' },
  { deltaMinutes: 120, label: '2 jam' },
  { deltaMinutes: 180, label: '3 jam' },
] as const;

export const CLOCK_CANTEEN_LEVELS: readonly ClockCanteenLevelConfig[] = [
  {
    id: 'clock_exact',
    title: 'Jam Tepat',
    subtitle: 'Membaca jam tepat pukul 01.00 sampai 12.00',
    badge: 'Pemula',
    example: '07.00',
    accentClass:
      'from-sky-400/20 to-cyan-400/20 border-sky-400/50 text-sky-700 dark:text-sky-300',
    isMoneyFocused: false,
  },
  {
    id: 'clock_half_quarter',
    title: 'Jam ½ & ¼',
    subtitle: 'Membaca jarum menit :15, :30, dan :45',
    badge: 'Mahir',
    example: '07.30',
    accentClass:
      'from-indigo-400/20 to-blue-400/20 border-indigo-400/50 text-indigo-700 dark:text-indigo-300',
    isMoneyFocused: false,
  },
  {
    id: 'clock_duration',
    title: 'Lama Waktu',
    subtitle: 'Menentukan jam selesai setelah +30 menit / +1–3 jam',
    badge: 'Mahir',
    example: '+2 jam',
    accentClass:
      'from-violet-400/20 to-purple-400/20 border-violet-400/50 text-violet-700 dark:text-violet-300',
    isMoneyFocused: false,
  },
  {
    id: 'money_count',
    title: 'Hitung Uang Rupiah',
    subtitle: 'Menjumlah koin Rp500–Rp1.000 & kertas hingga Rp10.000',
    badge: 'Pemula',
    example: 'Rp4.500',
    accentClass:
      'from-emerald-400/20 to-teal-400/20 border-emerald-400/50 text-emerald-700 dark:text-emerald-300',
    isMoneyFocused: true,
  },
  {
    id: 'canteen_buy',
    title: 'Belanja & Kembalian',
    subtitle: 'Hitung total 2 barang & kembalian di Kantin Kejujuran',
    badge: 'Mahir',
    example: 'Kembalian?',
    accentClass:
      'from-amber-400/20 to-orange-400/20 border-amber-400/50 text-amber-700 dark:text-amber-300',
    isMoneyFocused: true,
  },
  {
    id: 'mixed_grade2',
    title: 'Campuran Jam & Kantin',
    subtitle: 'Gabungan seru semua materi Kelas 2',
    badge: 'Tantangan',
    example: 'Jam & Rp',
    accentClass:
      'from-rose-400/20 to-pink-400/20 border-rose-400/50 text-rose-700 dark:text-rose-300',
    isMoneyFocused: false,
  },
];

export function getLevelConfig(level: ClockCanteenLevelId): ClockCanteenLevelConfig {
  return CLOCK_CANTEEN_LEVELS.find((item) => item.id === level) ?? CLOCK_CANTEEN_LEVELS[0];
}

export function formatClockTime(hour: number, minute: number): string {
  const safeHour = ((Math.floor(hour) - 1 + 120) % 12) + 1;
  const safeMinute = ((Math.floor(minute) % 60) + 60) % 60;
  return `${String(safeHour).padStart(2, '0')}.${String(safeMinute).padStart(2, '0')}`;
}

export function formatRupiah(amount: number): string {
  const safe = Math.max(0, Math.round(amount));
  const formatted = String(safe).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `Rp${formatted}`;
}

export function calculateClockAngles(
  hour: number,
  minute: number
): { hourAngle: number; minuteAngle: number } {
  const normalizedHour = ((hour % 12) + 12) % 12;
  const normalizedMinute = ((minute % 60) + 60) % 60;
  return {
    hourAngle: normalizedHour * 30 + normalizedMinute * 0.5,
    minuteAngle: normalizedMinute * 6,
  };
}

export function addMinutesToClock(
  hour: number,
  minute: number,
  deltaMinutes: number
): { hour: number; minute: number } {
  const normalizedHour = ((Math.floor(hour) % 12) + 12) % 12;
  const normalizedMinute = ((Math.floor(minute) % 60) + 60) % 60;
  const startTotal = normalizedHour * 60 + normalizedMinute;
  const wrapped = (((startTotal + Math.round(deltaMinutes)) % 720) + 720) % 720;
  const nextHourRaw = Math.floor(wrapped / 60);
  return {
    hour: nextHourRaw === 0 ? 12 : nextHourRaw,
    minute: wrapped % 60,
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

function buildClockExactChoices(answerHour: number, rng: () => number): QuestionChoice[] {
  const picked = new Set<string>([formatClockTime(answerHour, 0)]);
  const offsets = shuffle([1, -1, 2, -2, 3, -3, 4, -4, 5, 6], rng);

  for (const offset of offsets) {
    if (picked.size >= 4) break;
    const candidateHour = ((answerHour - 1 + offset + 12) % 12) + 1;
    picked.add(formatClockTime(candidateHour, 0));
  }

  return shuffle(
    Array.from(picked).map((val) => ({ value: val, label: val })),
    rng
  );
}

function buildClockQuarterChoices(
  answerHour: number,
  answerMinute: number,
  rng: () => number
): QuestionChoice[] {
  const answer = formatClockTime(answerHour, answerMinute);
  const picked = new Set<string>([answer]);

  const nextHour = (answerHour % 12) + 1;
  const prevHour = ((answerHour - 2 + 12) % 12) + 1;

  // Jebakan klasik Kelas 2: salah baca +1 jam / -1 jam saat jarum pendek di antara dua angka
  const candidateTimes: Array<{ hour: number; minute: number }> = shuffle(
    [
      { hour: nextHour, minute: answerMinute },
      { hour: answerHour, minute: (answerMinute + 30) % 60 },
      { hour: answerHour, minute: (answerMinute + 15) % 60 },
      { hour: answerHour, minute: (answerMinute + 45) % 60 },
      { hour: prevHour, minute: answerMinute },
      { hour: nextHour, minute: 0 },
    ],
    rng
  );

  // Pastikan jebakan +1 jam ikut masuk bila menit != 0
  if (answerMinute !== 0) {
    picked.add(formatClockTime(nextHour, answerMinute));
  }

  for (const cand of candidateTimes) {
    if (picked.size >= 4) break;
    picked.add(formatClockTime(cand.hour, cand.minute));
  }

  let step = 1;
  while (picked.size < 4) {
    const h = ((answerHour - 1 + step) % 12) + 1;
    picked.add(formatClockTime(h, answerMinute));
    step += 1;
  }

  return shuffle(
    Array.from(picked).map((val) => ({ value: val, label: val })),
    rng
  );
}

function buildClockDurationChoices(
  endHour: number,
  endMinute: number,
  startHour: number,
  startMinute: number,
  rng: () => number
): QuestionChoice[] {
  const answer = formatClockTime(endHour, endMinute);
  const picked = new Set<string>([answer]);

  const candidates = shuffle(
    [
      addMinutesToClock(endHour, endMinute, 30),
      addMinutesToClock(endHour, endMinute, -30),
      addMinutesToClock(endHour, endMinute, 60),
      addMinutesToClock(endHour, endMinute, -60),
      addMinutesToClock(endHour, endMinute, 120),
      addMinutesToClock(endHour, endMinute, -120),
      { hour: startHour, minute: startMinute },
    ],
    rng
  );

  for (const cand of candidates) {
    if (picked.size >= 4) break;
    const formatted = formatClockTime(cand.hour, cand.minute);
    picked.add(formatted);
  }

  let step = 1;
  while (picked.size < 4) {
    const c = addMinutesToClock(endHour, endMinute, step * 60);
    picked.add(formatClockTime(c.hour, c.minute));
    step += 1;
  }

  return shuffle(
    Array.from(picked).map((val) => ({ value: val, label: val })),
    rng
  );
}

function buildMoneyChoices(
  answer: number,
  minValue: number,
  maxValueExclusive: number,
  rng: () => number
): QuestionChoice[] {
  const picked = new Set<number>([answer]);
  const offsets = shuffle([500, -500, 1000, -1000, 1500, -1500, 2000, -2000, 2500, -2500, 3000], rng);

  for (const offset of offsets) {
    if (picked.size >= 4) break;
    const cand = answer + offset;
    if (cand >= minValue && cand < maxValueExclusive && cand % 500 === 0) {
      picked.add(cand);
    }
  }

  let candidate = minValue;
  while (picked.size < 4 && candidate < maxValueExclusive) {
    picked.add(candidate);
    candidate += 500;
  }

  return shuffle(
    Array.from(picked).map((val) => ({
      value: String(val),
      label: formatRupiah(val),
    })),
    rng
  );
}

function buildClockExactQuestion(
  sequenceIndex: number,
  rng: () => number
): ClockExactOrQuarterQuestion {
  const hour = randomInt(1, 12, rng);
  const minute = 0;
  const activity = SDIT_HOUR_ACTIVITIES[hour];
  const answer = formatClockTime(hour, minute);

  return {
    id: `${sequenceIndex}-clock-exact-${answer}-${Math.floor(rng() * 100000)}`,
    key: `clock_exact:${answer}`,
    kind: 'clock',
    hour,
    minute,
    activityLabel: activity.label,
    activityEmoji: activity.emoji,
    periodLabel: activity.period,
    prompt: 'Pukul berapa yang ditunjukkan jam ini?',
    shortSummary: `${activity.emoji} ${activity.label} (${activity.period})`,
    explanation: `Jarum pendek menunjuk angka ${hour} dan jarum panjang di angka 12, artinya tepat pukul ${answer}.`,
    answerValue: answer,
    answerLabel: answer,
    choices: buildClockExactChoices(hour, rng),
    isMoneyQuestion: false,
  };
}

function buildClockQuarterQuestion(
  sequenceIndex: number,
  rng: () => number
): ClockExactOrQuarterQuestion {
  const hour = randomInt(1, 12, rng);
  const minute = rng() < 0.8 ? pickRandom([15, 30, 45], rng) : 0;
  const activity = SDIT_HOUR_ACTIVITIES[hour];
  const answer = formatClockTime(hour, minute);
  const nextHour = (hour % 12) + 1;

  let explanation = `Jarum pendek di angka ${hour} dan jarum panjang di angka 12, artinya pukul ${answer}.`;
  if (minute === 15) {
    explanation = `Jarum pendek lewat sedikit dari ${hour} dan jarum panjang di angka 3 (15 menit), artinya pukul ${answer}.`;
  } else if (minute === 30) {
    explanation = `Jarum pendek di tengah antara ${hour} dan ${nextHour}, jarum panjang di angka 6 (30 menit), jadi pukul ${answer}.`;
  } else if (minute === 45) {
    explanation = `Jarum pendek hampir di angka ${nextHour} tapi belum sampai, jarum panjang di angka 9 (45 menit), jadi pukul ${answer}.`;
  }

  return {
    id: `${sequenceIndex}-clock-q-${answer}-${Math.floor(rng() * 100000)}`,
    key: `clock_q:${answer}`,
    kind: 'clock',
    hour,
    minute,
    activityLabel: activity.label,
    activityEmoji: activity.emoji,
    periodLabel: activity.period,
    prompt: 'Pukul berapa yang ditunjukkan jam ini?',
    shortSummary: `🕒 Jam ${answer} · ${activity.period}`,
    explanation,
    answerValue: answer,
    answerLabel: answer,
    choices: buildClockQuarterChoices(hour, minute, rng),
    isMoneyQuestion: false,
  };
}

function buildClockDurationQuestion(
  sequenceIndex: number,
  rng: () => number
): ClockDurationQuestion {
  const hour = randomInt(1, 12, rng);
  const minute = rng() < 0.55 ? 0 : 30;
  const duration = pickRandom(DURATION_OPTIONS, rng);
  const end = addMinutesToClock(hour, minute, duration.deltaMinutes);
  const startLabel = formatClockTime(hour, minute);
  const endLabel = formatClockTime(end.hour, end.minute);

  return {
    id: `${sequenceIndex}-clock-dur-${startLabel}-${duration.deltaMinutes}-${Math.floor(rng() * 100000)}`,
    key: `clock_dur:${startLabel}+${duration.deltaMinutes}`,
    kind: 'clock_duration',
    hour,
    minute,
    deltaMinutes: duration.deltaMinutes,
    durationLabel: duration.label,
    endHour: end.hour,
    endMinute: end.minute,
    prompt: `Sekarang pukul seperti di jam. Pukul berapa setelah ${duration.label}?`,
    shortSummary: `⏱️ ${startLabel} + ${duration.label}`,
    explanation: `Mulai pukul ${startLabel}, maju ${duration.label} menjadi pukul ${endLabel}.`,
    answerValue: endLabel,
    answerLabel: endLabel,
    choices: buildClockDurationChoices(end.hour, end.minute, hour, minute, rng),
    isMoneyQuestion: false,
  };
}

function sortDenominationsDesc(denoms: RupiahDenomination[]): RupiahDenomination[] {
  return [...denoms].sort((a, b) => {
    if (b.value !== a.value) return b.value - a.value;
    // Utamakan uang kertas sebelum koin jika nominal sama (Rp1.000)
    if (a.kind === b.kind) return 0;
    return a.kind === 'note' ? -1 : 1;
  });
}

function buildMoneyCountQuestion(sequenceIndex: number, rng: () => number): MoneyCountQuestion {
  const pool: RupiahDenominationId[] = [
    'coin_500',
    'coin_1000',
    'note_1000',
    'note_2000',
    'note_5000',
    'note_10000',
  ];

  let picked: RupiahDenomination[] = [];
  let total = 0;

  for (let attempt = 0; attempt < 30; attempt += 1) {
    const count = randomInt(2, 4, rng);
    const candidate: RupiahDenomination[] = [];
    for (let i = 0; i < count; i += 1) {
      const id = pickRandom(pool, rng);
      candidate.push(DENOM_BY_ID[id]);
    }
    const sum = candidate.reduce((acc, d) => acc + d.value, 0);
    if (sum >= 1500 && sum <= 15000 && sum % 500 === 0) {
      picked = sortDenominationsDesc(candidate);
      total = sum;
      break;
    }
  }

  // Fallback aman bila RNG ekstrem
  if (picked.length === 0) {
    picked = [DENOM_BY_ID.note_2000, DENOM_BY_ID.note_1000, DENOM_BY_ID.coin_500];
    total = 3500;
  }

  const answerLabel = formatRupiah(total);
  const formulaTerms = picked.map((d) => formatRupiah(d.value)).join(' + ');
  const keyIds = picked.map((d) => d.id).join('+');

  return {
    id: `${sequenceIndex}-money-${total}-${Math.floor(rng() * 100000)}`,
    key: `money:${keyIds}`,
    kind: 'money_count',
    denominations: picked,
    helperFormula: `${formulaTerms} = ?`,
    prompt: 'Berapa jumlah seluruh uang ini?',
    shortSummary: `💰 ${formulaTerms}`,
    explanation: `Jumlahkan dari yang terbesar: ${formulaTerms} = ${answerLabel}.`,
    answerValue: String(total),
    answerLabel,
    choices: buildMoneyChoices(total, 500, 20000, rng),
    isMoneyQuestion: true,
  };
}

function buildCanteenTotalQuestion(
  sequenceIndex: number,
  rng: () => number
): CanteenTotalQuestion {
  const firstIdx = randomInt(0, CANTEEN_ITEMS.length - 1, rng);
  let secondIdx = randomInt(0, CANTEEN_ITEMS.length - 1, rng);
  while (secondIdx === firstIdx) {
    secondIdx = randomInt(0, CANTEEN_ITEMS.length - 1, rng);
  }

  const item1 = CANTEEN_ITEMS[firstIdx];
  const item2 = CANTEEN_ITEMS[secondIdx];
  const total = item1.price + item2.price;
  const answerLabel = formatRupiah(total);
  const helperFormula = `${formatRupiah(item1.price)} + ${formatRupiah(item2.price)} = ?`;
  const pairKey = [item1.id, item2.id].sort().join('+');

  return {
    id: `${sequenceIndex}-canteen-total-${pairKey}-${Math.floor(rng() * 100000)}`,
    key: `canteen_total:${pairKey}`,
    kind: 'canteen_total',
    items: [item1, item2],
    helperFormula,
    prompt: 'Berapa total harga kedua barang ini?',
    shortSummary: `${item1.emoji} ${item1.name} + ${item2.emoji} ${item2.name}`,
    explanation: `${item1.name} (${formatRupiah(item1.price)}) + ${item2.name} (${formatRupiah(item2.price)}) = ${answerLabel}.`,
    answerValue: String(total),
    answerLabel,
    choices: buildMoneyChoices(total, 1500, 18000, rng),
    isMoneyQuestion: true,
  };
}

function buildCanteenChangeQuestion(
  sequenceIndex: number,
  rng: () => number
): CanteenChangeQuestion {
  const item = pickRandom(CANTEEN_ITEMS, rng);
  // Batasi pecahan bayar ke Rp5.000 atau Rp10.000 agar selalu ada >= 4 opsi kembalian unik
  // yang memenuhi syarat: kelipatan 500, >= 500, dan < paidAmount.
  const validPaymentNotes: RupiahDenomination[] = [];
  if (item.price <= 4500) validPaymentNotes.push(DENOM_BY_ID.note_5000);
  if (item.price < 10000) validPaymentNotes.push(DENOM_BY_ID.note_10000);

  const paidDenomination = pickRandom(validPaymentNotes, rng);
  const change = paidDenomination.value - item.price;
  const answerLabel = formatRupiah(change);
  const helperFormula = `${formatRupiah(paidDenomination.value)} − ${formatRupiah(item.price)} = ?`;

  return {
    id: `${sequenceIndex}-canteen-change-${item.id}-${paidDenomination.value}-${Math.floor(rng() * 100000)}`,
    key: `canteen_change:${item.id}:${paidDenomination.value}`,
    kind: 'canteen_change',
    item,
    paidDenomination,
    helperFormula,
    prompt: `Beli ${item.name}, bayar ${formatRupiah(paidDenomination.value)}. Berapa kembaliannya?`,
    shortSummary: `${item.emoji} ${item.name} (${formatRupiah(item.price)}) · bayar ${formatRupiah(paidDenomination.value)}`,
    explanation: `${formatRupiah(paidDenomination.value)} − ${formatRupiah(item.price)} = ${answerLabel} kembalian.`,
    answerValue: String(change),
    answerLabel,
    choices: buildMoneyChoices(change, 500, paidDenomination.value, rng),
    isMoneyQuestion: true,
  };
}

function generateForConcreteLevel(
  level: Exclude<ClockCanteenLevelId, 'mixed_grade2'>,
  sequenceIndex: number,
  rng: () => number
): ClockCanteenQuestion {
  switch (level) {
    case 'clock_exact':
      return buildClockExactQuestion(sequenceIndex, rng);
    case 'clock_half_quarter':
      return buildClockQuarterQuestion(sequenceIndex, rng);
    case 'clock_duration':
      return buildClockDurationQuestion(sequenceIndex, rng);
    case 'money_count':
      return buildMoneyCountQuestion(sequenceIndex, rng);
    case 'canteen_buy':
      return rng() < 0.5
        ? buildCanteenTotalQuestion(sequenceIndex, rng)
        : buildCanteenChangeQuestion(sequenceIndex, rng);
  }
}

const MIXED_POOL: readonly Exclude<ClockCanteenLevelId, 'mixed_grade2'>[] = [
  'clock_exact',
  'clock_half_quarter',
  'clock_duration',
  'money_count',
  'canteen_buy',
];

export function generateQuestion(
  level: ClockCanteenLevelId,
  previousKey?: string,
  sequenceIndex = 0,
  rng: () => number = Math.random
): ClockCanteenQuestion {
  const resolveLevel = (): Exclude<ClockCanteenLevelId, 'mixed_grade2'> =>
    level === 'mixed_grade2' ? pickRandom(MIXED_POOL, rng) : level;

  let question = generateForConcreteLevel(resolveLevel(), sequenceIndex, rng);

  for (let attempt = 0; attempt < 16 && previousKey && question.key === previousKey; attempt += 1) {
    question = generateForConcreteLevel(resolveLevel(), sequenceIndex, rng);
  }

  return question;
}

export function generateQuestionDeck(
  level: ClockCanteenLevelId,
  count: number,
  startPreviousKey?: string,
  startIndex = 1,
  rng: () => number = Math.random
): ClockCanteenQuestion[] {
  const safeCount = Math.max(0, Math.floor(count));
  const deck: ClockCanteenQuestion[] = [];
  let prevKey = startPreviousKey;

  for (let i = 0; i < safeCount; i += 1) {
    const question = generateQuestion(level, prevKey, startIndex + i, rng);
    deck.push(question);
    prevKey = question.key;
  }

  return deck;
}
