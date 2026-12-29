'use client';

import * as React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { DatePicker } from '@/components/common/date-picker';
import { MonthYearFilter } from '@/components/common/month-year-filter';
import { SearchableSelect } from '@/components/common/searchable-select';
import { SavingTypeBadge, SAVING_TYPE_LABEL, type SavingType } from '@/components/common/saving-type-badge';
import { StatCard } from '@/components/common/stat-card';
import { DataTablePagination } from '@/components/common/data-table-pagination';
import { useTablePagination } from '@/hooks/use-table-pagination';
import { ZebraDataTable } from '@/components/common/zebra-data-table';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { createSavingAction, deleteSavingAction, updateSavingAction } from '@/actions/savings.actions';
import { formatDate } from '@/lib/date';
import { formatRupiah } from '@/lib/utils';

export interface SavingRow {
  id: string;
  studentId: string;
  nis: string;
  name: string;
  type: SavingType;
  amount: number;
  date: string;
  notes: string;
}

export interface RosterItem {
  studentId: string;
  nis: string;
  name: string;
}

export interface RecapRow extends RosterItem {
  deposit: number;
  withdrawal: number;
  balance: number;
  days: number;
  lastDate: string | null;
}

interface Props {
  classes: { id: string; name: string }[];
  classId: string;
  canWrite: boolean;
  today: string;
  date: string;
  roster: RosterItem[];
  dayRows: SavingRow[];
  history: SavingRow[];
  historyTotal: number;
  pageSize: number;
  page: number;
  studentFilter: string | null;
  monthFilter: string | null;
  yearFilter: string | null;
  currentYear: number;
  recap: RecapRow[];
  initialTab: 'input' | 'riwayat' | 'rekap';
}

const ALL = '__all__';

export function SavingsClient(props: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = React.useTransition();

  const [tab, setTab] = React.useState(props.initialTab);
  const [editing, setEditing] = React.useState<SavingRow | null>(null);
  const [studentId, setStudentId] = React.useState('');
  const [type, setType] = React.useState<SavingType>('deposit');
  const [amount, setAmount] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [dialogDate, setDialogDate] = React.useState(props.date);
  const [toDelete, setToDelete] = React.useState<SavingRow | null>(null);

  const setParam = (updates: Record<string, string | null | undefined>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === undefined) params.delete(k);
      else params.set(k, v);
    }
    router.push(`${pathname}?${params.toString()}`);
  };

  const resetForm = () => {
    setEditing(null);
    setStudentId('');
    setType('deposit');
    setAmount('');
    setNotes('');
  };

  const closeDialog = () => {
    setDialogOpen(false);
    resetForm();
  };

  const startCreate = () => {
    resetForm();
    setDialogDate(props.date);
    setDialogOpen(true);
  };

  const startEdit = (row: SavingRow) => {
    setEditing(row);
    setStudentId(row.studentId);
    setType(row.type);
    setAmount(String(row.amount));
    setNotes(row.notes);
    setDialogDate(row.date);
    setDialogOpen(true);
  };

  const submit = () => {
    const payload = { type, amount: Number(amount), saving_date: dialogDate, notes };
    startTransition(async () => {
      const res = editing
        ? await updateSavingAction({ id: editing.id, ...payload })
        : await createSavingAction({ student_id: studentId, classroom_id: props.classId, ...payload });
      if (res.success) {
        toast.success(res.message);
        closeDialog();
        router.refresh();
      } else toast.error(res.error);
    });
  };

  const confirmDelete = () => {
    if (!toDelete) return;
    startTransition(async () => {
      const res = await deleteSavingAction(toDelete.id);
      if (res.success) {
        toast.success(res.message);
        if (editing?.id === toDelete.id) closeDialog();
        router.refresh();
      } else toast.error(res.error);
      setToDelete(null);
    });
  };

  const depositedToday = new Set(props.dayRows.filter((r) => r.type === 'deposit').map((r) => r.studentId));
  const notYet = props.roster.filter((s) => !depositedToday.has(s.studentId));
  const studentOptions = props.roster.map((s) => ({ value: s.studentId, label: s.name, hint: s.nis }));
  const dayPagination = useTablePagination(props.dayRows);
  const recapPagination = useTablePagination(props.recap);

  const totals = props.recap.reduce(
    (acc, r) => ({ deposit: acc.deposit + r.deposit, withdrawal: acc.withdrawal + r.withdrawal }),
    { deposit: 0, withdrawal: 0 }
  );

  const actionColumn = {
    header: 'Aksi',
    cardSlot: 'footer' as const,
    cell: (r: SavingRow) => (
      <div className="flex gap-1">
        <Button variant="outline" size="sm" className="h-7 gap-1 text-xs" onClick={() => startEdit(r)}>
          <Pencil className="size-3" /> Ubah
        </Button>
        <Button variant="outline" size="sm" className="h-7 gap-1 text-xs text-destructive" onClick={() => setToDelete(r)}>
          <Trash2 className="size-3" /> Hapus
        </Button>
      </div>
    ),
  };

  const savingColumns = (withDate: boolean, withActions: boolean) => [
    ...(withDate ? [{ header: 'Tanggal', cell: (r: SavingRow) => formatDate(r.date), isMono: true }] : []),
    { header: 'NIS', accessorKey: 'nis' as const, isMono: true },
    { header: 'Nama', accessorKey: 'name' as const, cardSlot: 'title' as const },
    { header: 'Jenis', cell: (r: SavingRow) => <SavingTypeBadge type={r.type} /> },
    { header: 'Nominal', cell: (r: SavingRow) => formatRupiah(r.amount), isMono: true, align: 'right' as const },
    { header: 'Catatan', cell: (r: SavingRow) => r.notes || '-', cardSlot: 'full' as const },
    ...(withActions ? [actionColumn] : []),
  ];

  return (
    <div className="space-y-4">
      <Tabs value={tab} onValueChange={(v) => setTab(v as Props['initialTab'])} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TabsList>
            {props.canWrite && <TabsTrigger value="input" className="text-xs">Input</TabsTrigger>}
            <TabsTrigger value="riwayat" className="text-xs">Riwayat</TabsTrigger>
            <TabsTrigger value="rekap" className="text-xs">Rekap per Murid</TabsTrigger>
          </TabsList>
          <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto">
            {props.classes.length > 1 && (
              <Select value={props.classId} onValueChange={(v) => setParam({ kelas: v, murid: null, bulan: null, tahun: null, page: null })}>
                <SelectTrigger className="order-first h-9 w-full text-xs lg:order-none lg:w-60" aria-label="Pilih rombel">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {props.classes.map((c) => (
                    <SelectItem key={c.id} value={c.id} className="text-xs">{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {props.canWrite && (
              <Button size="sm" className="h-9 gap-1 text-xs" onClick={startCreate}>
                <Plus className="size-3.5" /> Catat Tabungan
              </Button>
            )}
          </div>
        </div>

        {props.canWrite && (
          <TabsContent value="input" className="space-y-4">
            <div className="max-w-48">
              <DatePicker
                label="Tanggal"
                id="saving-view-date"
                value={props.date}
                max={props.today}
                onChange={(d) => d && setParam({ tanggal: d, tab: 'input' })}
              />
            </div>

            <div className="space-y-2">
              <h2 className="text-sm font-semibold">Transaksi {props.date === props.today ? 'hari ini' : formatDate(props.date)}</h2>
              {notYet.length > 0 && props.roster.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Belum menabung ({notYet.length}): {notYet.map((s) => s.name).join(', ')}
                </p>
              )}
              <ZebraDataTable<SavingRow>
                mobileCards
                data={dayPagination.paginatedItems}
                keyExtractor={(r) => r.id}
                emptyText="Belum ada transaksi pada tanggal ini."
                columns={savingColumns(false, true)}
              />
              <DataTablePagination {...dayPagination.paginationProps} />
            </div>
          </TabsContent>
        )}

        <TabsContent value="riwayat" className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Select
              value={props.studentFilter ?? ALL}
              onValueChange={(v) => setParam({ murid: v === ALL ? null : v, page: null, tab: 'riwayat' })}
            >
              <SelectTrigger className="h-9 w-full text-xs sm:w-60" aria-label="Filter murid"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL} className="text-xs">Semua murid</SelectItem>
                {props.roster.map((s) => (
                  <SelectItem key={s.studentId} value={s.studentId} className="text-xs">{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <MonthYearFilter
              month={props.monthFilter}
              year={props.yearFilter}
              currentYear={props.currentYear}
              onChange={(u) => setParam({ ...u, page: null, tab: 'riwayat' })}
            />
          </div>
          <ZebraDataTable<SavingRow>
            mobileCards
            data={props.history}
            keyExtractor={(r) => r.id}
            emptyText="Belum ada transaksi tabungan."
            columns={savingColumns(true, props.canWrite)}
          />
          <DataTablePagination page={props.page} pageSize={props.pageSize} total={props.historyTotal} />
        </TabsContent>

        <TabsContent value="rekap" className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard title="Total Setoran" value={formatRupiah(totals.deposit)} isMono />
            <StatCard title="Total Penarikan" value={formatRupiah(totals.withdrawal)} isMono />
            <StatCard title="Saldo Rombel" value={formatRupiah(totals.deposit - totals.withdrawal)} isMono />
          </div>
          <ZebraDataTable<RecapRow>
            mobileCards
            data={recapPagination.paginatedItems}
            keyExtractor={(r) => r.studentId}
            emptyText="Belum ada murid aktif di rombel ini."
            columns={[
              { header: 'NIS', accessorKey: 'nis', isMono: true },
              { header: 'Nama', accessorKey: 'name', cardSlot: 'title' },
              { header: 'Hari Menabung', accessorKey: 'days', isMono: true, align: 'right' },
              { header: 'Setoran', cell: (r) => formatRupiah(r.deposit), isMono: true, align: 'right' },
              { header: 'Penarikan', cell: (r) => formatRupiah(r.withdrawal), isMono: true, align: 'right' },
              { header: 'Saldo', cell: (r) => formatRupiah(r.balance), isMono: true, align: 'right' },
              { header: 'Terakhir', cell: (r) => (r.lastDate ? formatDate(r.lastDate) : '-'), isMono: true },
            ]}
          />
          <DataTablePagination {...recapPagination.paginationProps} />
        </TabsContent>
      </Tabs>

      <Dialog open={dialogOpen} onOpenChange={(o) => !o && closeDialog()}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? `Ubah transaksi · ${editing.name}` : 'Catat Tabungan'}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label className="text-xs" htmlFor="saving-student">Murid</Label>
              <SearchableSelect
                id="saving-student"
                options={studentOptions}
                value={studentId}
                onChange={setStudentId}
                placeholder="Pilih murid"
                disabled={Boolean(editing)}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs" htmlFor="saving-type">Jenis</Label>
              <Select value={type} onValueChange={(v) => setType(v as SavingType)}>
                <SelectTrigger id="saving-type" className="h-9 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="deposit" className="text-xs">Setoran</SelectItem>
                  <SelectItem value="withdrawal" className="text-xs">Penarikan</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs" htmlFor="saving-amount">Nominal (Rp)</Label>
              <Input
                id="saving-amount"
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                className="h-9 text-xs"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <DatePicker label="Tanggal" id="saving-date" value={dialogDate} max={props.today} onChange={(d) => d && setDialogDate(d)} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs" htmlFor="saving-notes">Catatan (opsional)</Label>
              <Input id="saving-notes" className="h-9 text-xs" maxLength={200} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" className="h-9 gap-1 text-xs" onClick={closeDialog}>
              <X className="size-3.5" /> Batal
            </Button>
            <Button size="sm" className="h-9 gap-1 text-xs" disabled={isPending || !studentId || !amount} onClick={submit}>
              <Save className="size-3.5" /> {isPending ? 'Menyimpan…' : editing ? 'Perbarui' : 'Simpan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="Hapus transaksi tabungan?"
        description={
          toDelete
            ? `${SAVING_TYPE_LABEL[toDelete.type]} ${formatRupiah(toDelete.amount)} · ${toDelete.name} · ${formatDate(toDelete.date)}. Tindakan ini tidak dapat dibatalkan.`
            : undefined
        }
        pending={isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
