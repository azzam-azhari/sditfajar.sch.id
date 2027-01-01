'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Check,
  CheckCircle2,
  Clock,
  Plus,
  Printer,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import {
  bulkAddMeetingTeachersAction,
  createMeetingAttendanceAction,
  deleteMeetingAttendanceAction,
  updateMeetingAttendanceAction,
  type MeetingAttendanceRow,
} from '@/actions/meeting.actions';
import type { SchoolPrintIdentity } from '@/app/dashboard/admin/sarana-prasarana/_components/facility-print-report';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { DataTablePagination } from '@/components/common/data-table-pagination';
import { RowActionsMenu } from '@/components/common/row-actions-menu';
import { SearchInput } from '@/components/common/search-input';
import { StatCard } from '@/components/common/stat-card';
import { TimePicker } from '@/components/common/time-picker';
import { ZebraDataTable, type ZebraColumn } from '@/components/common/zebra-data-table';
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
import { useTablePagination } from '@/hooks/use-table-pagination';
import { formatDate, formatTime } from '@/lib/date';
import type { MeetingSummaryOption, MeetingTeacherOption } from '@/lib/data/meeting';
import { cn } from '@/lib/utils';
import {
  MEETING_ATTENDANCE_LABELS,
  MEETING_ATTENDANCE_STATUSES,
  type MeetingAttendanceStatus,
} from '@/validations/meeting.schema';
import { MeetingAttendancePrint } from './meeting-attendance-print';

const STATUS_BADGE: Record<MeetingAttendanceStatus, string> = {
  present:
    'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300',
  late: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300',
  excused:
    'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300',
  sick: 'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900/60 dark:bg-violet-950/40 dark:text-violet-300',
  absent:
    'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300',
};

const EXTERNAL_MODE = '__external__';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function MeetingAttendanceClient({
  initialItems,
  meetings,
  teachers,
  school,
  canManage,
  initialMeetingFilter,
}: {
  initialItems: MeetingAttendanceRow[];
  meetings: MeetingSummaryOption[];
  teachers: MeetingTeacherOption[];
  school: SchoolPrintIdentity | null;
  canManage: boolean;
  initialMeetingFilter: string;
}) {
  const router = useRouter();
  const [items, setItems] = React.useState<MeetingAttendanceRow[]>(initialItems);
  const [meetingFilter, setMeetingFilter] = React.useState(initialMeetingFilter);
  const [statusFilter, setStatusFilter] = React.useState<'all' | MeetingAttendanceStatus>('all');
  const [search, setSearch] = React.useState('');
  const [isPending, startTransition] = React.useTransition();

  // Single modal
  const [isFormOpen, setIsFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<MeetingAttendanceRow | null>(null);
  const [meetingId, setMeetingId] = React.useState('');
  const [teacherMode, setTeacherMode] = React.useState(EXTERNAL_MODE);
  const [participantName, setParticipantName] = React.useState('');
  const [positionLabel, setPositionLabel] = React.useState('');
  const [status, setStatus] = React.useState<MeetingAttendanceStatus>('present');
  const [attendedAt, setAttendedAt] = React.useState('');
  const [notes, setNotes] = React.useState('');

  // Bulk modal
  const [isBulkOpen, setIsBulkOpen] = React.useState(false);
  const [bulkMeetingId, setBulkMeetingId] = React.useState('');
  const [bulkSearch, setBulkSearch] = React.useState('');
  const [bulkSelected, setBulkSelected] = React.useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = React.useState<MeetingAttendanceStatus>('present');
  const [bulkTime, setBulkTime] = React.useState('');

  const [toDelete, setToDelete] = React.useState<MeetingAttendanceRow | null>(null);

  const meetingsById = React.useMemo(
    () => new Map(meetings.map((m) => [m.id, m])),
    [meetings]
  );

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (meetingFilter !== 'all' && item.meeting_id !== meetingFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.participant_name.toLowerCase().includes(q) ||
        (item.position_label?.toLowerCase().includes(q) ?? false) ||
        (meetingsById.get(item.meeting_id)?.title.toLowerCase().includes(q) ?? false)
      );
    });
  }, [items, meetingFilter, statusFilter, search, meetingsById]);

  const stats = React.useMemo(() => {
    const scoped =
      meetingFilter === 'all'
        ? items
        : items.filter((i) => i.meeting_id === meetingFilter);
    return {
      total: scoped.length,
      present: scoped.filter((i) => i.status === 'present').length,
      excusedOrLate: scoped.filter(
        (i) => i.status === 'late' || i.status === 'excused' || i.status === 'sick'
      ).length,
      absent: scoped.filter((i) => i.status === 'absent').length,
    };
  }, [items, meetingFilter]);

  const pagination = useTablePagination(filtered);

  const existingTeacherIdsForBulk = React.useMemo(() => {
    return new Set(
      items
        .filter((i) => i.meeting_id === bulkMeetingId && i.teacher_id)
        .map((i) => i.teacher_id as string)
    );
  }, [items, bulkMeetingId]);

  const availableBulkTeachers = React.useMemo(
    () => teachers.filter((t) => !existingTeacherIdsForBulk.has(t.id)),
    [teachers, existingTeacherIdsForBulk]
  );

  const filteredBulkTeachers = React.useMemo(() => {
    const q = bulkSearch.trim().toLowerCase();
    if (!q) return teachers;
    return teachers.filter(
      (t) =>
        t.name.toLowerCase().includes(q) || t.positionLabel.toLowerCase().includes(q)
    );
  }, [teachers, bulkSearch]);

  const handleMeetingFilterChange = (val: string) => {
    setMeetingFilter(val);
    router.replace(
      val === 'all' ? '/dashboard/rapat/presensi' : `/dashboard/rapat/presensi?rapat=${val}`
    );
  };

  const openCreate = () => {
    setEditing(null);
    setMeetingId(meetingFilter !== 'all' ? meetingFilter : (meetings[0]?.id ?? ''));
    setTeacherMode(EXTERNAL_MODE);
    setParticipantName('');
    setPositionLabel('');
    setStatus('present');
    setAttendedAt('');
    setNotes('');
    setIsFormOpen(true);
  };

  const openEdit = (item: MeetingAttendanceRow) => {
    setEditing(item);
    setMeetingId(item.meeting_id);
    const hasTeacher =
      Boolean(item.teacher_id) && teachers.some((t) => t.id === item.teacher_id);
    setTeacherMode(hasTeacher ? (item.teacher_id as string) : EXTERNAL_MODE);
    setParticipantName(item.participant_name);
    setPositionLabel(item.position_label ?? '');
    setStatus(item.status);
    setAttendedAt(item.attended_at ? item.attended_at.slice(0, 5) : '');
    setNotes(item.notes ?? '');
    setIsFormOpen(true);
  };

  const handleTeacherModeChange = (val: string) => {
    setTeacherMode(val);
    if (val !== EXTERNAL_MODE) {
      const t = teachers.find((x) => x.id === val);
      if (t) {
        setParticipantName(t.name);
        setPositionLabel(t.positionLabel);
      }
    }
  };

  const openBulk = () => {
    setBulkMeetingId(meetingFilter !== 'all' ? meetingFilter : (meetings[0]?.id ?? ''));
    setBulkSearch('');
    setBulkSelected(new Set());
    setBulkStatus('present');
    setBulkTime('');
    setIsBulkOpen(true);
  };

  const toggleBulkTeacher = (id: string) => {
    setBulkSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllAvailableBulk = () => {
    setBulkSelected(
      new Set(
        teachers
          .filter((t) => !existingTeacherIdsForBulk.has(t.id))
          .map((t) => t.id)
      )
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      meeting_id: meetingId,
      teacher_id: teacherMode === EXTERNAL_MODE ? null : teacherMode,
      participant_name: participantName,
      position_label: positionLabel || null,
      status,
      attended_at: attendedAt || null,
      notes: notes || null,
    };

    startTransition(async () => {
      const res = editing
        ? await updateMeetingAttendanceAction(editing.id, payload)
        : await createMeetingAttendanceAction(payload);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setItems((prev) =>
        editing
          ? prev.map((it) => (it.id === editing.id ? res.data : it))
          : [res.data, ...prev]
      );
      toast.success(editing ? 'Presensi diperbarui.' : 'Presensi ditambahkan.');
      setIsFormOpen(false);
    });
  };

  const handleBulkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ids = [...bulkSelected].filter((id) => !existingTeacherIdsForBulk.has(id));
    if (ids.length === 0) {
      toast.error('Pilih minimal satu guru yang belum tercatat.');
      return;
    }

    startTransition(async () => {
      const res = await bulkAddMeetingTeachersAction({
        meeting_id: bulkMeetingId,
        teacher_ids: ids,
        status: bulkStatus,
        attended_at: bulkTime || null,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setItems((prev) => [...res.data.inserted, ...prev]);
      toast.success(
        `${res.data.inserted.length} guru ditambahkan ke daftar hadir${res.data.skippedCount > 0 ? ` (${res.data.skippedCount} dilewati)` : ''}.`
      );
      setIsBulkOpen(false);
    });
  };

  const handleDelete = () => {
    if (!toDelete) return;
    const target = toDelete;
    startTransition(async () => {
      const res = await deleteMeetingAttendanceAction(target.id);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setItems((prev) => prev.filter((it) => it.id !== target.id));
      toast.success(`${target.participant_name} dihapus dari presensi.`);
      setToDelete(null);
    });
  };

  const columns = React.useMemo<ZebraColumn<MeetingAttendanceRow>[]>(() => {
    const cols: ZebraColumn<MeetingAttendanceRow>[] = [
      {
        header: 'No',
        align: 'center',
        className: 'w-12 font-mono text-xs',
        cell: (_item, idx) => (pagination.page - 1) * pagination.pageSize + idx + 1,
      },
      {
        header: 'Nama Peserta',
        cardSlot: 'title',
        cell: (item) => (
          <div>
            <div className="font-medium text-foreground">{item.participant_name}</div>
            {meetingFilter === 'all' && (
              <div className="text-[11px] text-muted-foreground">
                {meetingsById.get(item.meeting_id)?.title ?? '-'}
              </div>
            )}
          </div>
        ),
      },
      {
        header: 'Jabatan',
        cell: (item) => (
          <span className="text-xs text-foreground">{item.position_label || '-'}</span>
        ),
      },
      {
        header: 'Status Kehadiran',
        cell: (item) => (
          <Badge
            variant="outline"
            className={cn('text-[10px] font-medium', STATUS_BADGE[item.status])}
          >
            {MEETING_ATTENDANCE_LABELS[item.status]}
          </Badge>
        ),
      },
      {
        header: 'Waktu Hadir',
        cell: (item) => (
          <span className="font-mono text-xs text-muted-foreground">
            {item.attended_at ? formatTime(item.attended_at) : '-'}
          </span>
        ),
      },
    ];

    if (canManage) {
      cols.push({
        header: 'Aksi',
        align: 'right',
        cardSlot: 'action',
        cell: (item) => (
          <RowActionsMenu
            label={`Aksi untuk ${item.participant_name}`}
            onEdit={() => openEdit(item)}
            onDelete={() => setToDelete(item)}
          />
        ),
      });
    }
    return cols;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canManage, meetingFilter, meetingsById, pagination.page, pagination.pageSize]);

  const selectedMeetingObj =
    meetingFilter !== 'all' ? (meetingsById.get(meetingFilter) ?? null) : null;

  return (
    <>
      <div className="space-y-5 print:hidden">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Presensi Rapat
            </h1>
            <p className="text-sm text-muted-foreground">
              Kelola presensi peserta rapat sekolah dan daftar hadir guru.
            </p>
          </div>
          <ButtonGroup className="flex-wrap" aria-label="Aksi presensi rapat">
            <ButtonGroup>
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
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  disabled={meetings.length === 0 || teachers.length === 0}
                  onClick={openBulk}
                >
                  <Users className="size-4" />
                  Tambah Massal Guru
                </Button>
              )}
            </ButtonGroup>
            {canManage && (
              <ButtonGroup>
                <Button
                  type="button"
                  size="sm"
                  className="gap-1.5"
                  disabled={meetings.length === 0}
                  onClick={openCreate}
                >
                  <Plus className="size-4" />
                  Tambah Presensi
                </Button>
              </ButtonGroup>
            )}
          </ButtonGroup>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            title="Total Peserta"
            value={stats.total}
            icon={<UserCheck className="size-4" />}
          />
          <StatCard
            title="Hadir"
            value={stats.present}
            icon={<CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />}
          />
          <StatCard
            title="Terlambat / Izin / Sakit"
            value={stats.excusedOrLate}
            icon={<Clock className="size-4 text-amber-600 dark:text-amber-400" />}
          />
          <StatCard
            title="Alpa"
            value={stats.absent}
            icon={<XCircle className="size-4 text-rose-600 dark:text-rose-400" />}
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
            onValueChange={(v) => setStatusFilter(v as 'all' | MeetingAttendanceStatus)}
          >
            <SelectTrigger className="w-40 h-9 text-xs">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Status</SelectItem>
              {MEETING_ATTENDANCE_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {MEETING_ATTENDANCE_LABELS[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="w-full sm:w-60">
            <SearchInput
              value={search}
              onValueChange={setSearch}
              placeholder="Cari nama atau jabatan..."
            />
          </div>
        </div>

        <div className="space-y-3">
          <ZebraDataTable
            data={pagination.paginatedItems}
            columns={columns}
            keyExtractor={(item) => item.id}
            emptyText="Belum ada data presensi rapat."
            mobileCards
          />
          <DataTablePagination {...pagination.paginationProps} />
        </div>
      </div>

      {/* Modal Tambah / Edit Presensi */}
      <Dialog open={isFormOpen} onOpenChange={(open) => !isPending && setIsFormOpen(open)}>
        <DialogContent className="sm:max-w-xl p-0 gap-0 overflow-hidden">
          <DialogHeader className="border-b border-border/80 px-6 py-4">
            <DialogTitle>{editing ? 'Edit Presensi' : 'Tambah Presensi'}</DialogTitle>
            <DialogDescription className="text-xs">
              Catat kehadiran peserta rapat dari data guru atau tamu eksternal.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="flex flex-col">
            <div className="max-h-[70vh] overflow-y-auto px-6 py-5 space-y-5">
              <div className="rounded-xl border border-border/70 bg-muted/20 p-4 space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Rapat & Sumber Peserta
                </p>
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="ma-meeting">Rapat *</Label>
                    <Select value={meetingId} onValueChange={setMeetingId}>
                      <SelectTrigger id="ma-meeting" className="w-full">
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
                    <Label htmlFor="ma-teacher">Pilih dari Data Guru (opsional)</Label>
                    <Select value={teacherMode} onValueChange={handleTeacherModeChange}>
                      <SelectTrigger id="ma-teacher" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={EXTERNAL_MODE}>
                          Peserta Eksternal / Input Manual
                        </SelectItem>
                        {teachers.map((t) => (
                          <SelectItem key={t.id} value={t.id}>
                            {t.name} ({t.positionLabel})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Identitas Peserta
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="ma-name">Nama Peserta *</Label>
                    <Input
                      id="ma-name"
                      value={participantName}
                      onChange={(e) => setParticipantName(e.target.value)}
                      className="w-full"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ma-pos">Jabatan</Label>
                    <Input
                      id="ma-pos"
                      value={positionLabel}
                      onChange={(e) => setPositionLabel(e.target.value)}
                      placeholder="Contoh: Wali Kelas / Kepala Sekolah"
                      className="w-full"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Kehadiran & Catatan
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="ma-status">Status Kehadiran *</Label>
                    <Select
                      value={status}
                      onValueChange={(v) => setStatus(v as MeetingAttendanceStatus)}
                    >
                      <SelectTrigger id="ma-status" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {MEETING_ATTENDANCE_STATUSES.map((s) => (
                          <SelectItem key={s} value={s}>
                            {MEETING_ATTENDANCE_LABELS[s]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ma-time">Waktu Hadir</Label>
                    <TimePicker
                      id="ma-time"
                      value={attendedAt}
                      onChange={setAttendedAt}
                      clearable
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ma-notes">Catatan</Label>
                  <Textarea
                    id="ma-notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={2}
                    placeholder="Keterangan tambahan bila ada..."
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

      {/* Modal Tambah Massal Guru */}
      <Dialog open={isBulkOpen} onOpenChange={(open) => !isPending && setIsBulkOpen(open)}>
        <DialogContent className="sm:max-w-2xl p-0 gap-0 overflow-hidden">
          <DialogHeader className="border-b border-border/80 px-6 py-4">
            <DialogTitle>Tambah Massal Guru ke Presensi</DialogTitle>
            <DialogDescription className="text-xs">
              Pilih banyak guru sekaligus; nama dan jabatan aktif akan terisi otomatis.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleBulkSubmit} className="flex flex-col">
            <div className="max-h-[70vh] overflow-y-auto px-6 py-5 space-y-5">
              <div className="rounded-xl border border-border/70 bg-muted/20 p-4 space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Pengaturan Presensi
                </p>
                <div className="space-y-1.5">
                  <Label htmlFor="mb-meeting">Rapat *</Label>
                  <Select value={bulkMeetingId} onValueChange={setBulkMeetingId}>
                    <SelectTrigger id="mb-meeting" className="w-full">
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

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="mb-status">Status Awal *</Label>
                    <Select
                      value={bulkStatus}
                      onValueChange={(v) => setBulkStatus(v as MeetingAttendanceStatus)}
                    >
                      <SelectTrigger id="mb-status" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {MEETING_ATTENDANCE_STATUSES.map((s) => (
                          <SelectItem key={s} value={s}>
                            {MEETING_ATTENDANCE_LABELS[s]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="mb-time">Waktu Hadir</Label>
                    <TimePicker
                      id="mb-time"
                      value={bulkTime}
                      onChange={setBulkTime}
                      clearable
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Daftar Guru
                    </p>
                    <Badge variant="outline" className="h-5 px-2 text-[10px] font-normal tabular-nums">
                      {bulkSelected.size} / {availableBulkTeachers.length} dipilih
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    {bulkSelected.size > 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-[11px] text-muted-foreground"
                        onClick={() => setBulkSelected(new Set())}
                      >
                        Bersihkan
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2.5 text-[11px]"
                      disabled={availableBulkTeachers.length === 0}
                      onClick={selectAllAvailableBulk}
                    >
                      Pilih Semua
                    </Button>
                  </div>
                </div>

                <SearchInput
                  value={bulkSearch}
                  onValueChange={setBulkSearch}
                  placeholder="Cari nama atau jabatan guru..."
                />

                <div className="max-h-64 overflow-y-auto rounded-xl border border-border/80 bg-card divide-y divide-border/60">
                  {filteredBulkTeachers.length === 0 ? (
                    <div className="p-6 text-center text-xs text-muted-foreground">
                      Tidak ada guru yang cocok dengan pencarian.
                    </div>
                  ) : (
                    filteredBulkTeachers.map((t) => {
                      const already = existingTeacherIdsForBulk.has(t.id);
                      const checked = !already && bulkSelected.has(t.id);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          disabled={already}
                          onClick={() => toggleBulkTeacher(t.id)}
                          className={cn(
                            'flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs transition-colors',
                            already
                              ? 'cursor-not-allowed bg-muted/35 opacity-65'
                              : checked
                                ? 'bg-primary/8'
                                : 'hover:bg-muted/40'
                          )}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={cn(
                                'flex size-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors',
                                checked
                                  ? 'border-primary bg-primary text-primary-foreground'
                                  : 'border-muted-foreground/40 bg-background'
                              )}
                            >
                              {checked && <Check className="size-3" />}
                            </span>
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary">
                              {getInitials(t.name)}
                            </span>
                            <div className="min-w-0 space-y-0.5">
                              <div className="font-medium text-foreground truncate">{t.name}</div>
                              <div className="text-[11px] text-muted-foreground truncate">
                                {t.positionLabel}
                              </div>
                            </div>
                          </div>
                          {already && (
                            <Badge
                              variant="outline"
                              className="text-[10px] shrink-0 border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
                            >
                              Sudah tercatat
                            </Badge>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            <DialogFooter className="flex-col-reverse gap-2 border-t border-border/80 bg-muted/20 px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[11px] text-muted-foreground tabular-nums">
                {bulkSelected.size > 0
                  ? `Siap menambahkan ${bulkSelected.size} guru ke daftar hadir.`
                  : 'Pilih minimal 1 guru untuk disimpan.'}
              </p>
              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => setIsBulkOpen(false)}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={isPending || bulkSelected.size === 0}>
                  {isPending ? 'Menyimpan...' : `Simpan (${bulkSelected.size})`}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title="Hapus Data Presensi?"
        description={
          toDelete
            ? `Hapus "${toDelete.participant_name}" dari daftar hadir rapat ini?`
            : undefined
        }
        pending={isPending}
        onConfirm={handleDelete}
      />

      <MeetingAttendancePrint
        items={filtered}
        selectedMeeting={selectedMeetingObj}
        meetingsById={meetingsById}
        school={school}
      />
    </>
  );
}
