'use client';

import * as React from 'react';
import { ImageIcon, Loader2, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface CoverUploadFieldProps {
  id?: string;
  file: File | null;
  previewSrc: string | null;
  hasExistingCover?: boolean;
  markedForRemoval?: boolean;
  compressing?: boolean;
  originalFileSize?: number | null;
  disabled?: boolean;
  onSelectFile: (file: File) => void;
  onClearFile: () => void;
  onRemoveExisting?: () => void;
  onUndoRemoveExisting?: () => void;
}

function formatFileSize(bytes: number): string {
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function CoverUploadField({
  id = 'news-cover',
  file,
  previewSrc,
  hasExistingCover = false,
  markedForRemoval = false,
  compressing = false,
  originalFileSize = null,
  disabled = false,
  onSelectFile,
  onClearFile,
  onRemoveExisting,
  onUndoRemoveExisting,
}: CoverUploadFieldProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);
  const isDisabled = disabled || compressing;

  const openPicker = () => {
    if (isDisabled) return;
    inputRef.current?.click();
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;
    onSelectFile(picked);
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
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) onSelectFile(dropped);
  };

  const dragProps = {
    onDragOver: handleDragOver,
    onDragLeave: handleDragLeave,
    onDrop: handleDrop,
  };

  return (
    <div className="flex items-stretch gap-3">
      <div
        className={cn(
          'relative w-28 shrink-0 overflow-hidden rounded-lg border sm:w-32 xl:w-36',
          previewSrc ? 'border-border/80 bg-muted/20' : 'border-dashed border-border/80 bg-muted/30'
        )}
      >
        {previewSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={previewSrc}
            alt="Pratinjau foto cover"
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-muted-foreground">
            <ImageIcon className="size-5" />
            <span className="text-[11px]">Pratinjau</span>
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={isDisabled}
          className="sr-only"
          onChange={handleInputChange}
        />

        {file ? (
          <div
            {...dragProps}
            className={cn(
              'flex min-h-20 w-full flex-col justify-center gap-2 rounded-lg border border-input bg-muted/20 px-3 py-2.5 transition-colors',
              dragging && 'border-primary bg-primary/5',
              isDisabled && 'opacity-50'
            )}
          >
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-foreground" title={file.name}>
                {file.name}
              </p>
              {compressing ? (
                <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <Loader2 className="size-3 shrink-0 animate-spin" />
                  Mengompres foto...
                </p>
              ) : (
                <p className="truncate text-[11px] text-muted-foreground">
                  {formatFileSize(file.size)}
                  {originalFileSize && originalFileSize > file.size
                    ? ` · dikompres dari ${formatFileSize(originalFileSize)}`
                    : ''}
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
                onClick={onClearFile}
              >
                {hasExistingCover ? (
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
        ) : hasExistingCover && !markedForRemoval ? (
          <div
            {...dragProps}
            className={cn(
              'flex min-h-20 w-full flex-col justify-center gap-2 rounded-lg border border-input bg-muted/20 px-3 py-2.5 transition-colors',
              dragging && 'border-primary bg-primary/5',
              disabled && 'opacity-50'
            )}
          >
            <div className="min-w-0">
              <p className="text-xs font-medium text-foreground">Foto cover tersimpan</p>
              <p className="text-[11px] text-muted-foreground">JPG, PNG, atau WebP · maks. 5 MB</p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2.5 text-xs"
                disabled={disabled}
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
                disabled={disabled}
                onClick={onRemoveExisting}
              >
                <Trash2 className="mr-1 size-3" />
                Hapus
              </Button>
            </div>
          </div>
        ) : hasExistingCover && markedForRemoval ? (
          <div
            {...dragProps}
            className={cn(
              'flex min-h-20 w-full flex-col justify-center gap-2 rounded-lg border border-dashed border-input bg-muted/20 px-3 py-2.5 transition-colors',
              dragging && 'border-primary bg-primary/5',
              disabled && 'opacity-50'
            )}
          >
            <p className="text-xs font-medium text-foreground">Cover lama akan dihapus saat disimpan</p>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2.5 text-xs"
                disabled={disabled}
                onClick={openPicker}
              >
                <Upload className="mr-1 size-3" />
                Pilih Foto
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                disabled={disabled}
                onClick={onUndoRemoveExisting}
              >
                <RotateCcw className="mr-1 size-3" />
                Batalkan
              </Button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={disabled}
            onClick={openPicker}
            {...dragProps}
            className={cn(
              'flex min-h-20 w-full cursor-pointer flex-col items-start justify-center gap-1 rounded-lg border border-dashed border-input bg-background px-3 py-2.5 text-left transition-colors hover:bg-muted/40 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30',
              dragging && 'border-primary bg-primary/5'
            )}
          >
            <span className="flex items-center gap-1.5 text-xs font-medium text-foreground">
              <Upload className="size-3.5 shrink-0 text-primary" />
              <span>Pilih Foto Cover</span>
              <span className="hidden font-normal text-muted-foreground sm:inline">atau tarik ke sini</span>
            </span>
            <span className="text-[11px] text-muted-foreground">JPG, PNG, atau WebP · maks. 5 MB</span>
          </button>
        )}
      </div>
    </div>
  );
}
