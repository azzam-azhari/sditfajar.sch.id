'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { submitAttendanceCorrectionAction } from '@/actions/attendance-correction.actions';
import { submitAttendanceCorrectionSchema } from '@/validations/attendance-correction.schema';

const pad = (n: number) => String(n).padStart(2, '0');
const HOURS = Array.from({ length: 24 }, (_, i) => pad(i));
const MINUTES = Array.from({ length: 60 }, (_, i) => pad(i));

function DotTimeSelect({
  id,
  label,
  value,
  onChange,
  disabled = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const hasValue = Boolean(value && value.includes('.'));
  const [hour = '', minute = ''] = hasValue ? value.split('.') : ['', ''];

  const handleHourChange = (h: string) => {
    onChange(`${h}.${minute || '00'}`);
  };

  const handleMinuteChange = (m: string) => {
    onChange(`${hour || '07'}.${m}`);
  };

  return (
    <div id={id} role="group" aria-label={label} className="flex items-center gap-1">
      <Select value={hour || undefined} onValueChange={handleHourChange} disabled={disabled}>
        <SelectTrigger
          className="h-9 w-full min-w-0 gap-1 px-1.5 font-mono text-xs tabular-nums sm:px-2.5"
          aria-label={`${label}: jam`}
        >
          <SelectValue placeholder="--" />
        </SelectTrigger>
        <SelectContent className="max-h-60 min-w-0">
          {HOURS.map((h) => (
            <SelectItem key={h} value={h} className="font-mono text-xs tabular-nums">
              {h}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <span aria-hidden="true" className="font-mono text-sm font-semibold text-muted-foreground">
        .
      </span>
      <Select value={minute || undefined} onValueChange={handleMinuteChange} disabled={disabled}>
        <SelectTrigger
          className="h-9 w-full min-w-0 gap-1 px-1.5 font-mono text-xs tabular-nums sm:px-2.5"
          aria-label={`${label}: menit`}
        >
          <SelectValue placeholder="--" />
        </SelectTrigger>
        <SelectContent className="max-h-60 min-w-0">
          {MINUTES.map((m) => (
            <SelectItem key={m} value={m} className="font-mono text-xs tabular-nums">
              {m}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

interface CorrectionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  date: string;
  displayDate: string;
  defaultCheckIn: string;
  defaultCheckOut: string | null;
}

export function CorrectionDialog({
  open,
  onOpenChange,
  date,
  displayDate,
  defaultCheckIn,
  defaultCheckOut,
}: CorrectionDialogProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [checkIn, setCheckIn] = React.useState(defaultCheckIn);
  const [checkOut, setCheckOut] = React.useState(defaultCheckOut ?? '');
  const [reason, setReason] = React.useState('');
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      attendance_date: date,
      requested_check_in: checkIn,
      requested_check_out: checkOut || null,
      reason,
    };
    const parsed = submitAttendanceCorrectionSchema.safeParse(payload);
    if (!parsed.success) {
      const fieldErrors = parsed.error.flatten().fieldErrors;
      setErrors({
        requested_check_in: fieldErrors.requested_check_in?.[0] ?? '',
        requested_check_out: fieldErrors.requested_check_out?.[0] ?? '',
        reason: fieldErrors.reason?.[0] ?? '',
      });
      return;
    }

    setErrors({});
    startTransition(async () => {
      const res = await submitAttendanceCorrectionAction(payload);
      if (res.success) {
        toast.success(res.message);
        onOpenChange(false);
        router.refresh();
      } else {
        if (res.fieldErrors) {
          setErrors({
            requested_check_in: res.fieldErrors.requested_check_in?.[0] ?? '',
            requested_check_out: res.fieldErrors.requested_check_out?.[0] ?? '',
            reason: res.fieldErrors.reason?.[0] ?? '',
          });
        }
        toast.error(res.error);
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto p-4 sm:max-w-md sm:p-6">
        <DialogHeader className="pr-6 text-left">
          <DialogTitle className="text-base">Ajukan Koreksi Absen</DialogTitle>
          <DialogDescription className="text-xs">
            {displayDate} · Jam masuk tercatat saat ini:{' '}
            <span className="font-mono font-medium text-foreground">{defaultCheckIn}</span>
            {defaultCheckOut ? (
              <>
                {' '}
                · Pulang: <span className="font-mono font-medium text-foreground">{defaultCheckOut}</span>
              </>
            ) : null}
          </DialogDescription>
        </DialogHeader>

        <form className="space-y-3.5" onSubmit={handleSubmit}>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="correction-check-in" className="text-xs">
                Jam Masuk
              </Label>
              <DotTimeSelect
                id="correction-check-in"
                label="Jam Masuk"
                value={checkIn}
                disabled={isPending}
                onChange={(val) => {
                  setCheckIn(val);
                  setErrors((prev) => ({ ...prev, requested_check_in: '' }));
                }}
              />
              {errors.requested_check_in && (
                <p className="text-[11px] font-medium text-destructive">{errors.requested_check_in}</p>
              )}
            </div>

            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center justify-between gap-1">
                <Label htmlFor="correction-check-out" className="text-xs">
                  Jam Pulang {!defaultCheckOut && <span className="font-normal text-muted-foreground">(opsional)</span>}
                </Label>
                {checkOut && (
                  <button
                    type="button"
                    className="text-[11px] text-muted-foreground hover:text-foreground disabled:opacity-50"
                    disabled={isPending}
                    onClick={() => {
                      setCheckOut('');
                      setErrors((prev) => ({ ...prev, requested_check_out: '' }));
                    }}
                  >
                    Hapus
                  </button>
                )}
              </div>
              <DotTimeSelect
                id="correction-check-out"
                label="Jam Pulang"
                value={checkOut}
                disabled={isPending}
                onChange={(val) => {
                  setCheckOut(val);
                  setErrors((prev) => ({ ...prev, requested_check_out: '' }));
                }}
              />
              {errors.requested_check_out && (
                <p className="text-[11px] font-medium text-destructive">{errors.requested_check_out}</p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="correction-reason" className="text-xs">
              Alasan Koreksi
            </Label>
            <Textarea
              id="correction-reason"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setErrors((prev) => ({ ...prev, reason: '' }));
              }}
              maxLength={500}
              rows={3}
              required
              disabled={isPending}
              placeholder="Jelaskan alasan pengajuan koreksi absen..."
              className="text-xs"
            />
            <div className="flex items-center justify-between gap-2">
              {errors.reason ? (
                <p className="text-[11px] font-medium text-destructive">{errors.reason}</p>
              ) : (
                <span className="text-[11px] text-muted-foreground">Minimal 5 karakter.</span>
              )}
              <span className="text-[11px] text-muted-foreground">{reason.length}/500</span>
            </div>
          </div>

          <DialogFooter className="gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 text-xs"
              disabled={isPending}
              onClick={() => onOpenChange(false)}
            >
              Batal
            </Button>
            <Button type="submit" size="sm" className="h-9 text-xs" disabled={isPending}>
              {isPending ? 'Mengirim...' : 'Kirim Pengajuan Koreksi'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
