'use client';

import * as React from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Lock,
  Plus,
  Printer,
  RotateCcw,
  UserCheck,
} from 'lucide-react';
import {
  createMeetingAction,
  deleteMeetingAction,
  updateMeetingAction,
  type SchoolMeetingRow,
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
import { formatDate, formatTime, jakartaToday } from '@/lib/date';
import type { MeetingFacilityOption, MeetingTeacherOption } from '@/lib/data/meeting';
import { cn } from '@/lib/utils';
import {
  MEETING_CATEGORIES,
  MEETING_CATEGORY_LABELS,
  MEETING_STATUSES,
  MEETING_STATUS_LABELS,
  MEETING_VISIBILITIES,
  MEETING_VISIBILITY_LABELS,
  type MeetingCategory,
  type MeetingStatus,
  type MeetingVisibility,
} from '@/validations/meeting.schema';
import { MeetingSubnav } from '../../_components/meeting-subnav';
import { MeetingSchedulePrint } from './meeting-schedule-print';

export interface MeetingWithRelations extends SchoolMeetingRow {
  hasMinute: boolean;
  attendanceTotal: number;
  attendancePresent: number;
  followUpTotal: number;
  followUpDone: number;
}

const STATUS_BADGE: Record<MeetingStatus, string> = {
  scheduled:
    'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300',
  ongoing:
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300',
  completed:
    'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300',
  cancelled:
    'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300',
};

const MANUAL_OPTION = '__manual__';

export function MeetingScheduleClient({
  initialItems,
  teachers,
  facilities,
  activeYear,
  school,
  canManage,
}: {
  initialItems: MeetingWithRelations[];
  teachers: MeetingTeacherOption[];
  facilities: MeetingFacilityOption[];
  activeYear: { id: string; name: string } | null;
  school: SchoolPrintIdentity | null;
  canManage: boolean;
}) {
  const [items, setItems] = React.useState<MeetingWithRelations[]>(initialItems);
  const [search, setSearch] = React.useState('');
  const [categoryFilter, setCategoryFilter] = React.useState<'all' | MeetingCategory>('all');
  const [statusFilter, setStatusFilter] = React.useState<'all' | MeetingStatus>('all');
  const [isPending, startTransition] = React.useTransition();

  const [isFormOpen, setIsFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<MeetingWithRelations | null>(null);
  const [toDelete, setToDelete] = React.useState<MeetingWithRelations | null>(null);

  const [title, setTitle] = React.useState('');
  const [category, setCategory] = React.useState<MeetingCategory>('rapat_guru');
  const [visibility, setVisibility] = React.useState<MeetingVisibility>('all_teachers');
  const [meetingDate, setMeetingDate] = React.useState('');
  const [startTime, setStartTime] = React.useState('08:00');
  const [endTime, setEndTime] = React.useState('10:00');
  const [facilityMode, setFacilityMode] = React.useState(MANUAL_OPTION);
  const [manualLocation, setManualLocation] = React.useState('');
  const [leaderMode, setLeaderMode] = React.useState(MANUAL_OPTION);
  const [manualLeader, setManualLeader] = React.useState('');
  const [agenda, setAgenda] = React.useState('');
  const [status, setStatus] = React.useState<MeetingStatus>('scheduled');
  const [notes, setNotes] = React.useState('');
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>({});

  const stats = React.useMemo(() => {
    const total = items.length;
    const scheduled = items.filter((i) => i.status === 'scheduled' || i.status === 'ongoing').length;
    const completed = items.filter((i) => i.status === 'completed').length;
    const missingMinute = items.filter((i) => i.status !== 'cancelled' && !i.hasMinute).length;
    return { total, scheduled, completed, missingMinute };
  }, [items]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.leader_name?.toLowerCase().includes(q) ?? false) ||
        (item.location?.toLowerCase().includes(q) ?? false) ||
        (item.agenda?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [items, search, categoryFilter, statusFilter]);

  const pagination = useTablePagination(filtered);
  const hasFilter = search.trim() !== '' || categoryFilter !== 'all' || statusFilter !== 'all';

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setCategory('rapat_guru');
    setVisibility('all_teachers');
    setMeetingDate(jakartaToday());
    setStartTime('08:00');
    setEndTime('10:00');
    setFacilityMode(MANUAL_OPTION);
    setManualLocation('');
    setLeaderMode(MANUAL_OPTION);
    setManualLeader('');
    setAgenda('');
    setStatus('scheduled');
    setNotes('');
    setFieldErrors({});
    setIsFormOpen(true);
  };

  const openEdit = (item: MeetingWithRelations) => {
    setEditing(item);
    setTitle(item.title);
    setCategory(item.category);
    setVisibility(item.visibility);
    setMeetingDate(item.meeting_date);
    setStartTime(item.start_time.slice(0, 5));
    setEndTime(item.end_time.slice(0, 5));
    const hasFac =
      Boolean(item.facility_id) && facilities.some((f) => f.id === item.facility_id);
    setFacilityMode(hasFac ? (item.facility_id as string) : MANUAL_OPTION);
    setManualLocation(hasFac ? '' : (item.location ?? ''));
    const hasLeader =
      Boolean(item.leader_teacher_id) && teachers.some((t) => t.id === item.leader_teacher_id);
    setLeaderMode(hasLeader ? (item.leader_teacher_id as string) : MANUAL_OPTION);
    setManualLeader(hasLeader ? '' : (item.leader_name ?? ''));
    setAgenda(item.agenda ?? '');
    setStatus(item.status);
    setNotes(item.notes ?? '');
    setFieldErrors({});
    setIsFormOpen(true);
  };

  const handleCategoryChange = (next: MeetingCategory) => {
    setCategory(next);
    if (!editing && (next === 'rapat_pimpinan' || next === 'rapat_yayasan')) {
      setVisibility('management_only');
    } else if (!editing && next === 'rapat_guru') {
      setVisibility('all_teachers');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});

    const isFacLinked = facilityMode !== MANUAL_OPTION;
    const isLeaderLinked = leaderMode !== MANUAL_OPTION;
    const selectedLeader = isLeaderLinked
      ? teachers.find((t) => t.id === leaderMode)
      : undefined;

    const payload = {
      academic_year_id: activeYear?.id ?? null,
      title,
      category,
      visibility,
      meeting_date: meetingDate,
      start_time: startTime,
      end_time: endTime,
      facility_id: isFacLinked ? facilityMode : null,
      location: isFacLinked ? null : manualLocation || null,
      leader_teacher_id: isLeaderLinked ? leaderMode : null,
      leader_name: isLeaderLinked ? (selectedLeader?.name ?? null) : manualLeader || null,
      agenda: agenda || null,
      status,
      notes: notes || null,
    };

    startTransition(async () => {
      const res = editing
        ? await updateMeetingAction(editing.id, payload)
        : await createMeetingAction(payload);

      if (!res.success) {
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        toast.error(res.error);
        return;
      }

      if (editing) {
        setItems((prev) =>
          prev.map((it) =>
            it.id === editing.id
              ? {
                  ...it,
                  ...res.data,
                }
              : it
          )
        );
        toast.success('Jadwal rapat diperbarui.');
      } else {
        setItems((prev) => [
          {
            ...res.data,
            hasMinute: false,
            attendanceTotal: 0,
            attendancePresent: 0,
            followUpTotal: 0,
            followUpDone: 0,
          },
          ...prev,
        ]);
        toast.success('Jadwal rapat ditambahkan.');
      }
      setIsFormOpen(false);
    });
  };

  const handleDelete = () => {
    if (!toDelete) return;
    const target = toDelete;
    startTransition(async () => {
      const res = await deleteMeetingAction(target.id);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setItems((prev) => prev.filter((it) => it.id !== target.id));
      toast.success(`Rapat "${target.title}" dihapus.`);
      setToDelete(null);
    });
  };

  const columns = React.useMemo<ZebraColumn<MeetingWithRelations>[]>(() => {
    const cols: ZebraColumn<MeetingWithRelations>[] = [
      {
        header: 'Rapat',
        cardSlot: 'title',
        cell: (item) => (
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-foreground">{item.title}</span>
              {item.visibility === 'management_only' && (
                <Badge
                  variant="outline"
                  className="h-4 gap-0.5 px-1.5 text-[10px] border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900/60 dark:bg-violet-950/40 dark:text-violet-300"
                >
                  <Lock className="size-2.5" aria-hidden />
                  Pimpinan
                </Badge>
              )}
            </div>
            <div className="text-[11px] text-muted-foreground">
              {MEETING_CATEGORY_LABELS[item.category]}
              {item.leader_name ? ` · Pimpinan: ${item.leader_name}` : ''}
            </div>
          </div>
        ),
      },
      {
        header: 'Tanggal & Jam',
        cell: (item) => (
          <div className="whitespace-nowrap">
            <div className="text-xs font-medium text-foreground">
              {formatDate(item.meeting_date)}
            </div>
            <div className="font-mono text-[11px] text-muted-foreground">
              {formatTime(item.start_time)}–{formatTime(item.end_time)}
            </div>
          </div>
        ),
      },
      {
        header: 'Lokasi',
        cell: (item) => <span className="text-xs text-foreground">{item.location || '-'}</span>,
      },
      {
        header: 'Status',
        cell: (item) => (
          <Badge variant="outline" className={cn('text-[10px] font-medium', STATUS_BADGE[item.status])}>
            {MEETING_STATUS_LABELS[item.status]}
          </Badge>
        ),
      },
      {
        header: 'Keterhubungan',
        cardSlot: 'full',
        cell: (item) => (
          <div className="flex flex-wrap items-center gap-1.5">
            <Link
              href={`/dashboard/rapat/notulen?rapat=${item.id}`}
              className={cn(
                'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium transition-colors',
                item.hasMinute
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'border-border bg-muted/40 text-muted-foreground hover:bg-muted'
              )}
            >
              <FileText className="size-3" aria-hidden />
              {item.hasMinute ? 'Notulen Ada' : 'Belum Notulen'}
            </Link>
            <Link
              href={`/dashboard/rapat/presensi?rapat=${item.id}`}
              className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700 hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300 transition-colors"
            >
              <UserCheck className="size-3" aria-hidden />
              {item.attendancePresent}/{item.attendanceTotal} hadir
            </Link>
            <Link
              href={`/dashboard/rapat/follow-up?rapat=${item.id}`}
              className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800 hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300 transition-colors"
            >
              <ClipboardCheck className="size-3" aria-hidden />
              {item.followUpDone}/{item.followUpTotal} tugas
            </Link>
          </div>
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
            label={`Aksi untuk ${item.title}`}
            onEdit={() => openEdit(item)}
            onDelete={() => setToDelete(item)}
          />
        ),
      });
    }
    return cols;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canManage, facilities, teachers]);

  return (
    <>
      <div className="space-y-5 print:hidden">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Jadwal Rapat</h1>
            <p className="text-sm text-muted-foreground">
              {canManage
                ? 'Kelola jadwal rapat sekolah beserta keterhubungan notulen, presensi, dan follow up.'
                : 'Daftar jadwal rapat sekolah yang dapat Anda akses.'}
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
              <Button type="button" size="sm" className="gap-1.5" onClick={openCreate}>
                <Plus className="size-4" />
                Tambah Jadwal Rapat
              </Button>
            )}
          </div>
        </div>

        <MeetingSubnav />

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            title="Total Rapat"
            value={stats.total}
            icon={<CalendarDays className="size-4" />}
          />
          <StatCard
            title="Dijadwalkan / Aktif"
            value={stats.scheduled}
            icon={<Clock className="size-4 text-blue-600 dark:text-blue-400" />}
          />
          <StatCard
            title="Rapat Selesai"
            value={stats.completed}
            icon={<CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />}
          />
          <StatCard
            title="Belum Ada Notulen"
            value={stats.missingMinute}
            icon={
              <FileText
                className={cn(
                  'size-4',
                  stats.missingMinute > 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                )}
              />
            }
          />
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="w-full sm:w-64">
              <SearchInput
                value={search}
                onValueChange={setSearch}
                placeholder="Cari judul, pimpinan, atau lokasi..."
              />
            </div>
            <Select
              value={categoryFilter}
              onValueChange={(v) => setCategoryFilter(v as 'all' | MeetingCategory)}
            >
              <SelectTrigger className="w-44 h-9 text-xs">
                <SelectValue placeholder="Kategori" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Kategori</SelectItem>
                {MEETING_CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {MEETING_CATEGORY_LABELS[c]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={statusFilter}
              onValueChange={(v) => setStatusFilter(v as 'all' | MeetingStatus)}
            >
              <SelectTrigger className="w-40 h-9 text-xs">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Status</SelectItem>
                {MEETING_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {MEETING_STATUS_LABELS[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {hasFilter && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-9 gap-1 text-xs"
                onClick={() => {
                  setSearch('');
                  setCategoryFilter('all');
                  setStatusFilter('all');
                }}
              >
                <RotateCcw className="size-3.5" />
                Reset
              </Button>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <ZebraDataTable
            data={pagination.paginatedItems}
            columns={columns}
            keyExtractor={(item) => item.id}
            emptyText="Belum ada jadwal rapat yang sesuai filter."
            mobileCards
          />
          <DataTablePagination {...pagination.paginationProps} />
        </div>
      </div>

      <Dialog open={isFormOpen} onOpenChange={(open) => !isPending && setIsFormOpen(open)}>
        <DialogContent className="sm:max-w-2xl p-0 gap-0 overflow-hidden">
          <DialogHeader className="border-b border-border/80 px-6 py-4">
            <DialogTitle>{editing ? 'Edit Jadwal Rapat' : 'Tambah Jadwal Rapat'}</DialogTitle>
            <DialogDescription className="text-xs">
              Lengkapi detail waktu, pimpinan, lokasi, dan agenda rapat.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="flex flex-col">
            <div className="max-h-[70vh] overflow-y-auto px-6 py-5 space-y-5">
              {/* 1. Informasi Utama */}
              <div className="space-y-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Informasi Utama
                </p>
                <div className="space-y-1.5">
                  <Label htmlFor="m-title">Judul Rapat *</Label>
                  <Input
                    id="m-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Contoh: Rapat Koordinasi Evaluasi Pembelajaran"
                    className="w-full"
                    required
                  />
                  {fieldErrors.title?.[0] && (
                    <p className="text-xs text-destructive">{fieldErrors.title[0]}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="m-cat">Kategori *</Label>
                    <Select
                      value={category}
                      onValueChange={(v) => handleCategoryChange(v as MeetingCategory)}
                    >
                      <SelectTrigger id="m-cat" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {MEETING_CATEGORIES.map((c) => (
                          <SelectItem key={c} value={c}>
                            {MEETING_CATEGORY_LABELS[c]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="m-vis">Akses Peserta *</Label>
                    <Select
                      value={visibility}
                      onValueChange={(v) => setVisibility(v as MeetingVisibility)}
                    >
                      <SelectTrigger id="m-vis" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {MEETING_VISIBILITIES.map((v) => (
                          <SelectItem key={v} value={v}>
                            {MEETING_VISIBILITY_LABELS[v]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="m-status">Status *</Label>
                    <Select value={status} onValueChange={(v) => setStatus(v as MeetingStatus)}>
                      <SelectTrigger id="m-status" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {MEETING_STATUSES.map((s) => (
                          <SelectItem key={s} value={s}>
                            {MEETING_STATUS_LABELS[s]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {visibility === 'management_only' && (
                  <p className="flex items-center gap-1.5 rounded-lg border border-violet-200/80 bg-violet-50/70 px-3 py-2 text-[11px] text-violet-800 dark:border-violet-900/60 dark:bg-violet-950/30 dark:text-violet-300">
                    <Lock className="size-3.5 shrink-0" aria-hidden />
                    Rapat Khusus Pimpinan hanya tampil untuk Admin, Kepala Sekolah/Wakasek, dan
                    guru yang terlibat.
                  </p>
                )}
              </div>

              {/* 2. Waktu Pelaksanaan */}
              <div className="rounded-xl border border-border/70 bg-muted/20 p-4 space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Waktu Pelaksanaan
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="m-date">Tanggal *</Label>
                    <Input
                      id="m-date"
                      type="date"
                      value={meetingDate}
                      onChange={(e) => setMeetingDate(e.target.value)}
                      className="w-full"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="m-start">Jam Mulai *</Label>
                    <TimePicker
                      id="m-start"
                      value={startTime}
                      onChange={setStartTime}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="m-end">Jam Selesai *</Label>
                    <TimePicker
                      id="m-end"
                      value={endTime}
                      onChange={setEndTime}
                    />
                    {fieldErrors.end_time?.[0] && (
                      <p className="text-xs text-destructive">{fieldErrors.end_time[0]}</p>
                    )}
                  </div>
                </div>
              </div>

              {/* 3. Pimpinan & Lokasi */}
              <div className="space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Pimpinan & Lokasi
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="m-leader">Pimpinan Rapat</Label>
                    <Select value={leaderMode} onValueChange={setLeaderMode}>
                      <SelectTrigger id="m-leader" className="w-full">
                        <SelectValue placeholder="Pilih guru atau manual" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={MANUAL_OPTION}>Input Manual / Eksternal</SelectItem>
                        {teachers.map((t) => (
                          <SelectItem key={t.id} value={t.id}>
                            {t.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {leaderMode === MANUAL_OPTION && (
                      <Input
                        value={manualLeader}
                        onChange={(e) => setManualLeader(e.target.value)}
                        placeholder="Nama pimpinan rapat..."
                        className="mt-2 w-full"
                      />
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="m-fac">Lokasi Rapat</Label>
                    <Select value={facilityMode} onValueChange={setFacilityMode}>
                      <SelectTrigger id="m-fac" className="w-full">
                        <SelectValue placeholder="Pilih ruang atau manual" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={MANUAL_OPTION}>Ketik Manual / Daring</SelectItem>
                        {facilities.map((f) => (
                          <SelectItem key={f.id} value={f.id}>
                            {f.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {facilityMode === MANUAL_OPTION && (
                      <Input
                        value={manualLocation}
                        onChange={(e) => setManualLocation(e.target.value)}
                        placeholder="Contoh: Ruang Guru / Zoom"
                        className="mt-2 w-full"
                      />
                    )}
                  </div>
                </div>
              </div>

              {/* 4. Agenda & Catatan */}
              <div className="space-y-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Agenda & Catatan
                </p>
                <div className="space-y-1.5">
                  <Label htmlFor="m-agenda">Agenda</Label>
                  <Textarea
                    id="m-agenda"
                    value={agenda}
                    onChange={(e) => setAgenda(e.target.value)}
                    rows={3}
                    placeholder="Poin-poin bahasan utama..."
                    className="w-full"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="m-notes">Catatan</Label>
                  <Textarea
                    id="m-notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={2}
                    placeholder="Catatan tambahan..."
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
              <Button type="submit" disabled={isPending}>
                {isPending ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title="Hapus Jadwal Rapat?"
        description={
          toDelete
            ? `Menghapus "${toDelete.title}" akan ikut menghapus notulen, presensi, dan follow up yang terhubung dengannya.`
            : undefined
        }
        pending={isPending}
        onConfirm={handleDelete}
      />

      <MeetingSchedulePrint items={filtered} school={school} />
    </>
  );
}
