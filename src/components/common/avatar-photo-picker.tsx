'use client';

import * as React from 'react';
import { Camera, Image as ImageIcon, Loader2, Trash2, ZoomIn } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { compressImageClient } from '@/lib/images/compress-image-client';
import type { UploadProgressState } from '@/lib/upload-with-progress';

export interface AvatarPhotoPickerProps {
  src: string | null;
  /** URL pratinjau instan lokal saat foto baru sedang diunggah. */
  previewOverrideSrc?: string | null;
  uploadProgress?: UploadProgressState | null;
  /** Kompres foto avatar di browser (WebP maks. 512px <= 60 KB) sebelum dikirim. */
  compressAvatar?: boolean;
  name: string;
  fallback: string;
  pending?: boolean;
  /** 'md' = size-16 (dialog edit admin), 'lg' = size-24 (kartu profil). */
  size?: 'md' | 'lg';
  avatarClassName?: string;
  fallbackClassName?: string;
  onSelectFile: (file: File) => void;
  onRequestRemove: () => void;
  onPreview?: () => void;
  ariaLabel?: string;
}

export function AvatarPhotoPicker({
  src,
  previewOverrideSrc = null,
  uploadProgress = null,
  compressAvatar = true,
  name,
  fallback,
  pending = false,
  size = 'md',
  avatarClassName,
  fallbackClassName,
  onSelectFile,
  onRequestRemove,
  onPreview,
  ariaLabel,
}: AvatarPhotoPickerProps) {
  const [compressing, setCompressing] = React.useState(false);
  const displaySrc = previewOverrideSrc ?? src;
  const isUploading =
    uploadProgress?.phase === 'uploading' || uploadProgress?.phase === 'processing';
  const isBusy = pending || isUploading || compressing;
  const progressPercent = uploadProgress
    ? Math.min(100, Math.max(0, Math.round(uploadProgress.percent)))
    : 0;
  const galleryInputRef = React.useRef<HTMLInputElement | null>(null);
  const cameraInputRef = React.useRef<HTMLInputElement | null>(null);
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);

  const [cameraOpen, setCameraOpen] = React.useState(false);
  const [cameraLoading, setCameraLoading] = React.useState(false);
  const [cameraError, setCameraError] = React.useState<string | null>(null);
  const [capturing, setCapturing] = React.useState(false);

  const stopStream = React.useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const openCameraDialog = () => {
    setCameraError(null);
    setCameraLoading(true);
    setCameraOpen(true);
  };

  const closeCameraDialog = () => {
    stopStream();
    setCameraOpen(false);
    setCameraError(null);
    setCameraLoading(false);
  };

  React.useEffect(() => {
    if (!cameraOpen) return;

    let cancelled = false;

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      queueMicrotask(() => {
        if (cancelled) return;
        setCameraLoading(false);
        setCameraError('Kamera tidak tersedia di browser ini. Silakan pilih foto dari galeri.');
      });
      return;
    }

    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 720 } },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
        setCameraLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setCameraLoading(false);
        setCameraError(
          'Tidak dapat mengakses kamera. Pastikan izin kamera diizinkan atau pilih foto dari galeri.'
        );
      });

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [cameraOpen, stopStream]);

  const emitOptimizedFile = async (file: File) => {
    if (!compressAvatar) {
      onSelectFile(file);
      return;
    }
    setCompressing(true);
    try {
      const { file: optimized } = await compressImageClient(file, 'avatar');
      onSelectFile(optimized);
    } finally {
      setCompressing(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void emitOptimizedFile(file);
  };

  const handleCameraClick = () => {
    const isCoarsePointer =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(pointer: coarse)').matches);
    const hasGetUserMedia =
      typeof navigator !== 'undefined' &&
      typeof navigator.mediaDevices?.getUserMedia === 'function';

    if (isCoarsePointer || !hasGetUserMedia) {
      cameraInputRef.current?.click();
      return;
    }
    openCameraDialog();
  };

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    setCapturing(true);
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const side = Math.min(vw, vh);
    const sx = (vw - side) / 2;
    const sy = (vh - side) / 2;
    const outSize = Math.min(side, 800);

    const canvas = document.createElement('canvas');
    canvas.width = outSize;
    canvas.height = outSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setCapturing(false);
      return;
    }
    ctx.drawImage(video, sx, sy, side, side, 0, 0, outSize, outSize);

    canvas.toBlob(
      (blob) => {
        setCapturing(false);
        if (!blob) return;
        const file = new File([blob], 'kamera-foto.jpg', { type: 'image/jpeg' });
        closeCameraDialog();
        void emitOptimizedFile(file);
      },
      'image/jpeg',
      0.9
    );
  };

  const avatarEl = (
    <Avatar
      className={cn(
        size === 'lg'
          ? 'size-24 ring-4 ring-card border border-border/80 shadow-sm'
          : 'size-16 border border-border/80',
        avatarClassName
      )}
    >
      {displaySrc && <AvatarImage src={displaySrc} alt={`Foto ${name}`} className="object-cover" />}
      <AvatarFallback
        className={cn(
          size === 'lg'
            ? 'bg-primary/10 text-primary text-2xl font-semibold'
            : 'text-base font-medium',
          fallbackClassName
        )}
      >
        {fallback}
      </AvatarFallback>
    </Avatar>
  );

  return (
    <>
      <div className="relative shrink-0">
        {src && onPreview && !isUploading ? (
          <button
            type="button"
            onClick={onPreview}
            className="group relative block rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Perbesar foto profil"
          >
            {avatarEl}
            <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/45 opacity-0 transition-opacity group-hover:opacity-100">
              <ZoomIn className="size-5 text-white" />
            </span>
          </button>
        ) : (
          <div className="relative">
            {avatarEl}
            {isUploading && (
              <div
                aria-label={`Mengunggah foto ${progressPercent}%`}
                className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 rounded-full bg-black/55 text-white backdrop-blur-[1px]"
              >
                {uploadProgress?.phase === 'processing' ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <span className="font-mono text-xs font-bold tabular-nums">
                    {progressPercent}%
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              disabled={isBusy}
              aria-label={ariaLabel ?? (src ? `Ubah foto profil ${name}` : `Unggah foto profil ${name}`)}
              title={src ? 'Ubah foto profil' : 'Unggah foto profil'}
              className={cn(
                'absolute -right-0.5 -bottom-0.5 flex items-center justify-center rounded-full border-2 border-card bg-primary text-primary-foreground shadow-sm transition-transform hover:scale-105 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                size === 'lg' ? 'size-8' : 'size-7'
              )}
            >
              {isBusy ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Camera className="size-3.5" />
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-44">
            <DropdownMenuLabel className="text-[11px] font-medium text-muted-foreground">
              Foto Profil
            </DropdownMenuLabel>
            <DropdownMenuItem className="cursor-pointer" onClick={handleCameraClick}>
              <Camera className="size-3.5 mr-2" />
              Kamera
            </DropdownMenuItem>
            <DropdownMenuItem
              className="cursor-pointer"
              onClick={() => galleryInputRef.current?.click()}
            >
              <ImageIcon className="size-3.5 mr-2" />
              Galeri
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              disabled={!src || isBusy}
              className="cursor-pointer text-destructive focus:text-destructive"
              onClick={onRequestRemove}
            >
              <Trash2 className="size-3.5 mr-2" />
              Hapus
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <input
          ref={galleryInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          aria-label={`Pilih foto galeri ${name}`}
          onChange={handleInputChange}
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="user"
          className="sr-only"
          aria-label={`Ambil foto kamera ${name}`}
          onChange={handleInputChange}
        />
      </div>

      <Dialog open={cameraOpen} onOpenChange={(next) => (next ? openCameraDialog() : closeCameraDialog())}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold">Ambil Foto Profil</DialogTitle>
            <DialogDescription className="text-xs">
              Posisikan wajah di tengah bingkai, lalu tekan tombol Ambil Foto.
            </DialogDescription>
          </DialogHeader>

          <div className="relative overflow-hidden rounded-lg border border-border bg-black aspect-square w-full">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={cn(
                'size-full object-cover -scale-x-100',
                (cameraLoading || cameraError) && 'invisible'
              )}
            />
            {cameraLoading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs text-white/80">
                <Loader2 className="size-5 animate-spin" />
                <span>Mengaktifkan kamera...</span>
              </div>
            )}
            {cameraError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center text-xs text-white/90">
                <p>{cameraError}</p>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="text-xs"
                  onClick={() => {
                    closeCameraDialog();
                    galleryInputRef.current?.click();
                  }}
                >
                  <ImageIcon className="size-3.5 mr-1.5" />
                  Pilih dari Galeri
                </Button>
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-xs"
              onClick={closeCameraDialog}
            >
              Batal
            </Button>
            <Button
              type="button"
              size="sm"
              className="text-xs gap-1.5"
              disabled={cameraLoading || Boolean(cameraError) || capturing}
              onClick={handleCapture}
            >
              {capturing ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Camera className="size-3.5" />
              )}
              Ambil Foto
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
