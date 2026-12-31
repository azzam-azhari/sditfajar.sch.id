'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  closeAssignmentAction,
  createAssignmentAction,
  deleteAssignmentAction,
  updateAssignmentAction,
} from '@/actions/lms.actions';
import type { TeachingAssignmentRef } from '@/lib/data/lms';
import { DatePicker } from '@/components/common/date-picker';
import { FileDropzone } from '@/components/common/file-dropzone';
import { useUploadProgress } from '@/hooks/use-upload-progress';
import { STORAGE_BUCKET_RULES } from '@/types/storage.types';
import { AssignmentDataTable } from './assignment-data-table';
import { SubmissionDrawer } from './submission-drawer';
import type {
  AssignmentItem,
  AssignmentStats,
  MemberItem,
  RosterRow,
  SubmissionItem,
} from './tugas-types';

export type { AssignmentItem, SubmissionItem, MemberItem };

/** ISO -> "YYYY-MM-DDTHH:mm" waktu Jakarta untuk input datetime-local. */
function toJakartaLocal(iso: string | null): string {
  if (!iso) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(iso));
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  return `${g('year')}-${g('month')}-${g('day')}T${g('hour')}:${g('minute')}`;
}

interface FormState {
  id: string | null;
  title: string;
  description: string;
  instructions: string;
  assignmentKey: string;
  dueLocal: string;
  status: 'draft' | 'published' | 'closed';
  allowLate: boolean;
  toleranceMinutes: string;
  maxScore: string;
  hasFile: boolean;
  removeFile: boolean;
}

const emptyForm = (key: string): FormState => ({
  id: null,
  title: '',
  description: '',
  instructions: '',
  assignmentKey: key,
  dueLocal: '',
  status: 'draft',
  allowLate: true,
  toleranceMinutes: '',
  maxScore: '100',
  hasFile: false,
  removeFile: false,
});

export function TugasClient({
  initialAssignments,
  submissions,
  members,
  teachingAssignments,
}: {
  initialAssignments: AssignmentItem[];
  submissions: SubmissionItem[];
  members: MemberItem[];
  teachingAssignments: TeachingAssignmentRef[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const {
    progress: uploadProgress,
    isUploading,
    upload: uploadAssignment,
    cancel: cancelUpload,
    reset: resetUpload,
  } = useUploadProgress();
  const [form, setForm] = React.useState<FormState>(emptyForm(teachingAssignments[0]?.id ?? ''));
  const [formOpen, setFormOpen] = React.useState(false);
  const [file, setFile] = React.useState<File | null>(null);
  const [viewingId, setViewingId] = React.useState<string | null>(null);
  const [toDelete, setToDelete] = React.useState<AssignmentItem | null>(null);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const viewing = React.useMemo(
    () => (viewingId ? initialAssignments.find((a) => a.id === viewingId) ?? null : null),
    [initialAssignments, viewingId]
  );

  const statsMap = React.useMemo(() => {
    const map = new Map<string, AssignmentStats>();
    const totalByClassroom = new Map<string, number>();
    for (const m of members) {
      totalByClassroom.set(m.classroom_id, (totalByClassroom.get(m.classroom_id) ?? 0) + 1);
    }
    for (const a of initialAssignments) {
      const subs = submissions.filter(
        (s) => s.assignment_id === a.id && s.status !== 'not_submitted'
      );
      map.set(a.id, {
        submitted: subs.length,
        graded: subs.filter((s) => s.status === 'graded').length,
        late: subs.filter((s) => s.status === 'late').length,
        total: totalByClassroom.get(a.classroom_id) ?? 0,
      });
    }
    return map;
  }, [initialAssignments, submissions, members]);

  const roster: RosterRow[] = React.useMemo(() => {
    if (!viewing) return [];
    return members
      .filter((m) => m.classroom_id === viewing.classroom_id)
      .map((m) => ({
        studentId: m.student_id,
        nis: m.students?.nis ?? '-',
        name: m.students?.profiles?.name ?? '-',
        submission:
          submissions.find(
            (s) => s.assignment_id === viewing.id && s.student_id === m.student_id
          ) ?? null,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [viewing, members, submissions]);

  const openCreate = React.useCallback(() => {
    setForm(emptyForm(teachingAssignments[0]?.id ?? ''));
    setFile(null);
    resetUpload();
    setFormOpen(true);
  }, [teachingAssignments, resetUpload]);

  const openEdit = React.useCallback(
    (a: AssignmentItem) => {
      const key =
        teachingAssignments.find(
          (t) =>
            t.classroom.id === a.classroom_id &&
            t.subject.id === a.subject_id &&
            t.semester_id === a.semester_id
        )?.id ?? '';
      setForm({
        id: a.id,
        title: a.title,
        description: a.description,
        instructions: a.instructions ?? '',
        assignmentKey: key,
        dueLocal: toJakartaLocal(a.due_at),
        status: a.status,
        allowLate: a.allow_late_submission,
        toleranceMinutes: a.late_tolerance_minutes?.toString() ?? '',
        maxScore: String(a.max_score),
        hasFile: Boolean(a.file_path),
        removeFile: false,
      });
      setFile(null);
      resetUpload();
      setFormOpen(true);
    },
    [teachingAssignments, resetUpload]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isUploading) return;
    const scope = teachingAssignments.find((t) => t.id === form.assignmentKey);
    if (!scope) return toast.error('Pilih kelas dan mapel yang Anda ampu.');
    if (!form.dueLocal) return toast.error('Batas waktu wajib diisi.');
    const payload = {
      title: form.title,
      description: form.description,
      instructions: form.instructions,
      classroom_id: scope.classroom.id,
      subject_id: scope.subject.id,
      semester_id: scope.semester_id,
      due_at: `${form.dueLocal}:00+07:00`,
      status: form.status,
      allow_late_submission: form.allowLate,
      late_tolerance_minutes:
        form.allowLate && form.toleranceMinutes !== '' ? Number(form.toleranceMinutes) : null,
      max_score: Number(form.maxScore),
    };

    if (file) {
      const formData = new FormData();
      formData.append(
        'payload',
        JSON.stringify(
          form.id
            ? { mode: 'update', values: { ...payload, id: form.id, remove_file: form.removeFile } }
            : { mode: 'create', values: payload }
        )
      );
      formData.append('file', file);
      const res = await uploadAssignment<{ id: string } | void>('/api/uploads/lms-assignment', formData, {
        fileName: file.name,
        uploadingLabel: 'Mengunggah lampiran tugas…',
        processingLabel: 'Menyimpan tugas…',
      });
      if (res.cancelled) {
        toast.info('Unggahan lampiran tugas dibatalkan.');
        return;
      }
      if (res.success) {
        toast.success(res.message);
        setFormOpen(false);
        router.refresh();
      } else toast.error(res.error);
      return;
    }

    startTransition(async () => {
      const res = form.id
        ? await updateAssignmentAction({ ...payload, id: form.id, remove_file: form.removeFile }, null)
        : await createAssignmentAction(payload, null);
      if (res.success) {
        toast.success(res.message);
        setFormOpen(false);
        router.refresh();
      } else toast.error(res.error);
    });
  };

  const runAction = React.useCallback(
    (fn: () => Promise<{ success: boolean; message?: string; error?: string }>, after?: () => void) => {
      startTransition(async () => {
        const res = await fn();
        if (res.success) {
          toast.success(res.message);
          after?.();
          router.refresh();
        } else toast.error(res.error);
      });
    },
    [router]
  );

  const handleCloseAssignment = React.useCallback(
    (a: AssignmentItem) => runAction(() => closeAssignmentAction(a.id)),
    [runAction]
  );

  const handleViewSubmissions = React.useCallback(
    (a: AssignmentItem) => setViewingId(a.id),
    []
  );

  const handleRefresh = React.useCallback(() => {
    router.refresh();
  }, [router]);

  if (teachingAssignments.length === 0 && initialAssignments.length === 0) {
    return (
      <div className="rounded-xl border border-border/80 bg-card p-6 text-sm text-muted-foreground">
        Anda belum memiliki penugasan mengajar pada semester aktif. Hubungi admin untuk menambahkan penugasan.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <AssignmentDataTable
        assignments={initialAssignments}
        statsMap={statsMap}
        canCreate={teachingAssignments.length > 0}
        onCreate={openCreate}
        onEdit={openEdit}
        onClose={handleCloseAssignment}
        onDelete={setToDelete}
        onViewSubmissions={handleViewSubmissions}
      />

      {/* Form tugas */}
      <Dialog open={formOpen} onOpenChange={(next) => !(isPending || isUploading) && setFormOpen(next)}>
        <DialogContent className="max-h-[90vh] w-[95vw] overflow-y-auto rounded-2xl sm:max-w-xl">
          <form onSubmit={handleSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-sm">{form.id ? 'Ubah Tugas' : 'Tugas Baru'}</DialogTitle>
              <DialogDescription className="text-xs">
                Waktu dalam WIB. Status keterlambatan murid ditentukan otomatis oleh jam server.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-1.5">
              <Label htmlFor="t-title" className="text-xs">Judul</Label>
              <Input
                id="t-title"
                value={form.title}
                onChange={(e) => update('title', e.target.value)}
                required
                minLength={3}
                maxLength={160}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs">Kelas · Mapel</Label>
                <Select value={form.assignmentKey} onValueChange={(v) => update('assignmentKey', v)}>
                  <SelectTrigger className="h-9 w-full text-xs" aria-label="Kelas dan mapel">
                    <SelectValue placeholder="Pilih" />
                  </SelectTrigger>
                  <SelectContent>
                    {teachingAssignments.map((t) => (
                      <SelectItem key={t.id} value={t.id} className="text-xs">
                        {t.classroom.name} · {t.subject.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Status</Label>
                <Select value={form.status} onValueChange={(v) => update('status', v as FormState['status'])}>
                  <SelectTrigger className="h-9 w-full text-xs" aria-label="Status tugas">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft" className="text-xs">Draf</SelectItem>
                    <SelectItem value="published" className="text-xs">Dibuka untuk murid</SelectItem>
                    <SelectItem value="closed" className="text-xs">Ditutup</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="t-desc" className="text-xs">Deskripsi</Label>
              <Textarea
                id="t-desc"
                rows={2}
                value={form.description}
                onChange={(e) => update('description', e.target.value)}
                required
                minLength={3}
                maxLength={5000}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="t-instr" className="text-xs">Instruksi pengerjaan</Label>
              <Textarea
                id="t-instr"
                rows={4}
                value={form.instructions}
                onChange={(e) => update('instructions', e.target.value)}
                maxLength={20000}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="t-due" className="text-xs">Batas waktu (WIB)</Label>
                <div className="flex gap-2">
                  <div className="min-w-0 flex-1">
                    <DatePicker
                      id="t-due"
                      value={form.dueLocal.slice(0, 10)}
                      onChange={(d) =>
                        update('dueLocal', d ? `${d}T${form.dueLocal.slice(11, 16) || '23:59'}` : '')
                      }
                      required
                    />
                  </div>
                  <Input
                    type="time"
                    aria-label="Jam batas waktu"
                    className="h-9 w-28"
                    value={form.dueLocal.slice(11, 16)}
                    onChange={(e) => update('dueLocal', `${form.dueLocal.slice(0, 10)}T${e.target.value}`)}
                    disabled={!form.dueLocal}
                    required
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="t-max" className="text-xs">Skor maksimal</Label>
                <Input
                  id="t-max"
                  type="number"
                  min={1}
                  max={100}
                  value={form.maxScore}
                  onChange={(e) => update('maxScore', e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="space-y-3 rounded-lg border border-border/80 p-3">
              <label className="flex cursor-pointer select-none items-center gap-2 text-xs">
                <Checkbox checked={form.allowLate} onCheckedChange={(v) => update('allowLate', v === true)} />
                Terima pengumpulan setelah batas waktu (ditandai terlambat)
              </label>
              {form.allowLate && (
                <div className="space-y-1.5">
                  <Label htmlFor="t-tol" className="text-xs">
                    Toleransi keterlambatan (menit, kosongkan = tanpa batas)
                  </Label>
                  <Input
                    id="t-tol"
                    type="number"
                    min={0}
                    max={43200}
                    value={form.toleranceMinutes}
                    onChange={(e) => update('toleranceMinutes', e.target.value)}
                  />
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="t-file" className="text-xs">Lampiran (opsional)</Label>
              <FileDropzone
                id="t-file"
                file={file}
                onChange={(next) => {
                  resetUpload();
                  setFile(next);
                  if (next) update('removeFile', false);
                }}
                accept={STORAGE_BUCKET_RULES['lms-files'].allowedExtensions}
                maxSizeBytes={STORAGE_BUCKET_RULES['lms-files'].maxSizeBytes}
                compressionPreset="document"
                existingFileLabel={form.id && form.hasFile ? 'Lampiran tugas tersimpan' : null}
                markedForRemoval={form.removeFile}
                onRemoveExisting={() => update('removeFile', true)}
                onUndoRemoveExisting={() => update('removeFile', false)}
                disabled={isPending || isUploading}
                uploadProgress={uploadProgress}
                onCancelUpload={cancelUpload}
                onReject={(message) => toast.error(message)}
                emptyTitle="Pilih lampiran tugas"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" size="sm" disabled={isPending || isUploading} onClick={() => setFormOpen(false)}>
                Batal
              </Button>
              <Button type="submit" size="sm" disabled={isPending || isUploading}>
                {isUploading ? 'Mengunggah…' : isPending ? 'Menyimpan…' : 'Simpan Tugas'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Responsive detail drawer pengumpulan & penilaian */}
      <SubmissionDrawer
        assignment={viewing}
        roster={roster}
        open={Boolean(viewing)}
        onOpenChange={(open) => {
          if (!open) setViewingId(null);
        }}
        onGraded={handleRefresh}
      />

      {/* Konfirmasi hapus */}
      <Dialog open={!!toDelete} onOpenChange={(v) => !v && setToDelete(null)}>
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm">Hapus tugas?</DialogTitle>
            <DialogDescription className="text-xs">
              &ldquo;{toDelete?.title}&rdquo; akan dihapus permanen. Tugas yang sudah memiliki pengumpulan tidak dapat dihapus; tutup tugas sebagai gantinya.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setToDelete(null)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={isPending}
              onClick={() =>
                toDelete &&
                runAction(() => deleteAssignmentAction(toDelete.id), () => {
                  if (viewingId === toDelete.id) setViewingId(null);
                  setToDelete(null);
                })
              }
            >
              Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
