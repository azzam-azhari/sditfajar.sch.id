import { createClient } from '@/lib/supabase/server';
import { classroomOf, getInvoiceRecap, getInvoices, getProofsForInvoices, type InvoiceRow } from '@/lib/data/payment';
import { getActiveAcademicYear } from '@/lib/data/reference';
import { jakartaMonth, jakartaToday } from '@/lib/date';
import { clampPage, parsePage, parsePageSize } from '@/lib/pagination';
import { FinanceConsole, type FinanceInvoice } from './finance-console';
import { loadRecapParams } from './invoice-recap-params';
import type { RecapSummary } from './invoice-recap-utils';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const EMPTY_SUMMARY: RecapSummary = {
  total: { amount: 0, count: 0 },
  paid: { amount: 0, count: 0 },
  outstanding: { amount: 0, count: 0 },
  overdue: { amount: 0, count: 0 },
  cancelledCount: 0,
};

const toFinanceInvoice = (i: InvoiceRow): FinanceInvoice => ({
  id: i.id,
  invoice_number: i.invoice_number,
  type: i.type,
  title: i.title,
  amount: i.amount,
  due_date: i.due_date,
  status: i.status,
  created_at: i.created_at,
  marketplace_order_id: i.marketplace_order_id,
  studentName: i.students?.profiles?.name ?? '-',
  nis: i.students?.nis ?? '-',
  classroom: classroomOf(i),
  proofs: i.payment_proofs,
});

/**
 * Data dan konsol keuangan bersama untuk admin (/dashboard/admin/tagihan) dan bendahara (/dashboard/guru/keuangan).
 * Rekap tagihan difilter, dijumlah, dan dipotong per halaman di database; hanya satu halaman yang dikirim ke browser.
 */
export async function FinanceConsoleSection({
  canManageInvoices,
  searchParams,
}: {
  canManageInvoices: boolean;
  searchParams: SearchParams;
}) {
  const [params, activeYear] = await Promise.all([
    loadRecapParams(searchParams),
    getActiveAcademicYear(),
  ]);

  const pageSize = parsePageSize(params.limit);
  const requestedPage = parsePage(params.hal);
  const today = jakartaToday();
  const [year, month] = jakartaMonth().split('-').map(Number);

  if (!activeYear) {
    return (
      <FinanceConsole
        recap={{ rows: [], total: 0, all: 0, summary: EMPTY_SUMMARY, page: 1, pageSize, pageCount: 1, today }}
        pendingInvoices={[]}
        canManageInvoices={canManageInvoices}
        activeYear={null}
        classrooms={[]}
        students={[]}
        defaultMonth={month}
        defaultYear={year}
      />
    );
  }

  const filters = {
    q: params.q,
    status: params.status,
    type: params.jenis,
    classId: params.kelas,
    academicYearId: activeYear.id,
    month: params.bulan,
    from: params.dari,
    to: params.sampai,
  };
  const supabase = await createClient();

  const [firstRecap, pendingInvoices, { data: classrooms }, { data: students }] = await Promise.all([
    getInvoiceRecap(filters, today, { page: requestedPage, pageSize }),
    // Tab verifikasi: hanya tagihan yang menunggu verifikasi bukti transfer.
    getInvoices({ status: 'pending' }, { throwOnError: true }),
    supabase
      .from('classrooms')
      .select('id, name')
      .eq('academic_year_id', activeYear.id)
      .order('name'),
    canManageInvoices
      ? supabase.from('students').select('id, nis, profiles(name)').eq('is_active', true).order('nis')
      : Promise.resolve({ data: [] }),
  ]);

  // Halaman di URL melewati halaman terakhir (mis. setelah filter menyempit): tampilkan halaman terakhir.
  const pageCount = Math.max(1, Math.ceil(firstRecap.total / pageSize));
  const page = clampPage(requestedPage, firstRecap.total, pageSize);
  const recap =
    page === requestedPage ? firstRecap : await getInvoiceRecap(filters, today, { page, pageSize });

  const proofs = await getProofsForInvoices(recap.rows.map((r) => r.id));
  const rows: FinanceInvoice[] = recap.rows.map((r) => ({ ...r, proofs: proofs.get(r.id) ?? [] }));

  return (
    <FinanceConsole
      recap={{ rows, total: recap.total, all: recap.all, summary: recap.summary, page, pageSize, pageCount, today }}
      pendingInvoices={pendingInvoices
        .map(toFinanceInvoice)
        .filter((i) => i.proofs.some((p) => p.status === 'pending'))}
      canManageInvoices={canManageInvoices}
      activeYear={{ id: activeYear.id, name: activeYear.name }}
      classrooms={(classrooms ?? []).map((c) => ({ id: c.id as string, name: c.name as string }))}
      students={((students ?? []) as unknown as { id: string; nis: string; profiles: { name: string } | null }[]).map((s) => ({
        id: s.id,
        label: `${s.profiles?.name ?? '-'} (${s.nis})`,
      }))}
      defaultMonth={month}
      defaultYear={year}
    />
  );
}
