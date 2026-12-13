import { connection } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { jakartaToday, monthRange, resolveMonthYearFilter } from '@/lib/date';
import { formatRupiah } from '@/lib/utils';
import { StatCard } from '@/components/common/stat-card';
import { TablePagination } from '@/components/common/table-pagination';
import { ChildPage } from '../_components/child-page';
import { ChildSavingsHistory, type ChildSavingRow } from './_components/child-savings-history';
import { MonthFilter } from './_components/month-filter';

export const instant = false;

const PAGE_SIZE = 20;

export default async function WaliTabunganPage(props: { searchParams: Promise<{ anak?: string; bulan?: string; tahun?: string; page?: string }> }) {
  await connection(); // filter default = bulan berjalan, dihitung dari jam saat request
  const { anak, bulan, tahun, page: pageParam } = await props.searchParams;
  const today = jakartaToday();
  const { year, month } = resolveMonthYearFilter({ tahun, bulan }, today);
  const page = Math.max(1, parseInt(pageParam || '1', 10) || 1);
  const from = (page - 1) * PAGE_SIZE;

  return (
    <ChildPage anak={anak} title="Tabungan Anak" description="setoran dan penarikan tabungan (hanya lihat).">
      {async (child) => {
        const supabase = await createClient();

        let history = supabase
          .from('student_savings')
          .select('id, type, amount, saving_date, notes', { count: 'exact' })
          .eq('student_id', child.studentId)
          .order('saving_date', { ascending: false })
          .order('created_at', { ascending: false })
          .range(from, from + PAGE_SIZE - 1);
        if (year) {
          const { start, end } = month
            ? monthRange(`${year}-${month}`)
            : { start: `${year}-01-01`, end: `${year}-12-31` };
          history = history.gte('saving_date', start).lte('saving_date', end);
        }

        const [{ data: recapRows }, { data: historyRows, count }] = await Promise.all([
          child.classroom
            ? supabase.rpc('student_savings_recap', { p_classroom_id: child.classroom.id })
            : Promise.resolve({ data: [] }),
          history,
        ]);

        const recap = (recapRows ?? []).find((r) => r.student_id === child.studentId);
        const deposit = Number(recap?.deposit_total ?? 0);
        const withdrawal = Number(recap?.withdrawal_total ?? 0);

        const rows: ChildSavingRow[] = (historyRows ?? []).map((r) => ({
          id: r.id,
          type: r.type === 'withdrawal' ? 'withdrawal' : 'deposit',
          amount: r.amount,
          date: r.saving_date,
          notes: r.notes ?? '',
        }));

        return (
          <div className="space-y-6">
            <div className="grid gap-3 sm:grid-cols-3">
              <StatCard title="Total Setoran" value={formatRupiah(deposit)} isMono />
              <StatCard title="Total Penarikan" value={formatRupiah(withdrawal)} isMono />
              <StatCard title="Saldo" value={formatRupiah(deposit - withdrawal)} isMono />
            </div>
            <div className="space-y-4">
              <MonthFilter month={month} year={year} currentYear={Number(today.slice(0, 4))} />
              <ChildSavingsHistory rows={rows} />
              <TablePagination page={page} pageSize={PAGE_SIZE} total={count ?? 0} />
            </div>
          </div>
        );
      }}
    </ChildPage>
  );
}
