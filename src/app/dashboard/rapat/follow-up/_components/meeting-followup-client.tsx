'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Pencil,
  Plus,
  Printer,
} from 'lucide-react';
import {
  createMeetingFollowUpAction,
  deleteMeetingFollowUpAction,
  updateMeetingFollowUpAction,
  updateMyFollowUpProgressAction,
  type MeetingFollowUpRow,
} from '@/actions/meeting.actions';
import type { SchoolPrintIdentity } from '@/app/dashboard/admin/sarana-prasarana/_components/facility-print-report';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { DataTablePagination } from '@/components/common/data-table-pagination';
import { RowActionsMenu } from '@/components/common/row-actions-menu';
import { SearchInput } from '@/components/common/search-input';
import { StatCard } from '@/components/common/stat-card';
import { ZebraDataTable, type ZebraColumn } from '@/components/common/zebra-data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import { useTablePagination } from '@/hooks/use-table-pagination';
import { formatDate } from '@/lib/date';
import type { MeetingSummaryOption, MeetingTeacherOption } from '@/lib/data/meeting';
import { cn } from '@/lib/utils';
import {
  MEETING_FOLLOW_UP_LABELS,
  MEETING_FOLLOW_UP_STATUSES,
  MEETING_PROGRESS_STATUSES,
  type MeetingFollowUpStatus,
  type MeetingProgressStatus,
} from '@/validations/meeting.schema';
import { MeetingSubnav } from '../../_components/meeting-subnav';
import { MeetingFollowUpPrint } from './meeting-followup-print';

const STATUS_BADGE: Record<MeetingFollowUpStatus, string> = {
  pending:
    'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-300',
  in_progress:
    'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300',
  completed:
    'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300',
  cancelled:
    'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300',
};

const MANUAL_OPTION = '__manual__';

export function MeetingFollowUpClient({
  initialItems,
  meetings,
  teachers,
  school,
  canManage,
  currentTeacherId,
  todayIso,
  initialMeetingFilter,
}: {
  initialItems: MeetingFollowUpRow[];
  meetings: MeetingSummaryOption[];
  teachers: MeetingTeacherOption[];
  school: SchoolPrintIdentity | null;
  canManage: boolean;
  currentTeacherId: string | null;
  todayIso: string;
  initialMeetingFilter: string;
}) {
  const router = useRouter();
  const [items, setItems] = React.useState<MeetingFollowUpRow[]>(initialItems);
  const [meetingFilter, setMeetingFilter] = React.useState(initialMeetingFilter);
  const [statusFilter, setStatusFilter] = React.useState<'all' | MeetingFollowUpStatus>('all');
  const [onlyMine, setOnlyMine] = React.useState(false);
  const [search, setSearch] = React.useState('');
  const [isPending, startTransition] = React.useTransition();

  // Manager full form modal
  const [isFormOpen, setIsFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<MeetingFollowUpRow | null>(null);
  const [meetingId, setMeetingId] = React.useState('');
  const [task, setTask] = React.useState('');
  const [assigneeMode, setAssigneeMode] = React.useState(MANUAL_OPTION);
  const [manualAssignee, setManualAssignee] = React.useState('');
  const [dueDate, setDueDate] = React.useState('');
  const [status, setStatus] = React.useState<MeetingFollowUpStatus>('pending');
  const [completedDate, setCompletedDate] = React.useState('');
  const [notes, setNotes] = React.useState('');

  // Assignee limited progress modal
  const [progressTarget, setProgressTarget] = React.useState<MeetingFollowUpRow | null>(null);
  const [progStatus, setProgStatus] = React.useState<MeetingProgressStatus>('in_progress');
  const [progCompletedDate, setProgCompletedDate] = React.useState('');
  const [progNotes, setProgNotes] = React.useState('');

  const [toDelete, setToDelete] = React.useState<MeetingFollowUpRow | null>(null);

  const meetingsById = React.useMemo(
    () => new Map(meetings.map((m) => [m.id, m])),
    [meetings]
  );

  const isOverdue = React.useCallback(
    (item: MeetingFollowUpRow) =>
      Boolean(
        item.due_date &&
          item.due_date < todayIso &&
          item.status !== 'completed' &&
          item.status !== 'cancelled'
      ),
    [todayIso]
  );

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (meetingFilter !== 'all' && item.meeting_id !== meetingFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (onlyMine && (!currentTeacherId || item.assignee_teacher_id !== currentTeacherId))
        return false;
      if (!q) return true;
      return (
        item.task.toLowerCase().includes(q) ||
        item.assignee_name.toLowerCase().includes(q) ||
        (meetingsById.get(item.meeting_id)?.title.toLowerCase().includes(q) ?? false)
      );
    });
  }, [items, meetingFilter, statusFilter, onlyMine, currentTeacherId, search, meetingsById]);

  const stats = React.useMemo(() => {
    const scoped =
      meetingFilter === 'all'
        ? items
        : items.filter((i) => i.meeting_id === meetingFilter);
    return {
      total: scoped.length,
      open: scoped.filter((i) => i.status === 'pending' || i.status === 'in_progress').length,
      completed: scoped.filter((i) => i.status === 'completed').length,
      overdue: scoped.filter(isOverdue).length,
    };
  }, [items, meetingFilter, isOverdue]);

  const pagination = useTablePagination(filtered);

  const handleMeetingFilterChange = (val: string) => {
    setMeetingFilter(val);
    router.replace(
      val === 'all'
        ? '/dashboard/rapat/follow-up'
        : `/dashboard/rapat/follow-up?rapat=${val}`
    );
  };

  const openCreate = () => {
    setEditing(null);
    setMeetingId(meetingFilter !== 'all' ? meetingFilter : (meetings[0]?.id ?? ''));
    setTask('');
    setAssigneeMode(MANUAL_OPTION);
    setManualAssignee('');
    setDueDate('');
    setStatus('pending');
    setCompletedDate('');
    setNotes('');
    setIsFormOpen(true);
  };

  const openEdit = (item: MeetingFollowUpRow) => {
    setEditing(item);
    setMeetingId(item.meeting_id);
    setTask(item.task);
    const hasTeacher =
      Boolean(item.assignee_teacher_id) &&
      teachers.some((t) => t.id === item.assignee_teacher_id);
    setAssigneeMode(hasTeacher ? (item.assignee_teacher_id as string) : MANUAL_OPTION);
    setManualAssignee(hasTeacher ? '' : item.assignee_name);
    setDueDate(item.due_date ?? '');
    setStatus(item.status);
    setCompletedDate(item.completed_date ?? '');
    setNotes(item.notes ?? '');
    setIsFormOpen(true);
  };

  const openProgress = (item: MeetingFollowUpRow) => {
    setProgressTarget(item);
    setProgStatus(
      item.status === 'cancelled' ? 'in_progress' : (item.status as MeetingProgressStatus)
    );
    setProgCompletedDate(item.completed_date ?? '');
    setProgNotes(item.notes ?? '');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const isLinked = assigneeMode !== MANUAL_OPTION;
    const teacher = isLinked ? teachers.find((t) => t.id === assigneeMode) : undefined;
    const payload = {
      meeting_id: meetingId,
      task,
      assignee_teacher_id: isLinked ? assigneeMode : null,
      assignee_name: isLinked ? (teacher?.name ?? '') : manualAssignee,
      due_date: dueDate || null,
      status,
      completed_date:
        completedDate || (status === 'completed' ? todayIso : null),
      notes: notes || null,
    };

    startTransition(async () => {
      const res = editing
        ? await updateMeetingFollowUpAction(editing.id, payload)
        : await createMeetingFollowUpAction(payload);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setItems((prev) =>
        editing
          ? prev.map((it) => (it.id === editing.id ? res.data : it))
          : [res.data, ...prev]
      );
      toast.success(editing ? 'Follow up diperbarui.' : 'Follow up ditambahkan.');
      setIsFormOpen(false);
    });
  };

  const handleProgressSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!progressTarget) return;
    const target = progressTarget;

    startTransition(async () => {
      const res = await updateMyFollowUpProgressAction(target.id, {
        status: progStatus,
        completed_date:
          progCompletedDate || (progStatus === 'completed' ? todayIso : null),
        notes: progNotes || null,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setItems((prev) => prev.map((it) => (it.id === target.id ? res.data : it)));
      toast.success('Progres tugas diperbarui.');
      setProgressTarget(null);
    });
  };

  const handleDelete = () => {
    if (!toDelete) return;
    const target = toDelete;
    startTransition(async () => {
      const res = await deleteMeetingFollowUpAction(target.id);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setItems((prev) => prev.filter((it) => it.id !== target.id));
      toast.success('Follow up rapat dihapus.');
      setToDelete(null);
    });
  };

  const columns = React.useMemo<ZebraColumn<MeetingFollowUpRow>[]>(() => {
    return [
      {
        header: 'Tugas',
        cardSlot: 'title',
        cell: (item) => (
          <div className="space-y-1 max-w-md">
            <div className="font-medium text-foreground whitespace-pre-wrap">{item.task}</div>
            {meetingFilter === 'all' && (
              <div className="text-[11px] text-muted-foreground">
                {meetingsById.get(item.meeting_id)?.title ?? '-'}
              </div>
            )}
            {item.notes && (
              <p className="text-[11px] text-muted-foreground border-l-2 border-border pl-2">
                {item.notes}
              </p>
            )}
          </div>
        ),
      },
      {
        header: 'Penanggung Jawab',
        cell: (item) => {
          const mine =
            currentTeacherId !== null && item.assignee_teacher_id === currentTeacherId;
          return (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-foreground">{item.assignee_name}</span>
              {mine && (
                <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                  Saya
                </Badge>
              )}
            </div>
          );
        },
      },
      {
        header: 'Deadline',
        cell: (item) => (
          <div className="flex flex-wrap items-center gap-1.5 whitespace-nowrap">
            <span className="text-xs text-foreground">
              {item.due_date ? formatDate(item.due_date) : '-'}
            </span>
            {isOverdue(item) && (
              <Badge
                variant="outline"
                className="h-4 px-1.5 text-[10px] border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
              >
                Terlambat
              </Badge>
            )}
          </div>
        ),
      },
      {
        header: 'Status',
        cell: (item) => (
          <div className="space-y-0.5">
            <Badge
              variant="outline"
              className={cn('text-[10px] font-medium', STATUS_BADGE[item.status])}
            >
              {MEETING_FOLLOW_UP_LABELS[item.status]}
            </Badge>
            {item.completed_date && (
              <div className="text-[10px] text-muted-foreground">
                Selesai: {formatDate(item.completed_date)}
              </div>
            )}
          </div>
        ),
      },
      {
        header: 'Aksi',
        align: 'right',
        cardSlot: 'action',
        cell: (item) => {
          const mine =
            currentTeacherId !== null && item.assignee_teacher_id === currentTeacherId;
          if (canManage) {
            return (
              <RowActionsMenu
                label={`Aksi untuk ${item.assignee_name}`}
                onEdit={() => openEdit(item)}
                onDelete={() => setToDelete(item)}
              />
            );
          }
          if (mine) {
            return (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 gap-1 text-[11px]"
                onClick={() => openProgress(item)}
              >
                <Pencil className="size-3" />
                Progres
              </Button>
            );
          }
          return <span className="text-xs text-muted-foreground">-</span>;
        },
      },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canManage, currentTeacherId, meetingFilter, meetingsById, isOverdue]);

  const selectedMeetingObj =
    meetingFilter !== 'all' ? (meetingsById.get(meetingFilter) ?? null) : null;

  return (
    <>
      <div className="space-y-5 print:hidden">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Follow Up Rapat
            </h1>
            <p className="text-sm text-muted-foreground">
              Kelola dan pantau tindak lanjut hasil rapat sekolah.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5"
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
                disabled={meetings.length === 0}
                onClick={openCreate}
              >
                <Plus className="size-4" />
                Tambah Follow Up
              </Button>
            )}
          </div>
        </div>

        <MeetingSubnav meetingId={meetingFilter !== 'all' ? meetingFilter : null} />

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            title="Total Tugas"
            value={stats.total}
            icon={<ClipboardCheck className="size-4" />}
          />
          <StatCard
            title="Belum / Berjalan"
            value={stats.open}
            icon={<Clock className="size-4 text-blue-600 dark:text-blue-400" />}
          />
          <StatCard
            title="Selesai"
            value={stats.completed}
            icon={<CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />}
          />
          <StatCard
            title="Melewati Deadline"
            value={stats.overdue}
            icon={
              <AlertTriangle
                className={cn(
                  'size-4',
                  stats.overdue > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                )}
              />
            }
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
          <Select
            value={statusFilter}
            onValueChange={(v) => setStatusFilter(v as 'all' | MeetingFollowUpStatus)}
          >
            <SelectTrigger className="w-44 h-9 text-xs">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Status</SelectItem>
              {MEETING_FOLLOW_UP_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {MEETING_FOLLOW_UP_LABELS[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="w-full sm:w-60">
            <SearchInput
              value={search}
              onValueChange={setSearch}
              placeholder="Cari tugas atau PJ..."
            />
          </div>
          {currentTeacherId && (
            <Button
              type="button"
              variant={onlyMine ? 'default' : 'outline'}
              size="sm"
              className="h-9 text-xs"
              onClick={() => setOnlyMine((v) => !v)}
            >
              Tugas Saya
            </Button>
          )}
        </div>

        <div className="space-y-3">
          <ZebraDataTable
            data={pagination.paginatedItems}
            columns={columns}
            keyExtractor={(item) => item.id}
            emptyText="Belum ada tindak lanjut rapat."
            mobileCards
          />
          <DataTablePagination {...pagination.paginationProps} />
        </div>
      </div>

      {/* Modal Tambah / Edit Follow Up */}
      <Dialog open={isFormOpen} onOpenChange={(open) => !isPending && setIsFormOpen(open)}>
        <DialogContent className="sm:max-w-2xl p-0 gap-0 overflow-hidden">
          <DialogHeader className="border-b border-border/80 px-6 py-4">
            <DialogTitle>{editing ? 'Edit Follow Up' : 'Tambah Follow Up'}</DialogTitle>
            <DialogDescription className="text-xs">
              Tetapkan tugas tindak lanjut, penanggung jawab, dan target penyelesaian.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="flex flex-col">
            <div className="max-h-[70vh] overflow-y-auto px-6 py-5 space-y-5">
              <div className="space-y-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Rapat & Tugas
                </p>
                <div className="space-y-1.5">
                  <Label htmlFor="mf-meeting">Rapat *</Label>
                  <Select value={meetingId} onValueChange={setMeetingId}>
                    <SelectTrigger id="mf-meeting" className="w-full">
                      <SelectValue placeholder="Pilih rapat" />
                    </SelectTrigger>
                    <SelectContent>
                      {meetings.map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          {m.title} ({formatDate(m.meeting_date)})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="mf-task">Tugas *</Label>
                  <Textarea
                    id="mf-task"
                    value={task}
                    onChange={(e) => setTask(e.target.value)}
                    rows={3}
                    placeholder="Uraikan tugas tindak lanjut yang harus diselesaikan..."
                    className="w-full"
                    required
                  />
                </div>
              </div>

              <div className="rounded-xl border border-border/70 bg-muted/20 p-4 space-y-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Penanggung Jawab & Jadwal
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="mf-assignee">Penanggung Jawab *</Label>
                    <Select value={assigneeMode} onValueChange={setAssigneeMode}>
                      <SelectTrigger id="mf-assignee" className="w-full">
                        <SelectValue />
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
                    {assigneeMode === MANUAL_OPTION && (
                      <Input
                        value={manualAssignee}
                        onChange={(e) => setManualAssignee(e.target.value)}
                        placeholder="Nama penanggung jawab..."
                        className="mt-2 w-full"
                        required
                      />
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="mf-due">Deadline</Label>
                    <Input
                      id="mf-due"
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="mf-status">Status *</Label>
                    <Select
                      value={status}
                      onValueChange={(v) => setStatus(v as MeetingFollowUpStatus)}
                    >
                      <SelectTrigger id="mf-status" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {MEETING_FOLLOW_UP_STATUSES.map((s) => (
                          <SelectItem key={s} value={s}>
                            {MEETING_FOLLOW_UP_LABELS[s]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="mf-done">Tanggal Selesai</Label>
                    <Input
                      id="mf-done"
                      type="date"
                      value={completedDate}
                      onChange={(e) => setCompletedDate(e.target.value)}
                      className="w-full"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Keterangan
                </p>
                <div className="space-y-1.5">
                  <Label htmlFor="mf-notes">Keterangan</Label>
                  <Textarea
                    id="mf-notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={2}
                    placeholder="Catatan tambahan atau tautan progres..."
                    className="w-full"
                  />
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
              <Button type="submit" disabled={isPending || !meetingId}>
                {isPending ? 'Menyimpan...' : 'Simpan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Update Progres (khusus Guru Penanggung Jawab) */}
      <Dialog
        open={progressTarget !== null}
        onOpenChange={(open) => !isPending && !open && setProgressTarget(null)}
      >
        <DialogContent className="sm:max-w-lg p-0 gap-0 overflow-hidden">
          <DialogHeader className="border-b border-border/80 px-6 py-4">
            <DialogTitle>Update Progres Tugas</DialogTitle>
            <DialogDescription className="text-xs">
              Perbarui status penyelesaian dan keterangan progres tugas Anda.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleProgressSubmit} className="flex flex-col">
            <div className="max-h-[70vh] overflow-y-auto px-6 py-5 space-y-4">
              <div className="rounded-xl border border-border/70 bg-muted/25 p-3.5 text-xs">
                <div className="font-medium text-foreground">{progressTarget?.task}</div>
                {progressTarget?.due_date && (
                  <div className="text-muted-foreground mt-1">
                    Deadline: {formatDate(progressTarget.due_date)}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="mp-status">Status *</Label>
                  <Select
                    value={progStatus}
                    onValueChange={(v) => setProgStatus(v as MeetingProgressStatus)}
                  >
                    <SelectTrigger id="mp-status" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MEETING_PROGRESS_STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {MEETING_FOLLOW_UP_LABELS[s]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="mp-done">Tanggal Selesai</Label>
                  <Input
                    id="mp-done"
                    type="date"
                    value={progCompletedDate}
                    onChange={(e) => setProgCompletedDate(e.target.value)}
                    className="w-full"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="mp-notes">Keterangan Progres</Label>
                <Textarea
                  id="mp-notes"
                  value={progNotes}
                  onChange={(e) => setProgNotes(e.target.value)}
                  rows={3}
                  placeholder="Tuliskan perkembangan atau hasil penyelesaian..."
                  className="w-full"
                />
              </div>
            </div>

            <DialogFooter className="border-t border-border/80 bg-muted/20 px-6 py-3.5">
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => setProgressTarget(null)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? 'Menyimpan...' : 'Simpan Progres'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title="Hapus Follow Up?"
        description="Tugas tindak lanjut yang dihapus tidak dapat dikembalikan."
        pending={isPending}
        onConfirm={handleDelete}
      />

      <MeetingFollowUpPrint
        items={filtered}
        selectedMeeting={selectedMeetingObj}
        meetingsById={meetingsById}
        school={school}
      />
    </>
  );
}
