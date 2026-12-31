'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { parseAsString, useQueryStates } from 'nuqs';
import { toast } from 'sonner';
import { ImageIcon, Plus, Save, X } from 'lucide-react';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { DatePicker } from '@/components/common/date-picker';
import { FileDropzone } from '@/components/common/file-dropzone';
import { RowActionsMenu } from '@/components/common/row-actions-menu';
import { SearchableSelect, type SearchableOption } from '@/components/common/searchable-select';
import { DataTablePagination } from '@/components/common/data-table-pagination';
import { TableSearch } from '@/components/common/table-search';
import { ZebraDataTable } from '@/components/common/zebra-data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  createAchievementAction,
  deleteAchievementAction,
  updateAchievementAction,
} from '@/actions/student-records.actions';
import { formatDate, jakartaToday } from '@/lib/date';
import { STORAGE_BUCKET_RULES } from '@/types/storage.types';
import { useUploadProgress } from '@/hooks/use-upload-progress';
import { ACHIEVEMENT_LEVELS, type AchievementLevel } from '@/validations/student-records.schema';

export interface AchievementRow {
  id: string;
  studentName: string;
  className: string | null;
  title: string;
  level: AchievementLevel;
  placement: string;
  date: string;
  description: string;
  photoUrl: string | null;
  canModify: boolean;
}

interface Props {
  rows: AchievementRow[];
  total: number;
  page: number;
  pageSize: number;
  search: string;
  level: AchievementLevel | null;
  canCreate: boolean;
  students: SearchableOption[];
}

const ALL = '__all__';
const PHOTO_RULE = STORAGE_BUCKET_RULES['achievement-photos'];
const LEVEL_OPTIONS = Object.entries(ACHIEVEMENT_LEVELS) as [AchievementLevel, string][];

const emptyForm = { studentId: '', title: '', level: 'sekolah' as AchievementLevel, placement: '', date: '', description: '' };

export function AchievementsClient(props: Props) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const {
    progress: uploadProgress,
    isUploading,
    upload: uploadAchievement,
    cancel: cancelUpload,
    reset: resetUpload,
  } = useUploadProgress();
  const [, setQuery] = useQueryStates({ tingkat: parseAsString, page: parseAsString }, { shallow: false });

  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<AchievementRow | null>(null);
  const [form, setForm] = React.useState(emptyForm);
  const [file, setFile] = React.useState<File | null>(null);
  const [removePhoto, setRemovePhoto] = React.useState(false);
  const [toDelete, setToDelete] = React.useState<AchievementRow | null>(null);

  const patch = (values: Partial<typeof emptyForm>) => setForm((f) => ({ ...f, ...values }));

  const openForm = (row: AchievementRow | null) => {
    setEditing(row);
    setFile(null);
    setRemovePhoto(false);
    resetUpload();
    setForm(
      row
        ? { studentId: '', title: row.title, level: row.level, placement: row.placement, date: row.date, description: row.description }
        : { ...emptyForm, date: jakartaToday() }
    );
    setOpen(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isUploading) return;
    const fields = { title: form.title, level: form.level, placement: form.placement, achieved_on: form.date, description: form.description };

    if (file) {
      const formData = new FormData();
      formData.append(
        'payload',
        JSON.stringify(
          editing
            ? { mode: 'update', values: { id: editing.id, ...fields }, removePhoto }
            : { mode: 'create', values: { student_id: form.studentId, ...fields } }
        )
      );
      formData.append('file', file);
      const res = await uploadAchievement<void>('/api/uploads/achievement', formData, {
        fileName: file.name,
        uploadingLabel: 'Mengunggah foto prestasi…',
        processingLabel: 'Menyimpan data prestasi…',
      });
      if (res.cancelled) {
        toast.info('Unggahan foto prestasi dibatalkan.');
        return;
      }
      if (res.success) {
        toast.success(res.message);
        setOpen(false);
        router.refresh();
      } else toast.error(res.error);
      return;
    }

    startTransition(async () => {
      try {
        const res = editing
          ? await updateAchievementAction({ id: editing.id, ...fields }, null, removePhoto)
          : await createAchievementAction({ student_id: form.studentId, ...fields }, null);
        if (res.success) {
          toast.success(res.message);
          setOpen(false);
          router.refresh();
        } else toast.error(res.error);
      } catch {
        toast.error('Gagal menyimpan prestasi. Periksa koneksi lalu coba lagi.');
      }
    });
  };

  const confirmDelete = () => {
    if (!toDelete) return;
    startTransition(async () => {
      try {
        const res = await deleteAchievementAction(toDelete.id);
        if (res.success) {
          toast.success(res.message);
          router.refresh();
        } else toast.error(res.error);
      } catch {
        toast.error('Gagal menghapus prestasi. Periksa koneksi lalu coba lagi.');
      }
      setToDelete(null);
    });
  };

  const hasActions = props.rows.some((r) => r.canModify);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <TableSearch defaultValue={props.search} placeholder="Cari nama murid..." />
        <Select
          value={props.level ?? ALL}
          onValueChange={(v) => setQuery({ tingkat: v === ALL ? null : v, page: null })}
        >
          <SelectTrigger className="h-9 w-full text-xs sm:w-48" aria-label="Filter tingkat">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL} className="text-xs">Semua tingkat</SelectItem>
            {LEVEL_OPTIONS.map(([value, label]) => (
              <SelectItem key={value} value={value} className="text-xs">{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {props.canCreate && (
          <Button size="sm" className="h-9 gap-1 text-xs sm:ml-auto" onClick={() => openForm(null)}>
            <Plus className="size-3.5" /> Catat Prestasi
          </Button>
        )}
      </div>

      <ZebraDataTable<AchievementRow>
        mobileCards
        data={props.rows}
        keyExtractor={(r) => r.id}
        emptyText={props.search || props.level ? 'Tidak ada prestasi yang cocok dengan filter.' : 'Belum ada prestasi yang dicatat.'}
        columns={[
          {
            header: 'Murid',
            cardSlot: 'title',
            cell: (r) => (
              <div className="min-w-0">
                <p className="font-medium break-words">{r.studentName}</p>
                {r.className && <p className="text-[11px] text-muted-foreground">{r.className}</p>}
              </div>
            ),
          },
          {
            header: 'Prestasi',
            cardSlot: 'full',
            className: 'min-w-48',
            cell: (r) => (
              <div className="space-y-0.5">
                <p className="font-medium break-words">{r.title}</p>
                {r.description && <p className="text-[11px] text-muted-foreground break-words">{r.description}</p>}
              </div>
            ),
          },
          { header: 'Tingkat', cell: (r) => <Badge variant="secondary">{ACHIEVEMENT_LEVELS[r.level]}</Badge> },
          { header: 'Peringkat', cell: (r) => r.placement || '-' },
          { header: 'Tanggal', cell: (r) => formatDate(r.date), isMono: true },
          {
            header: 'Foto',
            cell: (r) =>
              r.photoUrl ? (
                <a
                  href={r.photoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={`Buka foto ${r.title}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- signed URL berumur pendek, tidak cocok untuk next/image */}
                  <img src={r.photoUrl} alt="" loading="lazy" className="size-12 rounded-md border border-border object-cover" />
                </a>
              ) : (
                <span className="flex size-12 items-center justify-center rounded-md border border-dashed border-border text-muted-foreground">
                  <ImageIcon className="size-4" aria-hidden />
                  <span className="sr-only">Tanpa foto</span>
                </span>
              ),
          },
          ...(hasActions
            ? [{
                header: 'Aksi',
                cardSlot: 'footer' as const,
                cell: (r: AchievementRow) =>
                  r.canModify ? (
                    <RowActionsMenu
                      label={`Aksi prestasi ${r.title}`}
                      onEdit={() => openForm(r)}
                      onDelete={() => setToDelete(r)}
                    />
                  ) : null,
              }]
            : []),
        ]}
      />
      <DataTablePagination page={props.page} pageSize={props.pageSize} total={props.total} />

      <Dialog open={open} onOpenChange={(o) => !(isPending || isUploading) && setOpen(o)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? `Ubah prestasi · ${editing.studentName}` : 'Catat Prestasi'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {!editing && (
                <div className="space-y-1.5 sm:col-span-2">
                  <Label className="text-xs" htmlFor="achievement-student">Murid</Label>
                  <SearchableSelect
                    id="achievement-student"
                    options={props.students}
                    value={form.studentId}
                    onChange={(studentId) => patch({ studentId })}
                    placeholder="Pilih murid"
                  />
                </div>
              )}
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs" htmlFor="achievement-title">Nama prestasi / lomba</Label>
                <Input
                  id="achievement-title"
                  className="h-9 text-xs"
                  maxLength={150}
                  placeholder="mis. Lomba Tahfidz Juz 30"
                  value={form.title}
                  onChange={(e) => patch({ title: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs" htmlFor="achievement-level">Tingkat</Label>
                <Select value={form.level} onValueChange={(v) => patch({ level: v as AchievementLevel })}>
                  <SelectTrigger id="achievement-level" className="h-9 w-full text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {LEVEL_OPTIONS.map(([value, label]) => (
                      <SelectItem key={value} value={value} className="text-xs">{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs" htmlFor="achievement-placement">Peringkat (opsional)</Label>
                <Input
                  id="achievement-placement"
                  className="h-9 text-xs"
                  maxLength={60}
                  placeholder="mis. Juara 1"
                  value={form.placement}
                  onChange={(e) => patch({ placement: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <DatePicker label="Tanggal" id="achievement-date" value={form.date} max={jakartaToday()} onChange={(date) => patch({ date })} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs" htmlFor="achievement-description">Keterangan (opsional)</Label>
                <Textarea
                  id="achievement-description"
                  className="min-h-20 text-xs"
                  maxLength={500}
                  value={form.description}
                  onChange={(e) => patch({ description: e.target.value })}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs" htmlFor="achievement-photo">Foto piala / sertifikat (opsional)</Label>
                <FileDropzone
                  id="achievement-photo"
                  file={file}
                  onChange={(next) => {
                    resetUpload();
                    setFile(next);
                  }}
                  accept={PHOTO_RULE.allowedExtensions}
                  maxSizeBytes={PHOTO_RULE.maxSizeBytes}
                  compressionPreset="document"
                  existingPreviewUrl={editing?.photoUrl ?? null}
                  existingFileLabel={editing?.photoUrl ? 'Foto prestasi saat ini' : null}
                  markedForRemoval={removePhoto}
                  onRemoveExisting={() => setRemovePhoto(true)}
                  onUndoRemoveExisting={() => setRemovePhoto(false)}
                  disabled={isPending || isUploading}
                  uploadProgress={uploadProgress}
                  onCancelUpload={cancelUpload}
                  onReject={(message) => toast.error(message)}
                  emptyTitle="Pilih foto prestasi"
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" size="sm" className="h-9 gap-1 text-xs" disabled={isPending || isUploading} onClick={() => setOpen(false)}>
                <X className="size-3.5" /> Batal
              </Button>
              <Button type="submit" size="sm" className="h-9 gap-1 text-xs" disabled={isPending || isUploading || (!editing && !form.studentId) || !form.title.trim() || !form.date}>
                <Save className="size-3.5" /> {isUploading ? 'Mengunggah…' : isPending ? 'Menyimpan…' : editing ? 'Perbarui' : 'Simpan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="Hapus prestasi?"
        description={toDelete ? `${toDelete.title} · ${toDelete.studentName}. Foto ikut terhapus dan tindakan ini tidak dapat dibatalkan.` : undefined}
        pending={isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
