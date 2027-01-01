import { SCHOOL_TIME_ZONE, jakartaToday } from '@/lib/date';

/** Prefix ringkas untuk QR Alphanumeric Mode (Version 1, 21×21 blok besar — sangat cepat dipindai). */
export const STUDENT_QR_SHORT_PREFIX = 'SF:';
export const STUDENT_QR_SHORT_LEN = 12;

/** Prefix lama (tetap didukung agar kartu yang sudah dicetak tetap terbaca). */
export const STUDENT_QR_PREFIX = 'SDITFAJAR:STU:';

export const DEFAULT_QR_CHECK_IN_DEADLINE = '07:00';
export const TIME_HHMM_RE = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

export type ParsedStudentQr =
  | { kind: 'short_token'; value: string }
  | { kind: 'token'; value: string }
  | { kind: 'nis'; value: string };

export interface QrCheckInEvaluation {
  status: 'on_time' | 'late';
  lateMinutes: number;
  jakartaTime: string;
  jakartaDate: string;
}

const pad = (value: number) => String(value).padStart(2, '0');

export function normalizeQrDeadline(deadline?: string | null): string {
  const trimmed = (deadline ?? '').trim();
  return TIME_HHMM_RE.test(trimmed) ? trimmed : DEFAULT_QR_CHECK_IN_DEADLINE;
}

/**
 * Menghasilkan payload QR Code siswa ultra-ringkas (15 karakter huruf kapital):
 * `SF:<12-HEX-KAPITAL>`. Format ini memakai Alphanumeric Mode sehingga QR yang
 * dihasilkan hanya **Version 1 (21×21 modul besar)** — sangat mudah & cepat
 * dibaca kamera USB maupun kamera HP.
 */
export function encodeStudentQrPayload(qrToken: string): string {
  const cleaned = qrToken.trim();
  if (/^[a-fA-F0-9]{12,}$/.test(cleaned)) {
    return `${STUDENT_QR_SHORT_PREFIX}${cleaned.slice(0, STUDENT_QR_SHORT_LEN).toUpperCase()}`;
  }
  return `${STUDENT_QR_PREFIX}${cleaned}`;
}

/**
 * Mengurai hasil scan QR Code atau input scanner USB/manual.
 * Mendukung:
 * 1. Format ringkas baru `SF:<12-hex>` (QR Version 1 super cepat)
 * 2. Format lama `SDITFAJAR:STU:<token>` (kompatibel mundur)
 * 3. Token hex mentah (32–128 karakter)
 * 4. Fallback NIS angka (4–20 digit) untuk input manual/cadangan
 */
export function parseStudentQrPayload(raw: string): ParsedStudentQr | null {
  const cleaned = raw.trim();
  if (!cleaned) return null;

  const upper = cleaned.toUpperCase();
  if (upper.startsWith(STUDENT_QR_SHORT_PREFIX)) {
    const body = cleaned.slice(STUDENT_QR_SHORT_PREFIX.length).trim();
    if (/^[a-fA-F0-9]{12}$/.test(body)) {
      return { kind: 'short_token', value: body.toLowerCase() };
    }
    if (/^[a-zA-Z0-9_-]{8,128}$/.test(body)) {
      return { kind: 'token', value: body };
    }
    return null;
  }

  if (upper.startsWith(STUDENT_QR_PREFIX)) {
    const token = cleaned.slice(STUDENT_QR_PREFIX.length).trim();
    if (/^[a-zA-Z0-9_-]{8,128}$/.test(token)) {
      return { kind: 'token', value: token };
    }
    return null;
  }

  if (/^[a-fA-F0-9]{32,128}$/.test(cleaned)) {
    return { kind: 'token', value: cleaned.toLowerCase() };
  }

  if (/^\d{4,20}$/.test(cleaned)) {
    return { kind: 'nis', value: cleaned };
  }

  return null;
}

function getJakartaClockParts(date: Date): { hour: number; minute: number; second: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: SCHOOL_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return {
    hour: get('hour'),
    minute: get('minute'),
    second: get('second'),
  };
}

/**
 * Menilai status masuk QR murid di zona waktu `Asia/Jakarta` (WIB).
 * - Jam `<= deadline` (mis. sampai `07:00:59`) dinilai `on_time` (Tepat Waktu)
 * - Jam `> deadline` (mulai `07:01:00`) dinilai `late` (Terlambat) beserta selisih menit.
 */
export function evaluateQrCheckInStatus(
  now: Date = new Date(),
  deadlineHHMM: string = DEFAULT_QR_CHECK_IN_DEADLINE
): QrCheckInEvaluation {
  const validDeadline = normalizeQrDeadline(deadlineHHMM);
  const [deadlineHour, deadlineMinute] = validDeadline.split(':').map(Number);
  const deadlineTotalMinutes = deadlineHour * 60 + deadlineMinute;

  const { hour, minute } = getJakartaClockParts(now);
  const currentTotalMinutes = hour * 60 + minute;

  const isLate = currentTotalMinutes > deadlineTotalMinutes;
  const lateMinutes = isLate ? currentTotalMinutes - deadlineTotalMinutes : 0;

  return {
    status: isLate ? 'late' : 'on_time',
    lateMinutes,
    jakartaTime: `${pad(hour)}:${pad(minute)}`,
    jakartaDate: jakartaToday(now),
  };
}

/**
 * Memformat timestamp ISO menjadi jam `HH:MM` di zona waktu `Asia/Jakarta` (WIB).
 */
export function formatJakartaTimeHHMM(iso: string | null | undefined): string {
  if (!iso) return '-';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '-';
  const { hour, minute } = getJakartaClockParts(parsed);
  return `${pad(hour)}:${pad(minute)}`;
}
