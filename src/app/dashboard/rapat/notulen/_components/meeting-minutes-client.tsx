'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  ClipboardCheck,
  ExternalLink,
  FileText,
  Pencil,
  Plus,
  Printer,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  createMeetingMinuteAction,
  deleteMeetingMinuteAction,
  updateMeetingMinuteAction,
  updateMyMeetingMinuteContentAction,
  type MeetingAttendanceRow,
  type MeetingFollowUpRow,
  type MeetingMinuteRow,
} from '@/actions/meeting.actions';
import type { SchoolPrintIdentity } from '@/app/dashboard/admin/sarana-prasarana/_components/facility-print-report';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { SearchInput } from '@/components/common/search-input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { formatDate } from '@/lib/date';
import type { MeetingSummaryOption, MeetingTeacherOption } from '@/lib/data/meeting';
import { MeetingMinutePrint } from './meeting-minute-print';

const MANUAL_OPTION = '__manual__';

export function MeetingMinutesClient({
  initialItems,
  meetings,
  attendances,
  followUps,
  teachers,
  school,
  canManage,
  currentTeacherId,
  initialMeetingFilter,
}: {
  initialItems: MeetingMinuteRow[];
  meetings: MeetingSummaryOption[];
  attendances: MeetingAttendanceRow[];
  followUps: MeetingFollowUpRow[];
  teachers: MeetingTeacherOption[];
  school: SchoolPrintIdentity | null;
  canManage: boolean;
  currentTeacherId: string | null;
  initialMeetingFilter: string;
}) {
  const router = useRouter();
  const [items, setItems] = React.useState<MeetingMinuteRow[]>(initialItems);
  const [meetingFilter, setMeetingFilter] = React.useState(initialMeetingFilter);
  const [search, setSearch] = React.useState('');
  const [isPending, startTransition] = React.useTransition();

  const [isFormOpen, setIsFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<MeetingMinuteRow | null>(null);
  const [isLimitedEdit, setIsLimitedEdit] = React.useState(false);
  const [toDelete, setToDelete] = React.useState<MeetingMinuteRow | null>(null);

  const [meetingId, setMeetingId] = React.useState('');
  const [noteTakerMode, setNoteTakerMode] = React.useState(MANUAL_OPTION);
  const [manualNoteTaker, setManualNoteTaker] = React.useState('');
  const [discussion, setDiscussion] = React.useState('');
  const [decisions, setDecisions] = React.useState('');
  const [attachmentUrl, setAttachmentUrl] = React.useState('');
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>({});

  const meetingsById = React.useMemo(
    () => new Map(meetings.map((m) => [m.id, m])),
    [meetings]
  );

  const usedMeetingIds = React.useMemo(
    () => new Set(items.map((i) => i.meeting_id)),
    [items]
  );

  const availableMeetings = React.useMemo(
    () =>
      editing
        ? meetings.filter(
            (m) => m.id === editing.meeting_id || !usedMeetingIds.has(m.id)
          )
        : meetings.filter((m) => !usedMeetingIds.has(m.id)),
    [meetings, editing, usedMeetingIds]
  );

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (meetingFilter !== 'all' && item.meeting_id !== meetingFilter) return false;
      if (!q) return true;
      const m = meetingsById.get(item.meeting_id);
      return (
        (m?.title.toLowerCase().includes(q) ?? false) ||
        item.note_taker_name.toLowerCase().includes(q) ||
        item.discussion.toLowerCase().includes(q) ||
        item.decisions.toLowerCase().includes(q)
      );
    });
  }, [items, meetingFilter, search, meetingsById]);

  const openCreate = () => {
    setEditing(null);
    setIsLimitedEdit(false);
    const defaultMeeting =
      meetingFilter !== 'all' && !usedMeetingIds.has(meetingFilter)
        ? meetingFilter
        : (availableMeetings[0]?.id ?? '');
    setMeetingId(defaultMeeting);
    setNoteTakerMode(MANUAL_OPTION);
    setManualNoteTaker('');
    setDiscussion('');
    setDecisions('');
    setAttachmentUrl('');
    setFieldErrors({});
    setIsFormOpen(true);
  };

  const openEdit = (item: MeetingMinuteRow, limited: boolean) => {
    setEditing(item);
    setIsLimitedEdit(limited);
    setMeetingId(item.meeting_id);
    const hasTeacher =
      Boolean(item.note_taker_teacher_id) &&
      teachers.some((t) => t.id === item.note_taker_teacher_id);
    setNoteTakerMode(hasTeacher ? (item.note_taker_teacher_id as string) : MANUAL_OPTION);
    setManualNoteTaker(hasTeacher ? '' : item.note_taker_name);
    setDiscussion(item.discussion);
    setDecisions(item.decisions);
    setAttachmentUrl(item.attachment_url ?? '');
    setFieldErrors({});
    setIsFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});

    startTransition(async () => {
      if (editing && isLimitedEdit) {
        const res = await updateMyMeetingMinuteContentAction(editing.id, {
          discussion,
          decisions,
          attachment_url: attachmentUrl || null,
        });
        if (!res.success) {
          if (res.fieldErrors) setFieldErrors(res.fieldErrors);
          toast.error(res.error);
          return;
        }
        setItems((prev) => prev.map((it) => (it.id === editing.id ? res.data : it)));
        toast.success('Isi notulen diperbarui.');
        setIsFormOpen(false);
        return;
      }

      const isLinked = noteTakerMode !== MANUAL_OPTION;
      const teacher = isLinked ? teachers.find((t) => t.id === noteTakerMode) : undefined;
      const payload = {
        meeting_id: meetingId,
        note_taker_teacher_id: isLinked ? noteTakerMode : null,
        note_taker_name: isLinked ? (teacher?.name ?? '') : manualNoteTaker,
        discussion,
        decisions,
        attachment_url: attachmentUrl || null,
      };

      const res = editing
        ? await updateMeetingMinuteAction(editing.id, payload)
        : await createMeetingMinuteAction(payload);

      if (!res.success) {
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        toast.error(res.error);
        return;
      }

      setItems((prev) =>
        editing
          ? prev.map((it) => (it.id === editing.id ? res.data : it))
          : [res.data, ...prev]
      );
      toast.success(editing ? 'Notulen rapat diperbarui.' : 'Notulen rapat ditambahkan.');
      setIsFormOpen(false);
    });
  };

  const handleDelete = () => {
    if (!toDelete) return;
    const target = toDelete;
    startTransition(async () => {
      const res = await deleteMeetingMinuteAction(target.id);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setItems((prev) => prev.filter((it) => it.id !== target.id));
      toast.success('Notulen rapat dihapus.');
      setToDelete(null);
    });
  };

  const handleMeetingFilterChange = (val: string) => {
    setMeetingFilter(val);
    router.replace(
      val === 'all' ? '/dashboard/rapat/notulen' : `/dashboard/rapat/notulen?rapat=${val}`
    );
  };

  return (
    <>
      <div className="space-y-5 print:hidden">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Notulen Rapat</h1>
            <p className="text-sm text-muted-foreground">
              Dokumentasi pembahasan, keputusan, dan tautan lampiran rapat resmi.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5"
              disabled={filtered.length === 0}
              onClick={() => window.print()}
            >
              <Printer className="size-4" />
              Cetak PDF
            </Button>
            {canManage && (
              <Button
                type="button"
                size="sm"
                className="gap-1.5"
                disabled={availableMeetings.length === 0}
                onClick={openCreate}
              >
                <Plus className="size-4" />
                Tambah Notulen
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="w-full sm:w-64">
            <SearchInput
              value={search}
              onValueChange={setSearch}
              placeholder="Cari rapat, notulis, atau isi..."
            />
          </div>
          <Select value={meetingFilter} onValueChange={handleMeetingFilterChange}>
            <SelectTrigger className="w-full sm:w-72 h-9 text-xs">
              <SelectValue placeholder="Filter rapat" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Rapat</SelectItem>
              {meetings.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.title} ({formatDate(m.meeting_date)})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed bg-card p-10 text-center space-y-2">
            <FileText className="mx-auto size-8 text-muted-foreground/60" />
            <p className="text-sm font-medium text-foreground">Belum ada notulen rapat</p>
            <p className="text-xs text-muted-foreground">
              {canManage
                ? 'Klik "Tambah Notulen" untuk mencatat hasil pembahasan rapat.'
                : 'Notulen akan muncul setelah pengelola rapat menambahkannya.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {filtered.map((item) => {
              const meeting = meetingsById.get(item.meeting_id);
              const isAssignedNoteTaker =
                currentTeacherId !== null && item.note_taker_teacher_id === currentTeacherId;
              const canEdit = canManage || isAssignedNoteTaker;

              return (
                <article
                  key={item.id}
                  className="rounded-xl border bg-card p-4 sm:p-5 space-y-4 shadow-xs"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-semibold text-base text-foreground">
                          {meeting?.title ?? 'Rapat Sekolah'}
                        </h2>
                        {isAssignedNoteTaker && (
                          <Badge variant="secondary" className="text-[10px]">
                            Anda Notulis
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {meeting ? formatDate(meeting.meeting_date) : '-'} · Notulis:{' '}
                        <span className="font-medium text-foreground">
                          {item.note_taker_name}
                        </span>
                        {meeting?.leader_name ? ` · Pimpinan: ${meeting.leader_name}` : ''}
                      </p>
                    </div>
                    <ButtonGroup className="flex-wrap" aria-label="Aksi notulen rapat">
                      <ButtonGroup>
                        <Button
                          asChild
                          variant="outline"
                          size="sm"
                          className="h-7 gap-1 px-2 text-[11px] font-medium text-muted-foreground hover:text-foreground"
                        >
                          <Link href={`/dashboard/rapat/presensi?rapat=${item.meeting_id}`}>
                            <UserCheck className="size-3" />
                            Presensi
                          </Link>
                        </Button>
                        <Button
                          asChild
                          variant="outline"
                          size="sm"
                          className="h-7 gap-1 px-2 text-[11px] font-medium text-muted-foreground hover:text-foreground"
                        >
                          <Link href={`/dashboard/rapat/follow-up?rapat=${item.meeting_id}`}>
                            <ClipboardCheck className="size-3" />
                            Follow Up
                          </Link>
                        </Button>
                      </ButtonGroup>
                      {(canEdit || canManage) && (
                        <ButtonGroup>
                          {canEdit && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 gap-1 text-[11px]"
                              onClick={() => openEdit(item, !canManage && isAssignedNoteTaker)}
                            >
                              <Pencil className="size-3" />
                              {canManage ? 'Ubah' : 'Edit Isi'}
                            </Button>
                          )}
                          {canManage && (
                            <Button
                              type="button"
                              variant="outline"
                              size="icon-sm"
                              className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                              onClick={() => setToDelete(item)}
                              aria-label="Hapus notulen"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          )}
                        </ButtonGroup>
                      )}
                    </ButtonGroup>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="space-y-1.5">
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Pembahasan
                      </h3>
                      <p className="whitespace-pre-wrap rounded-lg border bg-muted/20 p-3 text-xs leading-relaxed text-foreground">
                        {item.discussion}
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Keputusan
                      </h3>
                      <p className="whitespace-pre-wrap rounded-lg border bg-muted/20 p-3 text-xs leading-relaxed text-foreground">
                        {item.decisions}
                      </p>
                    </div>
                  </div>

                  {item.attachment_url && (
                    <div className="pt-1">
                      <a
                        href={item.attachment_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                      >
                        <ExternalLink className="size-3.5" />
                        Buka Lampiran Notulen
                      </a>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Tambah / Edit Notulen */}
      <Dialog open={isFormOpen} onOpenChange={(open) => !isPending && setIsFormOpen(open)}>
        <DialogContent className="sm:max-w-2xl p-0 gap-0 overflow-hidden">
          <DialogHeader className="border-b border-border/80 px-6 py-4">
            <DialogTitle>
              {editing
                ? isLimitedEdit
                  ? 'Perbarui Isi Notulen'
                  : 'Edit Notulen'
                : 'Tambah Notulen'}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Catat ringkasan pembahasan, keputusan resmi, dan tautan lampiran rapat.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="flex flex-col">
            <div className="max-h-[70vh] overflow-y-auto px-6 py-5 space-y-5">
              {!isLimitedEdit && (
                <div className="rounded-xl border border-border/70 bg-muted/20 p-4 space-y-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Rapat & Notulis
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="mn-meeting">Rapat *</Label>
                      <Select value={meetingId} onValueChange={setMeetingId}>
                        <SelectTrigger id="mn-meeting" className="w-full">
                          <SelectValue placeholder="Pilih rapat" />
                        </SelectTrigger>
                        <SelectContent>
                          {availableMeetings.map((m) => (
                            <SelectItem key={m.id} value={m.id}>
                              {m.title} ({formatDate(m.meeting_date)})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="mn-notetaker">Notulis *</Label>
                      <Select value={noteTakerMode} onValueChange={setNoteTakerMode}>
                        <SelectTrigger id="mn-notetaker" className="w-full">
                          <SelectValue placeholder="Pilih guru atau input manual" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={MANUAL_OPTION}>Input Manual / Eksternal</SelectItem>
                          {teachers.map((t) => (
                            <SelectItem key={t.id} value={t.id}>
                              {t.name} ({t.positionLabel})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {noteTakerMode === MANUAL_OPTION && (
                        <Input
                          value={manualNoteTaker}
                          onChange={(e) => setManualNoteTaker(e.target.value)}
                          placeholder="Nama notulis..."
                          className="mt-2 w-full"
                          required
                        />
                      )}
                      {fieldErrors.note_taker_name?.[0] && (
                        <p className="text-xs text-destructive">{fieldErrors.note_taker_name[0]}</p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Isi Notulen
                </p>
                <div className="space-y-1.5">
                  <Label htmlFor="mn-discussion">Pembahasan *</Label>
                  <Textarea
                    id="mn-discussion"
                    value={discussion}
                    onChange={(e) => setDiscussion(e.target.value)}
                    rows={4}
                    placeholder="Ringkasan jalannya pembahasan rapat..."
                    className="w-full"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="mn-decisions">Keputusan *</Label>
                  <Textarea
                    id="mn-decisions"
                    value={decisions}
                    onChange={(e) => setDecisions(e.target.value)}
                    rows={4}
                    placeholder="Keputusan akhir dan kesepakatan rapat..."
                    className="w-full"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Lampiran
                </p>
                <div className="space-y-1.5">
                  <Label htmlFor="mn-url">URL Lampiran</Label>
                  <Input
                    id="mn-url"
                    type="url"
                    value={attachmentUrl}
                    onChange={(e) => setAttachmentUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Opsional — masukkan tautan dokumen (mis. Google Drive) berawalan https://.
                  </p>
                  {fieldErrors.attachment_url?.[0] && (
                    <p className="text-xs text-destructive">{fieldErrors.attachment_url[0]}</p>
                  )}
                </div>
              </div>
            </div>

            <DialogFooter className="border-t border-border/80 bg-muted/20 px-6 py-3.5">
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => setIsFormOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isPending || (!isLimitedEdit && !meetingId)}>
                {isPending ? 'Menyimpan...' : 'Simpan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title="Hapus Notulen Rapat?"
        description="Notulen yang dihapus tidak dapat dikembalikan."
        pending={isPending}
        onConfirm={handleDelete}
      />

      <MeetingMinutePrint
        items={filtered}
        meetingsById={meetingsById}
        attendances={attendances}
        followUps={followUps}
        school={school}
      />
    </>
  );
}
