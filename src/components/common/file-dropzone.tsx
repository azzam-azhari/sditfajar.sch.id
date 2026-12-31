'use client';

import * as React from 'react';
import {
  FileArchive,
  FileSpreadsheet,
  FileText,
  ImagePlus,
  Loader2,
  RotateCcw,
  Trash2,
  Upload,
  UploadCloud,
  X,
  ZoomIn,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { UploadProgressBar } from '@/components/common/upload-progress-bar';
import { cn } from '@/lib/utils';
import { compressImageClient, type ClientImagePreset } from '@/lib/images/compress-image-client';
import { formatUploadBytes, type UploadProgressState } from '@/lib/upload-with-progress';

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);

function getFileExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx).toLowerCase() : '';
}

function isImageFile(file: File): boolean {
  return file.type.startsWith('image/') || IMAGE_EXTENSIONS.has(getFileExtension(file.name));
}

function isImageOnlyAccept(accept: string[]): boolean {
  return accept.length > 0 && accept.every((ext) => IMAGE_EXTENSIONS.has(ext.toLowerCase()));
}

function isSpreadsheetAccept(accept: string[]): boolean {
  return accept.length > 0 && accept.every((ext) => ext.toLowerCase() === '.xlsx' || ext.toLowerCase() === '.xls');
}

function formatAcceptList(accept: string[]): string {
  return accept.map((a) => a.replace(/^\./, '').toUpperCase()).join(', ');
}

function getFileTypeMeta(name: string) {
  const ext = getFileExtension(name);
  if (ext === '.pdf') {
    return {
      label: 'PDF',
      icon: FileText,
      className: 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400',
    };
  }
  if (ext === '.xlsx' || ext === '.xls' || ext === '.csv') {
    return {
      label: ext.slice(1).toUpperCase(),
      icon: FileSpreadsheet,
      className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    };
  }
  if (ext === '.epub') {
    return {
      label: 'EPUB',
      icon: FileArchive,
      className: 'border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-400',
    };
  }
  return {
    label: ext ? ext.slice(1).toUpperCase() : 'FILE',
    icon: FileText,
    className: 'border-primary/30 bg-primary/10 text-primary',
  };
}

export interface FileDropzoneProps {
  file: File | null;
  onChange: (file: File | null) => void;
  /** Ekstensi yang diterima, mis. ['.pdf', '.jpg']. */
  accept: string[];
  maxSizeBytes: number;
  id?: string;
  invalid?: boolean;
  disabled?: boolean;
  /** Dipanggil saat file ditolak di sisi client (server tetap memvalidasi ulang). */
  onReject?: (message: string) => void;
  /** Tata letak pratinjau gambar: default persegi, cover lanskap 16:10, logo contain. */
  previewVariant?: 'default' | 'cover' | 'logo';
  /** URL pratinjau berkas gambar lama yang sudah tersimpan (mode edit). */
  existingPreviewUrl?: string | null;
  /** Label berkas non-gambar lama yang sudah tersimpan (mode edit). */
  existingFileLabel?: string | null;
  /** True bila berkas lama ditandai untuk dihapus saat disimpan. */
  markedForRemoval?: boolean;
  onRemoveExisting?: () => void;
  onUndoRemoveExisting?: () => void;
  /** Indikator kompresi sisi klien (mis. Berita / Ekskul). */
  compressing?: boolean;
  originalFileSize?: number | null;
  /** Preset kompresi gambar otomatis di browser saat pengguna memilih foto. */
  compressionPreset?: ClientImagePreset;
  /** State progress bar upload real-time (opsional). */
  uploadProgress?: UploadProgressState | null;
  onCancelUpload?: () => void;
  /** Teks khusus saat dropzone kosong. */
  emptyTitle?: string;
  emptyDescription?: string;
  /** Aktifkan dialog zoom lightbox saat klik pratinjau gambar (default true). */
  enableLightbox?: boolean;
}

/** Area unggah satu berkas seragam dengan drag-and-drop, pratinjau gambar + lightbox, dan progress bar. */
export function FileDropzone({
  file,
  onChange,
  accept,
  maxSizeBytes,
  id,
  invalid,
  disabled = false,
  onReject,
  previewVariant = 'default',
  existingPreviewUrl = null,
  existingFileLabel = null,
  markedForRemoval = false,
  onRemoveExisting,
  onUndoRemoveExisting,
  compressing = false,
  originalFileSize = null,
  compressionPreset,
  uploadProgress = null,
  onCancelUpload,
  emptyTitle,
  emptyDescription,
  enableLightbox = true,
}: FileDropzoneProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);
  const [lightbox, setLightbox] = React.useState<{ src: string; title: string } | null>(null);
  const [autoCompressing, setAutoCompressing] = React.useState(false);
  const [autoOriginalEntry, setAutoOriginalEntry] = React.useState<{
    file: File;
    originalSize: number;
  } | null>(null);
  const compressSeqRef = React.useRef(0);

  const effectiveCompressing = compressing || autoCompressing;
  const effectiveOriginalSize =
    originalFileSize ??
    (file && autoOriginalEntry?.file === file ? autoOriginalEntry.originalSize : null);

  const isUploading =
    uploadProgress?.phase === 'uploading' || uploadProgress?.phase === 'processing';
  const isDisabled = disabled || effectiveCompressing || isUploading;

  React.useEffect(
    () => () => {
      compressSeqRef.current += 1;
    },
    []
  );

  const [previewEntry, setPreviewEntry] = React.useState<{ file: File; url: string } | null>(null);

  React.useEffect(() => {
    if (!file || !isImageFile(file)) return;
    if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return;
    let cancelled = false;
    const url = URL.createObjectURL(file);
    queueMicrotask(() => {
      if (!cancelled) setPreviewEntry({ file, url });
    });
    return () => {
      cancelled = true;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const previewObjectUrl =
    file && previewEntry?.file === file ? previewEntry.url : null;

  const pick = (candidate: File | undefined) => {
    if (!candidate || isDisabled) return;
    const ext = getFileExtension(candidate.name);
    if (accept.length > 0 && !accept.some((a) => a.toLowerCase() === ext)) {
      onReject?.(`Format berkas tidak didukung. Gunakan ${formatAcceptList(accept)}.`);
      return;
    }
    if (candidate.size > maxSizeBytes) {
      onReject?.(`Ukuran berkas maksimal ${formatUploadBytes(maxSizeBytes)}.`);
      return;
    }

    const seq = ++compressSeqRef.current;
    if (compressionPreset && isImageFile(candidate)) {
      setAutoCompressing(true);
      setAutoOriginalEntry(null);
      onChange(candidate);
      void compressImageClient(candidate, compressionPreset)
        .then((result) => {
          if (compressSeqRef.current !== seq) return;
          if (result.file !== candidate && result.wasCompressed) {
            setAutoOriginalEntry({ file: result.file, originalSize: result.originalSize });
            onChange(result.file);
          }
        })
        .finally(() => {
          if (compressSeqRef.current === seq) {
            setAutoCompressing(false);
          }
        });
      return;
    }

    setAutoOriginalEntry(null);
    onChange(candidate);
  };

  const openPicker = () => {
    if (isDisabled) return;
    inputRef.current?.click();
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!isDisabled) setDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (isDisabled) return;
    pick(e.dataTransfer.files?.[0]);
  };

  const dragProps = {
    onDragOver: handleDragOver,
    onDragLeave: handleDragLeave,
    onDrop: handleDrop,
  };

  const thumbnailBoxClass =
    previewVariant === 'cover'
      ? 'w-28 sm:w-36 aspect-[16/10] rounded-lg'
      : previewVariant === 'logo'
        ? 'size-20 rounded-lg bg-background p-1.5'
        : 'size-16 rounded-lg';

  const renderImagePreview = (src: string, title: string) => {
    const imgEl = (
      // eslint-disable-next-line @next/next/no-img-element -- blob:/signed URL lokal tidak cocok untuk next/image
      <img
        src={src}
        alt={`Pratinjau ${title}`}
        className={cn(
          'size-full',
          previewVariant === 'logo' ? 'object-contain' : 'object-cover'
        )}
      />
    );

    if (!enableLightbox) {
      return (
        <div
          className={cn(
            'relative shrink-0 overflow-hidden border border-border/80 bg-muted/30',
            thumbnailBoxClass
          )}
        >
          {imgEl}
        </div>
      );
    }

    return (
      <button
        type="button"
        onClick={() => setLightbox({ src, title })}
        aria-label={`Perbesar pratinjau ${title}`}
        title="Klik untuk memperbesar gambar"
        className={cn(
          'group relative shrink-0 overflow-hidden border border-border/80 bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          thumbnailBoxClass
        )}
      >
        {imgEl}
        <span className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity group-hover:opacity-100">
          <ZoomIn className="size-4 text-white" />
        </span>
      </button>
    );
  };

  const renderFileTile = (name: string) => {
    const meta = getFileTypeMeta(name);
    const Icon = meta.icon;
    return (
      <div
        className={cn(
          'flex size-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg border',
          meta.className
        )}
      >
        <Icon className="size-5" aria-hidden="true" />
        <span className="font-mono text-[9px] font-bold tracking-wide">{meta.label}</span>
      </div>
    );
  };

  const hiddenInput = (
    <input
      ref={inputRef}
      id={id}
      type="file"
      accept={accept.join(',')}
      disabled={isDisabled}
      className="sr-only"
      tabIndex={-1}
      onChange={(e) => {
        pick(e.target.files?.[0]);
        e.target.value = '';
      }}
    />
  );

  const lightboxDialog = enableLightbox ? (
    <Dialog open={Boolean(lightbox)} onOpenChange={(next) => !next && setLightbox(null)}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="truncate pr-6 text-sm font-semibold">
            {lightbox?.title ?? 'Pratinjau Gambar'}
          </DialogTitle>
        </DialogHeader>
        {lightbox && (
          <div className="flex max-h-[70vh] items-center justify-center overflow-hidden rounded-lg border border-border/70 bg-muted/30 p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightbox.src}
              alt={lightbox.title}
              className="max-h-[65vh] w-auto max-w-full rounded-md object-contain"
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  ) : null;

  const hasExisting = Boolean(existingPreviewUrl || existingFileLabel);
  const EmptyIcon = isImageOnlyAccept(accept)
    ? ImagePlus
    : isSpreadsheetAccept(accept)
      ? FileSpreadsheet
      : UploadCloud;

  // 1. Berkas baru sudah dipilih
  if (file) {
    const showImage = Boolean(previewObjectUrl);
    return (
      <>
        <div
          {...dragProps}
          className={cn(
            'space-y-2.5 rounded-xl border border-border/80 bg-card/80 p-3 transition-colors dark:bg-input/20',
            dragging && 'border-primary bg-primary/[0.06] ring-2 ring-primary/15',
            invalid && 'border-destructive'
          )}
        >
          {hiddenInput}
          <div className="flex items-start gap-3">
            {showImage && previewObjectUrl
              ? renderImagePreview(previewObjectUrl, file.name)
              : renderFileTile(file.name)}

            <div className="min-w-0 flex-1 space-y-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-foreground" title={file.name}>
                  {file.name}
                </p>
                {effectiveCompressing ? (
                  <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Loader2 className="size-3 shrink-0 animate-spin text-primary" />
                    Mengompres foto…
                  </p>
                ) : (
                  <p className="truncate font-mono text-[11px] text-muted-foreground tabular-nums">
                    {formatUploadBytes(file.size)}
                    {effectiveOriginalSize && effectiveOriginalSize > file.size
                      ? ` · dikompres dari ${formatUploadBytes(effectiveOriginalSize)}`
                      : ''}
                    {showImage && enableLightbox ? ' · klik foto untuk perbesar' : ''}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  disabled={isDisabled}
                  onClick={openPicker}
                >
                  <Upload className="mr-1 size-3" />
                  Ganti
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                  disabled={isDisabled}
                  onClick={() => onChange(null)}
                >
                  {hasExisting && !markedForRemoval ? (
                    <>
                      <X className="mr-1 size-3" />
                      Batal ganti
                    </>
                  ) : (
                    <>
                      <Trash2 className="mr-1 size-3" />
                      Hapus
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>

          <UploadProgressBar progress={uploadProgress} onCancel={onCancelUpload} />
        </div>
        {lightboxDialog}
      </>
    );
  }

  // 2. Mode edit: berkas/gambar lama tersimpan (dan tidak ditandai hapus)
  if (hasExisting && !markedForRemoval) {
    const label = existingFileLabel ?? (existingPreviewUrl ? 'Gambar tersimpan' : 'Berkas tersimpan');
    return (
      <>
        <div
          {...dragProps}
          className={cn(
            'space-y-2.5 rounded-xl border border-border/80 bg-muted/20 p-3 transition-colors dark:bg-input/20',
            dragging && 'border-primary bg-primary/[0.06] ring-2 ring-primary/15',
            invalid && 'border-destructive',
            isDisabled && 'opacity-70'
          )}
        >
          {hiddenInput}
          <div className="flex items-start gap-3">
            {existingPreviewUrl
              ? renderImagePreview(existingPreviewUrl, label)
              : renderFileTile(label.toLowerCase().includes('pdf') ? 'berkas.pdf' : 'berkas.doc')}

            <div className="min-w-0 flex-1 space-y-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-foreground">{label}</p>
                <p className="text-[11px] text-muted-foreground">
                  {formatAcceptList(accept)} · maks. {formatUploadBytes(maxSizeBytes)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  disabled={isDisabled}
                  onClick={openPicker}
                >
                  <Upload className="mr-1 size-3" />
                  Ganti
                </Button>
                {onRemoveExisting && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                    disabled={isDisabled}
                    onClick={onRemoveExisting}
                  >
                    <Trash2 className="mr-1 size-3" />
                    Hapus
                  </Button>
                )}
              </div>
            </div>
          </div>

          <UploadProgressBar progress={uploadProgress} onCancel={onCancelUpload} />
        </div>
        {lightboxDialog}
      </>
    );
  }

  // 3. Mode edit: berkas lama ditandai akan dihapus
  if (hasExisting && markedForRemoval) {
    return (
      <>
        <div
          {...dragProps}
          className={cn(
            'space-y-2.5 rounded-xl border border-dashed border-border/90 bg-muted/20 p-3 transition-colors dark:bg-input/20',
            dragging && 'border-primary bg-primary/[0.06] ring-2 ring-primary/15',
            invalid && 'border-destructive',
            isDisabled && 'opacity-70'
          )}
        >
          {hiddenInput}
          <p className="text-xs font-medium text-foreground">
            {existingPreviewUrl
              ? 'Foto lama akan dihapus saat disimpan'
              : 'Berkas lama akan dihapus saat disimpan'}
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2.5 text-xs"
              disabled={isDisabled}
              onClick={openPicker}
            >
              <Upload className="mr-1 size-3" />
              Pilih Berkas
            </Button>
            {onUndoRemoveExisting && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                disabled={isDisabled}
                onClick={onUndoRemoveExisting}
              >
                <RotateCcw className="mr-1 size-3" />
                Batalkan hapus
              </Button>
            )}
          </div>
          <UploadProgressBar progress={uploadProgress} onCancel={onCancelUpload} />
        </div>
        {lightboxDialog}
      </>
    );
  }

  // 4. Keadaan kosong (dropzone standar seragam)
  return (
    <div className="space-y-2">
      <div
        role="button"
        tabIndex={isDisabled ? -1 : 0}
        aria-label={emptyTitle ?? 'Unggah berkas'}
        aria-disabled={isDisabled || undefined}
        onClick={openPicker}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openPicker();
          }
        }}
        {...dragProps}
        className={cn(
          'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border/90 bg-muted/20 px-4 py-5 text-center transition-colors hover:border-primary/50 hover:bg-primary/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:bg-input/20',
          dragging && 'border-primary bg-primary/[0.06] ring-2 ring-primary/15',
          invalid && 'border-destructive bg-destructive/[0.03]',
          isDisabled && 'cursor-not-allowed opacity-60'
        )}
      >
        <span className="flex size-9 items-center justify-center rounded-full bg-primary/10 text-primary">
          <EmptyIcon className="size-4" aria-hidden="true" />
        </span>
        <p className="text-xs text-muted-foreground">
          <span className="font-semibold text-primary">
            {emptyTitle ?? 'Klik untuk pilih berkas'}
          </span>{' '}
          atau tarik &amp; lepaskan di sini
        </p>
        <p className="text-[11px] text-muted-foreground">
          {emptyDescription ?? `${formatAcceptList(accept)} · maks. ${formatUploadBytes(maxSizeBytes)}`}
        </p>
        {hiddenInput}
      </div>
      <UploadProgressBar progress={uploadProgress} onCancel={onCancelUpload} />
    </div>
  );
}
