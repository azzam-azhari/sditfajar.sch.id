'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { LogIn, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/common/status-badge';
import { recordTeacherAttendanceAction } from '@/actions/lms.actions';

type Session = 'check_in' | 'check_out';

interface AttendanceActionsProps {
  checkIn: { time: string; status: string } | null;
  checkOut: { time: string } | null;
  isWeekend: boolean;
}

export function AttendanceActions({ checkIn, checkOut, isWeekend }: AttendanceActionsProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  const record = (session: Session) => {
    startTransition(async () => {
      const res = await recordTeacherAttendanceAction({ session });
      if (res.success) {
        toast.success(res.message);
        router.refresh();
      } else toast.error(res.fieldErrors?.note?.[0] ?? res.error);
    });
  };

  return (
    <div className="space-y-2.5 sm:space-y-4">
      <div className="grid grid-cols-2 divide-x divide-border/80 rounded-lg border border-border/80">
        <div className="space-y-0.5 p-2.5 sm:space-y-1 sm:p-3">
          <div className="text-[11px] text-muted-foreground">Check-in</div>
          {checkIn ? (
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="font-mono text-base font-semibold tabular-nums sm:text-lg">{checkIn.time}</span>
              <StatusBadge
                status={checkIn.status === 'late' ? 'Terlambat' : 'Tepat waktu'}
                variant={checkIn.status === 'late' ? 'warning' : 'success'}
                size="sm"
              />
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

      {isWeekend ? (
        <p className="rounded-lg border border-dashed border-border/80 p-2.5 text-xs text-muted-foreground sm:p-3">
          Hari ini akhir pekan (Sabtu/Minggu). Presensi guru hanya dapat dicatat pada hari kerja (Senin–Jumat).
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" className="h-9 text-xs" disabled={isPending || Boolean(checkIn)} onClick={() => record('check_in')}>
            <LogIn className="size-3.5" /> Check-in
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-9 text-xs"
            disabled={isPending || !checkIn || Boolean(checkOut)}
            onClick={() => record('check_out')}
          >
            <LogOut className="size-3.5" /> Check-out
          </Button>
        </div>
      )}
    </div>
  );
}
