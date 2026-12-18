'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { StatusBadge, type StatusBadgeVariant } from '@/components/common/status-badge';
import { cn } from '@/lib/utils';
import { reviewAttendanceCorrectionAction } from '@/actions/attendance-correction.actions';
import { CORRECTION_STATUS_LABELS, type CorrectionStatus } from '@/validations/attendance-correction.schema';

export interface HeadmasterCorrectionItem {
  id: string;
  teacherName: string;
  date: string;
  compactDate: string;
  fullDate: string;
  originalCheckIn: string | null;
  originalCheckOut: string | null;
  requestedCheckIn: string;
  requestedCheckOut: string | null;
  reason: string;
  status: CorrectionStatus;
  reviewerName: string | null;
  reviewNote: string | null;
}

const STATUS_VARIANT: Record<CorrectionStatus, StatusBadgeVariant> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
};

type FilterKey = 'pending' | 'all' | 'approved' | 'rejected';

export function CorrectionApprovals({
  items,
  migrationMissing = false,
}: {
  items: HeadmasterCorrectionItem[];
  migrationMissing?: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const pendingCount = items.filter((i) => i.status === 'pending').length;
  const [filter, setFilter] = React.useState<FilterKey>(pendingCount > 0 ? 'pending' : 'all');
  const [target, setTarget] = React.useState<{ item: HeadmasterCorrectionItem; decision: 'approved' | 'rejected' } | null>(
    null
  );
  const [note, setNote] = React.useState('');

  if (migrationMissing) {
    return (
      <p className="rounded-md border border-dashed border-border/80 px-3 py-2.5 text-xs text-muted-foreground">
        Tabel koreksi absen belum tersedia. Jalankan migrasi{' '}
        <span className="font-mono text-foreground">043_teacher_attendance_corrections.sql</span> di Supabase.
      </p>
    );
  }

  const filtered = filter === 'all' ? items : items.filter((i) => i.status === filter);

  const tabs: { key: FilterKey; label: string }[] = [
    { key: 'pending', label: `Menunggu (${pendingCount})` },
    { key: 'all', label: 'Semua' },
    { key: 'approved', label: 'Disetujui' },
    { key: 'rejected', label: 'Ditolak' },
  ];

  const openDecision = (item: HeadmasterCorrectionItem, decision: 'approved' | 'rejected') => {
    setTarget({ item, decision });
    setNote('');
  };

  const submitDecision = (e: React.FormEvent) => {
    e.preventDefault();
    if (!target) return;
    startTransition(async () => {
      const res = await reviewAttendanceCorrectionAction({
        id: target.item.id,
        decision: target.decision,
        note: note.trim() || null,
      });
      if (res.success) {
        toast.success(res.message);
        setTarget(null);
        setNote('');
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap gap-1.5">
        {tabs.map((tab) => (
          <Button
            key={tab.key}
            type="button"
            size="sm"
            variant={filter === tab.key ? 'default' : 'outline'}
            className="h-7 px-2.5 text-[11px]"
            onClick={() => setFilter(tab.key)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      <div className="w-full overflow-hidden rounded-md border border-border bg-card">
        <Table className="w-full table-fixed border-collapse">
          <colgroup>
            <col className="w-[30%] sm:w-[24%]" />
            <col className="w-[44%] sm:w-[50%]" />
            <col className="w-[26%]" />
          </colgroup>
          <TableHeader>
            <TableRow className="bg-muted/60 hover:bg-muted/60">
              <TableHead className="h-8 border-r border-border/80 px-1.5 text-[10px] font-semibold whitespace-normal text-muted-foreground sm:px-3 sm:text-xs">
                Guru &amp; Tanggal
              </TableHead>
              <TableHead className="h-8 border-r border-border/80 px-1.5 text-[10px] font-semibold whitespace-normal text-muted-foreground sm:px-3 sm:text-xs">
                Usulan &amp; Alasan
              </TableHead>
              <TableHead className="h-8 px-1.5 text-center text-[10px] font-semibold whitespace-normal text-muted-foreground sm:px-3 sm:text-xs">
                Status / Aksi
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={3} className="py-6 text-center text-xs whitespace-normal text-muted-foreground">
                  Tidak ada pengajuan koreksi absen pada filter ini.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((item, idx) => (
                <TableRow
                  key={item.id}
                  className={cn(idx % 2 === 0 ? 'bg-background' : 'bg-muted/20', 'hover:bg-muted/40')}
                >
                  <TableCell className="border-r border-border/80 px-1.5 py-1.5 align-top text-[10px] whitespace-normal break-words sm:px-3 sm:py-2.5 sm:text-xs">
                    <div className="font-semibold text-foreground">{item.teacherName}</div>
                    <div className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                      <span className="lg:hidden">{item.compactDate}</span>
                      <span className="hidden lg:inline">{item.fullDate}</span>
                    </div>
                  </TableCell>
                  <TableCell className="border-r border-border/80 px-1.5 py-1.5 align-top text-[10px] whitespace-normal break-words sm:px-3 sm:py-2.5 sm:text-xs">
                    <div className="space-y-0.5 font-mono tabular-nums text-foreground">
                      <div>
                        <span className="font-sans text-muted-foreground">Masuk: </span>
                        <span className="text-muted-foreground">{item.originalCheckIn ?? '-'}</span>
                        <span className="mx-1 text-muted-foreground">→</span>
                        <span className="font-semibold">{item.requestedCheckIn}</span>
                      </div>
                      {(item.originalCheckOut || item.requestedCheckOut) && (
                        <div>
                          <span className="font-sans text-muted-foreground">Pulang: </span>
                          <span className="text-muted-foreground">{item.originalCheckOut ?? '-'}</span>
                          <span className="mx-1 text-muted-foreground">→</span>
                          <span className="font-semibold">{item.requestedCheckOut ?? '-'}</span>
                        </div>
                      )}
                    </div>
                    <p className="mt-1 text-[10px] leading-snug text-muted-foreground sm:text-[11px]">{item.reason}</p>
                    {item.reviewNote && (
                      <p className="mt-1 rounded bg-muted/60 px-1.5 py-0.5 text-[10px] text-foreground">
                        <span className="font-medium">Catatan: </span>
                        {item.reviewNote}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="px-1 py-1.5 align-top text-center whitespace-normal break-words sm:px-2.5 sm:py-2.5">
                    {item.status === 'pending' ? (
                      <div className="flex flex-col items-stretch gap-1 sm:flex-row sm:justify-center">
                        <Button
                          type="button"
                          size="sm"
                          className="h-7 px-2 text-[10px] sm:text-xs"
                          disabled={isPending}
                          onClick={() => openDecision(item, 'approved')}
                        >
                          <Check className="size-3" /> Terima
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-[10px] text-destructive hover:text-destructive sm:text-xs"
                          disabled={isPending}
                          onClick={() => openDecision(item, 'rejected')}
                        >
                          <X className="size-3" /> Tolak
                        </Button>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-0.5">
                        <StatusBadge
                          status={CORRECTION_STATUS_LABELS[item.status]}
                          variant={STATUS_VARIANT[item.status]}
                          size="sm"
                        />
                        {item.reviewerName && (
                          <span className="text-[10px] text-muted-foreground">{item.reviewerName}</span>
                        )}
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={target !== null} onOpenChange={(open) => !isPending && !open && setTarget(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          {target && (
            <>
              <DialogHeader>
                <DialogTitle className="text-base">
                  {target.decision === 'approved' ? 'Terima Pengajuan Koreksi' : 'Tolak Pengajuan Koreksi'}
                </DialogTitle>
                <DialogDescription className="text-xs">
                  {target.item.teacherName} · {target.item.fullDate}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-1.5 rounded-md border border-border/80 bg-muted/30 p-2.5 text-xs">
                <div className="font-mono tabular-nums">
                  <span className="font-sans text-muted-foreground">Jam Masuk: </span>
                  {target.item.originalCheckIn ?? '-'} →{' '}
                  <span className="font-semibold">{target.item.requestedCheckIn}</span>
                </div>
                {(target.item.originalCheckOut || target.item.requestedCheckOut) && (
                  <div className="font-mono tabular-nums">
                    <span className="font-sans text-muted-foreground">Jam Pulang: </span>
                    {target.item.originalCheckOut ?? '-'} →{' '}
                    <span className="font-semibold">{target.item.requestedCheckOut ?? '-'}</span>
                  </div>
                )}
                <div className="pt-1 text-muted-foreground">
                  <span className="font-medium text-foreground">Alasan guru: </span>
                  {target.item.reason}
                </div>
              </div>
              <form className="space-y-3" onSubmit={submitDecision}>
                <div className="space-y-1.5">
                  <Label htmlFor="correction-review-note" className="text-xs">
                    Catatan (opsional)
                  </Label>
                  <Textarea
                    id="correction-review-note"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    maxLength={500}
                    rows={3}
                    disabled={isPending}
                    placeholder="Tambahkan catatan keputusan bila diperlukan..."
                    className="text-xs"
                  />
                  <div className="text-right text-[11px] text-muted-foreground">{note.length}/500</div>
                </div>
                <DialogFooter className="gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 text-xs"
                    disabled={isPending}
                    onClick={() => setTarget(null)}
                  >
                    Batal
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    variant={target.decision === 'rejected' ? 'destructive' : 'default'}
                    className="h-9 text-xs"
                    disabled={isPending}
                  >
                    {isPending
                      ? 'Menyimpan...'
                      : target.decision === 'approved'
                        ? 'Terima Koreksi'
                        : 'Tolak Koreksi'}
                  </Button>
                </DialogFooter>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
