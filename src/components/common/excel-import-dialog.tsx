'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Download, FileSpreadsheet } from 'lucide-react';
import { FileDropzone } from '@/components/common/file-dropzone';
import { ZebraDataTable, type ZebraColumn } from '@/components/common/zebra-data-table';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { downloadCredentialsCsv } from '@/lib/credentials-csv';
import { useUploadProgress } from '@/hooks/use-upload-progress';
import {
  commitCsvBatchAction,
  type ImportedCredential,
  type CsvValidationError,
  type CsvValidationResult,
  type ImportCsvRow,
} from '@/actions/import.actions';

const MAX_BYTES = 5 * 1024 * 1024;

const errorColumns: ZebraColumn<CsvValidationError>[] = [
  { header: 'Baris', accessorKey: 'rowNumber', isMono: true },
  { header: 'Kolom', cell: (e) => e.field || '-', isMono: true },
  { header: 'Masalah', accessorKey: 'message', cardSlot: 'full' },
];

const ENTITY = {
  siswa: { label: 'Murid', noun: 'murid', credentialsFile: 'akun-murid.csv' },
  guru: { label: 'Guru', noun: 'guru', credentialsFile: 'akun-guru.csv' },
  wali_murid: { label: 'Wali Murid', noun: 'wali murid', credentialsFile: 'akun-wali-murid.csv' },
} as const;

/**
 * Import Excel (.xlsx) murid/guru. Murid memakai kata sandi pola tetap, jadi cukup toast;
 * guru memakai kata sandi acak, sehingga daftar akun harus diunduh sekali setelah import.
 */
export function ExcelImportDialog({
  type,
  open,
  onOpenChange,
}: {
  type: 'siswa' | 'guru' | 'wali_murid';
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const entity = ENTITY[type];
  const templateUrl = `/api/import/template?type=${type}&format=xlsx`;
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const {
    progress: uploadProgress,
    isUploading,
    upload: uploadExcel,
    cancel: cancelUpload,
    reset: resetUpload,
  } = useUploadProgress();
  const [file, setFile] = React.useState<File | null>(null);
  const [result, setResult] = React.useState<CsvValidationResult<ImportCsvRow> | null>(null);
  const [credentials, setCredentials] = React.useState<ImportedCredential[] | null>(null);

  const reset = () => {
    setFile(null);
    setResult(null);
    setCredentials(null);
    resetUpload();
  };

  const close = (next: boolean) => {
    if (isPending || isUploading) return;
    onOpenChange(next);
    if (!next) reset();
  };

  const check = async () => {
    if (!file || isUploading) return;
    const form = new FormData();
    form.set('type', type);
    form.set('file', file);
    const res = await uploadExcel<CsvValidationResult<ImportCsvRow>>(
      '/api/uploads/excel-import',
      form,
      {
        fileName: file.name,
        uploadingLabel: 'Mengunggah berkas Excel…',
        processingLabel: 'Memeriksa & memvalidasi baris Excel…',
      }
    );
    if (res.cancelled) {
      toast.info('Pemeriksaan berkas Excel dibatalkan.');
      return;
    }
    if (res.success) setResult(res.data);
    else {
      setResult(null);
      toast.error(res.error);
    }
  };

  const commit = () => {
    if (!result?.isValid) return;
    startTransition(async () => {
      const res = await commitCsvBatchAction(type, result.validRows);
      if (res.success) {
        toast.success('Import Data Berhasil');
        router.refresh();
        if (type !== 'siswa') setCredentials(res.data.credentials);
        else close(false);
      } else toast.error(res.error);
    });
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold">{credentials ? 'Import Data Berhasil' : `Import Data ${entity.label} (Excel)`}</DialogTitle>
          <DialogDescription className="text-xs">
            {credentials
              ? `Kata sandi awal ${credentials.length} akun hanya tampil sekali. Unduh dan bagikan secara aman.`
              : `Unduh template, isi data ${entity.noun}, lalu pilih berkas .xlsx untuk diperiksa sebelum diimpor.`}
          </DialogDescription>
        </DialogHeader>

        {credentials ? (
          <div className="py-2">
            <Button size="sm" className="gap-1.5 text-xs" onClick={() => downloadCredentialsCsv(credentials, entity.credentialsFile)}>
              <Download className="size-3.5" /> Unduh Akun (CSV)
            </Button>
          </div>
        ) : (
        <div className="space-y-4 py-2">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <Button asChild variant="outline" size="sm" className="gap-1.5 text-xs w-fit">
                <a href={templateUrl} download>
                  <FileSpreadsheet className="size-3.5" /> Unduh Template Excel (Lengkap)
                </a>
              </Button>
              <span className="text-[11px] text-muted-foreground">
                Maks. 5 MB · hingga 1.000 baris per berkas
              </span>
            </div>

            <div className="rounded-lg border border-border/80 bg-muted/30 px-3 py-2.5 text-[11px] text-muted-foreground leading-relaxed space-y-1">
              <p>
                Template terbaru mencakup <strong className="text-foreground">seluruh kolom biodata lengkap</strong>{' '}
                (termasuk dropdown pilihan valid & sheet <strong className="text-foreground">Petunjuk</strong>).
              </p>
              <p>
                Header <strong className="text-primary">biru</strong> = kolom wajib · Header abu = opsional (boleh dikosongkan).
              </p>
            </div>

            <FileDropzone
              file={file}
              onChange={(f) => {
                resetUpload();
                setFile(f);
                setResult(null);
              }}
              accept={['.xlsx']}
              maxSizeBytes={MAX_BYTES}
              disabled={isPending || isUploading}
              uploadProgress={uploadProgress}
              onCancelUpload={cancelUpload}
              onReject={(message) => toast.error(message)}
              emptyTitle="Pilih berkas Excel (.xlsx)"
            />

            {result && (
              <div className="space-y-2">
                <p className="text-xs">
                  <strong className="font-mono">{result.validRows.length}</strong> dari{' '}
                  <strong className="font-mono">{result.totalRows}</strong> baris valid
                  {result.errors.length > 0 && (
                    <>
                      , <strong className="font-mono text-destructive">{result.errors.length}</strong> masalah ditemukan. Perbaiki berkas lalu pilih ulang.
                    </>
                  )}
                  .
                </p>
                {result.errors.length > 0 && (
                  <ZebraDataTable<CsvValidationError>
                    mobileCards
                    data={result.errors}
                    columns={errorColumns}
                    keyExtractor={(e, i) => `${e.rowNumber}-${e.field}-${i}`}
                  />
                )}
              </div>
            )}
        </div>
        )}

        <DialogFooter>
          <Button variant="outline" size="sm" className="text-xs" disabled={isPending || isUploading} onClick={() => close(false)}>
            {credentials ? 'Tutup' : 'Batal'}
          </Button>
          {credentials ? null : result?.isValid ? (
            <Button size="sm" className="text-xs" disabled={isPending || isUploading} onClick={commit}>
              {isPending ? 'Mengimpor…' : `Import ${result.validRows.length} ${entity.label}`}
            </Button>
          ) : (
            <Button size="sm" className="text-xs" disabled={!file || isPending || isUploading} onClick={check}>
              {isUploading ? 'Memeriksa…' : isPending ? 'Memeriksa…' : 'Periksa Berkas'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
