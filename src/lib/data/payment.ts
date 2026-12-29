import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import type { Database, Enums } from '@/types/database.types';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import type { BankAccount } from '@/validations/payment.schema';
import type { RecapFilters, RecapInvoice, RecapSummary } from '@/components/finance/invoice-recap-utils';

export interface PaymentSettingsView {
  id: string | null;
  is_enabled: boolean;
  manual_transfer_enabled: boolean;
  is_spp_enabled: boolean;
  is_iuran_enabled: boolean;
  is_pendaftaran_semester_enabled: boolean;
  is_marketplace_enabled: boolean;
  bank_accounts: BankAccount[];
  manual_instructions: string | null;
  /** Rekening biaya formulir SPMB (halaman /spmb). */
  spmb_bank_account: BankAccount | null;
  spmb_transfer_instructions: string | null;
}

const DEFAULT_SETTINGS: PaymentSettingsView = {
  id: null,
  is_enabled: false,
  manual_transfer_enabled: true,
  is_spp_enabled: false,
  is_iuran_enabled: false,
  is_pendaftaran_semester_enabled: false,
  is_marketplace_enabled: false,
  bank_accounts: [],
  manual_instructions: null,
  spmb_bank_account: null,
  spmb_transfer_instructions: null,
};

export const PAYMENT_SETTINGS_TAG = 'payment-settings';

/**
 * Pengaturan pembayaran. Tabel payment_settings khusus super admin (RLS), jadi
 * dibaca dengan admin client dan HANYA kolom publik (bukan kunci gateway) yang dikembalikan.
 * Di-cache lintas request; updatePaymentSettingsAction memanggil updateTag(PAYMENT_SETTINGS_TAG).
 */
export async function getPaymentSettings(): Promise<PaymentSettingsView> {
  'use cache';
  cacheLife('minutes');
  cacheTag(PAYMENT_SETTINGS_TAG);
  const admin = createAdminClient();
  const { data } = await admin
    .from('payment_settings')
    .select('id, is_enabled, manual_transfer_enabled, is_spp_enabled, is_iuran_enabled, is_pendaftaran_semester_enabled, is_marketplace_enabled, bank_accounts, manual_instructions, spmb_bank_account, spmb_transfer_instructions')
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();
  if (!data) return DEFAULT_SETTINGS;
  return {
    ...DEFAULT_SETTINGS,
    ...data,
    bank_accounts: (data.bank_accounts ?? []) as BankAccount[],
    spmb_bank_account: (data.spmb_bank_account ?? null) as BankAccount | null,
  };
}

/** Apakah jenis tagihan ini sedang dibuka untuk dibayar oleh wali. */
export function isPayable(settings: PaymentSettingsView, type: string): boolean {
  if (!settings.is_enabled || !settings.manual_transfer_enabled) return false;
  switch (type) {
    case 'spp':
      return settings.is_spp_enabled;
    case 'iuran_ekstrakurikuler':
    case 'lainnya':
      return settings.is_iuran_enabled;
    case 'pendaftaran_semester_ganjil':
    case 'pendaftaran_semester_genap':
      return settings.is_pendaftaran_semester_enabled;
    case 'marketplace':
      return settings.is_marketplace_enabled;
    default:
      return false;
  }
}

export interface InvoiceRow {
  id: string;
  invoice_number: string | null;
  type: string;
  title: string;
  amount: number;
  due_date: string | null;
  billing_month: number | null;
  billing_year: number | null;
  status: string;
  notes: string | null;
  created_at: string;
  student_id: string | null;
  marketplace_order_id: string | null;
  students: { nis: string; profiles: { name: string } | null; class_students: { status: string; left_at: string | null; classrooms: { id: string; name: string } | null }[] } | null;
  payment_proofs: {
    id: string;
    status: string;
    amount: number;
    transfer_date: string;
    sender_name: string;
    sender_bank: string;
    notes: string | null;
    review_notes: string | null;
    created_at: string;
  }[];
}

export const INVOICE_SELECT =
  'id, invoice_number, type, title, amount, due_date, billing_month, billing_year, status, notes, created_at, student_id, marketplace_order_id, students(nis, profiles(name), class_students(status, left_at, classrooms(id, name))), payment_proofs(id, status, amount, transfer_date, sender_name, sender_bank, notes, review_notes, created_at)';

/**
 * Tagihan yang terlihat oleh pengguna (RLS: staf keuangan semua, wali anaknya, murid dirinya).
 * `throwOnError`: lempar error database (ditangkap error boundary route) alih-alih
 * mengembalikan daftar kosong, agar kegagalan tidak terbaca sebagai "belum ada tagihan".
 */
export async function getInvoices(
  filter?: { studentIds?: string[]; status?: Enums<'payment_status'> },
  options?: { throwOnError?: boolean }
): Promise<InvoiceRow[]> {
  const supabase = await createClient();
  let query = supabase.from('payment_invoices').select(INVOICE_SELECT).order('created_at', { ascending: false });
  if (filter?.studentIds) {
    if (filter.studentIds.length === 0) return [];
    query = query.in('student_id', filter.studentIds);
  }
  if (filter?.status) query = query.eq('status', filter.status);
  const { data, error } = await query;
  if (error && options?.throwOnError) throw new Error(`Gagal memuat tagihan: ${error.message}`);
  return ((data ?? []) as unknown as InvoiceRow[]).map((i) => ({
    ...i,
    amount: Number(i.amount),
    payment_proofs: (i.payment_proofs ?? [])
      .map((p) => ({ ...p, amount: Number(p.amount) }))
      .sort((a, b) => b.created_at.localeCompare(a.created_at)),
  }));
}

export function classroomOf(row: InvoiceRow): { id: string; name: string } | null {
  const active = row.students?.class_students?.find((c) => c.status === 'active' && !c.left_at);
  return active?.classrooms ?? null;
}

/** Satu baris rekap tagihan (sudah datar: nama murid, NIS, kelas aktif). */
export interface InvoiceRecapRow extends RecapInvoice {
  marketplace_order_id: string | null;
}

export interface InvoiceRecapResult {
  /** Jumlah tagihan sesuai filter. */
  total: number;
  /** Jumlah seluruh tagihan yang terlihat pengguna. */
  all: number;
  summary: RecapSummary;
  rows: InvoiceRecapRow[];
}

interface RecapRpcRow {
  id: string;
  invoice_number: string | null;
  type: string;
  title: string;
  amount: number | string;
  due_date: string | null;
  status: string;
  created_at: string;
  marketplace_order_id: string | null;
  student_name: string;
  nis: string;
  classroom_id: string | null;
  classroom_name: string | null;
}

interface RecapRpcResult {
  total: number;
  all: number;
  summary: Record<
    | 'total_amount' | 'total_count' | 'paid_amount' | 'paid_count' | 'outstanding_amount'
    | 'outstanding_count' | 'overdue_amount' | 'overdue_count' | 'cancelled_count',
    number | string
  >;
  rows: RecapRpcRow[];
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Rekap tagihan dihitung di database (RPC invoice_recap, migration 028): filter, ringkasan,
 * dan satu halaman baris. `page: null` mengambil semua baris hasil filter (untuk ekspor CSV).
 * Nilai filter dari URL yang tidak valid diabaikan, bukan dikirim mentah ke database.
 */
export async function getInvoiceRecap(
  f: RecapFilters,
  today: string,
  page: { page: number; pageSize: number } | null
): Promise<InvoiceRecapResult> {
  const supabase = await createClient();
  // Parameter opsional dikirim null (artinya "tanpa filter" di SQL); tipe hasil generate
  // menganggap semua argumen fungsi wajib bertipe non-null.
  const args = {
    p_q: f.q.trim().slice(0, 100),
    p_status: f.status,
    p_type: f.type || 'all',
    p_class_id: UUID_RE.test(f.classId) ? f.classId : null,
    p_academic_year_id: UUID_RE.test(f.academicYearId ?? '') ? f.academicYearId! : null,
    p_month: MONTH_RE.test(f.month) ? f.month : '',
    p_from: DATE_RE.test(f.from) ? f.from : null,
    p_to: DATE_RE.test(f.to) ? f.to : null,
    p_today: today,
    p_limit: page ? page.pageSize : null,
    p_offset: page ? (Math.max(1, page.page) - 1) * page.pageSize : 0,
  };
  const { data, error } = await supabase.rpc(
    'invoice_recap',
    args as Database['public']['Functions']['invoice_recap']['Args']
  );
  if (error) throw new Error(`Gagal memuat rekap tagihan: ${error.message}`);
  const r = data as unknown as RecapRpcResult;
  const n = (v: number | string) => Number(v);
  return {
    total: n(r.total),
    all: n(r.all),
    summary: {
      total: { amount: n(r.summary.total_amount), count: n(r.summary.total_count) },
      paid: { amount: n(r.summary.paid_amount), count: n(r.summary.paid_count) },
      outstanding: { amount: n(r.summary.outstanding_amount), count: n(r.summary.outstanding_count) },
      overdue: { amount: n(r.summary.overdue_amount), count: n(r.summary.overdue_count) },
      cancelledCount: n(r.summary.cancelled_count),
    },
    rows: r.rows.map((row) => ({
      id: row.id,
      invoice_number: row.invoice_number,
      type: row.type,
      title: row.title,
      amount: n(row.amount),
      due_date: row.due_date,
      status: row.status,
      created_at: row.created_at,
      marketplace_order_id: row.marketplace_order_id,
      studentName: row.student_name,
      nis: row.nis,
      classroom: row.classroom_id ? { id: row.classroom_id, name: row.classroom_name ?? '-' } : null,
    })),
  };
}

export type InvoiceProof = InvoiceRow['payment_proofs'][number];

/** Bukti transfer untuk sekumpulan tagihan (satu halaman rekap), terbaru dulu. */
export async function getProofsForInvoices(invoiceIds: string[]): Promise<Map<string, InvoiceProof[]>> {
  const map = new Map<string, InvoiceProof[]>();
  if (invoiceIds.length === 0) return map;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('payment_proofs')
    .select('id, invoice_id, status, amount, transfer_date, sender_name, sender_bank, notes, review_notes, created_at')
    .in('invoice_id', invoiceIds)
    .order('created_at', { ascending: false });
  if (error) throw new Error(`Gagal memuat bukti transfer: ${error.message}`);
  for (const { invoice_id, ...p } of data ?? []) {
    const list = map.get(invoice_id) ?? [];
    list.push({ ...p, amount: Number(p.amount) });
    map.set(invoice_id, list);
  }
  return map;
}
