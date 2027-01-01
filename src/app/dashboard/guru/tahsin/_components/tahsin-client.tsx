'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { History, Loader2, Pencil, Plus, Trash2, UserMinus, UserPlus } from 'lucide-react';
import {
  addTahsinStudentAction,
  createTahsinRecordAction,
  deleteTahsinRecordAction,
  getStudentTahsinHistoryAction,
  removeTahsinStudentAction,
  updateTahsinRecordAction,
} from '@/actions/tahsin.actions';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { DataTablePagination } from '@/components/common/data-table-pagination';
import { DatePicker } from '@/components/common/date-picker';
import { SearchInput } from '@/components/common/search-input';
import { SearchableSelect, type SearchableOption } from '@/components/common/searchable-select';
import { ZebraDataTable } from '@/components/common/zebra-data-table';
import { PredicateBadge, ScoreCell } from '@/components/lms/tahfidz-views';
import {
  BLANK_SCORES,
  PredicateSegment,
  ScoreInputs,
  scoresToForm,
  scoresToPayload,
  type ScoreForm,
} from '@/components/lms/tahsin-form-parts';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  TAHSIN_LEVELS,
  TAHSIN_LEVEL_LABELS,
  type ScoreKey,
  type TahfidzPredicate,
  type TahsinLevel,
} from '@/constants/quran';
import { useTablePagination } from '@/hooks/use-table-pagination';
import { formatDate } from '@/lib/date';
import type { TahsinRecordView } from '@/lib/data/tahfidz';
import { cn } from '@/lib/utils';

export interface TahsinStudentRow {
  studentId: string;
  name: string;
  nis: string;
  classroom: string;
  linkId: string | null;
  coachName: string | null;
  lastRecord: TahsinRecordView | null;
}

export interface TahsinCandidateOption {
  studentId: string;
  name: string;
  nis: string;
  classroom: string;
  heldBy: string | null;
}

interface RecordFormState {
  id: string | null;
  studentId: string;
  studentLabel: string;
  level: TahsinLevel;
  pageStart: string;
  pageEnd: string;
  scores: ScoreForm;
  predicate: TahfidzPredicate;
  date: string;
  notes: string;
}

const ALL_FILTER = 'all';
const NO_COACH_FILTER = 'none';

export function TahsinSimpleClient({
  currentUserId,
  today,
  isCoordinator,
  isTahsinTeacher,
  allRows,
  myRows,
  candidates,
}: {
  currentUserId: string;
  today: string;
  isCoordinator: boolean;
  isTahsinTeacher: boolean;
  allRows: TahsinStudentRow[];
  myRows: TahsinStudentRow[];
  candidates: TahsinCandidateOption[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  // Hanya Koordinator yang merangkap Pengampu yang melihat 2 sakelar ringkas.
  // Pengampu Tahsin murni & Koordinator murni tidak melihat menubar/tab sama sekali.
  const showScopeSwitch = isCoordinator && isTahsinTeacher;
  const [scope, setScope] = React.useState<'all' | 'mine'>(
    isCoordinator ? 'all' : 'mine'
  );
  const activeScope = isCoordinator ? (isTahsinTeacher ? scope : 'all') : 'mine';
  const sourceRows = activeScope === 'all' ? allRows : myRows;

  // Filter ringkas
  const [search, setSearch] = React.useState('');
  const [classroomFilter, setClassroomFilter] = React.useState(ALL_FILTER);
  const [coachFilter, setCoachFilter] = React.useState(ALL_FILTER);

  // Dialog Pilih Siswa (Pengampu)
  const [addOpen, setAddOpen] = React.useState(false);
  const [pickedStudent, setPickedStudent] = React.useState('');
  const [conflict, setConflict] = React.useState<{ studentId: string; teacherName: string } | null>(null);
  const [toRemove, setToRemove] = React.useState<TahsinStudentRow | null>(null);

  // Dialog Catat / Edit Setoran Tahsin
  const [formOpen, setFormOpen] = React.useState(false);
  const [form, setForm] = React.useState<RecordFormState>({
    id: null,
    studentId: '',
    studentLabel: '',
    level: 'jilid_1',
    pageStart: '1',
    pageEnd: '',
    scores: BLANK_SCORES,
    predicate: 'jayyid',
    date: today,
    notes: '',
  });

  // Dialog Riwayat & Edit per siswa
  const [historyStudent, setHistoryStudent] = React.useState<TahsinStudentRow | null>(null);
  const [historyRecords, setHistoryRecords] = React.useState<TahsinRecordView[]>([]);
  const [historyLoading, setHistoryLoading] = React.useState(false);
  const [toDeleteRecord, setToDeleteRecord] = React.useState<TahsinRecordView | null>(null);

  const classroomOptions = React.useMemo(
    () =>
      Array.from(new Set(sourceRows.map((r) => r.classroom))).sort((a, b) =>
        a.localeCompare(b, 'id-ID')
      ),
    [sourceRows]
  );

  const coachOptions = React.useMemo(
    () =>
      Array.from(
        new Set(
          allRows
            .map((r) => r.coachName)
            .filter((name): name is string => Boolean(name))
        )
      ).sort((a, b) => a.localeCompare(b, 'id-ID')),
    [allRows]
  );

  const filteredRows = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return sourceRows.filter((row) => {
      if (q && !row.name.toLowerCase().includes(q) && !row.nis.toLowerCase().includes(q)) {
        return false;
      }
      if (classroomFilter !== ALL_FILTER && row.classroom !== classroomFilter) return false;
      if (activeScope === 'all' && coachFilter !== ALL_FILTER) {
        if (coachFilter === NO_COACH_FILTER) {
          if (row.coachName) return false;
        } else if (row.coachName !== coachFilter) {
          return false;
        }
      }
      return true;
    });
  }, [activeScope, classroomFilter, coachFilter, search, sourceRows]);

  const pagination = useTablePagination(filteredRows, { defaultPageSize: 15 });

  const candidateOptions: SearchableOption[] = React.useMemo(
    () =>
      candidates.map((c) => ({
        value: c.studentId,
        label: `${c.name} · ${c.classroom}`,
        hint: `NIS ${c.nis}${c.heldBy ? ` · diampu ${c.heldBy}` : ''}`,
      })),
    [candidates]
  );

  const updateForm = <K extends keyof RecordFormState>(k: K, v: RecordFormState[K]) =>
    setForm((prev) => ({ ...prev, [k]: v }));
  const updateScore = (k: ScoreKey, v: string) =>
    setForm((prev) => ({ ...prev, scores: { ...prev.scores, [k]: v } }));

  const openCreateRecord = (row: TahsinStudentRow) => {
    const last = row.lastRecord;
    setForm({
      id: null,
      studentId: row.studentId,
      studentLabel: `${row.name} · ${row.classroom}`,
      level: last?.level ?? 'jilid_1',
      pageStart: last ? String(last.page_end) : '1',
      pageEnd: last ? String(last.page_end) : '',
      scores: BLANK_SCORES,
      predicate: 'jayyid',
      date: today,
      notes: '',
    });
    setFormOpen(true);
  };

  const openEditRecord = (row: TahsinStudentRow, record: TahsinRecordView) => {
    setForm({
      id: record.id,
      studentId: row.studentId,
      studentLabel: `${row.name} · ${row.classroom}`,
      level: record.level,
      pageStart: String(record.page_start),
      pageEnd: String(record.page_end),
      scores: scoresToForm(record),
      predicate: record.predicate,
      date: record.record_date,
      notes: record.notes ?? '',
    });
    setFormOpen(true);
  };

  const loadHistory = async (row: TahsinStudentRow) => {
    setHistoryStudent(row);
    setHistoryLoading(true);
    try {
      const res = await getStudentTahsinHistoryAction(row.studentId);
      if (res.success) {
        setHistoryRecords(res.data);
      } else {
        toast.error(res.error ?? 'Gagal memuat riwayat tahsin.');
        setHistoryRecords([]);
      }
    } catch {
      toast.error('Gagal memuat riwayat tahsin.');
      setHistoryRecords([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const submitRecord = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      student_id: form.studentId,
      level: form.level,
      page_start: Number(form.pageStart),
      page_end: Number(form.pageEnd),
      ...scoresToPayload(form.scores),
      predicate: form.predicate,
      record_date: form.date,
      notes: form.notes,
    };
    startTransition(async () => {
      const res = form.id
        ? await updateTahsinRecordAction({ ...payload, id: form.id })
        : await createTahsinRecordAction(payload);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      setFormOpen(false);
      router.refresh();
      if (historyStudent && historyStudent.studentId === form.studentId) {
        void loadHistory(historyStudent);
      }
    });
  };

  const confirmDeleteRecord = () => {
    if (!toDeleteRecord) return;
    startTransition(async () => {
      const res = await deleteTahsinRecordAction(toDeleteRecord.id);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      setHistoryRecords((prev) => prev.filter((r) => r.id !== toDeleteRecord.id));
      setToDeleteRecord(null);
      router.refresh();
    });
  };

  const assignStudent = (studentId: string, replace: boolean) => {
    startTransition(async () => {
      const res = await addTahsinStudentAction({ student_id: studentId, replace });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      if (res.data.status === 'conflict') {
        setConflict({ studentId, teacherName: res.data.teacherName });
        return;
      }
      toast.success(res.message);
      setConflict(null);
      setAddOpen(false);
      setPickedStudent('');
      router.refresh();
    });
  };

  const confirmRemoveStudent = () => {
    if (!toRemove?.linkId) return;
    startTransition(async () => {
      const res = await removeTahsinStudentAction(toRemove.linkId as string);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      setToRemove(null);
      router.refresh();
    });
  };

  const canModifyRecord = (r: TahsinRecordView) =>
    isCoordinator || r.teacher_id === currentUserId;

  return (
    <div className="space-y-4">
      {/* Toolbar tunggal ringkas */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center min-w-0">
          {showScopeSwitch && (
            <div className="inline-flex shrink-0 rounded-lg border border-border bg-muted/40 p-0.5">
              <button
                type="button"
                onClick={() => {
                  setScope('all');
                  pagination.resetPage();
                }}
                className={cn(
                  'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                  activeScope === 'all'
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                Semua Siswa ({allRows.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setScope('mine');
                  pagination.resetPage();
                }}
                className={cn(
                  'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                  activeScope === 'mine'
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                Siswa Saya ({myRows.length})
              </button>
            </div>
          )}

          <SearchInput
            value={search}
            onValueChange={(v) => {
              setSearch(v);
              pagination.resetPage();
            }}
            placeholder="Cari nama atau NIS siswa..."
            containerClassName="min-w-0 flex-1 sm:max-w-xs"
          />

          <div className="flex items-center gap-2">
            <Select
              value={classroomFilter}
              onValueChange={(v) => {
                setClassroomFilter(v);
                pagination.resetPage();
              }}
            >
              <SelectTrigger className="h-9 w-full text-xs sm:w-40" aria-label="Filter kelas">
                <SelectValue placeholder="Semua Kelas" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_FILTER} className="text-xs">Semua Kelas</SelectItem>
                {classroomOptions.map((cls) => (
                  <SelectItem key={cls} value={cls} className="text-xs">{cls}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            {activeScope === 'all' && (
              <Select
                value={coachFilter}
                onValueChange={(v) => {
                  setCoachFilter(v);
                  pagination.resetPage();
                }}
              >
                <SelectTrigger className="h-9 w-full text-xs sm:w-44" aria-label="Filter pengampu">
                  <SelectValue placeholder="Semua Pengampu" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_FILTER} className="text-xs">Semua Pengampu</SelectItem>
                  <SelectItem value={NO_COACH_FILTER} className="text-xs">Belum ditentukan</SelectItem>
                  {coachOptions.map((name) => (
                    <SelectItem key={name} value={name} className="text-xs">{name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </div>

        {isTahsinTeacher && (
          <Button
            type="button"
            size="sm"
            className="h-9 shrink-0 gap-1.5 text-xs"
            onClick={() => {
              setPickedStudent('');
              setAddOpen(true);
            }}
          >
            <UserPlus className="size-3.5" />
            Pilih Siswa
          </Button>
        )}
      </div>

      {/* Tabel tunggal sederhana */}
      <ZebraDataTable<TahsinStudentRow>
        data={pagination.paginatedItems}
        keyExtractor={(r) => r.studentId}
        mobileLayout="stacked"
        emptyText={
          activeScope === 'mine' && isTahsinTeacher
            ? 'Belum ada siswa pilihan Anda. Klik "Pilih Siswa" untuk menambahkan.'
            : 'Tidak ada data siswa yang sesuai filter.'
        }
        columns={[
          {
            header: 'Siswa',
            cardSlot: 'title',
            cell: (r) => (
              <div className="min-w-0">
                <span className="block truncate text-xs font-semibold text-foreground">
                  {r.name}
                </span>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {r.nis} · {r.classroom}
                </span>
              </div>
            ),
          },
          ...(activeScope === 'all'
            ? [
                {
                  header: 'Pengampu',
                  cell: (r: TahsinStudentRow) =>
                    r.coachName ? (
                      <span className="text-xs">{r.coachName}</span>
                    ) : (
                      <span className="text-xs text-muted-foreground">Belum ditentukan</span>
                    ),
                },
              ]
            : []),
          {
            header: 'Tahsin Terakhir',
            cell: (r) => {
              const last = r.lastRecord;
              if (!last) return <span className="text-xs text-muted-foreground">-</span>;
              const pages =
                last.page_end !== last.page_start
                  ? `${last.page_start}–${last.page_end}`
                  : `${last.page_start}`;
              return (
                <span className="text-xs font-medium">
                  {TAHSIN_LEVEL_LABELS[last.level]} · hal. {pages}
                </span>
              );
            },
          },
          {
            header: 'Nilai',
            cell: (r) =>
              r.lastRecord ? (
                <ScoreCell record={r.lastRecord} />
              ) : (
                <span className="text-xs text-muted-foreground">-</span>
              ),
          },
          {
            header: 'Predikat',
            cell: (r) =>
              r.lastRecord ? (
                <PredicateBadge value={r.lastRecord.predicate} />
              ) : (
                <span className="text-xs text-muted-foreground">-</span>
              ),
          },
          {
            header: 'Tanggal',
            isMono: true,
            cell: (r) => (r.lastRecord ? formatDate(r.lastRecord.record_date) : '-'),
          },
          {
            header: 'Aksi',
            align: 'right',
            cardSlot: 'footer',
            cell: (r) => (
              <div className="flex flex-wrap justify-end gap-1">
                <Button
                  type="button"
                  size="sm"
                  className="h-8 gap-1 px-2.5 text-xs"
                  onClick={() => openCreateRecord(r)}
                >
                  <Plus className="size-3.5" />
                  Catat
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 gap-1 px-2.5 text-xs"
                  onClick={() => void loadHistory(r)}
                >
                  {r.lastRecord ? (
                    <>
                      <Pencil className="size-3" />
                      Edit / Riwayat
                    </>
                  ) : (
                    <>
                      <History className="size-3" />
                      Riwayat
                    </>
                  )}
                </Button>
                {activeScope === 'mine' && r.linkId && (
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="size-8 text-destructive hover:text-destructive"
                    title={`Lepas ${r.name} dari daftar binaan`}
                    aria-label={`Lepas ${r.name}`}
                    onClick={() => setToRemove(r)}
                  >
                    <UserMinus className="size-3.5" />
                  </Button>
                )}
              </div>
            ),
          },
        ]}
      />

      {filteredRows.length > 0 && (
        <DataTablePagination {...pagination.paginationProps} itemLabel="siswa" />
      )}

      {/* Dialog Pilih Siswa (Pengampu Tahsin) */}
      <Dialog open={addOpen} onOpenChange={(v) => !isPending && setAddOpen(v)}>
        <DialogContent className="w-[95vw] sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-sm">Pilih Siswa Tahsin</DialogTitle>
            <DialogDescription className="text-xs">
              Cari nama, NIS, atau kelas untuk menambahkan ke daftar Tahsin Anda.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="tahsin-pick-student" className="text-xs">
              Siswa
            </Label>
            <SearchableSelect
              id="tahsin-pick-student"
              options={candidateOptions}
              value={pickedStudent}
              onChange={setPickedStudent}
              placeholder="Cari dan pilih siswa..."
              emptyText="Siswa tidak ditemukan."
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAddOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!pickedStudent || isPending}
              onClick={() => assignStudent(pickedStudent, false)}
            >
              {isPending ? 'Menambahkan…' : 'Tambahkan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Konfirmasi pindah pengampu bila siswa sudah diampu guru lain */}
      <ConfirmDialog
        open={Boolean(conflict)}
        onOpenChange={(v) => !v && setConflict(null)}
        title="Pindahkan Pengampu Tahsin?"
        description={`Siswa ini sedang diampu oleh ${conflict?.teacherName ?? '-'}. Pindahkan ke daftar binaan Anda?`}
        confirmLabel="Pindahkan"
        pendingLabel="Memindahkan…"
        variant="default"
        pending={isPending}
        onConfirm={() => conflict && assignStudent(conflict.studentId, true)}
      />

      {/* Konfirmasi lepas siswa binaan */}
      <ConfirmDialog
        open={Boolean(toRemove)}
        onOpenChange={(v) => !v && setToRemove(null)}
        title="Lepas Siswa dari Daftar?"
        description={`${toRemove?.name ?? 'Siswa'} akan dilepas dari daftar binaan Anda. Riwayat setoran tahsin tetap tersimpan.`}
        confirmLabel="Lepas"
        pendingLabel="Melepas…"
        variant="destructive"
        pending={isPending}
        onConfirm={confirmRemoveStudent}
      />

      {/* Dialog Catat / Edit Setoran Tahsin */}
      <Dialog open={formOpen} onOpenChange={(v) => !isPending && setFormOpen(v)}>
        <DialogContent className="w-[95vw] sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl">
          <form onSubmit={submitRecord} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-sm">
                {form.id ? 'Edit Setoran Tahsin' : 'Catat Setoran Tahsin'}
              </DialogTitle>
              <DialogDescription className="text-xs">{form.studentLabel}</DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Jilid</Label>
                <Select
                  value={form.level}
                  onValueChange={(v) => updateForm('level', v as TahsinLevel)}
                >
                  <SelectTrigger className="h-9 w-full text-xs" aria-label="Jilid">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TAHSIN_LEVELS.map((l) => (
                      <SelectItem key={l} value={l} className="text-xs">
                        {TAHSIN_LEVEL_LABELS[l]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ts-start" className="text-xs">
                  Hal. mulai
                </Label>
                <Input
                  id="ts-start"
                  type="number"
                  min={1}
                  required
                  value={form.pageStart}
                  onChange={(e) => updateForm('pageStart', e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ts-end" className="text-xs">
                  Hal. selesai
                </Label>
                <Input
                  id="ts-end"
                  type="number"
                  min={1}
                  required
                  value={form.pageEnd}
                  onChange={(e) => updateForm('pageEnd', e.target.value)}
                />
              </div>
            </div>

            <ScoreInputs idPrefix="ts" value={form.scores} onChange={updateScore} />
            <PredicateSegment
              value={form.predicate}
              onChange={(v) => updateForm('predicate', v)}
            />

            <div className="space-y-1.5">
              <Label htmlFor="ts-date" className="text-xs">
                Tanggal setoran
              </Label>
              <DatePicker
                id="ts-date"
                max={today}
                clearable={false}
                value={form.date}
                onChange={(v) => updateForm('date', v)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ts-notes" className="text-xs">
                Catatan (opsional)
              </Label>
              <Textarea
                id="ts-notes"
                rows={2}
                maxLength={1000}
                value={form.notes}
                onChange={(e) => updateForm('notes', e.target.value)}
                placeholder="Catatan perkembangan bacaan..."
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setFormOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" size="sm" disabled={isPending}>
                {isPending ? 'Menyimpan…' : form.id ? 'Simpan Perubahan' : 'Simpan Setoran'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Riwayat & Edit per Siswa */}
      <Dialog
        open={Boolean(historyStudent)}
        onOpenChange={(v) => {
          if (!v) {
            setHistoryStudent(null);
            setHistoryRecords([]);
          }
        }}
      >
        <DialogContent className="w-[95vw] sm:max-w-2xl max-h-[88vh] flex flex-col p-0 gap-0 overflow-hidden rounded-2xl">
          <DialogHeader className="shrink-0 border-b px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
              <div>
                <DialogTitle className="text-sm">
                  Riwayat Tahsin · {historyStudent?.name}
                </DialogTitle>
                <DialogDescription className="text-xs">
                  NIS {historyStudent?.nis} · {historyStudent?.classroom}
                </DialogDescription>
              </div>
              {historyStudent && (
                <Button
                  type="button"
                  size="sm"
                  className="h-8 gap-1 text-xs"
                  onClick={() => openCreateRecord(historyStudent)}
                >
                  <Plus className="size-3.5" />
                  Catat Baru
                </Button>
              )}
            </div>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {historyLoading ? (
              <div className="flex h-32 items-center justify-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="size-4 animate-spin" />
                Memuat riwayat tahsin...
              </div>
            ) : (
              <ZebraDataTable<TahsinRecordView>
                data={historyRecords}
                keyExtractor={(r) => r.id}
                emptyText="Belum ada setoran tahsin untuk siswa ini."
                mobileLayout="stacked"
                columns={[
                  {
                    header: 'Tanggal',
                    isMono: true,
                    cell: (r) => formatDate(r.record_date),
                  },
                  {
                    header: 'Jilid & Hal.',
                    cardSlot: 'title',
                    cell: (r) => (
                      <span className="text-xs font-semibold">
                        {TAHSIN_LEVEL_LABELS[r.level]} · hal.{' '}
                        {r.page_end !== r.page_start
                          ? `${r.page_start}–${r.page_end}`
                          : r.page_start}
                      </span>
                    ),
                  },
                  {
                    header: 'Nilai',
                    cell: (r) => <ScoreCell record={r} />,
                  },
                  {
                    header: 'Predikat',
                    cell: (r) => <PredicateBadge value={r.predicate} />,
                  },
                  {
                    header: 'Catatan',
                    cell: (r) => (
                      <span className="text-xs text-muted-foreground">{r.notes || '-'}</span>
                    ),
                  },
                  {
                    header: 'Aksi',
                    align: 'right',
                    cardSlot: 'action',
                    cell: (r) =>
                      historyStudent && canModifyRecord(r) ? (
                        <div className="flex justify-end gap-1">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="size-7"
                            aria-label="Edit setoran"
                            onClick={() => openEditRecord(historyStudent, r)}
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="size-7 text-destructive hover:text-destructive"
                            aria-label="Hapus setoran"
                            onClick={() => setToDeleteRecord(r)}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      ),
                  },
                ]}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(toDeleteRecord)}
        onOpenChange={(v) => !v && setToDeleteRecord(null)}
        title="Hapus setoran tahsin?"
        description="Catatan setoran tahsin ini akan dihapus permanen."
        confirmLabel="Hapus"
        pendingLabel="Menghapus…"
        variant="destructive"
        pending={isPending}
        onConfirm={confirmDeleteRecord}
      />
    </div>
  );
}
