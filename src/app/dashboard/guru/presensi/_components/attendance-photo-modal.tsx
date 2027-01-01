'use client';

import * as React from 'react';
import { ExternalLink, ImageOff, Loader2, MapPin } from 'lucide-react';
import { getTeacherAttendancePhotoUrlAction } from '@/actions/teacher-attendance.actions';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatDistanceMeters, googleMapsLink } from '@/lib/geolocation';

export interface AttendancePhotoTarget {
  attendanceId: string;
  teacherName: string;
  dateLabel: string;
  sessionLabel: 'Check-in' | 'Check-out';
  timeLabel: string;
  distanceMeters: number | null;
  locationName: string | null;
  latitude: number | null;
  longitude: number | null;
  purged: boolean;
}

export function AttendancePhotoModal({
  target,
  onClose,
}: {
  target: AttendancePhotoTarget | null;
  onClose: () => void;
}) {
  const [result, setResult] = React.useState<{
    attendanceId: string;
    url: string | null;
    error: string | null;
  } | null>(null);

  React.useEffect(() => {
    let active = true;
    if (!target || target.purged) return;

    const currentId = target.attendanceId;
    getTeacherAttendancePhotoUrlAction(currentId).then((res) => {
      if (!active) return;
      if (res.success) {
        setResult({ attendanceId: currentId, url: res.data.url, error: null });
      } else {
        setResult({ attendanceId: currentId, url: null, error: res.error });
      }
    });

    return () => {
      active = false;
    };
  }, [target]);

  const activeResult =
    target && !target.purged && result?.attendanceId === target.attendanceId ? result : null;
  const loading = Boolean(target && !target.purged && !activeResult);
  const url = activeResult?.url ?? null;
  const error = activeResult?.error ?? null;

  const hasCoords =
    target !== null && target.latitude !== null && target.longitude !== null;

  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base">
            Foto {target?.sessionLabel ?? 'Presensi'} · {target?.teacherName}
          </DialogTitle>
          <DialogDescription className="text-xs">
            {target ? `${target.dateLabel} · ${target.timeLabel} WIB` : ''}
          </DialogDescription>
        </DialogHeader>

        {target && (
          <div className="space-y-3">
            <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/40">
              {target.purged ? (
                <div className="flex flex-col items-center gap-2 p-6 text-center text-xs text-muted-foreground">
                  <ImageOff className="size-8 opacity-60" />
                  <p>Foto presensi ini telah dihapus otomatis setelah melewati batas retensi 2 bulan.</p>
                </div>
              ) : loading ? (
                <div className="flex flex-col items-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="size-6 animate-spin" />
                  <span>Memuat foto...</span>
                </div>
              ) : error ? (
                <div className="flex flex-col items-center gap-2 p-6 text-center text-xs text-muted-foreground">
                  <ImageOff className="size-8 opacity-60" />
                  <p>{error}</p>
                </div>
              ) : url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={url}
                  alt={`Foto ${target.sessionLabel} ${target.teacherName}`}
                  className="h-full w-full object-cover"
                />
              ) : null}
            </div>

            <div className="space-y-1.5 rounded-lg border border-border/80 bg-muted/30 p-3 text-xs">
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" />
                <div className="space-y-0.5">
                  <p className="font-medium text-foreground">
                    {target.locationName || 'Lokasi Sekolah'}
                  </p>
                  <p className="text-muted-foreground">
                    Jarak tercatat:{' '}
                    <span className="font-mono font-medium text-foreground">
                      {formatDistanceMeters(target.distanceMeters)}
                    </span>
                  </p>
                  {hasCoords && (
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {target.latitude!.toFixed(6)}, {target.longitude!.toFixed(6)}
                    </p>
                  )}
                </div>
              </div>
              {hasCoords && (
                <Button asChild variant="outline" size="sm" className="mt-1 h-8 w-full gap-1.5 text-xs">
                  <a
                    href={googleMapsLink(target.latitude!, target.longitude!)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ExternalLink className="size-3.5" />
                    Buka Koordinat di Google Maps
                  </a>
                </Button>
              )}
            </div>
          </div>
        )}

        <DialogFooter>
          <Button type="button" size="sm" onClick={onClose}>
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
