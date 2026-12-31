/**
 * Logika murni rekap tagihan (tanpa React) agar bisa diuji unit: status, ringkasan, dan ekspor CSV.
 * Filter dan pagination dihitung di database (RPC invoice_recap, migration 028).
 */

export interface RecapInvoice {
  id: string;
  invoice_number: string | null;
  type: string;
  title: string;
  amount: number;
  due_date: string | null;
  status: string;
  created_at: string;
  studentName: string;
  nis: string;
  classroom: { id: string; name: string } | null;
}

/** Status filter: status tagihan apa adanya + "overdue" (belum lunas & lewat jatuh tempo). */
export const RECAP_STATUSES = ['all', 'unpaid', 'pending', 'paid', 'overdue', 'cancelled'] as const;
export type RecapStatus = (typeof RECAP_STATUSES)[number];

export const RECAP_STATUS_LABELS: Record<RecapStatus, string> = {
  all: 'Semua status',
  unpaid: 'Belum dibayar',
  pending: 'Menunggu verifikasi',
  paid: 'Lunas',
  overdue: 'Lewat jatuh tempo',
  cancelled: 'Dibatalkan',
};

export interface RecapFilters {
  q: string;
  status: RecapStatus;
  type: string; // 'all' | jenis tagihan
  classId: string; // 'all' | id kelas
  /** 'active' | 'all' | UUID tahun ajaran (opsional). */
  academicYearId?: string;
  /** Bulan jatuh tempo YYYY-MM; bila diisi mengabaikan rentang tanggal. */
  month: string;
  /** Rentang jatuh tempo YYYY-MM-DD (inklusif); kosong = tanpa batas. */
  from: string;
  to: string;
}

const OPEN_STATUSES = new Set(['unpaid', 'pending']);

/** Belum lunas dan tanggal jatuh tempo sudah lewat (today = YYYY-MM-DD zona sekolah). */
export function isOverdue(inv: Pick<RecapInvoice, 'status' | 'due_date'>, today: string): boolean {
  return OPEN_STATUSES.has(inv.status) && !!inv.due_date && inv.due_date < today;
}

export interface RecapSummary {
  total: { amount: number; count: number };
  paid: { amount: number; count: number };
  outstanding: { amount: number; count: number };
  overdue: { amount: number; count: number };
  cancelledCount: number;
}

/** Ringkasan dari baris hasil filter. Tagihan dibatalkan tidak dihitung ke total. */
export function summarize(rows: RecapInvoice[], today: string): RecapSummary {
  const s: RecapSummary = {
    total: { amount: 0, count: 0 },
    paid: { amount: 0, count: 0 },
    outstanding: { amount: 0, count: 0 },
    overdue: { amount: 0, count: 0 },
    cancelledCount: 0,
  };
  for (const i of rows) {
    if (i.status === 'cancelled') {
      s.cancelledCount++;
      continue;
    }
    s.total.amount += i.amount;
    s.total.count++;
    if (i.status === 'paid') {
      s.paid.amount += i.amount;
      s.paid.count++;
    } else if (OPEN_STATUSES.has(i.status)) {
      s.outstanding.amount += i.amount;
      s.outstanding.count++;
      if (isOverdue(i, today)) {
        s.overdue.amount += i.amount;
        s.overdue.count++;
      }
    }
  }
  return s;
}

const csvCell = (v: string | number) => {
  if (typeof v === 'number') return String(v);
  const safe = /^[\s]*[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** YYYY-MM-DD -> DD/MM/YYYY (dikenali Excel lokal Indonesia sebagai tanggal). */
const idDate = (v: string | null) => (v ? `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)}` : '');

/**
 * CSV untuk Excel (lokal Indonesia): pemisah ';', BOM UTF-8, nominal angka murni agar bisa dijumlah.
 * Baris terakhir berisi total tagihan aktif (tanpa yang dibatalkan).
 */
export function toCsv(
  rows: RecapInvoice[],
  labels: { type: (t: string) => string; status: (s: string) => string },
  today: string
): string {
  const header = ['No. Tagihan', 'Judul', 'Jenis', 'Nama Murid', 'NIS', 'Kelas', 'Nominal (Rp)', 'Jatuh Tempo', 'Status', 'Lewat Jatuh Tempo'];
  const lines = rows.map((i) =>
    [
      i.invoice_number ?? '',
      i.title,
      labels.type(i.type),
      i.studentName,
      i.nis,
      i.classroom?.name ?? '',
      Math.round(i.amount),
      idDate(i.due_date),
      labels.status(i.status),
      isOverdue(i, today) ? 'Ya' : 'Tidak',
    ]
      .map(csvCell)
      .join(';')
  );
  const sum = summarize(rows, today);
  lines.push(['', 'TOTAL (tanpa dibatalkan)', '', '', '', '', Math.round(sum.total.amount), '', '', ''].map(csvCell).join(';'));
  return `﻿${[header.join(';'), ...lines].join('\r\n')}\r\n`;
}
