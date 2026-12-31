/** Zona waktu resmi sekolah. Semua aturan jam presensi memakai jam server di zona ini. */
export const SCHOOL_TIME_ZONE = 'Asia/Jakarta';

const pad = (value: number) => String(value).padStart(2, '0');

function jakartaParts(date: Date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: SCHOOL_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    weekday: 'short',
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const weekdayIndex = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(get('weekday')) + 1;
  return {
    year: Number(get('year')),
    month: Number(get('month')),
    day: Number(get('day')),
    hour: Number(get('hour')),
    minute: Number(get('minute')),
    isoDow: weekdayIndex, // 1 = Senin ... 7 = Minggu
  };
}

/** Tanggal hari ini di Asia/Jakarta dalam format YYYY-MM-DD. */
export function jakartaToday(date: Date = new Date()): string {
  const p = jakartaParts(date);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** Hari ISO (1 = Senin ... 7 = Minggu) di Asia/Jakarta. */
export function jakartaIsoDow(date: Date = new Date()): number {
  return jakartaParts(date).isoDow;
}

/** Hari ISO (1 = Senin … 7 = Minggu) untuk tanggal YYYY-MM-DD. */
export function isoDowOf(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay() || 7;
}

/** Sabtu atau Minggu untuk tanggal YYYY-MM-DD. */
export function isWeekendDate(date: string): boolean {
  return isoDowOf(date) > 5;
}

/** Bulan aktif (YYYY-MM) di Asia/Jakarta. */
export function jakartaMonth(date: Date = new Date()): string {
  const p = jakartaParts(date);
  return `${p.year}-${pad(p.month)}`;
}

/** Tahun kalender (YYYY) saat ini di Asia/Jakarta. */
export function jakartaYear(date: Date = new Date()): number {
  return jakartaParts(date).year;
}

const JAKARTA_UTC_OFFSET_MS = 7 * 60 * 60 * 1000;

/**
 * Jumlah milidetik dari `date` hingga tepat 00:00:00.000 WIB tanggal 1 Januari tahun berikutnya.
 * Asia/Jakarta (WIB) selalu UTC+7 tanpa DST.
 */
export function msUntilNextJakartaYear(date: Date = new Date()): number {
  const nextYear = jakartaYear(date) + 1;
  const nextNewYearUtcMs = Date.UTC(nextYear, 0, 1) - JAKARTA_UTC_OFFSET_MS;
  return Math.max(0, nextNewYearUtcMs - date.getTime());
}

/** Rentang tanggal [awal, akhir] untuk bulan YYYY-MM. */
export function monthRange(month: string): { start: string; end: string } {
  const [year, mon] = month.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, mon, 0)).getUTCDate();
  return { start: `${year}-${pad(mon)}-01`, end: `${year}-${pad(mon)}-${pad(lastDay)}` };
}

/** Nilai parameter URL untuk "semua" pada filter tahun/bulan. */
export const FILTER_ALL = 'semua';

/**
 * Filter riwayat per tahun & bulan dari `?tahun=YYYY|semua&bulan=MM|semua`.
 * Tanpa parameter = tahun & bulan dari `today` (YYYY-MM-DD); `semua` = tanpa batas
 * (tahun `semua` ⇒ bulan juga null). Nilai tak valid jatuh ke default.
 */
export function resolveMonthYearFilter(
  params: { tahun?: string; bulan?: string },
  today: string
): { year: string | null; month: string | null } {
  const todayYear = today.slice(0, 4);
  const todayMonth = today.slice(5, 7);
  const year = params.tahun === FILTER_ALL ? null : /^\d{4}$/.test(params.tahun ?? '') ? (params.tahun as string) : todayYear;
  if (!year) return { year: null, month: null };
  const month =
    params.bulan === FILTER_ALL
      ? null
      : /^(0[1-9]|1[0-2])$/.test(params.bulan ?? '')
        ? (params.bulan as string)
        : year === todayYear
          ? todayMonth
          : null;
  return { year, month };
}

/** Geser tanggal YYYY-MM-DD sebanyak `delta` hari. */
export function addDays(date: string, delta: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

/** Semua tanggal dalam [start, end], format YYYY-MM-DD. Kosong bila end < start. */
export function datesBetween(start: string, end: string): string[] {
  const result: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) result.push(d);
  return result;
}

/** Hari kerja (Senin–Jumat) dalam [start, end]. */
export function workdaysBetween(start: string, end: string): string[] {
  return datesBetween(start, end).filter((d) => !isWeekendDate(d));
}

/** Tujuh tanggal (Senin–Minggu) minggu berjalan di Asia/Jakarta. */
export function jakartaWeekDates(date: Date = new Date()): string[] {
  const monday = addDays(jakartaToday(date), 1 - jakartaIsoDow(date));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** Geser bulan YYYY-MM sebanyak `delta` bulan. */
export function shiftMonth(month: string, delta: number): string {
  const [year, mon] = month.split('-').map(Number);
  const d = new Date(Date.UTC(year, mon - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

/** Nama bulan YYYY-MM, mis. "Desember 2026". */
export function formatMonth(month: string): string {
  const [year, mon] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, mon - 1, 1))
  );
}

export const DAY_LABELS: Record<number, string> = {
  1: 'Senin',
  2: 'Selasa',
  3: 'Rabu',
  4: 'Kamis',
  5: 'Jumat',
  6: 'Sabtu',
  7: 'Minggu',
};

/** "08:00:00" -> "08.00" */
export function formatTime(time: string | null | undefined): string {
  if (!time) return '-';
  return time.slice(0, 5).replace(':', '.');
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: SCHOOL_TIME_ZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: SCHOOL_TIME_ZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value.length === 10 ? `${value}T00:00:00+07:00` : value));
}
