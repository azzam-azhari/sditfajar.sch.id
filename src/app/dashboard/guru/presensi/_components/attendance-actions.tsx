'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { CalendarCheck, CalendarX, LogIn, LogOut } from 'lucide-react';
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
import { Textarea } from '@/components/ui/textarea';
import { StatusBadge } from '@/components/common/status-badge';
import { recordTeacherAttendanceAction, updateWeekendAttendanceAction } from '@/actions/lms.actions';

type Session = 'check_in' | 'check_out';

interface AttendanceActionsProps {
  checkIn: { time: string; status: string } | null;
  checkOut: { time: string } | null;
  isWeekend: boolean;
  weekendEnabled: boolean;
  weekendNote: string | null;
}

export function AttendanceActions({ checkIn, checkOut, isWeekend, weekendEnabled, weekendNote }: AttendanceActionsProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  // Akhir pekan: konfirmasi dulu lewat popup + keterangan opsional. Hari kerja: langsung dicatat.
  const [confirming, setConfirming] = React.useState<Session | null>(null);
  const [note, setNote] = React.useState('');

  const record = (session: Session, keterangan?: string) => {
    startTransition(async () => {
      const res = await recordTeacherAttendanceAction({ session, note: keterangan });
      if (res.success) {
        toast.success(res.message);
        setConfirming(null);
        setNote('');
        router.refresh();
      } else toast.error(res.fieldErrors?.note?.[0] ?? res.error);
    });
  };

  const start = (session: Session) => (isWeekend ? setConfirming(session) : record(session));

  const blockedWeekend = isWeekend && !weekendEnabled;
  const confirmLabel = confirming === 'check_out' ? 'Absen Pulang' : 'Absen Masuk';

  return (
    <div className="space-y-2.5 sm:space-y-4">
      <div className="grid grid-cols-2 divide-x divide-border/80 rounded-lg border border-border/80">
        <div className="space-y-0.5 p-2.5 sm:space-y-1 sm:p-3">
          <div className="text-[11px] text-muted-foreground">Check-in</div>
          {checkIn ? (
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="font-mono text-base font-semibold tabular-nums sm:text-lg">{checkIn.time}</span>
              {!isWeekend && (
                <StatusBadge
                  status={checkIn.status === 'late' ? 'Terlambat' : 'Tepat waktu'}
                  variant={checkIn.status === 'late' ? 'warning' : 'success'}
                  size="sm"
                />
              )}
            </div>
          ) : (
            <span className="text-xs text-muted-foreground sm:text-sm">Belum</span>
          )}
        </div>
        <div className="space-y-0.5 p-2.5 sm:space-y-1 sm:p-3">
          <div className="text-[11px] text-muted-foreground">Check-out</div>
          {checkOut ? (
            <span className="font-mono text-base font-semibold tabular-nums sm:text-lg">{checkOut.time}</span>
          ) : (
            <span className="text-xs text-muted-foreground sm:text-sm">Belum</span>
          )}
        </div>
      </div>

      {blockedWeekend ? (
        <p className="rounded-lg border border-dashed border-border/80 p-2.5 text-xs text-muted-foreground sm:p-3">
          Hari ini akhir pekan. Presensi guru akhir pekan belum dibuka oleh kepala sekolah.
        </p>
      ) : (
        <div className="space-y-2.5 sm:space-y-3">
          {isWeekend && weekendNote ? (
            <p className="rounded-lg border border-border/80 bg-muted/40 p-2.5 text-xs sm:p-3">
              <span className="text-muted-foreground">Kegiatan akhir pekan: </span>
              <span className="font-medium text-foreground">{weekendNote}</span>
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" className="h-9 text-xs" disabled={isPending || Boolean(checkIn)} onClick={() => start('check_in')}>
              <LogIn className="size-3.5" /> Check-in
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-9 text-xs"
              disabled={isPending || !checkIn || Boolean(checkOut)}
              onClick={() => start('check_out')}
            >
              <LogOut className="size-3.5" /> Check-out
            </Button>
          </div>
        </div>
      )}

      <Dialog open={confirming !== null} onOpenChange={(v) => !isPending && !v && setConfirming(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">Konfirmasi {confirmLabel}</DialogTitle>
            <DialogDescription className="text-xs">
              Apakah Anda yakin ingin {confirmLabel.toLowerCase()} sekarang?
              {weekendNote ? ` Kegiatan akhir pekan: ${weekendNote}.` : ''}
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (confirming) record(confirming, note.trim() || undefined);
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="attendance-note" className="text-xs">
                Keterangan (opsional)
              </Label>
              <Textarea
                id="attendance-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={200}
                rows={3}
                placeholder="Contoh: Hadir rapat persiapan ujian"
                className="text-xs"
              />
              <div className="text-right text-[11px] text-muted-foreground">{note.length}/200</div>
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" size="sm" className="h-8 text-xs" disabled={isPending} onClick={() => setConfirming(null)}>
                Batal
              </Button>
              <Button type="submit" size="sm" className="h-8 text-xs" disabled={isPending}>
                {isPending ? 'Menyimpan...' : `Ya, ${confirmLabel}`}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function WeekendToggle({ enabled, note }: { enabled: boolean; note: string | null }) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [open, setOpen] = React.useState(false);
  const [draft, setDraft] = React.useState('');

  const submit = (input: { enabled: true; note: string } | { enabled: false }) => {
    startTransition(async () => {
      const res = await updateWeekendAttendanceAction(input);
      if (res.success) {
        toast.success(res.message);
        setOpen(false);
        setDraft('');
        router.refresh();
      } else toast.error(res.fieldErrors?.note?.[0] ?? res.error);
    });
  };

  const trimmed = draft.trim();

  return (
    <div className="space-y-3 text-xs">
      <div className="rounded-lg border border-border/80 p-3 space-y-1">
        <div className="font-medium text-foreground">Presensi guru Sabtu & Ahad: {enabled ? 'dibuka' : 'ditutup'}</div>
        {enabled && note ? (
          <div className="text-muted-foreground">
            Keterangan: <span className="text-foreground">{note}</span>
          </div>
        ) : null}
        <div className="text-muted-foreground">Presensi murid tetap hanya Senin–Jumat.</div>
      </div>

      {enabled ? (
        <Button size="sm" variant="outline" className="h-9 text-xs" disabled={isPending} onClick={() => submit({ enabled: false })}>
          <CalendarX className="size-3.5" /> Tutup Presensi Akhir Pekan
        </Button>
      ) : (
        <Button size="sm" className="h-9 text-xs" disabled={isPending} onClick={() => setOpen(true)}>
          <CalendarCheck className="size-3.5" /> Buka Presensi Akhir Pekan
        </Button>
      )}

      <Dialog open={open} onOpenChange={(v) => !isPending && setOpen(v)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">Buka Presensi Akhir Pekan</DialogTitle>
            <DialogDescription className="text-xs">
              Tuliskan kegiatan yang membuat guru hadir di akhir pekan. Keterangan ini tercatat pada presensi guru dan rekap.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (trimmed.length >= 3) submit({ enabled: true, note: trimmed });
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="weekend-note" className="text-xs">
                Keterangan kegiatan
              </Label>
              <Textarea
                id="weekend-note"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={200}
                rows={3}
                required
                placeholder="Contoh: Rapat di hari Sabtu"
                className="text-xs"
              />
              <div className="text-right text-[11px] text-muted-foreground">{draft.length}/200</div>
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" size="sm" className="h-8 text-xs" disabled={isPending} onClick={() => setOpen(false)}>
                Batal
              </Button>
              <Button type="submit" size="sm" className="h-8 text-xs" disabled={isPending || trimmed.length < 3}>
                {isPending ? 'Menyimpan...' : 'Buka Presensi'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
