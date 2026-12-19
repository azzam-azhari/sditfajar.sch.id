import { z } from 'zod';
import { DAY_LABELS, SCHOOL_TIME_ZONE, isoDowOf, isWeekendDate, jakartaToday } from '@/lib/date';

export const CORRECTION_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type CorrectionStatus = (typeof CORRECTION_STATUSES)[number];

export const CORRECTION_STATUS_LABELS: Record<CorrectionStatus, string> = {
  pending: 'Menunggu',
  approved: 'Disetujui',
  rejected: 'Ditolak',
};

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal tidak valid.');
const timeRegex = /^([01]\d|2[0-3])[.:]([0-5]\d)$/;

const pad = (n: number) => String(n).padStart(2, '0');

/** Ubah "07.00" atau "07:00" atau "07:00:00" menjadi menit sejak 00:00. */
function timeToMinutes(value: string): number {
  const [h, m] = value.slice(0, 5).split(/[.:]/).map(Number);
  return h * 60 + m;
}

/** Normalisasi "07.00" / "07:00" / "07:00:00" menjadi format Postgres "HH:MM". */
export function normalizeTimeToPg(value: string): string {
  const trimmed = value.trim().slice(0, 5);
  return trimmed.replace('.', ':');
}

/** Normalisasi "07:15:00" / "07:15" / "07.15" menjadi format tampilan "07.15". */
export function normalizeTimeToDot(value: string | null | undefined): string {
  if (!value) return '-';
  const trimmed = value.trim().slice(0, 5);
  return trimmed.replace(':', '.');
}

export const submitAttendanceCorrectionSchema = z
  .object({
    attendance_date: isoDate,
    requested_check_in: z.string().trim().regex(timeRegex, 'Format jam masuk tidak valid (contoh: 07.00).'),
    requested_check_out: z.preprocess(
      (v) => (typeof v === 'string' && v.trim() === '' ? null : v),
      z.string().trim().regex(timeRegex, 'Format jam pulang tidak valid (contoh: 15.00).').nullable().optional()
    ),
    reason: z
      .string()
      .trim()
      .min(5, 'Alasan koreksi minimal 5 karakter.')
      .max(500, 'Alasan koreksi maksimal 500 karakter.'),
  })
  .refine(
    (v) => !v.requested_check_out || timeToMinutes(v.requested_check_out) > timeToMinutes(v.requested_check_in),
    {
      message: 'Jam pulang harus setelah jam masuk.',
      path: ['requested_check_out'],
    }
  );

export const reviewAttendanceCorrectionSchema = z.object({
  id: z.guid('ID pengajuan koreksi tidak valid.'),
  decision: z.enum(['approved', 'rejected'], 'Keputusan tidak valid.'),
  note: z.string().trim().max(500, 'Catatan maksimal 500 karakter.').optional().nullable(),
});

export type SubmitAttendanceCorrectionInput = z.input<typeof submitAttendanceCorrectionSchema>;
export type ReviewAttendanceCorrectionInput = z.input<typeof reviewAttendanceCorrectionSchema>;

/** Format tanggal ringkas satu baris untuk mobile: "Senin,01/01/2027". */
export function formatCompactDate(date: string): string {
  const [year, month, day] = date.split('-');
  const dayName = DAY_LABELS[isoDowOf(date)] ?? '';
  return `${dayName},${day}/${month}/${year}`;
}

/** Jam WIB berformat titik "07.00" dari ISO timestamp. */
export function formatClockDot(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: SCHOOL_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
    .format(new Date(iso))
    .replace(':', '.');
}

/** Durasi check-in → check-out dalam format "HH.MM" (mis. "07.45"), atau "-". */
export function formatDurationDot(checkInIso: string | null, checkOutIso: string | null): string {
  if (!checkInIso || !checkOutIso) return '-';
  const minutes = Math.round((new Date(checkOutIso).getTime() - new Date(checkInIso).getTime()) / 60000);
  if (Number.isNaN(minutes) || minutes < 0) return '-';
  return `${pad(Math.floor(minutes / 60))}.${pad(minutes % 60)}`;
}

/**
 * Nilai kolom Durasi pada tabel presensi:
 * 1. Ada pengajuan izin (pending / approved / rejected) -> "Izin"
 * 2. Sabtu / Minggu -> "Libur"
 * 3. Status 'absent', atau hari kerja sudah lewat (date < today) tanpa catatan presensi -> "Alpa"
 * 4. Check-in & check-out tersedia -> "HH.MM"
 * 5. Lainnya -> "-"
 */
export function resolveDurationLabel(input: {
  date: string;
  checkInIso: string | null;
  checkOutIso: string | null;
  hasLeave: boolean;
  today?: string;
  hasRecord?: boolean;
  status?: string | null;
}): string {
  if (input.hasLeave) return 'Izin';
  if (isWeekendDate(input.date)) return 'Libur';
  const today = input.today ?? jakartaToday();
  const hasRecord = input.hasRecord ?? Boolean(input.checkInIso || input.checkOutIso);
  if (input.status === 'absent' || (!hasRecord && input.date < today)) return 'Alpa';
  return formatDurationDot(input.checkInIso, input.checkOutIso);
}
