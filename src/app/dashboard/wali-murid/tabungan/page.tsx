import { connection } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { jakartaToday, monthRange, resolveMonthYearFilter } from '@/lib/date';
import { clampPage, getPaginationRange, parsePage, parsePageSize } from '@/lib/pagination';
import { formatRupiah } from '@/lib/utils';
import { StatCard } from '@/components/common/stat-card';
import { DataTablePagination } from '@/components/common/data-table-pagination';
import { ChildPage } from '../_components/child-page';
import { ChildSavingsHistory, type ChildSavingRow } from './_components/child-savings-history';
import { MonthFilter } from './_components/month-filter';

export const instant = false;

export default async function WaliTabunganPage(props: { searchParams: Promise<{ anak?: string; bulan?: string; tahun?: string; page?: string; limit?: string }> }) {
  await connection(); // filter default = bulan berjalan, dihitung dari jam saat request
  const { anak, bulan, tahun, page: pageParam, limit: limitParam } = await props.searchParams;
  const today = jakartaToday();
  const { year, month } = resolveMonthYearFilter({ tahun, bulan }, today);
  const page = parsePage(pageParam);
  const pageSize = parsePageSize(limitParam);
  const { from, to } = getPaginationRange(page, pageSize);

  return (
    <ChildPage anak={anak} title="Tabungan Anak" description="setoran dan penarikan tabungan (hanya lihat).">
      {async (child) => {
        const supabase = await createClient();

        const buildSelectHistory = () => {
          let history = supabase
            .from('student_savings')
            .select('id, type, amount, saving_date, notes', { count: 'exact' })
            .eq('student_id', child.studentId);
          if (year) {
            const { start, end } = month
              ? monthRange(`${year}-${month}`)
              : { start: `${year}-01-01`, end: `${year}-12-31` };
            history = history.gte('saving_date', start).lte('saving_date', end);
          }
          return history;
        };

        const buildCountHistory = () => {
          let history = supabase
            .from('student_savings')
            .select('id', { count: 'exact', head: true })
            .eq('student_id', child.studentId);
          if (year) {
            const { start, end } = month
              ? monthRange(`${year}-${month}`)
              : { start: `${year}-01-01`, end: `${year}-12-31` };
            history = history.gte('saving_date', start).lte('saving_date', end);
          }
          return history;
        };

        const [{ data: recapRows }, initialHistoryRes] = await Promise.all([
          child.classroom
            ? supabase.rpc('student_savings_recap', { p_classroom_id: child.classroom.id })
            : Promise.resolve({ data: [] }),
          buildSelectHistory()
            .order('saving_date', { ascending: false })
            .order('created_at', { ascending: false })
            .range(from, to),
        ]);

        let historyRows = initialHistoryRes.data ?? [];
        let total = initialHistoryRes.count ?? 0;
        let effectivePage = page;

        if (initialHistoryRes.error?.code === 'PGRST103') {
          const countRes = await buildCountHistory();
          total = countRes.count ?? 0;
          effectivePage = clampPage(page, total, pageSize);
          if (total > 0) {
            const clampedRange = getPaginationRange(effectivePage, pageSize);
            const clampedRes = await buildSelectHistory()
              .order('saving_date', { ascending: false })
              .order('created_at', { ascending: false })
              .range(clampedRange.from, clampedRange.to);
            historyRows = clampedRes.data ?? [];
            total = clampedRes.count ?? total;
          } else {
            historyRows = [];
          }
        } else {
          const clampedPage = clampPage(page, total, pageSize);
          if (total > 0 && page > clampedPage) {
            effectivePage = clampedPage;
            const clampedRange = getPaginationRange(effectivePage, pageSize);
            const clampedRes = await buildSelectHistory()
              .order('saving_date', { ascending: false })
              .order('created_at', { ascending: false })
              .range(clampedRange.from, clampedRange.to);
            historyRows = clampedRes.data ?? [];
            total = clampedRes.count ?? total;
          } else if (total === 0) {
            effectivePage = 1;
          }
        }

        const recap = (recapRows ?? []).find((r) => r.student_id === child.studentId);
        const deposit = Number(recap?.deposit_total ?? 0);
        const withdrawal = Number(recap?.withdrawal_total ?? 0);

        const rows: ChildSavingRow[] = historyRows.map((r) => ({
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
            <div className="space-y-3">
              <MonthFilter month={month} year={year} currentYear={Number(today.slice(0, 4))} />
              <ChildSavingsHistory rows={rows} />
              <DataTablePagination page={effectivePage} pageSize={pageSize} total={total} />
            </div>
          </div>
        );
      }}
    </ChildPage>
  );
}
