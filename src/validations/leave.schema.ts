import { z } from 'zod';

export const LEAVE_CATEGORIES = ['cuti', 'izin', 'sakit'] as const;
export type LeaveCategory = (typeof LEAVE_CATEGORIES)[number];

export const LEAVE_CATEGORY_LABELS: Record<LeaveCategory, string> = {
  cuti: 'Cuti',
  izin: 'Izin',
  sakit: 'Sakit',
};

export const LEAVE_TIME_ZONES = ['WIB', 'WITA', 'WIT'] as const;
export type LeaveTimeZone = (typeof LEAVE_TIME_ZONES)[number];

export const LEAVE_TIME_ZONE_LABELS: Record<LeaveTimeZone, string> = {
  WIB: 'WIB (GMT+7)',
  WITA: 'WITA (GMT+8)',
  WIT: 'WIT (GMT+9)',
};

export const LEAVE_STATUSES = ['pending', 'approved', 'rejected', 'cancelled'] as const;
export type LeaveStatus = (typeof LEAVE_STATUSES)[number];

export const LEAVE_STATUS_LABELS: Record<LeaveStatus, string> = {
  pending: 'Menunggu',
  approved: 'Disetujui',
  rejected: 'Ditolak',
  cancelled: 'Dibatalkan',
};

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal tidak valid.');

/** Batas panjang satu pengajuan (sama dengan constraint chk_leave_max_range, migrasi 016). */
export const LEAVE_MAX_DAYS = 90;

/** Jumlah hari inklusif antara dua tanggal ISO (YYYY-MM-DD). */
export function leaveDayCount(start: string, end: string): number {
  return Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000) + 1;
}

export const leaveRequestSchema = z
  .object({
    category: z.enum(LEAVE_CATEGORIES, 'Pilih kategori perizinan.'),
    reason: z.string().trim().min(5, 'Keterangan minimal 5 karakter.').max(500, 'Keterangan maksimal 500 karakter.'),
    start_date: isoDate,
    end_date: isoDate,
    time_zone: z.enum(LEAVE_TIME_ZONES, 'Pilih zona waktu.'),
    substitute_teacher_id: z.guid('Pilih guru pengganti.'),
  })
  .refine((v) => v.end_date >= v.start_date, {
    message: 'Tanggal selesai tidak boleh sebelum tanggal mulai.',
    path: ['end_date'],
  })
  .refine((v) => v.end_date < v.start_date || leaveDayCount(v.start_date, v.end_date) <= LEAVE_MAX_DAYS, {
    message: `Satu pengajuan maksimal ${LEAVE_MAX_DAYS} hari.`,
    path: ['end_date'],
  });

export const reviewLeaveSchema = z.object({
  id: z.guid('ID perizinan tidak valid.'),
  decision: z.enum(['approved', 'rejected'], 'Keputusan tidak valid.'),
  note: z.string().trim().max(500, 'Catatan maksimal 500 karakter.').optional().nullable(),
});

export type LeaveRequestInput = z.input<typeof leaveRequestSchema>;
export type ReviewLeaveInput = z.input<typeof reviewLeaveSchema>;
