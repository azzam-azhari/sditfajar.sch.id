'use client';

import * as React from 'react';
import { toast } from 'sonner';
import {
  CalendarDays,
  Clock,
  MapPin,
  Pencil,
  Plus,
  Printer,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  createTeacherDutyAction,
  deleteTeacherDutyAction,
  updateTeacherDutyAction,
  type TeacherDutyRow,
} from '@/actions/duty-schedule.actions';
import type { SchoolPrintIdentity } from '@/app/dashboard/admin/sarana-prasarana/_components/facility-print-report';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { SearchInput } from '@/components/common/search-input';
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
import { DAY_LABELS, formatTime, jakartaIsoDow } from '@/lib/date';
import { cn } from '@/lib/utils';
import {
  DUTY_DAYS,
  DUTY_ROLE_SUGGESTIONS,
  TEACHER_DUTY_SHIFTS,
  TEACHER_DUTY_SHIFT_LABELS,
  type TeacherDutyShift,
} from '@/validations/duty-schedule.schema';
import {
  DAY_THEME,
  DutyViewSwitcher,
  getInitials,
  type DutyViewMode,
} from '../../_components/duty-view-shared';
import { TeacherDutyPrintReport } from './teacher-duty-print-report';

export interface TeacherDutyItem extends TeacherDutyRow {
  teacherName: string;
}

export interface DutyTeacherOption {
  id: string;
  name: string;
  nuptk: string | null;
}

const SHIFT_BADGE_CLASSES: Record<TeacherDutyShift, string> = {
  seharian:
    'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300',
  pagi: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300',
  siang:
    'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300',
};

function toTimeInput(value: string | null): string {
  return value ? value.slice(0, 5) : '';
}

export function TeacherDutyClient({
  initialItems,
  teachers,
  activeYear,
  school,
  canManage,
  currentTeacherId,
}: {
  initialItems: TeacherDutyItem[];
  teachers: DutyTeacherOption[];
  activeYear: { id: string; name: string };
  school: SchoolPrintIdentity | null;
  canManage: boolean;
  currentTeacherId: string | null;
}) {
  const [items, setItems] = React.useState<TeacherDutyItem[]>(initialItems);
  const [viewMode, setViewMode] = React.useState<DutyViewMode>('card');
  const [search, setSearch] = React.useState('');
  const [dayFilter, setDayFilter] = React.useState<'all' | string>('all');
  const [shiftFilter, setShiftFilter] = React.useState<'all' | TeacherDutyShift>('all');
  const [isPending, startTransition] = React.useTransition();

  const [isFormOpen, setIsFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<TeacherDutyItem | null>(null);
  const [toDelete, setToDelete] = React.useState<TeacherDutyItem | null>(null);

  const [dayOfWeek, setDayOfWeek] = React.useState<string>('1');
  const [teacherId, setTeacherId] = React.useState<string>('');
  const [shift, setShift] = React.useState<TeacherDutyShift>('seharian');
  const [startTime, setStartTime] = React.useState('');
  const [endTime, setEndTime] = React.useState('');
  const [roleLabel, setRoleLabel] = React.useState('');
  const [dutyArea, setDutyArea] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>({});

  const todayDow = jakartaIsoDow();

  const teacherNameById = React.useMemo(
    () => new Map(teachers.map((t) => [t.id, t.name])),
    [teachers]
  );

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (dayFilter !== 'all' && item.day_of_week !== Number(dayFilter)) return false;
      if (shiftFilter !== 'all' && item.shift !== shiftFilter) return false;
      if (!q) return true;
      return (
        item.teacherName.toLowerCase().includes(q) ||
        (item.role_label?.toLowerCase().includes(q) ?? false) ||
        (item.duty_area?.toLowerCase().includes(q) ?? false) ||
        (item.notes?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [items, search, dayFilter, shiftFilter]);

  const sortedFiltered = React.useMemo(
    () =>
      [...filtered].sort(
        (a, b) =>
          a.day_of_week - b.day_of_week ||
          a.teacherName.localeCompare(b.teacherName, 'id')
      ),
    [filtered]
  );

  const visibleDays = React.useMemo(
    () => (dayFilter === 'all' ? DUTY_DAYS : ([Number(dayFilter)] as const)),
    [dayFilter]
  );

  const openCreate = (presetDay?: number) => {
    setEditing(null);
    setDayOfWeek(String(presetDay ?? 1));
    setTeacherId(teachers[0]?.id ?? '');
    setShift('seharian');
    setStartTime('');
    setEndTime('');
    setRoleLabel('');
    setDutyArea('');
    setNotes('');
    setFieldErrors({});
    setIsFormOpen(true);
  };

  const openEdit = (item: TeacherDutyItem) => {
    setEditing(item);
    setDayOfWeek(String(item.day_of_week));
    setTeacherId(item.teacher_id);
    setShift(item.shift);
    setStartTime(toTimeInput(item.start_time));
    setEndTime(toTimeInput(item.end_time));
    setRoleLabel(item.role_label ?? '');
    setDutyArea(item.duty_area ?? '');
    setNotes(item.notes ?? '');
    setFieldErrors({});
    setIsFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});

    const payload = {
      academic_year_id: activeYear.id,
      day_of_week: Number(dayOfWeek),
      teacher_id: teacherId,
      shift,
      start_time: startTime || null,
      end_time: endTime || null,
      role_label: roleLabel || null,
      duty_area: dutyArea || null,
      notes: notes || null,
    };

    startTransition(async () => {
      const res = editing
        ? await updateTeacherDutyAction(editing.id, payload)
        : await createTeacherDutyAction(payload);

      if (!res.success) {
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        toast.error(res.error);
        return;
      }

      const teacherName = teacherNameById.get(res.data.teacher_id) ?? 'Guru';
      const updatedItem: TeacherDutyItem = { ...res.data, teacherName };

      setItems((prev) =>
        editing
          ? prev.map((it) => (it.id === editing.id ? updatedItem : it))
          : [...prev, updatedItem]
      );
      toast.success(
        editing ? 'Jadwal piket guru diperbarui.' : 'Jadwal piket guru ditambahkan.'
      );
      setIsFormOpen(false);
    });
  };

  const handleDelete = () => {
    if (!toDelete) return;
    const target = toDelete;
    startTransition(async () => {
      const res = await deleteTeacherDutyAction(target.id);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setItems((prev) => prev.filter((it) => it.id !== target.id));
      toast.success(`Jadwal piket ${target.teacherName} dihapus.`);
      setToDelete(null);
    });
  };

  const tableColumns = React.useMemo<ZebraColumn<TeacherDutyItem>[]>(() => {
    const cols: ZebraColumn<TeacherDutyItem>[] = [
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
        header: 'Nama Guru',
        cardSlot: 'title',
        cell: (item) => {
          const theme = DAY_THEME[item.day_of_week] ?? DAY_THEME[1];
          const isMine = currentTeacherId !== null && item.teacher_id === currentTeacherId;
          return (
            <div className="flex items-center gap-2.5">
              <span
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold',
                  theme.avatar
                )}
                aria-hidden
              >
                {getInitials(item.teacherName)}
              </span>
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                <span className="font-medium text-foreground">{item.teacherName}</span>
                {isMine && (
                  <Badge variant="secondary" className="h-4 px-1.5 text-[10px] font-medium">
                    Piket Saya
                  </Badge>
                )}
              </div>
            </div>
          );
        },
      },
      {
        header: 'Shift & Jam',
        cell: (item) => (
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge
              variant="outline"
              className={cn('text-[10px] font-medium', SHIFT_BADGE_CLASSES[item.shift])}
            >
              {TEACHER_DUTY_SHIFT_LABELS[item.shift]}
            </Badge>
            {item.start_time && item.end_time && (
              <span className="font-mono text-[11px] text-muted-foreground">
                {formatTime(item.start_time)}–{formatTime(item.end_time)}
              </span>
            )}
          </div>
        ),
      },
      {
        header: 'Peran Piket',
        cell: (item) => (
          <span className="text-xs text-foreground">{item.role_label || '-'}</span>
        ),
      },
      {
        header: 'Area Tugas',
        cell: (item) => (
          <span className="text-xs text-foreground">{item.duty_area || '-'}</span>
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
          <ButtonGroup className="justify-end" aria-label={`Aksi piket ${item.teacherName}`}>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="text-muted-foreground hover:text-foreground"
              onClick={() => openEdit(item)}
              aria-label={`Ubah piket ${item.teacherName}`}
            >
              <Pencil className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              onClick={() => setToDelete(item)}
              aria-label={`Hapus piket ${item.teacherName}`}
            >
              <Trash2 className="size-3.5" />
            </Button>
          </ButtonGroup>
        ),
      });
    }

    return cols;
  }, [canManage, currentTeacherId, todayDow]);

  return (
    <>
      <div className="space-y-5 print:hidden">
        {/* Header sesuai referensi */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Jadwal Piket Guru
            </h1>
            <p className="text-sm text-muted-foreground">
              {canManage
                ? `Kelola jadwal piket guru · Tahun Ajaran ${activeYear.name}`
                : `Jadwal piket guru · Tahun Ajaran ${activeYear.name}`}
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
                disabled={teachers.length === 0}
                onClick={() => openCreate(1)}
              >
                <Plus className="size-4" />
                Tambah Jadwal Piket
              </Button>
            )}
          </div>
        </div>

        {/* Menubar filter & pengubah tampilan Kartu / Tabel */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="w-full sm:w-64">
              <SearchInput
                value={search}
                onValueChange={setSearch}
                placeholder="Cari guru, peran, atau area..."
              />
            </div>
            <Select value={dayFilter} onValueChange={setDayFilter}>
              <SelectTrigger className="w-[calc(50%-0.25rem)] sm:w-36 h-9 text-xs">
                <SelectValue placeholder="Filter hari" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Hari</SelectItem>
                {DUTY_DAYS.map((d) => (
                  <SelectItem key={d} value={String(d)}>
                    {DAY_LABELS[d]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={shiftFilter}
              onValueChange={(v) => setShiftFilter(v as 'all' | TeacherDutyShift)}
            >
              <SelectTrigger className="w-[calc(50%-0.25rem)] sm:w-36 h-9 text-xs">
                <SelectValue placeholder="Filter shift" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Shift</SelectItem>
                {TEACHER_DUTY_SHIFTS.map((s) => (
                  <SelectItem key={s} value={s}>
                    {TEACHER_DUTY_SHIFT_LABELS[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2.5 lg:justify-end">
            <Badge variant="outline" className="w-fit text-xs font-normal tabular-nums">
              Total {filtered.length} petugas
            </Badge>
            <DutyViewSwitcher value={viewMode} onChange={setViewMode} />
          </div>
        </div>

        {/* Tampilan Kartu (Default) / Tampilan Tabel */}
        {viewMode === 'table' ? (
          <ZebraDataTable
            data={sortedFiltered}
            columns={tableColumns}
            keyExtractor={(item) => item.id}
            emptyText="Tidak ada jadwal piket guru yang sesuai filter."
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
              const dayItems = filtered
                .filter((item) => item.day_of_week === day)
                .sort((a, b) => a.teacherName.localeCompare(b.teacherName, 'id'));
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
                              ? `${dayItems.length} petugas piket`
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
                        {canManage && teachers.length > 0 && (
                          <button
                            type="button"
                            onClick={() => openCreate(day)}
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
                        {canManage && teachers.length > 0 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 gap-1 text-[11px] text-primary hover:text-primary"
                            onClick={() => openCreate(day)}
                          >
                            <Plus className="size-3" />
                            Tambah untuk {DAY_LABELS[day]}
                          </Button>
                        )}
                      </div>
                    ) : (
                      <ul className="space-y-2.5">
                        {dayItems.map((item) => {
                          const isMine =
                            currentTeacherId !== null && item.teacher_id === currentTeacherId;
                          return (
                            <li
                              key={item.id}
                              className={cn(
                                'rounded-xl border p-3 text-xs space-y-2 transition-colors',
                                isMine
                                  ? 'border-primary/40 bg-primary/5'
                                  : 'border-border/70 bg-muted/20 hover:bg-muted/35'
                              )}
                            >
                              <div className="flex items-start gap-2.5">
                                <span
                                  className={cn(
                                    'flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold',
                                    theme.avatar
                                  )}
                                  aria-hidden
                                >
                                  {getInitials(item.teacherName)}
                                </span>
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex items-start justify-between gap-1.5">
                                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                      <span className="font-semibold text-foreground leading-snug">
                                        {item.teacherName}
                                      </span>
                                      {isMine && (
                                        <Badge
                                          variant="secondary"
                                          className="h-4 px-1.5 text-[10px] font-medium"
                                        >
                                          Piket Saya
                                        </Badge>
                                      )}
                                    </div>
                                    {canManage && (
                                      <ButtonGroup className="shrink-0 -mt-1 -mr-1" aria-label={`Aksi piket ${item.teacherName}`}>
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="icon-sm"
                                          className="text-muted-foreground hover:text-foreground"
                                          onClick={() => openEdit(item)}
                                          aria-label={`Ubah piket ${item.teacherName}`}
                                        >
                                          <Pencil className="size-3.5" />
                                        </Button>
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="icon-sm"
                                          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                          onClick={() => setToDelete(item)}
                                          aria-label={`Hapus piket ${item.teacherName}`}
                                        >
                                          <Trash2 className="size-3.5" />
                                        </Button>
                                      </ButtonGroup>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <Badge
                                      variant="outline"
                                      className={cn(
                                        'h-4 px-1.5 text-[10px] font-medium',
                                        SHIFT_BADGE_CLASSES[item.shift]
                                      )}
                                    >
                                      {TEACHER_DUTY_SHIFT_LABELS[item.shift]}
                                    </Badge>
                                    {item.start_time && item.end_time && (
                                      <span className="inline-flex items-center gap-1 rounded-md bg-background/80 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground border border-border/50">
                                        <Clock className="size-2.5" aria-hidden />
                                        {formatTime(item.start_time)}–{formatTime(item.end_time)}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {(item.role_label || item.duty_area) && (
                                <div className="flex flex-wrap items-center gap-1.5 pl-10">
                                  {item.role_label && (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-background px-2 py-0.5 text-[10px] font-medium text-foreground/80 border border-border/60">
                                      <ShieldCheck className="size-3 shrink-0 text-muted-foreground" aria-hidden />
                                      {item.role_label}
                                    </span>
                                  )}
                                  {item.duty_area && (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-background px-2 py-0.5 text-[10px] text-muted-foreground border border-border/60">
                                      <MapPin className="size-3 shrink-0" aria-hidden />
                                      {item.duty_area}
                                    </span>
                                  )}
                                </div>
                              )}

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

      {/* Modal Tambah / Edit Jadwal Piket Guru */}
      <Dialog open={isFormOpen} onOpenChange={(open) => !isPending && setIsFormOpen(open)}>
        <DialogContent className="sm:max-w-2xl p-0 gap-0 overflow-hidden">
          <DialogHeader className="border-b border-border/80 px-6 py-4">
            <DialogTitle>
              {editing ? 'Edit Jadwal Piket Guru' : 'Tambah Jadwal Piket Guru'}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Tentukan hari, shift, petugas guru, serta peran dan area tugas piket.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="flex flex-col">
            <div className="max-h-[70vh] overflow-y-auto px-6 py-5 space-y-5">
              {/* 1. Jadwal & Petugas */}
              <div className="rounded-xl border border-border/70 bg-muted/20 p-4 space-y-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Jadwal & Petugas
                </p>

                <div className="space-y-1.5">
                  <Label htmlFor="td-teacher">Guru *</Label>
                  <Select value={teacherId} onValueChange={setTeacherId}>
                    <SelectTrigger id="td-teacher" className="w-full">
                      <SelectValue placeholder="Pilih guru" />
                    </SelectTrigger>
                    <SelectContent>
                      {teachers.map((t) => (
                        <SelectItem key={t.id} value={t.id}>
                          {t.name}
                          {t.nuptk ? ` (${t.nuptk})` : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {fieldErrors.teacher_id?.[0] && (
                    <p className="text-xs text-destructive">{fieldErrors.teacher_id[0]}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="td-day">Hari *</Label>
                    <Select value={dayOfWeek} onValueChange={setDayOfWeek}>
                      <SelectTrigger id="td-day" className="w-full">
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
                    {fieldErrors.day_of_week?.[0] && (
                      <p className="text-xs text-destructive">{fieldErrors.day_of_week[0]}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="td-shift">Shift *</Label>
                    <Select
                      value={shift}
                      onValueChange={(v) => setShift(v as TeacherDutyShift)}
                    >
                      <SelectTrigger id="td-shift" className="w-full">
                        <SelectValue placeholder="Pilih shift" />
                      </SelectTrigger>
                      <SelectContent>
                        {TEACHER_DUTY_SHIFTS.map((s) => (
                          <SelectItem key={s} value={s}>
                            {TEACHER_DUTY_SHIFT_LABELS[s]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="td-start">Jam Mulai (opsional)</Label>
                    <TimePicker
                      id="td-start"
                      value={startTime}
                      onChange={setStartTime}
                      clearable
                    />
                    {fieldErrors.start_time?.[0] && (
                      <p className="text-xs text-destructive">{fieldErrors.start_time[0]}</p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="td-end">Jam Selesai (opsional)</Label>
                    <TimePicker
                      id="td-end"
                      value={endTime}
                      onChange={setEndTime}
                      clearable
                    />
                    {fieldErrors.end_time?.[0] && (
                      <p className="text-xs text-destructive">{fieldErrors.end_time[0]}</p>
                    )}
                  </div>
                </div>
              </div>

              {/* 2. Peran & Area Tugas */}
              <div className="space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Peran & Area Tugas
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="td-role">Peran Piket</Label>
                    <Input
                      id="td-role"
                      value={roleLabel}
                      onChange={(e) => setRoleLabel(e.target.value)}
                      placeholder="Contoh: Koordinator Piket"
                      maxLength={80}
                      className="w-full"
                    />
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {DUTY_ROLE_SUGGESTIONS.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setRoleLabel(s)}
                          className="rounded-full border border-border bg-muted/40 px-2 py-0.5 text-[10px] text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="td-area">Area Tugas</Label>
                    <Input
                      id="td-area"
                      value={dutyArea}
                      onChange={(e) => setDutyArea(e.target.value)}
                      placeholder="Contoh: Gerbang Depan / Ruang Piket"
                      maxLength={120}
                      className="w-full"
                    />
                  </div>
                </div>
              </div>

              {/* 3. Catatan */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Catatan
                </p>
                <div className="space-y-1.5">
                  <Label htmlFor="td-notes">Catatan</Label>
                  <Textarea
                    id="td-notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Keterangan tambahan bila ada..."
                    rows={2}
                    maxLength={500}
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
              <Button type="submit" disabled={isPending || !teacherId}>
                {isPending ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Tambah'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title="Hapus Jadwal Piket Guru?"
        description={
          toDelete
            ? `Hapus ${toDelete.teacherName} dari jadwal piket hari ${DAY_LABELS[toDelete.day_of_week]}?`
            : undefined
        }
        pending={isPending}
        onConfirm={handleDelete}
      />

      <TeacherDutyPrintReport
        items={filtered}
        academicYearName={activeYear.name}
        school={school}
      />
    </>
  );
}
