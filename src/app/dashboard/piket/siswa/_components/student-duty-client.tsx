'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  CalendarDays,
  Check,
  Crown,
  Pencil,
  Plus,
  Printer,
  Trash2,
  Users,
} from 'lucide-react';
import {
  addStudentDutiesAction,
  deleteStudentDutyAction,
  updateStudentDutyAction,
  type StudentDutyRow,
} from '@/actions/duty-schedule.actions';
import type { SchoolPrintIdentity } from '@/app/dashboard/admin/sarana-prasarana/_components/facility-print-report';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { SearchInput } from '@/components/common/search-input';
import { ZebraDataTable, type ZebraColumn } from '@/components/common/zebra-data-table';
import { ChildSelector } from '@/components/lms/child-selector';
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
import { DAY_LABELS, jakartaIsoDow } from '@/lib/date';
import { cn } from '@/lib/utils';
import {
  DUTY_DAYS,
  STUDENT_DUTY_TASK_SUGGESTIONS,
  WEEKDAY_DUTY_DAYS,
} from '@/validations/duty-schedule.schema';
import {
  DAY_THEME,
  DutyViewSwitcher,
  getInitials,
  type DutyViewMode,
} from '../../_components/duty-view-shared';
import { StudentDutyPrintReport } from './student-duty-print-report';

export interface DutyClassroomOption {
  id: string;
  name: string;
  homeroomTeacherId: string | null;
}

export interface DutyStudentOption {
  id: string;
  name: string;
  nis: string;
}

export interface StudentDutyItem extends StudentDutyRow {
  studentName: string;
  nis: string;
}

const NO_LEADER = '__no_leader__';

export function StudentDutyClient({
  title,
  activeYear,
  school,
  classrooms,
  selectedClassroom,
  homeroomTeacherName,
  initialItems,
  rosterStudents,
  canManage,
  highlightStudentId,
  highlightLabel,
  parentChildren,
}: {
  title: string;
  activeYear: { id: string; name: string };
  school: SchoolPrintIdentity | null;
  classrooms: DutyClassroomOption[];
  selectedClassroom: DutyClassroomOption;
  homeroomTeacherName: string | null;
  initialItems: StudentDutyItem[];
  rosterStudents: DutyStudentOption[];
  canManage: boolean;
  highlightStudentId: string | null;
  highlightLabel: string;
  parentChildren?: { studentId: string; name: string; classroomName: string | null }[];
}) {
  const router = useRouter();
  const [items, setItems] = React.useState<StudentDutyItem[]>(initialItems);
  const [viewMode, setViewMode] = React.useState<DutyViewMode>('card');
  const [search, setSearch] = React.useState('');
  const [dayFilter, setDayFilter] = React.useState<'all' | string>('all');
  const [isPending, startTransition] = React.useTransition();

  const hasWeekendItems = React.useMemo(
    () => items.some((i) => i.day_of_week >= 6),
    [items]
  );
  const [showWeekend, setShowWeekend] = React.useState(hasWeekendItems);

  // Add modal state
  const [isAddOpen, setIsAddOpen] = React.useState(false);
  const [addDay, setAddDay] = React.useState('1');
  const [studentSearch, setStudentSearch] = React.useState('');
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [leaderId, setLeaderId] = React.useState(NO_LEADER);
  const [addTask, setAddTask] = React.useState('');
  const [addNotes, setAddNotes] = React.useState('');

  // Edit modal state
  const [editing, setEditing] = React.useState<StudentDutyItem | null>(null);
  const [editDay, setEditDay] = React.useState('1');
  const [editIsLeader, setEditIsLeader] = React.useState(false);
  const [editTask, setEditTask] = React.useState('');
  const [editNotes, setEditNotes] = React.useState('');

  // Delete state
  const [toDelete, setToDelete] = React.useState<StudentDutyItem | null>(null);
  const [showUnscheduled, setShowUnscheduled] = React.useState(false);

  const todayDow = jakartaIsoDow();
  const baseDays = showWeekend ? DUTY_DAYS : WEEKDAY_DUTY_DAYS;
  const visibleDays = React.useMemo(
    () => (dayFilter === 'all' ? baseDays : ([Number(dayFilter)] as const)),
    [dayFilter, baseDays]
  );

  const filteredItems = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (dayFilter !== 'all' && item.day_of_week !== Number(dayFilter)) return false;
      if (dayFilter === 'all' && !showWeekend && item.day_of_week >= 6) return false;
      if (!q) return true;
      return (
        item.studentName.toLowerCase().includes(q) ||
        item.nis.toLowerCase().includes(q) ||
        (item.task_label?.toLowerCase().includes(q) ?? false) ||
        (item.notes?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [items, search, dayFilter, showWeekend]);

  const sortedFilteredItems = React.useMemo(
    () =>
      [...filteredItems].sort(
        (a, b) =>
          a.day_of_week - b.day_of_week ||
          Number(b.is_leader) - Number(a.is_leader) ||
          a.studentName.localeCompare(b.studentName, 'id')
      ),
    [filteredItems]
  );

  const studentMetaById = React.useMemo(
    () => new Map(rosterStudents.map((s) => [s.id, s])),
    [rosterStudents]
  );

  const scheduledStudentIds = React.useMemo(
    () => new Set(items.map((i) => i.student_id)),
    [items]
  );

  const unscheduledStudents = React.useMemo(
    () => rosterStudents.filter((s) => !scheduledStudentIds.has(s.id)),
    [rosterStudents, scheduledStudentIds]
  );

  const scheduledOnAddDay = React.useMemo(() => {
    const dayNum = Number(addDay);
    return new Set(items.filter((i) => i.day_of_week === dayNum).map((i) => i.student_id));
  }, [items, addDay]);

  const filteredRoster = React.useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return rosterStudents;
    return rosterStudents.filter(
      (s) => s.name.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q)
    );
  }, [rosterStudents, studentSearch]);

  const openAdd = (presetDay?: number) => {
    setAddDay(String(presetDay ?? 1));
    setStudentSearch('');
    setSelectedIds(new Set());
    setLeaderId(NO_LEADER);
    setAddTask('');
    setAddNotes('');
    setIsAddOpen(true);
  };

  const openEdit = (item: StudentDutyItem) => {
    setEditing(item);
    setEditDay(String(item.day_of_week));
    setEditIsLeader(item.is_leader);
    setEditTask(item.task_label ?? '');
    setEditNotes(item.notes ?? '');
  };

  const toggleStudent = (studentId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) {
        next.delete(studentId);
        if (leaderId === studentId) setLeaderId(NO_LEADER);
      } else {
        next.add(studentId);
      }
      return next;
    });
  };

  const selectAllUnscheduled = () => {
    const available = unscheduledStudents
      .filter((s) => !scheduledOnAddDay.has(s.id))
      .map((s) => s.id);
    if (available.length === 0) {
      toast.info('Semua siswa yang belum terjadwal sudah ada atau tidak tersedia.');
      return;
    }
    setSelectedIds(new Set(available));
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ids = [...selectedIds].filter((id) => !scheduledOnAddDay.has(id));
    if (ids.length === 0) {
      toast.error('Pilih minimal satu siswa yang belum terjadwal pada hari ini.');
      return;
    }

    const validLeader =
      leaderId !== NO_LEADER && ids.includes(leaderId) ? leaderId : null;

    startTransition(async () => {
      const res = await addStudentDutiesAction({
        classroom_id: selectedClassroom.id,
        day_of_week: Number(addDay),
        student_ids: ids,
        leader_student_id: validLeader,
        task_label: addTask || null,
        notes: addNotes || null,
      });

      if (!res.success) {
        toast.error(res.error);
        return;
      }

      const addedItems: StudentDutyItem[] = res.data.inserted.map((row) => {
        const meta = studentMetaById.get(row.student_id);
        return {
          ...row,
          studentName: meta?.name ?? 'Siswa',
          nis: meta?.nis ?? '-',
        };
      });

      setItems((prev) => [...prev, ...addedItems]);
      if (Number(addDay) >= 6) setShowWeekend(true);
      toast.success(
        `${addedItems.length} siswa ditambahkan ke jadwal piket ${DAY_LABELS[Number(addDay)]}${res.data.skippedCount > 0 ? ` (${res.data.skippedCount} dilewati karena sudah ada)` : ''}.`
      );
      setIsAddOpen(false);
    });
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const target = editing;

    startTransition(async () => {
      const res = await updateStudentDutyAction(target.id, {
        day_of_week: Number(editDay),
        is_leader: editIsLeader,
        task_label: editTask || null,
        notes: editNotes || null,
      });

      if (!res.success) {
        toast.error(res.error);
        return;
      }

      setItems((prev) =>
        prev.map((it) =>
          it.id === target.id
            ? { ...res.data, studentName: target.studentName, nis: target.nis }
            : it
        )
      );
      if (Number(editDay) >= 6) setShowWeekend(true);
      toast.success('Jadwal piket siswa diperbarui.');
      setEditing(null);
    });
  };

  const handleDelete = () => {
    if (!toDelete) return;
    const target = toDelete;
    startTransition(async () => {
      const res = await deleteStudentDutyAction(target.id);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setItems((prev) => prev.filter((it) => it.id !== target.id));
      toast.success(`${target.studentName} dihapus dari jadwal piket.`);
      setToDelete(null);
    });
  };

  const checkedStudents = [...selectedIds]
    .filter((id) => !scheduledOnAddDay.has(id))
    .map((id) => studentMetaById.get(id))
    .filter((s): s is DutyStudentOption => Boolean(s));

  const tableColumns = React.useMemo<ZebraColumn<StudentDutyItem>[]>(() => {
    const cols: ZebraColumn<StudentDutyItem>[] = [
      {
        header: 'Hari',
        cell: (item) => {
          const theme = DAY_THEME[item.day_of_week] ?? DAY_THEME[1];
          const isToday = item.day_of_week === todayDow;
          return (
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="outline" className={cn('text-[11px] font-medium', theme.badge)}>
                {DAY_LABELS[item.day_of_week]}
              </Badge>
              {isToday && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                  <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />
                  Hari ini
                </span>
              )}
            </div>
          );
        },
      },
      {
        header: 'Nama Siswa',
        cardSlot: 'title',
        cell: (item) => {
          const theme = DAY_THEME[item.day_of_week] ?? DAY_THEME[1];
          const isHighlighted =
            highlightStudentId !== null && item.student_id === highlightStudentId;
          return (
            <div className="flex items-center gap-2.5">
              <span
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold',
                  item.is_leader
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                    : theme.avatar
                )}
                aria-hidden
              >
                {item.is_leader ? (
                  <Crown className="size-3.5" />
                ) : (
                  getInitials(item.studentName)
                )}
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-medium text-foreground">{item.studentName}</span>
                  {isHighlighted && (
                    <Badge variant="secondary" className="h-4 px-1.5 text-[10px] font-medium">
                      {highlightLabel}
                    </Badge>
                  )}
                </div>
                <div className="font-mono text-[10px] text-muted-foreground">
                  NIS: {item.nis}
                </div>
              </div>
            </div>
          );
        },
      },
      {
        header: 'Peran',
        cell: (item) =>
          item.is_leader ? (
            <Badge
              variant="outline"
              className="gap-1 text-[10px] font-medium border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
            >
              <Crown className="size-3" aria-hidden />
              Ketua Piket
            </Badge>
          ) : (
            <span className="text-xs text-muted-foreground">Anggota</span>
          ),
      },
      {
        header: 'Tugas Piket',
        cell: (item) => (
          <span className="text-xs text-foreground">{item.task_label || '-'}</span>
        ),
      },
      {
        header: 'Catatan',
        cardSlot: 'full',
        cell: (item) => (
          <span className="text-xs text-muted-foreground">{item.notes || '-'}</span>
        ),
      },
    ];

    if (canManage) {
      cols.push({
        header: 'Aksi',
        align: 'right',
        cardSlot: 'action',
        cell: (item) => (
          <ButtonGroup className="justify-end" aria-label={`Aksi piket ${item.studentName}`}>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="text-muted-foreground hover:text-foreground"
              onClick={() => openEdit(item)}
              aria-label={`Ubah piket ${item.studentName}`}
            >
              <Pencil className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              onClick={() => setToDelete(item)}
              aria-label={`Hapus piket ${item.studentName}`}
            >
              <Trash2 className="size-3.5" />
            </Button>
          </ButtonGroup>
        ),
      });
    }

    return cols;
  }, [canManage, highlightStudentId, highlightLabel, todayDow]);

  return (
    <>
      <div className="space-y-5 print:hidden">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">{title}</h1>
            <p className="text-sm text-muted-foreground">
              Kelas {selectedClassroom.name}
              {homeroomTeacherName ? ` · Wali Kelas: ${homeroomTeacherName}` : ''} · TA{' '}
              {activeYear.name}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {parentChildren && parentChildren.length > 0 && highlightStudentId && (
              <ChildSelector childrenList={parentChildren} selectedId={highlightStudentId} />
            )}
            {classrooms.length > 1 && (
              <Select
                value={selectedClassroom.id}
                onValueChange={(id) => router.push(`/dashboard/piket/siswa?kelas=${id}`)}
              >
                <SelectTrigger className="w-44 h-9 text-xs">
                  <SelectValue placeholder="Pilih rombel" />
                </SelectTrigger>
                <SelectContent>
                  {classrooms.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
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
                disabled={rosterStudents.length === 0}
                onClick={() => openAdd(1)}
              >
                <Plus className="size-4" />
                Tambah Jadwal Piket
              </Button>
            )}
          </div>
        </div>

        {/* Menubar filter & pengubah tampilan Kartu / Tabel */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <div className="w-full sm:w-64">
                <SearchInput
                  value={search}
                  onValueChange={setSearch}
                  placeholder="Cari siswa, NIS, atau tugas..."
                />
              </div>
              <Select value={dayFilter} onValueChange={setDayFilter}>
                <SelectTrigger className="w-full sm:w-36 h-9 text-xs">
                  <SelectValue placeholder="Filter hari" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Hari</SelectItem>
                  {baseDays.map((d) => (
                    <SelectItem key={d} value={String(d)}>
                      {DAY_LABELS[d]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-end">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-fit text-xs text-muted-foreground"
                onClick={() => {
                  setShowWeekend((prev) => {
                    const next = !prev;
                    if (!next && Number(dayFilter) >= 6) setDayFilter('all');
                    return next;
                  });
                }}
              >
                {showWeekend ? 'Sembunyikan Sabtu–Minggu' : 'Tampilkan Sabtu–Minggu'}
              </Button>
              <DutyViewSwitcher value={viewMode} onChange={setViewMode} />
            </div>
          </div>

          {canManage && (
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="gap-1 text-xs font-normal">
                <Users className="size-3.5" aria-hidden />
                Total Murid: <strong className="font-semibold">{rosterStudents.length}</strong>
              </Badge>
              <Badge
                variant="outline"
                className="text-xs font-normal border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
              >
                Sudah Terjadwal: {rosterStudents.length - unscheduledStudents.length}
              </Badge>
              {unscheduledStudents.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setShowUnscheduled((v) => !v)}
                  className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300 transition-colors"
                >
                  Belum Terjadwal: {unscheduledStudents.length}
                  {showUnscheduled ? ' (tutup)' : ' (lihat)'}
                </button>
              ) : (
                <Badge
                  variant="outline"
                  className="text-xs font-normal border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300"
                >
                  Semua siswa sudah terjadwal
                </Badge>
              )}
            </div>
          )}
        </div>

        {/* Daftar siswa belum terjadwal (mode kelola) */}
        {canManage && showUnscheduled && unscheduledStudents.length > 0 && (
          <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-3.5 dark:border-amber-900/50 dark:bg-amber-950/20 space-y-2">
            <div className="text-xs font-medium text-amber-900 dark:text-amber-200">
              Siswa belum mendapat jadwal piket minggu ini:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {unscheduledStudents.map((s) => (
                <Badge key={s.id} variant="secondary" className="text-[11px] font-normal">
                  {s.name}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Tampilan Kartu (Default) / Tampilan Tabel */}
        {viewMode === 'table' ? (
          <ZebraDataTable
            data={sortedFilteredItems}
            columns={tableColumns}
            keyExtractor={(item) => item.id}
            emptyText="Tidak ada jadwal piket siswa yang sesuai filter."
            mobileCards
          />
        ) : (
          <div
            className={cn(
              'grid grid-cols-1 gap-4',
              visibleDays.length === 1
                ? 'max-w-xl'
                : 'md:grid-cols-2 lg:grid-cols-3'
            )}
          >
            {visibleDays.map((day) => {
              const theme = DAY_THEME[day] ?? DAY_THEME[1];
              const dayItems = filteredItems
                .filter((item) => item.day_of_week === day)
                .sort(
                  (a, b) =>
                    Number(b.is_leader) - Number(a.is_leader) ||
                    a.studentName.localeCompare(b.studentName, 'id')
                );
              const isToday = day === todayDow;

              return (
                <div
                  key={day}
                  className={cn(
                    'group/card flex flex-col overflow-hidden rounded-2xl border border-border/80 bg-card shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md',
                    isToday && cn('ring-2 shadow-sm', theme.ring)
                  )}
                >
                  <div
                    className={cn(
                      'relative overflow-hidden px-4 py-3.5 text-white',
                      theme.header
                    )}
                  >
                    <div
                      className="pointer-events-none absolute -right-6 -top-6 size-24 rounded-full bg-white/10"
                      aria-hidden
                    />
                    <div className="relative flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/15 backdrop-blur-xs">
                          <CalendarDays className="size-4" aria-hidden />
                        </div>
                        <div className="min-w-0">
                          <h2 className="font-bold text-base leading-tight truncate">
                            {DAY_LABELS[day]}
                          </h2>
                          <p className="text-[11px] text-white/80 tabular-nums">
                            {dayItems.length > 0
                              ? `${dayItems.length} siswa piket`
                              : 'Belum ada jadwal'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isToday && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold text-slate-900 shadow-xs">
                            <span
                              className="size-1.5 rounded-full bg-emerald-500 animate-pulse"
                              aria-hidden
                            />
                            Hari ini
                          </span>
                        )}
                        {canManage && rosterStudents.length > 0 && (
                          <button
                            type="button"
                            onClick={() => openAdd(day)}
                            title={`Tambah piket hari ${DAY_LABELS[day]}`}
                            aria-label={`Tambah piket hari ${DAY_LABELS[day]}`}
                            className="rounded-lg bg-white/15 p-1.5 hover:bg-white/25 transition-colors"
                          >
                            <Plus className="size-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex-1 p-3.5">
                    {dayItems.length === 0 ? (
                      <div className="flex min-h-[124px] flex-col items-center justify-center gap-2 text-center py-2">
                        <div className="flex size-10 items-center justify-center rounded-full bg-muted/60 text-muted-foreground/70">
                          <CalendarDays className="size-4" aria-hidden />
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Tidak ada jadwal piket
                        </p>
                        {canManage && rosterStudents.length > 0 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 gap-1 text-[11px] text-primary hover:text-primary"
                            onClick={() => openAdd(day)}
                          >
                            <Plus className="size-3" />
                            Tambah untuk {DAY_LABELS[day]}
                          </Button>
                        )}
                      </div>
                    ) : (
                      <ul className="space-y-2">
                        {dayItems.map((item) => {
                          const isHighlighted =
                            highlightStudentId !== null && item.student_id === highlightStudentId;
                          return (
                            <li
                              key={item.id}
                              className={cn(
                                'rounded-xl border p-2.5 text-xs space-y-1.5 transition-colors',
                                isHighlighted
                                  ? 'border-primary/40 bg-primary/5'
                                  : 'border-border/70 bg-muted/20 hover:bg-muted/35'
                              )}
                            >
                              <div className="flex items-start gap-2.5">
                                <span
                                  className={cn(
                                    'flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold',
                                    item.is_leader
                                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                                      : theme.avatar
                                  )}
                                  aria-hidden
                                >
                                  {item.is_leader ? (
                                    <Crown className="size-4" />
                                  ) : (
                                    getInitials(item.studentName)
                                  )}
                                </span>
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex items-start justify-between gap-1.5">
                                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                      <span className="font-semibold text-foreground leading-snug">
                                        {item.studentName}
                                      </span>
                                      {item.is_leader && (
                                        <Badge
                                          variant="outline"
                                          className="h-4 gap-0.5 px-1.5 text-[10px] font-medium border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                                        >
                                          <Crown className="size-2.5" aria-hidden />
                                          Ketua
                                        </Badge>
                                      )}
                                      {isHighlighted && (
                                        <Badge
                                          variant="secondary"
                                          className="h-4 px-1.5 text-[10px] font-medium"
                                        >
                                          {highlightLabel}
                                        </Badge>
                                      )}
                                    </div>
                                    {canManage && (
                                      <ButtonGroup className="shrink-0 -mt-1 -mr-1" aria-label={`Aksi piket ${item.studentName}`}>
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="icon-sm"
                                          className="text-muted-foreground hover:text-foreground"
                                          onClick={() => openEdit(item)}
                                          aria-label={`Ubah piket ${item.studentName}`}
                                        >
                                          <Pencil className="size-3.5" />
                                        </Button>
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="icon-sm"
                                          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                          onClick={() => setToDelete(item)}
                                          aria-label={`Hapus piket ${item.studentName}`}
                                        >
                                          <Trash2 className="size-3.5" />
                                        </Button>
                                      </ButtonGroup>
                                    )}
                                  </div>
                                  {item.task_label && (
                                    <span className="inline-block rounded-md bg-background px-2 py-0.5 text-[10px] text-muted-foreground border border-border/60">
                                      {item.task_label}
                                    </span>
                                  )}
                                </div>
                              </div>
                              {item.notes && (
                                <p className="ml-10 border-l-2 border-border pl-2 text-[11px] text-muted-foreground leading-relaxed">
                                  {item.notes}
                                </p>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Tambah Multi-Siswa */}
      <Dialog open={isAddOpen} onOpenChange={(open) => !isPending && setIsAddOpen(open)}>
        <DialogContent className="sm:max-w-2xl p-0 gap-0 overflow-hidden">
          <DialogHeader className="border-b border-border/80 px-6 py-4">
            <DialogTitle>Tambah Jadwal Piket Siswa</DialogTitle>
            <DialogDescription className="text-xs">
              Pilih hari dan siswa yang bertugas piket kebersihan untuk kelas{' '}
              {selectedClassroom.name}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddSubmit} className="flex flex-col">
            <div className="max-h-[70vh] overflow-y-auto px-6 py-5 space-y-5">
              {/* 1. Pengaturan Hari */}
              <div className="rounded-xl border border-border/70 bg-muted/20 p-4 space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Pengaturan Hari
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="sd-add-day">Hari *</Label>
                    <Select value={addDay} onValueChange={setAddDay}>
                      <SelectTrigger id="sd-add-day" className="w-full">
                        <SelectValue placeholder="Pilih hari" />
                      </SelectTrigger>
                      <SelectContent>
                        {DUTY_DAYS.map((day) => (
                          <SelectItem key={day} value={String(day)}>
                            {DAY_LABELS[day]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="sd-leader">Ketua Piket (opsional)</Label>
                    <Select
                      value={leaderId}
                      onValueChange={setLeaderId}
                      disabled={checkedStudents.length === 0}
                    >
                      <SelectTrigger id="sd-leader" className="w-full">
                        <SelectValue
                          placeholder={
                            checkedStudents.length === 0
                              ? 'Pilih siswa dulu'
                              : 'Pilih ketua piket'
                          }
                        />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NO_LEADER}>Tidak ada ketua</SelectItem>
                        {checkedStudents.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* 2. Daftar Siswa */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Daftar Siswa
                    </p>
                    <Badge
                      variant="outline"
                      className="h-5 px-2 text-[10px] font-normal tabular-nums"
                    >
                      {checkedStudents.length} dipilih
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    {checkedStudents.length > 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-[11px] text-muted-foreground"
                        onClick={() => {
                          setSelectedIds(new Set());
                          setLeaderId(NO_LEADER);
                        }}
                      >
                        Bersihkan
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2.5 text-[11px]"
                      onClick={selectAllUnscheduled}
                    >
                      Pilih Belum Piket
                    </Button>
                  </div>
                </div>
                <SearchInput
                  value={studentSearch}
                  onValueChange={setStudentSearch}
                  placeholder="Cari nama atau NIS siswa..."
                />
                <div className="max-h-60 overflow-y-auto rounded-xl border border-border/80 bg-card divide-y divide-border/60">
                  {filteredRoster.length === 0 ? (
                    <p className="p-6 text-center text-xs text-muted-foreground">
                      Siswa tidak ditemukan.
                    </p>
                  ) : (
                    filteredRoster.map((student) => {
                      const alreadyToday = scheduledOnAddDay.has(student.id);
                      const hasAnyDuty = scheduledStudentIds.has(student.id);
                      const checked = !alreadyToday && selectedIds.has(student.id);

                      return (
                        <button
                          key={student.id}
                          type="button"
                          disabled={alreadyToday}
                          onClick={() => toggleStudent(student.id)}
                          className={cn(
                            'flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs transition-colors',
                            alreadyToday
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
                              {getInitials(student.name)}
                            </span>
                            <div className="min-w-0 space-y-0.5">
                              <div className="font-medium truncate text-foreground">
                                {student.name}
                              </div>
                              <div className="font-mono text-[10px] text-muted-foreground">
                                NIS: {student.nis}
                              </div>
                            </div>
                          </div>
                          <div className="shrink-0">
                            {alreadyToday ? (
                              <Badge
                                variant="outline"
                                className="text-[10px] border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
                              >
                                Sudah di hari ini
                              </Badge>
                            ) : !hasAnyDuty ? (
                              <Badge
                                variant="outline"
                                className="text-[10px] border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300"
                              >
                                Belum piket
                              </Badge>
                            ) : null}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* 3. Tugas & Catatan */}
              <div className="space-y-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Tugas & Catatan
                </p>
                <div className="space-y-1.5">
                  <Label htmlFor="sd-add-task">Tugas Piket (opsional)</Label>
                  <Input
                    id="sd-add-task"
                    value={addTask}
                    onChange={(e) => setAddTask(e.target.value)}
                    placeholder="Contoh: Menyapu & Merapikan Meja"
                    maxLength={100}
                    className="w-full"
                  />
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {STUDENT_DUTY_TASK_SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setAddTask(s)}
                        className="rounded-full border border-border bg-muted/40 px-2 py-0.5 text-[10px] text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="sd-add-notes">Catatan (opsional)</Label>
                  <Textarea
                    id="sd-add-notes"
                    value={addNotes}
                    onChange={(e) => setAddNotes(e.target.value)}
                    placeholder="Keterangan tambahan..."
                    rows={2}
                    maxLength={300}
                    className="w-full"
                  />
                </div>
              </div>
            </div>

            <DialogFooter className="flex-col-reverse gap-2 border-t border-border/80 bg-muted/20 px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[11px] text-muted-foreground tabular-nums">
                {checkedStudents.length > 0
                  ? `Siap menambahkan ${checkedStudents.length} siswa.`
                  : 'Pilih minimal 1 siswa.'}
              </p>
              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => setIsAddOpen(false)}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={isPending || checkedStudents.length === 0}>
                  {isPending ? 'Menyimpan...' : `Tambahkan (${checkedStudents.length})`}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Edit Satu Siswa */}
      <Dialog open={editing !== null} onOpenChange={(open) => !isPending && !open && setEditing(null)}>
        <DialogContent className="sm:max-w-lg p-0 gap-0 overflow-hidden">
          <DialogHeader className="border-b border-border/80 px-6 py-4">
            <DialogTitle>Edit Piket: {editing?.studentName}</DialogTitle>
            <DialogDescription className="text-xs">
              Ubah hari piket, status ketua, tugas, atau catatan siswa.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditSubmit} className="flex flex-col">
            <div className="max-h-[70vh] overflow-y-auto px-6 py-5 space-y-5">
              <div className="rounded-xl border border-border/70 bg-muted/20 p-4 space-y-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Jadwal & Peran
                </p>
                <div className="space-y-1.5">
                  <Label htmlFor="sd-edit-day">Hari *</Label>
                  <Select value={editDay} onValueChange={setEditDay}>
                    <SelectTrigger id="sd-edit-day" className="w-full">
                      <SelectValue placeholder="Pilih hari" />
                    </SelectTrigger>
                    <SelectContent>
                      {DUTY_DAYS.map((day) => (
                        <SelectItem key={day} value={String(day)}>
                          {DAY_LABELS[day]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <label className="flex items-center gap-2.5 rounded-lg border border-border/80 bg-background px-3 py-2.5 text-xs font-medium cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={editIsLeader}
                    onChange={(e) => setEditIsLeader(e.target.checked)}
                    className="size-4 rounded border-border accent-primary"
                  />
                  <span>Tandai sebagai Ketua Piket</span>
                </label>
              </div>

              <div className="space-y-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Tugas & Catatan
                </p>
                <div className="space-y-1.5">
                  <Label htmlFor="sd-edit-task">Tugas Piket</Label>
                  <Input
                    id="sd-edit-task"
                    value={editTask}
                    onChange={(e) => setEditTask(e.target.value)}
                    placeholder="Contoh: Menyapu"
                    maxLength={100}
                    className="w-full"
                  />
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {STUDENT_DUTY_TASK_SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setEditTask(s)}
                        className="rounded-full border border-border bg-muted/40 px-2 py-0.5 text-[10px] text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="sd-edit-notes">Catatan</Label>
                  <Textarea
                    id="sd-edit-notes"
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    rows={2}
                    maxLength={300}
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
                onClick={() => setEditing(null)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title="Hapus dari Jadwal Piket?"
        description={
          toDelete
            ? `Hapus ${toDelete.studentName} dari jadwal piket hari ${DAY_LABELS[toDelete.day_of_week]}?`
            : undefined
        }
        pending={isPending}
        onConfirm={handleDelete}
      />

      <StudentDutyPrintReport
        items={items}
        days={visibleDays}
        classroomName={selectedClassroom.name}
        homeroomTeacherName={homeroomTeacherName}
        academicYearName={activeYear.name}
        school={school}
      />
    </>
  );
}
