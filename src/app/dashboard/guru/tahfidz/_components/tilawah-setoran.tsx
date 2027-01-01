'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { BookOpenText, ChevronDown, Pencil, Plus, Trash2 } from 'lucide-react';
import { ZebraDataTable } from '@/components/common/zebra-data-table';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { DatePicker } from '@/components/common/date-picker';
import { SearchableSelect, type SearchableOption } from '@/components/common/searchable-select';
import { PredicateBadge, ScoreCell, tilawahLabel } from '@/components/lms/tahfidz-views';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { createTilawahRecordAction, deleteTilawahRecordAction, updateTilawahRecordAction } from '@/actions/tilawah.actions';
import {
  SURAHS, countAyatInRange, getSurah, nextReadingStart,
  type ScoreKey, type TahfidzPredicate,
} from '@/constants/quran';
import { addDays, formatDate } from '@/lib/date';
import { cn } from '@/lib/utils';
import type { TilawahRecordView } from '@/lib/data/tahfidz';
import { BLANK_SCORES, ScoreInputs, scoresToForm, scoresToPayload, type ScoreForm } from './score-inputs';
import { PredicateSegment } from './predicate-segment';

interface FormState {
  id: string | null;
  surahStart: string;
  ayatStart: string;
  surahEnd: string;
  ayatEnd: string;
  scores: ScoreForm;
  predicate: TahfidzPredicate;
  date: string;
  notes: string;
}

const SURAH_OPTIONS: SearchableOption[] = SURAHS.map((s) => ({
  value: String(s.number),
  label: `${s.number}. ${s.name}`,
  hint: `${s.ayat} ayat · juz ${s.juz}`,
}));

const surahName = (n: number) => getSurah(n)?.name ?? `Surah ${n}`;

/** Catatan bacaan Al-Qur'an (tilawah) satu murid: form cepat + riwayat. */
export function TilawahSetoran({
  currentUserId,
  studentId,
  studentLabel,
  records,
  today,
}: {
  currentUserId: string;
  studentId: string;
  studentLabel: string;
  records: TilawahRecordView[];
  today: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [open, setOpen] = React.useState(false);
  const [editStart, setEditStart] = React.useState(false);
  const [showScores, setShowScores] = React.useState(false);
  const [toDelete, setToDelete] = React.useState<TilawahRecordView | null>(null);

  // Bacaan baru melanjutkan ayat sesudah batas terakhir agar guru cukup mengisi "sampai ayat".
  const last = records[0];
  const start = last ? nextReadingStart(last.surah_end, last.ayat_end) : { surah: 1, ayat: 1 };
  const blank = (): FormState => ({
    id: null,
    surahStart: String(start.surah),
    ayatStart: String(start.ayat),
    surahEnd: String(start.surah),
    ayatEnd: '',
    scores: BLANK_SCORES,
    predicate: 'jayyid',
    date: today,
    notes: '',
  });
  const [form, setForm] = React.useState<FormState>(blank);
  const update = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));
  const updateScore = (k: ScoreKey, v: string) => setForm((f) => ({ ...f, scores: { ...f.scores, [k]: v } }));

  const sStart = Number(form.surahStart);
  const aStart = Number(form.ayatStart);
  const sEnd = Number(form.surahEnd);
  const aEnd = Number(form.ayatEnd);
  const startSurah = getSurah(sStart);
  const endSurah = getSurah(sEnd);

  const problem = (() => {
    if (!startSurah || !endSurah) return 'Pilih surah.';
    if (!aStart || aStart > startSurah.ayat) return `Ayat mulai harus 1–${startSurah.ayat}.`;
    if (!form.ayatEnd) return null;
    if (aEnd < 1 || aEnd > endSurah.ayat) return `${endSurah.name} hanya ${endSurah.ayat} ayat.`;
    if (countAyatInRange(sStart, aStart, sEnd, aEnd) === 0) return 'Akhir bacaan tidak boleh sebelum awal bacaan.';
    return null;
  })();
  const count = !problem && form.ayatEnd ? countAyatInRange(sStart, aStart, sEnd, aEnd) : 0;

  const setStartSurah = (v: string) =>
    setForm((f) => ({ ...f, surahStart: v, ayatStart: '1', surahEnd: Number(f.surahEnd) < Number(v) ? v : f.surahEnd }));

  /** Tombol cepat: tambah n ayat dari batas yang sudah diisi (atau dari ayat mulai), dibatasi akhir surah. */
  const addAyat = (n: number) => {
    if (!endSurah) return;
    const base = form.ayatEnd ? aEnd : sEnd === sStart ? aStart - 1 : 0;
    update('ayatEnd', String(Math.min(Math.max(base + n, 1), endSurah.ayat)));
  };

  const openNew = () => {
    setForm(blank());
    setEditStart(!last);
    setShowScores(false);
    setOpen(true);
  };

  const openEdit = (r: TilawahRecordView) => {
    setForm({
      id: r.id,
      surahStart: String(r.surah_start), ayatStart: String(r.ayat_start),
      surahEnd: String(r.surah_end), ayatEnd: String(r.ayat_end),
      scores: scoresToForm(r), predicate: r.predicate, date: r.record_date, notes: r.notes ?? '',
    });
    setEditStart(true);
    setShowScores(r.score_tajwid !== null || r.score_makhraj !== null || r.score_kelancaran !== null);
    setOpen(true);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (problem || !form.ayatEnd) {
      toast.error(problem ?? 'Isi sampai ayat berapa murid membaca.');
      return;
    }
    const payload = {
      student_id: studentId,
      surah_start: sStart,
      ayat_start: aStart,
      surah_end: sEnd,
      ayat_end: aEnd,
      ...scoresToPayload(form.scores),
      predicate: form.predicate,
      record_date: form.date,
      notes: form.notes,
    };
    startTransition(async () => {
      const res = form.id ? await updateTilawahRecordAction({ ...payload, id: form.id }) : await createTilawahRecordAction(payload);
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
      const res = await deleteTilawahRecordAction(toDelete.id);
      if (res.success) {
        toast.success(res.message);
        setToDelete(null);
        router.refresh();
      } else toast.error(res.error);
    });
  };

  const yesterday = addDays(today, -1);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-lg border border-border/80 bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 text-xs">
          <p className="text-muted-foreground">{last ? 'Bacaan berikutnya mulai dari' : 'Belum ada catatan bacaan'}</p>
          <p className="mt-0.5 text-sm font-semibold text-foreground">
            {last ? `${surahName(start.surah)} ayat ${start.ayat}` : 'Mulai dari surah mana pun'}
          </p>
        </div>
        <Button className="h-10 w-full text-sm sm:w-auto" onClick={openNew}>
          <Plus className="size-4" /> Catat Bacaan
        </Button>
      </div>

      <ZebraDataTable<TilawahRecordView>
        data={records}
        keyExtractor={(r) => r.id}
        emptyText="Belum ada catatan bacaan."
        mobileCards
        columns={[
          { header: 'Tanggal', isMono: true, cell: (r) => formatDate(r.record_date) },
          { header: 'Bacaan', cardSlot: 'title', cell: (r) => <span className="font-medium">{tilawahLabel(r)}</span> },
          {
            header: 'Jumlah',
            isMono: true,
            align: 'right',
            cell: (r) => `${countAyatInRange(r.surah_start, r.ayat_start, r.surah_end, r.ayat_end)} ayat`,
          },
          { header: 'Nilai', cell: (r) => <ScoreCell record={r} /> },
          { header: 'Predikat', cardSlot: 'title', cell: (r) => <PredicateBadge value={r.predicate} /> },
          { header: 'Penyimak', cell: (r) => <span className="text-xs">{r.profiles?.name ?? '-'}</span> },
          { header: 'Catatan', cardSlot: 'full', cell: (r) => <span className="text-xs text-muted-foreground">{r.notes || '-'}</span> },
          {
            header: 'Aksi',
            align: 'right',
            cardSlot: 'footer',
            cell: (r) =>
              r.teacher_id === currentUserId ? (
                <div className="flex justify-end gap-1">
                  <Button size="sm" variant="ghost" className="h-8 w-8 p-0" aria-label="Ubah bacaan" onClick={() => openEdit(r)}>
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-destructive" aria-label="Hapus bacaan" onClick={() => setToDelete(r)}>
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              ) : (
                <span className="text-xs text-muted-foreground">—</span>
              ),
          },
        ]}
      />

      <Dialog open={open} onOpenChange={(v) => !isPending && setOpen(v)}>
        <DialogContent className="w-[95vw] max-h-[92dvh] overflow-y-auto rounded-2xl pb-0 sm:max-w-lg">
          <form onSubmit={submit} className="space-y-5">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-sm">
                <BookOpenText className="size-4 text-primary" /> {form.id ? 'Ubah Bacaan' : 'Catat Bacaan'}
              </DialogTitle>
              <DialogDescription className="text-xs">{studentLabel}</DialogDescription>
            </DialogHeader>

            {/* Titik mulai: terisi otomatis dari batas terakhir */}
            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-xs font-medium">Mulai dari</Label>
                {!editStart && (
                  <button type="button" className="text-xs font-medium text-primary hover:underline" onClick={() => setEditStart(true)}>
                    Ubah titik mulai
                  </button>
                )}
              </div>
              {editStart ? (
                <div className="grid grid-cols-[1fr_6rem] gap-2">
                  <SearchableSelect id="tl-surah-start" options={SURAH_OPTIONS} value={form.surahStart} onChange={setStartSurah} placeholder="Cari surah" />
                  <Input
                    id="tl-ayat-start"
                    aria-label="Ayat mulai"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={startSurah?.ayat}
                    value={form.ayatStart}
                    onChange={(e) => update('ayatStart', e.target.value)}
                    className="h-10 text-center font-mono text-base"
                    required
                  />
                </div>
              ) : (
                <p className="rounded-lg bg-muted/50 px-3 py-2.5 text-sm font-medium">
                  {surahName(sStart)} ayat {form.ayatStart}
                </p>
              )}
            </section>

            {/* Sampai: yang paling sering diisi guru */}
            <section className="space-y-2">
              <Label htmlFor="tl-ayat-end" className="text-xs font-medium">Sampai</Label>
              <div className="grid grid-cols-[1fr_6rem] gap-2">
                <SearchableSelect
                  id="tl-surah-end"
                  options={SURAH_OPTIONS.filter((o) => Number(o.value) >= sStart)}
                  value={form.surahEnd}
                  onChange={(v) => setForm((f) => ({ ...f, surahEnd: v, ayatEnd: '' }))}
                  placeholder="Cari surah"
                />
                <Input
                  id="tl-ayat-end"
                  aria-label="Sampai ayat"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={endSurah?.ayat}
                  placeholder="Ayat"
                  value={form.ayatEnd}
                  onChange={(e) => update('ayatEnd', e.target.value)}
                  className="h-10 text-center font-mono text-base"
                  autoFocus={!form.id}
                  required
                />
              </div>
              <div className="flex flex-wrap gap-2">
                {[1, 5, 10].map((n) => (
                  <Button key={n} type="button" variant="outline" size="sm" className="h-9 min-w-12 text-xs" onClick={() => addAyat(n)}>
                    +{n}
                  </Button>
                ))}
                <Button type="button" variant="outline" size="sm" className="h-9 text-xs" onClick={() => endSurah && update('ayatEnd', String(endSurah.ayat))}>
                  Akhir surah
                </Button>
              </div>
              <p
                aria-live="polite"
                className={cn('rounded-lg px-3 py-2 text-xs', problem ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-foreground')}
              >
                {problem ??
                  (count
                    ? `Membaca ${count} ayat · ${tilawahLabel({ surah_start: sStart, ayat_start: aStart, surah_end: sEnd, ayat_end: aEnd })}`
                    : 'Isi sampai ayat berapa murid membaca.')}
              </p>
            </section>

            <PredicateSegment value={form.predicate} onChange={(v) => update('predicate', v)} />

            <section className="space-y-2">
              <Label htmlFor="tl-date" className="text-xs font-medium">Tanggal</Label>
              <div className="flex flex-wrap items-center gap-2">
                <ButtonGroup aria-label="Pilih tanggal cepat">
                  {[
                    { label: 'Hari ini', value: today },
                    { label: 'Kemarin', value: yesterday },
                  ].map((d) => (
                    <Button
                      key={d.value}
                      type="button"
                      size="lg"
                      variant={form.date === d.value ? 'default' : 'outline'}
                      className="text-xs"
                      aria-pressed={form.date === d.value}
                      onClick={() => update('date', d.value)}
                    >
                      {d.label}
                    </Button>
                  ))}
                </ButtonGroup>
                <div className="min-w-40 flex-1">
                  <DatePicker id="tl-date" max={today} value={form.date} onChange={(v) => update('date', v)} required />
                </div>
              </div>
            </section>

            <section className="space-y-2">
              <button
                type="button"
                className="flex w-full items-center justify-between rounded-lg border border-dashed border-border px-3 py-2.5 text-xs font-medium text-muted-foreground hover:bg-muted/50"
                aria-expanded={showScores}
                onClick={() => setShowScores((v) => !v)}
              >
                {showScores ? 'Nilai rinci' : 'Tambah nilai rinci (opsional)'}
                <ChevronDown className={cn('size-4 transition-transform', showScores && 'rotate-180')} />
              </button>
              {showScores && <ScoreInputs idPrefix="tl" value={form.scores} onChange={updateScore} />}
            </section>

            <div className="space-y-1.5">
              <Label htmlFor="tl-notes" className="text-xs font-medium">Catatan (opsional)</Label>
              <Textarea
                id="tl-notes"
                rows={2}
                placeholder="Mis. perhatikan mad, dengung ghunnah"
                value={form.notes}
                onChange={(e) => update('notes', e.target.value)}
                maxLength={1000}
              />
            </div>

            <DialogFooter className="sticky bottom-0 -mx-6 border-t border-border bg-background px-6 py-3">
              <Button type="button" variant="outline" className="h-10" onClick={() => setOpen(false)} disabled={isPending}>
                Batal
              </Button>
              <Button type="submit" className="h-10" disabled={isPending || !!problem || !form.ayatEnd}>
                {isPending ? 'Menyimpan…' : 'Simpan Bacaan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(v) => !v && setToDelete(null)}
        title="Hapus catatan bacaan?"
        description="Catatan bacaan ini akan dihapus permanen."
        confirmLabel="Hapus"
        variant="destructive"
        pending={isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
