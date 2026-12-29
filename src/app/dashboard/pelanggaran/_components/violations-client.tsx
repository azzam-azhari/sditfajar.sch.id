'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { parseAsString, useQueryStates } from 'nuqs';
import { toast } from 'sonner';
import { Plus, Save, X } from 'lucide-react';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { DatePicker } from '@/components/common/date-picker';
import { RowActionsMenu } from '@/components/common/row-actions-menu';
import { SearchableSelect, type SearchableOption } from '@/components/common/searchable-select';
import { StatCard } from '@/components/common/stat-card';
import { DataTablePagination } from '@/components/common/data-table-pagination';
import { useTablePagination } from '@/hooks/use-table-pagination';
import { TableSearch } from '@/components/common/table-search';
import { ZebraDataTable } from '@/components/common/zebra-data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import {
  createViolationAction,
  deleteViolationAction,
  updateViolationAction,
} from '@/actions/student-records.actions';
import { formatDate, jakartaToday } from '@/lib/date';
import { VIOLATION_CATEGORIES, type ViolationCategory } from '@/validations/student-records.schema';

export interface ViolationRow {
  id: string;
  studentName: string;
  className: string | null;
  category: ViolationCategory;
  points: number;
  date: string;
  description: string;
  actionTaken: string;
  canModify: boolean;
}

export interface RecapRow {
  studentId: string;
  studentName: string;
  className: string | null;
  incidents: number;
  points: number;
}

interface Props {
  rows: ViolationRow[];
  total: number;
  page: number;
  pageSize: number;
  search: string;
  category: ViolationCategory | null;
  canCreate: boolean;
  recap: RecapRow[];
  periodLabel: string;
  students: SearchableOption[];
}

const ALL = '__all__';
const CATEGORY_OPTIONS = Object.entries(VIOLATION_CATEGORIES) as [ViolationCategory, string][];
const CATEGORY_CLASS: Record<ViolationCategory, string> = {
  ringan: 'bg-muted text-foreground',
  sedang: 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300',
  berat: 'bg-rose-100 text-rose-900 dark:bg-rose-950/60 dark:text-rose-300',
};

const emptyForm = { studentId: '', category: 'ringan' as ViolationCategory, points: '', date: '', description: '', actionTaken: '' };

function StudentCell({ name, className }: { name: string; className: string | null }) {
  return (
    <div className="min-w-0">
      <p className="font-medium break-words">{name}</p>
      {className && <p className="text-[11px] text-muted-foreground">{className}</p>}
    </div>
  );
}

export function ViolationsClient(props: Props) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [, setQuery] = useQueryStates({ kategori: parseAsString, page: parseAsString }, { shallow: false });

  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<ViolationRow | null>(null);
  const [form, setForm] = React.useState(emptyForm);
  const [toDelete, setToDelete] = React.useState<ViolationRow | null>(null);
  const recapPagination = useTablePagination(props.recap);

  const patch = (values: Partial<typeof emptyForm>) => setForm((f) => ({ ...f, ...values }));

  const openForm = (row: ViolationRow | null) => {
    setEditing(row);
    setForm(
      row
        ? { studentId: '', category: row.category, points: String(row.points), date: row.date, description: row.description, actionTaken: row.actionTaken }
        : { ...emptyForm, date: jakartaToday() }
    );
    setOpen(true);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const fields = { category: form.category, points: Number(form.points), occurred_on: form.date, description: form.description, action_taken: form.actionTaken };
    startTransition(async () => {
      try {
        const res = editing
          ? await updateViolationAction({ id: editing.id, ...fields })
          : await createViolationAction({ student_id: form.studentId, ...fields });
        if (res.success) {
          toast.success(res.message);
          setOpen(false);
          router.refresh();
        } else toast.error(res.error);
      } catch {
        toast.error('Gagal menyimpan pelanggaran. Periksa koneksi lalu coba lagi.');
      }
    });
  };

  const confirmDelete = () => {
    if (!toDelete) return;
    startTransition(async () => {
      try {
        const res = await deleteViolationAction(toDelete.id);
        if (res.success) {
          toast.success(res.message);
          router.refresh();
        } else toast.error(res.error);
      } catch {
        toast.error('Gagal menghapus pelanggaran. Periksa koneksi lalu coba lagi.');
      }
      setToDelete(null);
    });
  };

  const hasActions = props.rows.some((r) => r.canModify);
  const totals = props.recap.reduce(
    (acc, r) => ({ incidents: acc.incidents + r.incidents, points: acc.points + r.points }),
    { incidents: 0, points: 0 }
  );

  return (
    <div className="space-y-4">
      <Tabs defaultValue="riwayat" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TabsList>
            <TabsTrigger value="riwayat" className="text-xs">Riwayat</TabsTrigger>
            <TabsTrigger value="rekap" className="text-xs">Rekap Poin</TabsTrigger>
          </TabsList>
          {props.canCreate && (
            <Button size="sm" className="h-9 gap-1 text-xs" onClick={() => openForm(null)}>
              <Plus className="size-3.5" /> Catat Pelanggaran
            </Button>
          )}
        </div>

        <TabsContent value="riwayat" className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <TableSearch defaultValue={props.search} placeholder="Cari nama murid..." />
            <Select
              value={props.category ?? ALL}
              onValueChange={(v) => setQuery({ kategori: v === ALL ? null : v, page: null })}
            >
              <SelectTrigger className="h-9 w-full text-xs sm:w-48" aria-label="Filter kategori">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL} className="text-xs">Semua kategori</SelectItem>
                {CATEGORY_OPTIONS.map(([value, label]) => (
                  <SelectItem key={value} value={value} className="text-xs">{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <ZebraDataTable<ViolationRow>
            mobileCards
            data={props.rows}
            keyExtractor={(r) => r.id}
            emptyText={props.search || props.category ? 'Tidak ada pelanggaran yang cocok dengan filter.' : 'Belum ada catatan pelanggaran.'}
            columns={[
              { header: 'Murid', cardSlot: 'title', cell: (r) => <StudentCell name={r.studentName} className={r.className} /> },
              { header: 'Tanggal', cell: (r) => formatDate(r.date), isMono: true },
              { header: 'Kategori', cell: (r) => <Badge variant="secondary" className={CATEGORY_CLASS[r.category]}>{VIOLATION_CATEGORIES[r.category]}</Badge> },
              { header: 'Poin', accessorKey: 'points', isMono: true },
              { header: 'Uraian', cardSlot: 'full', className: 'min-w-48 break-words', accessorKey: 'description' },
              { header: 'Tindak Lanjut', cardSlot: 'full', className: 'min-w-40 break-words', cell: (r) => r.actionTaken || '-' },
              ...(hasActions
                ? [{
                    header: 'Aksi',
                    cardSlot: 'footer' as const,
                    cell: (r: ViolationRow) =>
                      r.canModify ? (
                        <RowActionsMenu
                          label={`Aksi pelanggaran ${r.studentName}`}
                          onEdit={() => openForm(r)}
                          onDelete={() => setToDelete(r)}
                        />
                      ) : null,
                  }]
                : []),
            ]}
          />
          <DataTablePagination page={props.page} pageSize={props.pageSize} total={props.total} />
        </TabsContent>

        <TabsContent value="rekap" className="space-y-4">
          <p className="text-xs text-muted-foreground">{props.periodLabel}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <StatCard title="Jumlah Pelanggaran" value={totals.incidents} isMono />
            <StatCard title="Total Poin" value={totals.points} isMono />
          </div>
          <ZebraDataTable<RecapRow>
            mobileCards
            data={recapPagination.paginatedItems}
            keyExtractor={(r) => r.studentId}
            emptyText="Belum ada poin pelanggaran pada periode ini."
            columns={[
              { header: 'Murid', cardSlot: 'title', cell: (r) => <StudentCell name={r.studentName} className={r.className} /> },
              { header: 'Kejadian', accessorKey: 'incidents', isMono: true, align: 'right' },
              { header: 'Total Poin', accessorKey: 'points', isMono: true, align: 'right' },
            ]}
          />
          <DataTablePagination {...recapPagination.paginationProps} />
        </TabsContent>
      </Tabs>

      <Dialog open={open} onOpenChange={(o) => !isPending && setOpen(o)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? `Ubah pelanggaran · ${editing.studentName}` : 'Catat Pelanggaran'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {!editing && (
                <div className="space-y-1.5 sm:col-span-2">
                  <Label className="text-xs" htmlFor="violation-student">Murid</Label>
                  <SearchableSelect
                    id="violation-student"
                    options={props.students}
                    value={form.studentId}
                    onChange={(studentId) => patch({ studentId })}
                    placeholder="Pilih murid"
                  />
                </div>
              )}
              <div className="space-y-1.5">
                <Label className="text-xs" htmlFor="violation-category">Kategori</Label>
                <Select value={form.category} onValueChange={(v) => patch({ category: v as ViolationCategory })}>
                  <SelectTrigger id="violation-category" className="h-9 w-full text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CATEGORY_OPTIONS.map(([value, label]) => (
                      <SelectItem key={value} value={value} className="text-xs">{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs" htmlFor="violation-points">Poin (1–100)</Label>
                <Input
                  id="violation-points"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={100}
                  step={1}
                  className="h-9 text-xs"
                  value={form.points}
                  onChange={(e) => patch({ points: e.target.value })}
                  required
                />
              </div>
              <div className="sm:col-span-2">
                <DatePicker label="Tanggal kejadian" id="violation-date" value={form.date} max={jakartaToday()} onChange={(date) => patch({ date })} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs" htmlFor="violation-description">Uraian pelanggaran</Label>
                <Textarea
                  id="violation-description"
                  className="min-h-20 text-xs"
                  maxLength={500}
                  value={form.description}
                  onChange={(e) => patch({ description: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs" htmlFor="violation-action">Tindak lanjut (opsional)</Label>
                <Textarea
                  id="violation-action"
                  className="min-h-16 text-xs"
                  maxLength={500}
                  placeholder="mis. Teguran lisan, panggilan orang tua"
                  value={form.actionTaken}
                  onChange={(e) => patch({ actionTaken: e.target.value })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" size="sm" className="h-9 gap-1 text-xs" disabled={isPending} onClick={() => setOpen(false)}>
                <X className="size-3.5" /> Batal
              </Button>
              <Button type="submit" size="sm" className="h-9 gap-1 text-xs" disabled={isPending || (!editing && !form.studentId) || !form.points || !form.description.trim() || !form.date}>
                <Save className="size-3.5" /> {isPending ? 'Menyimpan…' : editing ? 'Perbarui' : 'Simpan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="Hapus catatan pelanggaran?"
        description={toDelete ? `${toDelete.studentName} · ${formatDate(toDelete.date)} · ${toDelete.points} poin. Tindakan ini tidak dapat dibatalkan.` : undefined}
        pending={isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
