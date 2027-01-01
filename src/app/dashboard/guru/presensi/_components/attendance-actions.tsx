'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Camera,
  CheckCircle2,
  Loader2,
  LocateFixed,
  LogIn,
  LogOut,
  MapPin,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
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
import { recordTeacherAttendanceWithProofAction } from '@/actions/teacher-attendance.actions';
import { calculateDistanceMeters, formatDistanceMeters } from '@/lib/geolocation';
import { cn } from '@/lib/utils';

type Session = 'check_in' | 'check_out';

export interface SchoolAttendanceLocation {
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
}

interface GpsReading {
  latitude: number;
  longitude: number;
  accuracy: number;
  distanceMeters: number;
}

interface AttendanceActionsProps {
  checkIn: { time: string; status: string } | null;
  checkOut: { time: string } | null;
  isWeekend: boolean;
  schoolLocation: SchoolAttendanceLocation | null;
}

export function AttendanceActions({
  checkIn,
  checkOut,
  isWeekend,
  schoolLocation,
}: AttendanceActionsProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  const [activeSession, setActiveSession] = React.useState<Session | null>(null);
  const [gps, setGps] = React.useState<GpsReading | null>(null);
  const [gpsLoading, setGpsLoading] = React.useState(false);
  const [gpsError, setGpsError] = React.useState<string | null>(null);

  const [cameraError, setCameraError] = React.useState<string | null>(null);
  const [cameraReady, setCameraReady] = React.useState(false);
  const [facingMode, setFacingMode] = React.useState<'user' | 'environment'>('user');
  const [capturedBlob, setCapturedBlob] = React.useState<Blob | null>(null);
  const [capturedUrl, setCapturedUrl] = React.useState<string | null>(null);
  const [note, setNote] = React.useState('');

  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);

  const stopStreamOnly = React.useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const stopCamera = React.useCallback(() => {
    stopStreamOnly();
    setCameraReady(false);
  }, [stopStreamOnly]);

  const clearPhoto = React.useCallback(() => {
    if (capturedUrl) URL.revokeObjectURL(capturedUrl);
    setCapturedBlob(null);
    setCapturedUrl(null);
  }, [capturedUrl]);

  const fetchLocation = React.useCallback(() => {
    if (!schoolLocation) {
      setGpsError('Lokasi absensi sekolah belum diatur oleh Admin.');
      return;
    }
    if (!('geolocation' in navigator)) {
      setGpsError('Browser tidak mendukung GPS / Geolocation.');
      return;
    }
    setGpsLoading(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false);
        const dist = calculateDistanceMeters(
          pos.coords.latitude,
          pos.coords.longitude,
          schoolLocation.latitude,
          schoolLocation.longitude
        );
        setGps({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
          distanceMeters: dist,
        });
      },
      (err) => {
        setGpsLoading(false);
        setGps(null);
        setGpsError(
          err.code === err.PERMISSION_DENIED
            ? 'Izin lokasi ditolak. Aktifkan izin lokasi browser untuk melakukan absensi.'
            : 'Gagal membaca lokasi GPS. Pastikan GPS perangkat aktif dan coba lagi.'
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  }, [schoolLocation]);

  // Mulai kamera depan ketika dialog terbuka dan belum ada foto yang diambil.
  React.useEffect(() => {
    if (!activeSession || capturedBlob) {
      stopStreamOnly();
      return;
    }

    let cancelled = false;
    const mediaSupported = Boolean(navigator.mediaDevices?.getUserMedia);

    const startPromise = mediaSupported
      ? navigator.mediaDevices.getUserMedia({
          video: {
            facingMode,
            width: { ideal: 960 },
            height: { ideal: 720 },
          },
          audio: false,
        })
      : Promise.reject(new Error('unsupported'));

    startPromise
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
        setCameraError(null);
        setCameraReady(true);
      })
      .catch((err) => {
        if (!cancelled) {
          setCameraReady(false);
          setCameraError(
            err instanceof Error && err.message === 'unsupported'
              ? 'Browser tidak mendukung akses kamera live.'
              : 'Izin kamera ditolak atau kamera tidak ditemukan. Izinkan akses kamera browser.'
          );
        }
      });

    return () => {
      cancelled = true;
      stopStreamOnly();
    };
  }, [activeSession, capturedBlob, facingMode, stopStreamOnly]);

  // Pastikan URL preview & stream dibersihkan saat unmount.
  React.useEffect(() => {
    return () => {
      stopStreamOnly();
      if (capturedUrl) URL.revokeObjectURL(capturedUrl);
    };
  }, [stopStreamOnly, capturedUrl]);

  const openProofDialog = (session: Session) => {
    if (!schoolLocation) {
      toast.error('Lokasi absensi sekolah belum diatur oleh Admin.');
      return;
    }
    clearPhoto();
    setCameraError(null);
    setCameraReady(false);
    setNote('');
    setFacingMode('user');
    setActiveSession(session);
    fetchLocation();
  };

  const closeDialog = () => {
    if (isPending) return;
    stopCamera();
    clearPhoto();
    setActiveSession(null);
  };

  const captureFrame = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const maxDim = 720;
    const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
    const width = Math.round(video.videoWidth * scale);
    const height = Math.round(video.videoHeight * scale);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Mirror ringan untuk kamera depan agar hasil foto terasa natural.
    if (facingMode === 'user') {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, width, height);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          toast.error('Gagal memproses foto kamera.');
          return;
        }
        if (capturedUrl) URL.revokeObjectURL(capturedUrl);
        setCapturedBlob(blob);
        setCapturedUrl(URL.createObjectURL(blob));
        stopCamera();
      },
      'image/jpeg',
      0.82
    );
  };

  const inRadius =
    schoolLocation !== null &&
    gps !== null &&
    gps.distanceMeters <= schoolLocation.radiusMeters;

  const submitAttendance = () => {
    if (!activeSession || !capturedBlob || !gps || !inRadius) return;

    const formData = new FormData();
    formData.append('session', activeSession);
    formData.append('latitude', String(gps.latitude));
    formData.append('longitude', String(gps.longitude));
    formData.append('accuracy', String(gps.accuracy));
    formData.append('note', note.trim());
    formData.append('photo', capturedBlob, `selfie-${activeSession}.jpg`);

    startTransition(async () => {
      const res = await recordTeacherAttendanceWithProofAction(formData);
      if (res.success) {
        toast.success(res.message);
        stopCamera();
        clearPhoto();
        setActiveSession(null);
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  return (
    <div className="space-y-2.5 sm:space-y-4">
      <div className="grid grid-cols-2 divide-x divide-border/80 rounded-lg border border-border/80">
        <div className="space-y-0.5 p-2.5 sm:space-y-1 sm:p-3">
          <div className="text-[11px] text-muted-foreground">Check-in</div>
          {checkIn ? (
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="font-mono text-base font-semibold tabular-nums sm:text-lg">
                {checkIn.time}
              </span>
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
            <span className="font-mono text-base font-semibold tabular-nums sm:text-lg">
              {checkOut.time}
            </span>
          ) : (
            <span className="text-xs text-muted-foreground sm:text-sm">Belum</span>
          )}
        </div>
      </div>

      {/* Ringkasan Lokasi Sekolah */}
      <div
        className={cn(
          'flex flex-col gap-2 rounded-lg border px-3 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between',
          !schoolLocation
            ? 'border-amber-200 bg-amber-50/70 text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200'
            : inRadius
              ? 'border-emerald-200 bg-emerald-50/60 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/25 dark:text-emerald-200'
              : gps
                ? 'border-rose-200 bg-rose-50/60 text-rose-900 dark:border-rose-900 dark:bg-rose-950/25 dark:text-rose-200'
                : 'border-border/80 bg-muted/30 text-foreground'
        )}
      >
        <div className="flex items-start gap-2">
          {!schoolLocation ? (
            <ShieldAlert className="mt-0.5 size-4 shrink-0" />
          ) : (
            <MapPin className="mt-0.5 size-4 shrink-0" />
          )}
          <div className="space-y-0.5">
            {!schoolLocation ? (
              <p>
                Lokasi absensi sekolah belum diatur oleh Admin. Silakan hubungi Admin Sekolah.
              </p>
            ) : (
              <>
                <p className="font-medium">
                  {schoolLocation.name} · Radius maksimal {schoolLocation.radiusMeters} m
                </p>
                {gps ? (
                  <p className="text-[11px] opacity-90">
                    Jarak Anda:{' '}
                    <span className="font-mono font-semibold">
                      {formatDistanceMeters(gps.distanceMeters)}
                    </span>{' '}
                    (±{gps.accuracy} m) ·{' '}
                    {inRadius ? 'Dalam jangkauan sekolah' : 'Di luar radius sekolah'}
                  </p>
                ) : gpsError ? (
                  <p className="text-[11px] text-rose-700 dark:text-rose-300">{gpsError}</p>
                ) : (
                  <p className="text-[11px] text-muted-foreground">
                    Tekan &quot;Cek Lokasi GPS&quot; atau langsung klik Check-in/Check-out.
                  </p>
                )}
              </>
            )}
          </div>
        </div>
        {schoolLocation && !isWeekend && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 shrink-0 gap-1.5 text-xs"
            onClick={fetchLocation}
            disabled={gpsLoading}
          >
            {gpsLoading ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <LocateFixed className="size-3.5" />
            )}
            Cek Lokasi GPS
          </Button>
        )}
      </div>

      {isWeekend ? (
        <p className="rounded-lg border border-dashed border-border/80 p-2.5 text-xs text-muted-foreground sm:p-3">
          Hari ini akhir pekan (Sabtu/Minggu). Presensi guru hanya dapat dicatat pada hari kerja
          (Senin–Jumat).
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            className="h-9 gap-1.5 text-xs"
            disabled={isPending || Boolean(checkIn) || !schoolLocation}
            onClick={() => openProofDialog('check_in')}
          >
            <LogIn className="size-3.5" /> Check-in (Foto &amp; GPS)
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-9 gap-1.5 text-xs"
            disabled={isPending || !checkIn || Boolean(checkOut) || !schoolLocation}
            onClick={() => openProofDialog('check_out')}
          >
            <LogOut className="size-3.5" /> Check-out (Foto &amp; GPS)
          </Button>
        </div>
      )}

      {/* Dialog Selfie Live & Verifikasi Lokasi GPS */}
      <Dialog open={activeSession !== null} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">
              {activeSession === 'check_in' ? 'Check-in Presensi Guru' : 'Check-out Presensi Guru'}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Ambil foto selfie langsung dari kamera dan pastikan lokasi GPS berada di dalam radius
              sekolah. Foto tersimpan privat dan otomatis dihapus setelah 2 bulan.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            {/* Status GPS di dalam modal */}
            <div
              className={cn(
                'flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs',
                inRadius
                  ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200'
                  : gps
                    ? 'border-rose-200 bg-rose-50/70 text-rose-900 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200'
                    : 'border-border bg-muted/40 text-muted-foreground'
              )}
            >
              <div className="min-w-0">
                {gpsLoading ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="size-3.5 animate-spin" />
                    Membaca lokasi GPS...
                  </span>
                ) : gps && schoolLocation ? (
                  <div className="space-y-0.5">
                    <div className="inline-flex items-center gap-1 font-medium">
                      {inRadius ? (
                        <CheckCircle2 className="size-3.5 shrink-0" />
                      ) : (
                        <ShieldAlert className="size-3.5 shrink-0" />
                      )}
                      {inRadius ? 'Di dalam area sekolah' : 'Di luar radius sekolah'}
                    </div>
                    <p className="font-mono text-[11px]">
                      Jarak {formatDistanceMeters(gps.distanceMeters)} / maks.{' '}
                      {schoolLocation.radiusMeters} m (±{gps.accuracy} m)
                    </p>
                  </div>
                ) : (
                  <span>{gpsError || 'Lokasi belum terbaca.'}</span>
                )}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 shrink-0 gap-1 px-2 text-[11px]"
                onClick={fetchLocation}
                disabled={gpsLoading}
              >
                <RefreshCw className={cn('size-3', gpsLoading && 'animate-spin')} />
                Segarkan
              </Button>
            </div>

            {/* Area Kamera Live / Pratinjau Foto */}
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-border bg-black">
              {capturedUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={capturedUrl}
                  alt="Pratinjau selfie presensi"
                  className="h-full w-full object-cover"
                />
              ) : cameraError ? (
                <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center text-xs text-white/80">
                  <Camera className="size-7 opacity-70" />
                  <p>{cameraError}</p>
                </div>
              ) : (
                <>
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    autoPlay
                    className={cn(
                      'h-full w-full object-cover',
                      facingMode === 'user' && '-scale-x-100'
                    )}
                  />
                  {!cameraReady && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/70 text-xs text-white/80">
                      <Loader2 className="size-6 animate-spin" />
                      <span>Mengaktifkan kamera...</span>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Tombol Ambil / Ulangi Foto */}
            <div className="flex items-center gap-2">
              {capturedUrl ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 flex-1 gap-1.5 text-xs"
                  onClick={clearPhoto}
                  disabled={isPending}
                >
                  <RotateCcw className="size-3.5" />
                  Ulangi Foto
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    size="sm"
                    className="h-9 flex-1 gap-1.5 text-xs"
                    onClick={captureFrame}
                    disabled={!cameraReady || Boolean(cameraError)}
                  >
                    <Camera className="size-3.5" />
                    Ambil Foto Selfie
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 shrink-0 gap-1 text-xs"
                    onClick={() => {
                      setCameraError(null);
                      setCameraReady(false);
                      setFacingMode((m) => (m === 'user' ? 'environment' : 'user'));
                    }}
                    disabled={Boolean(cameraError)}
                    title="Ganti kamera depan/belakang"
                  >
                    <RefreshCw className="size-3.5" />
                    Ganti
                  </Button>
                </>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="attendance-note" className="text-xs">
                Catatan (opsional)
              </Label>
              <Textarea
                id="attendance-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                maxLength={200}
                placeholder="Tambahkan keterangan bila diperlukan..."
                className="text-xs"
                disabled={isPending}
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 text-xs"
              onClick={closeDialog}
              disabled={isPending}
            >
              Batal
            </Button>
            <Button
              type="button"
              size="sm"
              className="h-9 gap-1.5 text-xs"
              disabled={isPending || !capturedBlob || !inRadius}
              onClick={submitAttendance}
            >
              {isPending && <Loader2 className="size-3.5 animate-spin" />}
              {isPending
                ? 'Mengirim...'
                : activeSession === 'check_in'
                  ? 'Kirim Check-in'
                  : 'Kirim Check-out'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
