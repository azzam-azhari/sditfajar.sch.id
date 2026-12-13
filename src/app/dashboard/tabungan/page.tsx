import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { getTeacherContext } from '@/lib/data/lms';
import { HOMEROOM_POSITION_CODE } from '@/constants/permissions';
import { jakartaToday, monthRange, resolveMonthYearFilter } from '@/lib/date';
import { PageHeader } from '@/components/common/page-header';
import { EmptyState } from '@/components/common/empty-state';
import { SavingsClient, type SavingRow, type RosterItem, type RecapRow } from './_components/savings-client';

export const instant = false;

const PAGE_SIZE = 20;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type StudentRef = { nis: string; profiles: { name: string } | null } | null;
type MemberRow = { student_id: string; students: StudentRef };
type SavingDbRow = {
  id: string;
  student_id: string;
  type: string;
  amount: number;
  saving_date: string;
  notes: string | null;
  students: StudentRef;
};

const toRow = (r: SavingDbRow): SavingRow => ({
  id: r.id,
  studentId: r.student_id,
  nis: r.students?.nis ?? '-',
  name: r.students?.profiles?.name ?? '-',
  type: r.type === 'withdrawal' ? 'withdrawal' : 'deposit',
  amount: r.amount,
  date: r.saving_date,
  notes: r.notes ?? '',
});

const SAVING_SELECT = 'id, student_id, type, amount, saving_date, notes, students(nis, profiles(name))';

export default async function TabunganPage(props: {
  searchParams: Promise<{ kelas?: string; tab?: string; tanggal?: string; murid?: string; bulan?: string; tahun?: string; page?: string }>;
}) {
  const { user, profile } = await requireRole(['super_admin', 'admin', 'guru']);
  const params = await props.searchParams;
  const supabase = await createClient();

  // Penulis: guru berjabatan Wali Kelas, hanya rombel yang ia ampu. Pembaca: admin, super admin,
  // dan pemegang izin tabungan.lihat (mis. kepala sekolah) melihat semua rombel tahun ajaran aktif.
  let canReadAll = profile.role !== 'guru';
  let homeroomTeacherId: string | null = null;
  if (profile.role === 'guru') {
    const ctx = await getTeacherContext(user.id);
    if (!ctx) return <EmptyState title="Profil guru belum terhubung" description="Hubungi admin sekolah." />;
    if (ctx.positions.includes(HOMEROOM_POSITION_CODE)) homeroomTeacherId = ctx.teacherId;
    canReadAll = ctx.permissions.includes('tabungan.lihat');
    if (!homeroomTeacherId && !canReadAll) {
      return <EmptyState title="Tabungan Siswa hanya untuk Wali Kelas" description="Menu ini tersedia bagi guru berjabatan Wali Kelas dan jabatan dengan izin Lihat Tabungan Siswa." />;
    }
  }

  let classQuery = supabase
    .from('classrooms')
    .select('id, name, homeroom_teacher_id, academic_years!inner(is_active)')
    .eq('academic_years.is_active', true)
    .order('name');
  if (!canReadAll) classQuery = classQuery.eq('homeroom_teacher_id', homeroomTeacherId as string);
  const { data: classRows } = await classQuery;
  const classes = (classRows ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    writable: homeroomTeacherId !== null && c.homeroom_teacher_id === homeroomTeacherId,
  }));
  if (!classes.length) {
    return (
      <div className="space-y-6">
        <PageHeader title="Tabungan Siswa" />
        <EmptyState title="Belum ada rombel" description="Rombel tahun ajaran aktif yang Anda ampu belum tersedia." />
      </div>
    );
  }

  const selected = classes.find((c) => c.id === params.kelas) ?? classes[0];
  const canWrite = selected.writable;
  const today = jakartaToday();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.tanggal ?? '') ? (params.tanggal as string) : today;
  const studentFilter = params.murid && UUID.test(params.murid) ? params.murid : null;
  const { year, month } = resolveMonthYearFilter(params, today);
  const page = Math.max(1, parseInt(params.page || '1', 10) || 1);
  const from = (page - 1) * PAGE_SIZE;

  let history = supabase
    .from('student_savings')
    .select(SAVING_SELECT, { count: 'exact' })
    .eq('classroom_id', selected.id)
    .order('saving_date', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, from + PAGE_SIZE - 1);
  if (studentFilter) history = history.eq('student_id', studentFilter);
  if (year) {
    const { start, end } = month ? monthRange(`${year}-${month}`) : { start: `${year}-01-01`, end: `${year}-12-31` };
    history = history.gte('saving_date', start).lte('saving_date', end);
  }

  const [{ data: members }, { data: recapRows }, { data: dayRows }, { data: historyRows, count }] = await Promise.all([
    supabase
      .from('class_students')
      .select('student_id, students(nis, profiles(name))')
      .eq('classroom_id', selected.id)
      .eq('status', 'active')
      .is('left_at', null),
    supabase.rpc('student_savings_recap', { p_classroom_id: selected.id }),
    canWrite
      ? supabase.from('student_savings').select(SAVING_SELECT).eq('classroom_id', selected.id).eq('saving_date', date).order('created_at')
      : Promise.resolve({ data: [] }),
    history,
  ]);

  const roster: RosterItem[] = ((members ?? []) as unknown as MemberRow[])
    .map((m) => ({ studentId: m.student_id, nis: m.students?.nis ?? '-', name: m.students?.profiles?.name ?? '-' }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const recapMap = new Map((recapRows ?? []).map((r) => [r.student_id, r]));
  const recap: RecapRow[] = roster.map((s) => {
    const r = recapMap.get(s.studentId);
    const deposit = Number(r?.deposit_total ?? 0);
    const withdrawal = Number(r?.withdrawal_total ?? 0);
    return {
      ...s,
      deposit,
      withdrawal,
      balance: deposit - withdrawal,
      days: r?.deposit_days ?? 0,
      lastDate: r?.last_date ?? null,
    };
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Tabungan Siswa ${/^kelas\b/i.test(selected.name) ? '' : 'Kelas '}${selected.name}`}
        description={
          canWrite
            ? 'Catat setoran (maksimal 1x per murid per hari) dan penarikan tabungan murid rombel yang Anda ampu.'
            : 'Hanya lihat. Pencatatan tabungan dilakukan oleh Wali Kelas masing-masing rombel.'
        }
      />
      <SavingsClient
        classes={classes.map(({ id, name }) => ({ id, name }))}
        classId={selected.id}
        canWrite={canWrite}
        today={today}
        date={date}
        roster={roster}
        dayRows={((dayRows ?? []) as unknown as SavingDbRow[]).map(toRow)}
        history={((historyRows ?? []) as unknown as SavingDbRow[]).map(toRow)}
        historyTotal={count ?? 0}
        pageSize={PAGE_SIZE}
        page={page}
        studentFilter={studentFilter}
        monthFilter={month}
        yearFilter={year}
        currentYear={Number(today.slice(0, 4))}
        recap={recap}
        initialTab={params.tab === 'riwayat' ? 'riwayat' : params.tab === 'rekap' ? 'rekap' : canWrite ? 'input' : 'riwayat'}
      />
    </div>
  );
}
