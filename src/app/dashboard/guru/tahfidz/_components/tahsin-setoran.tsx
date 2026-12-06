'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { ZebraDataTable } from '@/components/common/zebra-data-table';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { DatePicker } from '@/components/common/date-picker';
import { PredicateBadge, ScoreCell } from '@/components/lms/tahfidz-views';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { createTahsinRecordAction, deleteTahsinRecordAction, updateTahsinRecordAction } from '@/actions/tahsin.actions';
import {
  TAHSIN_LEVELS, TAHSIN_LEVEL_LABELS,
  type ScoreKey, type TahfidzPredicate, type TahsinLevel,
} from '@/constants/quran';
import { formatDate } from '@/lib/date';
import type { TahsinRecordView } from '@/lib/data/tahfidz';
import { PredicateSegment } from './predicate-segment';
import { BLANK_SCORES, ScoreInputs, scoresToForm, scoresToPayload, type ScoreForm } from './score-inputs';

interface FormState {
  id: string | null;
  level: TahsinLevel;
  pageStart: string;
  pageEnd: string;
  scores: ScoreForm;
  predicate: TahfidzPredicate;
  date: string;
  notes: string;
}

/** Setoran tahsin (jilid + halaman) untuk satu murid terpilih. */
export function TahsinSetoran({
  currentUserId,
  studentId,
  studentLabel,
  records,
  today,
}: {
  currentUserId: string;
  studentId: string;
  studentLabel: string;
  records: TahsinRecordView[];
  today: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [open, setOpen] = React.useState(false);
  const [toDelete, setToDelete] = React.useState<TahsinRecordView | null>(null);

  // Form baru dimulai dari batas terakhir murid agar input cepat.
  const last = records[0];
  const blank = (): FormState => ({
    id: null,
    level: last?.level ?? 'jilid_1',
    pageStart: last ? String(last.page_end) : '1',
    pageEnd: '',
    scores: BLANK_SCORES,
    predicate: 'jayyid',
    date: today,
    notes: '',
  });
  const [form, setForm] = React.useState<FormState>(blank);
  const update = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));
  const updateScore = (k: ScoreKey, v: string) => setForm((f) => ({ ...f, scores: { ...f.scores, [k]: v } }));

  const openEdit = (r: TahsinRecordView) => {
    setForm({
      id: r.id, level: r.level, pageStart: String(r.page_start), pageEnd: String(r.page_end),
      scores: scoresToForm(r), predicate: r.predicate, date: r.record_date, notes: r.notes ?? '',
    });
    setOpen(true);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      student_id: studentId,
      level: form.level,
      page_start: Number(form.pageStart),
      page_end: Number(form.pageEnd),
      ...scoresToPayload(form.scores),
      predicate: form.predicate,
      record_date: form.date,
      notes: form.notes,
    };
    startTransition(async () => {
      const res = form.id ? await updateTahsinRecordAction({ ...payload, id: form.id }) : await createTahsinRecordAction(payload);
      if (res.success) {
        toast.success(res.message);
        setOpen(false);
        router.refresh();
      } else toast.error(res.error);
    });
  };

  const confirmDelete = () => {
    if (!toDelete) return;
    startTransition(async () => {
      const res = await deleteTahsinRecordAction(toDelete.id);
      if (res.success) {
        toast.success(res.message);
        setToDelete(null);
        router.refresh();
      } else toast.error(res.error);
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" className="h-9 text-xs" onClick={() => { setForm(blank()); setOpen(true); }}>
          <Plus className="size-3.5" /> Catat Setoran Tahsin
        </Button>
      </div>
      <ZebraDataTable<TahsinRecordView>
        data={records}
        keyExtractor={(r) => r.id}
        emptyText="Belum ada setoran tahsin."
        mobileCards
        columns={[
          { header: 'Tanggal', isMono: true, cell: (r) => formatDate(r.record_date) },
          { header: 'Jilid', cardSlot: 'title', cell: (r) => <span className="font-medium">{TAHSIN_LEVEL_LABELS[r.level]}</span> },
          { header: 'Halaman', isMono: true, cell: (r) => (r.page_end !== r.page_start ? `${r.page_start}–${r.page_end}` : r.page_start) },
          { header: 'Nilai', cell: (r) => <ScoreCell record={r} /> },
          { header: 'Predikat', cardSlot: 'title', cell: (r) => <PredicateBadge value={r.predicate} /> },
          { header: 'Penyimak', cell: (r) => <span className="text-xs">{r.profiles?.name ?? '-'}</span> },
          {
            header: 'Aksi',
            align: 'right',
            cardSlot: 'footer',
            cell: (r) =>
              r.teacher_id === currentUserId ? (
                <div className="flex justify-end gap-1">
                  <Button size="sm" variant="ghost" className="h-7 w-7 p-0" aria-label="Ubah setoran tahsin" onClick={() => openEdit(r)}>
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive" aria-label="Hapus setoran tahsin" onClick={() => setToDelete(r)}>
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              ) : (
                <span className="text-xs text-muted-foreground">—</span>
              ),
          },
        ]}
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="w-[95vw] sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl">
          <form onSubmit={submit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-sm">{form.id ? 'Ubah Setoran Tahsin' : 'Catat Setoran Tahsin'}</DialogTitle>
              <DialogDescription className="text-xs">{studentLabel}</DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Jilid</Label>
                <Select value={form.level} onValueChange={(v) => update('level', v as TahsinLevel)}>
                  <SelectTrigger className="h-9 w-full text-xs" aria-label="Jilid"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {TAHSIN_LEVELS.map((l) => (
                      <SelectItem key={l} value={l} className="text-xs">{TAHSIN_LEVEL_LABELS[l]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ts-start" className="text-xs">Halaman mulai</Label>
                <Input id="ts-start" type="number" min={1} value={form.pageStart} onChange={(e) => update('pageStart', e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ts-end" className="text-xs">Halaman selesai</Label>
                <Input id="ts-end" type="number" min={1} value={form.pageEnd} onChange={(e) => update('pageEnd', e.target.value)} required />
              </div>
            </div>
            <ScoreInputs idPrefix="ts" value={form.scores} onChange={updateScore} />
            <PredicateSegment value={form.predicate} onChange={(v) => update('predicate', v)} />
            <div className="space-y-1.5">
              <Label htmlFor="ts-date" className="text-xs">Tanggal setoran</Label>
              <DatePicker id="ts-date" max={today} value={form.date} onChange={(v) => update('date', v)} required />
          </div>
            <div className="space-y-1.5">
              <Label htmlFor="ts-notes" className="text-xs">Catatan (opsional)</Label>
              <Textarea id="ts-notes" rows={3} value={form.notes} onChange={(e) => update('notes', e.target.value)} maxLength={1000} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>Batal</Button>
              <Button type="submit" size="sm" disabled={isPending}>{isPending ? 'Menyimpan…' : 'Simpan Setoran'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(v) => !v && setToDelete(null)}
        title="Hapus setoran tahsin?"
        description="Catatan setoran ini akan dihapus permanen."
        confirmLabel="Hapus"
        variant="destructive"
        pending={isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
