'use client';

import * as React from 'react';
import { FileDropzone } from '@/components/common/file-dropzone';
import type { UploadProgressState } from '@/lib/upload-with-progress';

const COVER_ACCEPT = ['.jpg', '.jpeg', '.png', '.webp'];
const COVER_MAX_BYTES = 5 * 1024 * 1024;

export interface CoverUploadFieldProps {
  id?: string;
  file: File | null;
  previewSrc: string | null;
  hasExistingCover?: boolean;
  markedForRemoval?: boolean;
  compressing?: boolean;
  originalFileSize?: number | null;
  disabled?: boolean;
  uploadProgress?: UploadProgressState | null;
  onCancelUpload?: () => void;
  onSelectFile: (file: File) => void;
  onClearFile: () => void;
  onRemoveExisting?: () => void;
  onUndoRemoveExisting?: () => void;
  onReject?: (message: string) => void;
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
  uploadProgress = null,
  onCancelUpload,
  onSelectFile,
  onClearFile,
  onRemoveExisting,
  onUndoRemoveExisting,
  onReject,
}: CoverUploadFieldProps) {
  return (
    <FileDropzone
      id={id}
      file={file}
      onChange={(next) => {
        if (next) onSelectFile(next);
        else onClearFile();
      }}
      accept={COVER_ACCEPT}
      maxSizeBytes={COVER_MAX_BYTES}
      previewVariant="cover"
      existingPreviewUrl={hasExistingCover ? previewSrc : null}
      existingFileLabel={hasExistingCover ? 'Foto cover tersimpan' : null}
      markedForRemoval={markedForRemoval}
      onRemoveExisting={onRemoveExisting}
      onUndoRemoveExisting={onUndoRemoveExisting}
      compressing={compressing}
      originalFileSize={originalFileSize}
      disabled={disabled}
      uploadProgress={uploadProgress}
      onCancelUpload={onCancelUpload}
      onReject={onReject}
      emptyTitle="Pilih foto cover"
    />
  );
}
