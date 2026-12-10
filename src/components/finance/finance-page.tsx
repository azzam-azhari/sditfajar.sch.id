import { createClient } from '@/lib/supabase/server';
import { classroomOf, getInvoiceRecap, getInvoices, getProofsForInvoices, type InvoiceRow } from '@/lib/data/payment';
import { jakartaMonth, jakartaToday } from '@/lib/date';
import { FinanceConsole, type FinanceInvoice } from './finance-console';
import { RECAP_PAGE_SIZE, loadRecapParams } from './invoice-recap-params';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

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
  const params = await loadRecapParams(searchParams);
  const today = jakartaToday();
  const filters = {
    q: params.q,
    status: params.status,
    type: params.jenis,
    classId: params.kelas,
    month: params.bulan,
    from: params.dari,
    to: params.sampai,
  };
  const supabase = await createClient();

  const [firstRecap, pendingInvoices, { data: classrooms }, { data: students }] = await Promise.all([
    getInvoiceRecap(filters, today, { page: params.hal, pageSize: RECAP_PAGE_SIZE }),
    // Tab verifikasi: hanya tagihan yang menunggu verifikasi bukti transfer.
    getInvoices({ status: 'pending' }, { throwOnError: true }),
    supabase
      .from('classrooms')
      .select('id, name, academic_years!inner(is_active)')
      .eq('academic_years.is_active', true)
      .order('name'),
    canManageInvoices
      ? supabase.from('students').select('id, nis, profiles(name)').eq('is_active', true).order('nis')
      : Promise.resolve({ data: [] }),
  ]);

  // Halaman di URL melewati halaman terakhir (mis. setelah filter menyempit): tampilkan halaman terakhir.
  const pageCount = Math.max(1, Math.ceil(firstRecap.total / RECAP_PAGE_SIZE));
  const page = Math.min(Math.max(1, params.hal), pageCount);
  const recap =
    page === params.hal ? firstRecap : await getInvoiceRecap(filters, today, { page, pageSize: RECAP_PAGE_SIZE });

  const proofs = await getProofsForInvoices(recap.rows.map((r) => r.id));
  const rows: FinanceInvoice[] = recap.rows.map((r) => ({ ...r, proofs: proofs.get(r.id) ?? [] }));
  const [year, month] = jakartaMonth().split('-').map(Number);

  return (
    <FinanceConsole
      recap={{ rows, total: recap.total, all: recap.all, summary: recap.summary, page, pageCount, today }}
      pendingInvoices={pendingInvoices
        .map(toFinanceInvoice)
        .filter((i) => i.proofs.some((p) => p.status === 'pending'))}
      canManageInvoices={canManageInvoices}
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
