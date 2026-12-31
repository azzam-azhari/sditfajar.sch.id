'use client';

import * as React from 'react';
import { AlertCircle, CheckCircle2, Loader2, UploadCloud, X } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  formatUploadBytes,
  formatUploadEta,
  type UploadProgressState,
} from '@/lib/upload-with-progress';

export interface UploadProgressBarProps {
  progress: UploadProgressState | null;
  onCancel?: () => void;
  compact?: boolean;
  className?: string;
}

export function UploadProgressBar({
  progress,
  onCancel,
  compact = false,
  className,
}: UploadProgressBarProps) {
  if (!progress || progress.phase === 'idle') return null;

  const isUploading = progress.phase === 'uploading';
  const isProcessing = progress.phase === 'processing';
  const isDone = progress.phase === 'done';
  const isError = progress.phase === 'error';
  const percent = Math.min(100, Math.max(0, Math.round(progress.percent)));
  const isServerStage = isProcessing && percent >= 45;
  const etaText = isUploading ? formatUploadEta(progress.etaSeconds) : null;
  const speedText =
    isUploading && progress.bytesPerSecond > 0
      ? `${formatUploadBytes(progress.bytesPerSecond)}/dtk`
      : null;

  const hasBytes = progress.totalBytes > 0;
  const bytesMeta = hasBytes
    ? `${formatUploadBytes(progress.loadedBytes)} / ${formatUploadBytes(progress.totalBytes)}`
    : null;

  const containerClass = cn(
    'rounded-xl border transition-colors duration-200',
    compact ? 'p-2 space-y-1.5' : 'p-2.5 space-y-2',
    isDone
      ? 'border-emerald-500/35 bg-emerald-500/5 dark:bg-emerald-500/10'
      : isError
        ? 'border-destructive/40 bg-destructive/5 dark:bg-destructive/10'
        : 'border-primary/25 bg-primary/[0.04] dark:bg-primary/10',
    className
  );

  const iconBadgeClass = cn(
    'flex shrink-0 items-center justify-center rounded-full',
    compact ? 'size-5' : 'size-6',
    isDone
      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
      : isError
        ? 'bg-destructive/15 text-destructive'
        : 'bg-primary/12 text-primary'
  );

  const percentBadgeClass = cn(
    'shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums',
    isDone
      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
      : isError
        ? 'bg-destructive/15 text-destructive'
        : 'bg-primary/12 text-primary'
  );

  const title =
    progress.label ??
    (isDone
      ? 'Unggahan selesai'
      : isError
        ? 'Unggahan gagal'
        : isProcessing
          ? 'Memproses di server…'
          : 'Mengunggah berkas…');

  return (
    <div role="status" aria-live="polite" className={containerClass}>
      <div className="flex items-center gap-2 min-w-0">
        <span className={iconBadgeClass} aria-hidden="true">
          {isDone ? (
            <CheckCircle2 className={compact ? 'size-3' : 'size-3.5'} />
          ) : isError ? (
            <AlertCircle className={compact ? 'size-3' : 'size-3.5'} />
          ) : isServerStage ? (
            <Loader2 className={cn(compact ? 'size-3' : 'size-3.5', 'animate-spin')} />
          ) : (
            <UploadCloud className={compact ? 'size-3' : 'size-3.5'} />
          )}
        </span>

        <div className="min-w-0 flex-1">
          <p
            className={cn(
              'truncate font-medium leading-tight',
              compact ? 'text-[11px]' : 'text-xs',
              isDone
                ? 'text-emerald-700 dark:text-emerald-400'
                : isError
                  ? 'text-destructive'
                  : 'text-foreground'
            )}
            title={progress.fileName ? `${title} (${progress.fileName})` : title}
          >
            {title}
          </p>
          {!compact && progress.fileName && !isError && (
            <p className="truncate text-[10px] text-muted-foreground" title={progress.fileName}>
              {progress.fileName}
            </p>
          )}
        </div>

        <span className={percentBadgeClass}>{percent}%</span>

        {isUploading && onCancel && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onCancel}
            aria-label="Batalkan unggahan"
            className={cn(
              'shrink-0 text-muted-foreground hover:text-destructive',
              compact ? 'h-5 px-1.5 text-[10px]' : 'h-6 px-2 text-[11px]'
            )}
          >
            <X className="size-3" />
            {!compact && <span className="ml-0.5">Batalkan</span>}
          </Button>
        )}
      </div>

      <Progress
        value={percent}
        aria-label={title}
        showShimmer={isUploading || isProcessing}
        className={cn(
          compact ? 'h-1.5' : 'h-2',
          isDone
            ? 'bg-emerald-500/15'
            : isError
              ? 'bg-destructive/15'
              : 'bg-primary/15'
        )}
        indicatorClassName={
          isDone
            ? 'bg-emerald-500'
            : isError
              ? 'bg-destructive'
              : 'bg-primary'
        }
      />

      {!isError && (bytesMeta || etaText || isProcessing) && (
        <div
          className={cn(
            'flex items-center justify-between gap-2 text-muted-foreground',
            compact ? 'text-[10px]' : 'text-[11px]'
          )}
        >
          <span className="truncate font-mono tabular-nums">
            {isProcessing
              ? bytesMeta
                ? `${bytesMeta} terkirim`
                : 'Berkas diterima server'
              : [bytesMeta, speedText].filter(Boolean).join(' · ')}
          </span>
          <span className="shrink-0 tabular-nums">
            {isServerStage
              ? 'Menyimpan…'
              : isProcessing
                ? 'Mengirim…'
                : isDone
                  ? 'Selesai'
                  : (etaText ?? 'Menghitung…')}
          </span>
        </div>
      )}
    </div>
  );
}
