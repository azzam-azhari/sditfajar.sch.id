'use client';

import * as React from 'react';
import { FileText, UploadCloud, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface FileDropzoneProps {
  file: File | null;
  onChange: (file: File | null) => void;
  /** Ekstensi yang diterima, mis. ['.pdf', '.jpg']. */
  accept: string[];
  maxSizeBytes: number;
  id?: string;
  invalid?: boolean;
  /** Dipanggil saat file ditolak di sisi client (server tetap memvalidasi ulang). */
  onReject?: (message: string) => void;
}

function formatSize(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** Area unggah satu file: klik atau tarik & lepas. */
export function FileDropzone({ file, onChange, accept, maxSizeBytes, id, invalid, onReject }: FileDropzoneProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);

  const pick = (candidate: File | undefined) => {
    if (!candidate) return;
    const ext = `.${candidate.name.split('.').pop()?.toLowerCase() ?? ''}`;
    if (!accept.includes(ext)) {
      onReject?.(`Format berkas tidak didukung. Gunakan ${accept.join(', ')}.`);
      return;
    }
    if (candidate.size > maxSizeBytes) {
      onReject?.(`Ukuran berkas maksimal ${formatSize(maxSizeBytes)}.`);
      return;
    }
    onChange(candidate);
  };

  if (file) {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/30 p-3">
        <FileText className="size-5 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium text-foreground">{file.name}</p>
          <p className="text-[11px] text-muted-foreground">{formatSize(file.size)}</p>
        </div>
        <button
          type="button"
          onClick={() => onChange(null)}
          aria-label="Hapus berkas"
          className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="size-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Unggah lampiran"
      onClick={() => inputRef.current?.click()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        pick(e.dataTransfer.files?.[0]);
      }}
      className={cn(
        'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border px-4 py-6 text-center transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        dragging && 'border-primary bg-primary/5',
        invalid && 'border-destructive'
      )}
    >
      <span className="flex size-9 items-center justify-center rounded-full bg-muted">
        <UploadCloud className="size-4 text-muted-foreground" />
      </span>
      <p className="text-xs text-muted-foreground">
        <span className="font-medium text-primary">Klik untuk upload</span> atau tarik dan lepaskan di sini
      </p>
      <p className="text-[11px] text-muted-foreground">
        {accept.map((a) => a.slice(1).toUpperCase()).join(', ')} · maks. {formatSize(maxSizeBytes)}
      </p>
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={accept.join(',')}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </div>
  );
}
