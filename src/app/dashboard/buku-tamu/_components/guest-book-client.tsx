'use client';

import * as React from 'react';
import { toast } from 'sonner';
import {
  BookUser,
  CalendarClock,
  Clock3,
  Eye,
  LogOut,
  MoreHorizontal,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
  Users,
} from 'lucide-react';
import {
  checkOutGuestBookAction,
  createGuestBookAction,
  deleteGuestBookAction,
  updateGuestBookAction,
  type GuestBookRow,
} from '@/actions/guest-book.actions';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { DataTablePagination } from '@/components/common/data-table-pagination';
import { DatePicker } from '@/components/common/date-picker';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
import { cn } from '@/lib/utils';
import {
  GUEST_CATEGORIES,
  GUEST_CATEGORY_LABELS,
  GUEST_IDENTITY_TYPES,
  GUEST_IDENTITY_TYPE_LABELS,
  GUEST_STATUSES,
  GUEST_STATUS_LABELS,
  type GuestCategory,
  type GuestIdentityType,
  type GuestStatus,
} from '@/validations/guest-book.schema';
import {
  GuestBookPrintReport,
  type SchoolPrintIdentity,
} from './guest-book-print-report';

export interface GuestBookTeacherOption {
  id: string;
  name: string;
}

type PeriodFilter = 'all' | 'today' | 'month' | 'date';

const CATEGORY_BADGE_CLASSES: Record<GuestCategory, string> = {
  orang_tua:
    'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/50 dark:text-sky-300',
  dinas:
    'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-300',
  yayasan:
    'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300',
  vendor:
    'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300',
  masyarakat:
    'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300',
};

const STATUS_BADGE_CLASSES: Record<GuestStatus, string> = {
  visiting:
    'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300',
  completed:
    'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300',
};

const PERIOD_LABELS: Record<PeriodFilter, string> = {
  all: 'Semua Periode',
  today: 'Hari Ini',
  month: 'Bulan Ini',
  date: 'Pilih Tanggal',
};

const MANUAL_HOST = '__manual__';
const NO_IDENTITY = '__none__';

function formatDisplayDate(dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return dateStr;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

function sortEntries(list: GuestBookRow[]): GuestBookRow[] {
  return [...list].sort((a, b) => {
    if (a.visit_date !== b.visit_date) return b.visit_date.localeCompare(a.visit_date);
    if (a.check_in_time !== b.check_in_time) return b.check_in_time.localeCompare(a.check_in_time);
    return b.created_at.localeCompare(a.created_at);
  });
}

export function GuestBookClient({
  initialEntries,
  teachers,
  school,
  canManage,
  todayIso,
  currentMonth,
  initialTimeIso,
}: {
  initialEntries: GuestBookRow[];
  teachers: GuestBookTeacherOption[];
  school: SchoolPrintIdentity | null;
  canManage: boolean;
  todayIso: string;
  currentMonth: string;
  initialTimeIso: string;
}) {
  const [entries, setEntries] = React.useState<GuestBookRow[]>(initialEntries);
  const [search, setSearch] = React.useState('');
  const [periodFilter, setPeriodFilter] = React.useState<PeriodFilter>('all');
  const [selectedDate, setSelectedDate] = React.useState<string>(todayIso);
  const [categoryFilter, setCategoryFilter] = React.useState<'all' | GuestCategory>('all');
  const [statusFilter, setStatusFilter] = React.useState<'all' | GuestStatus>('all');
  const [isPending, startTransition] = React.useTransition();

  // Dialog states
  const [isFormOpen, setIsFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<GuestBookRow | null>(null);
  const [viewing, setViewing] = React.useState<GuestBookRow | null>(null);
  const [toDelete, setToDelete] = React.useState<GuestBookRow | null>(null);

  // Form states
  const [visitDate, setVisitDate] = React.useState(todayIso);
  const [checkInTime, setCheckInTime] = React.useState(initialTimeIso);
  const [checkOutTime, setCheckOutTime] = React.useState('');
  const [visitorName, setVisitorName] = React.useState('');
  const [visitorCategory, setVisitorCategory] = React.useState<GuestCategory>('orang_tua');
  const [institution, setInstitution] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [visitorCount, setVisitorCount] = React.useState('1');
  const [purpose, setPurpose] = React.useState('');
  const [hostTeacherId, setHostTeacherId] = React.useState<string>(MANUAL_HOST);
  const [hostName, setHostName] = React.useState('');
  const [identityType, setIdentityType] = React.useState<string>(NO_IDENTITY);
  const [identityNote, setIdentityNote] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>({});

  const stats = React.useMemo(() => {
    const todayCount = entries.filter((e) => e.visit_date === todayIso).length;
    const visitingCount = entries.filter((e) => e.status === 'visiting').length;
    const monthCount = entries.filter((e) => e.visit_date.startsWith(currentMonth)).length;
    return { todayCount, visitingCount, monthCount };
  }, [entries, todayIso, currentMonth]);

  const filteredEntries = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((item) => {
      if (periodFilter === 'today' && item.visit_date !== todayIso) return false;
      if (periodFilter === 'month' && !item.visit_date.startsWith(currentMonth)) return false;
      if (periodFilter === 'date' && selectedDate && item.visit_date !== selectedDate) return false;
      if (categoryFilter !== 'all' && item.visitor_category !== categoryFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (q) {
        const haystack = [
          item.visitor_name,
          item.institution,
          item.phone,
          item.purpose,
          item.host_name,
          item.identity_note,
          item.notes,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [entries, search, periodFilter, selectedDate, categoryFilter, statusFilter, todayIso, currentMonth]);

  const filteredTotalPeople = React.useMemo(
    () => filteredEntries.reduce((sum, item) => sum + item.visitor_count, 0),
    [filteredEntries]
  );

  const hasActiveFilter =
    search.trim().length > 0 ||
    periodFilter !== 'all' ||
    categoryFilter !== 'all' ||
    statusFilter !== 'all';

  const filterSummary = React.useMemo(() => {
    const parts: string[] = [];
    if (periodFilter === 'today') parts.push(`Hari Ini (${formatDisplayDate(todayIso)})`);
    else if (periodFilter === 'month') parts.push(`Bulan ${currentMonth}`);
    else if (periodFilter === 'date' && selectedDate) {
      parts.push(`Tanggal ${formatDisplayDate(selectedDate)}`);
    }
    if (categoryFilter !== 'all') parts.push(GUEST_CATEGORY_LABELS[categoryFilter]);
    if (statusFilter !== 'all') parts.push(GUEST_STATUS_LABELS[statusFilter]);
    if (search.trim()) parts.push(`Cari "${search.trim()}"`);
    return parts.length > 0 ? parts.join(' · ') : null;
  }, [periodFilter, todayIso, currentMonth, selectedDate, categoryFilter, statusFilter, search]);

  const pagination = useTablePagination(filteredEntries, { defaultPageSize: 10 });

  const resetFilters = () => {
    setSearch('');
    setPeriodFilter('all');
    setSelectedDate(todayIso);
    setCategoryFilter('all');
    setStatusFilter('all');
  };

  const openCreateDialog = () => {
    setEditing(null);
    setVisitDate(todayIso);
    setCheckInTime(
      new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Jakarta',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).format(new Date())
    );
    setCheckOutTime('');
    setVisitorName('');
    setVisitorCategory('orang_tua');
    setInstitution('');
    setPhone('');
    setVisitorCount('1');
    setPurpose('');
    setHostTeacherId(MANUAL_HOST);
    setHostName('');
    setIdentityType(NO_IDENTITY);
    setIdentityNote('');
    setNotes('');
    setFieldErrors({});
    setIsFormOpen(true);
  };

  const openEditDialog = (row: GuestBookRow) => {
    setEditing(row);
    setVisitDate(row.visit_date);
    setCheckInTime(row.check_in_time);
    setCheckOutTime(row.check_out_time ?? '');
    setVisitorName(row.visitor_name);
    setVisitorCategory(row.visitor_category);
    setInstitution(row.institution ?? '');
    setPhone(row.phone ?? '');
    setVisitorCount(String(row.visitor_count));
    setPurpose(row.purpose);
    setHostTeacherId(row.host_teacher_id ?? MANUAL_HOST);
    setHostName(row.host_name);
    setIdentityType(row.identity_type ?? NO_IDENTITY);
    setIdentityNote(row.identity_note ?? '');
    setNotes(row.notes ?? '');
    setFieldErrors({});
    setIsFormOpen(true);
  };

  const handleTeacherChange = (value: string) => {
    setHostTeacherId(value);
    if (value !== MANUAL_HOST) {
      const found = teachers.find((t) => t.id === value);
      if (found) setHostName(found.name);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});

    const payload = {
      visit_date: visitDate,
      check_in_time: checkInTime,
      check_out_time: checkOutTime || null,
      visitor_name: visitorName,
      visitor_category: visitorCategory,
      institution: institution || null,
      phone: phone || null,
      visitor_count: Number(visitorCount),
      purpose,
      host_teacher_id: hostTeacherId === MANUAL_HOST ? null : hostTeacherId,
      host_name: hostName,
      identity_type: identityType === NO_IDENTITY ? null : (identityType as GuestIdentityType),
      identity_note: identityNote || null,
      status: checkOutTime ? ('completed' as GuestStatus) : ('visiting' as GuestStatus),
      notes: notes || null,
    };

    startTransition(async () => {
      const res = editing
        ? await updateGuestBookAction(editing.id, payload)
        : await createGuestBookAction(payload);

      if (!res.success) {
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        toast.error(res.error);
        return;
      }

      if (editing) {
        setEntries((prev) =>
          sortEntries(prev.map((item) => (item.id === res.data.id ? res.data : item)))
        );
      } else {
        setEntries((prev) => sortEntries([res.data, ...prev]));
      }

      toast.success(res.message ?? 'Data buku tamu berhasil disimpan.');
      setIsFormOpen(false);
    });
  };

  const handleQuickCheckOut = (row: GuestBookRow) => {
    startTransition(async () => {
      const res = await checkOutGuestBookAction(row.id);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setEntries((prev) => prev.map((item) => (item.id === res.data.id ? res.data : item)));
      toast.success(res.message ?? 'Kunjungan ditandai selesai.');
    });
  };

  const handleConfirmDelete = () => {
    if (!toDelete) return;
    const target = toDelete;
    startTransition(async () => {
      const res = await deleteGuestBookAction(target.id);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setEntries((prev) => prev.filter((item) => item.id !== target.id));
      setToDelete(null);
      toast.success(res.message ?? 'Data kunjungan berhasil dihapus.');
    });
  };

  const renderRowMenu = (row: GuestBookRow) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8"
          aria-label={`Aksi untuk ${row.visitor_name}`}
        >
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => setViewing(row)}>
          <Eye className="size-3.5" /> Detail
        </DropdownMenuItem>
        {canManage && (
          <>
            <DropdownMenuItem onSelect={() => openEditDialog(row)}>
              <Pencil className="size-3.5" /> Ubah
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => setToDelete(row)}>
              <Trash2 className="size-3.5" /> Hapus
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const columns: ZebraColumn<GuestBookRow>[] = [
    {
      header: 'Tanggal & Jam',
      headerClassName: 'w-36',
      cell: (row) => (
        <div className="space-y-1 whitespace-nowrap">
          <div className="font-medium text-foreground">{formatDisplayDate(row.visit_date)}</div>
          <div className="inline-flex items-center gap-1 rounded-md bg-muted/70 px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
            <Clock3 className="size-3" />
            <span>
              {row.check_in_time} – {row.check_out_time ?? '...'} WIB
            </span>
          </div>
        </div>
      ),
    },
    {
      header: 'Tamu',
      cardSlot: 'title',
      cell: (row) => (
        <div className="min-w-[180px] space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-foreground">{row.visitor_name}</span>
            {row.visitor_count > 1 && (
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                {row.visitor_count} orang
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <Badge
              variant="outline"
              className={cn('text-[10px] font-medium', CATEGORY_BADGE_CLASSES[row.visitor_category])}
            >
              {GUEST_CATEGORY_LABELS[row.visitor_category]}
            </Badge>
            {row.institution && <span className="truncate max-w-[200px]">{row.institution}</span>}
          </div>
        </div>
      ),
    },
    {
      header: 'Keperluan & Tujuan',
      cardSlot: 'full',
      cell: (row) => (
        <div className="min-w-[200px] max-w-[320px] space-y-1">
          <p className="text-xs text-foreground line-clamp-2">{row.purpose}</p>
          <p className="text-[11px] text-muted-foreground">
            Bertemu: <span className="font-medium text-foreground/90">{row.host_name}</span>
          </p>
        </div>
      ),
    },
    {
      header: 'Status',
      headerClassName: 'w-36',
      align: 'center',
      cell: (row) => (
        <Badge
          variant="outline"
          className={cn('whitespace-nowrap font-medium', STATUS_BADGE_CLASSES[row.status])}
        >
          {GUEST_STATUS_LABELS[row.status]}
        </Badge>
      ),
    },
    {
      header: 'Aksi',
      headerClassName: 'w-36',
      align: 'right',
      cardSlot: 'action',
      cell: (row) => (
        <div className="flex items-center justify-end gap-1">
          {canManage && row.status === 'visiting' && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isPending}
              onClick={() => handleQuickCheckOut(row)}
              className="h-8 gap-1 px-2 text-xs text-emerald-700 border-emerald-200 hover:bg-emerald-50 hover:text-emerald-800 dark:text-emerald-300 dark:border-emerald-900 dark:hover:bg-emerald-950/60"
              title="Tandai tamu sudah selesai / keluar"
            >
              <LogOut className="size-3.5" />
              Selesai
            </Button>
          )}
          {renderRowMenu(row)}
        </div>
      ),
    },
  ];

  const firstError = (key: string) => fieldErrors[key]?.[0];

  return (
    <>
      <div className="space-y-5 print:hidden">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              Buku Tamu Sekolah
            </h1>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Catatan kunjungan tamu sekolah oleh Tenaga Usaha (TU), Admin, dan Super Admin.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              className="h-9 gap-1.5"
            >
              <Printer className="size-4" />
              Cetak PDF
            </Button>
            {canManage && (
              <Button type="button" size="sm" onClick={openCreateDialog} className="h-9 gap-1.5">
                <Plus className="size-4" />
                Catat Tamu
              </Button>
            )}
          </div>
        </div>

        {/* Banner read-only pimpinan */}
        {!canManage && (
          <div className="flex items-center gap-2.5 rounded-lg border border-sky-200 bg-sky-50/70 px-3.5 py-2.5 text-xs text-sky-900 dark:border-sky-900/70 dark:bg-sky-950/30 dark:text-sky-200">
            <Eye className="size-4 shrink-0" />
            <span>
              Mode <strong>Hanya Lihat &amp; Cetak</strong>. Pencatatan dan perubahan data buku
              tamu dikelola oleh <strong>Tenaga Usaha (TU)</strong>, Admin, dan Super Admin.
            </span>
          </div>
        )}

        {/* Kartu Ringkasan */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            title="Tamu Hari Ini"
            value={stats.todayCount}
            icon={<BookUser className="size-4" />}
          />
          <StatCard
            title="Sedang Berkunjung"
            value={stats.visitingCount}
            icon={<Clock3 className="size-4" />}
          />
          <StatCard
            title="Kunjungan Bulan Ini"
            value={stats.monthCount}
            icon={<CalendarClock className="size-4" />}
          />
          <StatCard
            title="Total Orang (Terfilter)"
            value={filteredTotalPeople}
            icon={<Users className="size-4" />}
          />
        </div>

        {/* Toolbar Filter Responsif */}
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          <SearchInput
            value={search}
            onValueChange={setSearch}
            placeholder="Cari nama tamu, instansi, keperluan, atau tujuan..."
            className="w-full lg:flex-1"
          />
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap lg:flex-nowrap lg:items-center">
            <Select
              value={periodFilter}
              onValueChange={(val) => setPeriodFilter(val as PeriodFilter)}
            >
              <SelectTrigger className="h-9 w-full sm:w-[155px]">
                <SelectValue placeholder="Periode" />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(PERIOD_LABELS) as PeriodFilter[]).map((key) => (
                  <SelectItem key={key} value={key}>
                    {PERIOD_LABELS[key]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {periodFilter === 'date' && (
              <div className="col-span-2 sm:w-[190px]">
                <DatePicker
                  value={selectedDate}
                  onChange={(next) => setSelectedDate(next || todayIso)}
                  placeholder="Pilih tanggal"
                  clearable={false}
                />
              </div>
            )}

            <Select
              value={categoryFilter}
              onValueChange={(val) => setCategoryFilter(val as 'all' | GuestCategory)}
            >
              <SelectTrigger className="h-9 w-full sm:w-[165px]">
                <SelectValue placeholder="Kategori" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Kategori</SelectItem>
                {GUEST_CATEGORIES.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {GUEST_CATEGORY_LABELS[cat]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={statusFilter}
              onValueChange={(val) => setStatusFilter(val as 'all' | GuestStatus)}
            >
              <SelectTrigger className="h-9 w-full sm:w-[165px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Status</SelectItem>
                {GUEST_STATUSES.map((st) => (
                  <SelectItem key={st} value={st}>
                    {GUEST_STATUS_LABELS[st]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {hasActiveFilter && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                className="col-span-2 h-9 gap-1.5 sm:col-span-1"
              >
                <RotateCcw className="size-3.5" />
                Reset
              </Button>
            )}
          </div>
        </div>

        {/* Tabel Data */}
        <ZebraDataTable
          columns={columns}
          data={pagination.paginatedItems}
          keyExtractor={(row) => row.id}
          emptyText={
            hasActiveFilter
              ? 'Tidak ada kunjungan tamu yang cocok dengan filter aktif.'
              : 'Belum ada catatan buku tamu. Klik tombol "Catat Tamu" untuk menambahkan kunjungan baru.'
          }
          mobileCards
        />

        <DataTablePagination {...pagination.paginationProps} />
      </div>

      {/* Laporan Cetak PDF */}
      <GuestBookPrintReport
        items={filteredEntries}
        school={school}
        filterSummary={filterSummary}
        todayIso={todayIso}
      />

      {/* Dialog Catat / Edit Tamu */}
      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Ubah Data Kunjungan Tamu' : 'Catat Kunjungan Tamu'}</DialogTitle>
            <DialogDescription>
              Lengkapi identitas tamu dan keperluan kunjungan. Status otomatis berubah menjadi{' '}
              <strong>Selesai</strong> jika jam keluar diisi.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="gb-date">
                  Tanggal Kunjungan <span className="text-destructive">*</span>
                </Label>
                <DatePicker
                  id="gb-date"
                  value={visitDate}
                  onChange={(next) => setVisitDate(next || todayIso)}
                  clearable={false}
                />
                {firstError('visit_date') && (
                  <p className="text-[11px] text-destructive">{firstError('visit_date')}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="gb-in">
                  Jam Masuk (WIB) <span className="text-destructive">*</span>
                </Label>
                <TimePicker id="gb-in" value={checkInTime} onChange={setCheckInTime} />
                {firstError('check_in_time') && (
                  <p className="text-[11px] text-destructive">{firstError('check_in_time')}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="gb-out">Jam Keluar (WIB)</Label>
                <TimePicker
                  id="gb-out"
                  value={checkOutTime}
                  onChange={setCheckOutTime}
                  clearable
                  placeholder="Belum keluar"
                />
                {firstError('check_out_time') && (
                  <p className="text-[11px] text-destructive">{firstError('check_out_time')}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="gb-name">
                  Nama Tamu <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="gb-name"
                  value={visitorName}
                  onChange={(e) => setVisitorName(e.target.value)}
                  placeholder="Contoh: H. Ahmad Fauzi"
                  required
                />
                {firstError('visitor_name') && (
                  <p className="text-[11px] text-destructive">{firstError('visitor_name')}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="gb-category">
                  Kategori Tamu <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={visitorCategory}
                  onValueChange={(val) => setVisitorCategory(val as GuestCategory)}
                >
                  <SelectTrigger id="gb-category" className="h-9 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {GUEST_CATEGORIES.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {GUEST_CATEGORY_LABELS[cat]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {firstError('visitor_category') && (
                  <p className="text-[11px] text-destructive">{firstError('visitor_category')}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-1">
                <Label htmlFor="gb-count">
                  Jumlah Orang <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="gb-count"
                  type="number"
                  min={1}
                  max={100}
                  value={visitorCount}
                  onChange={(e) => setVisitorCount(e.target.value)}
                  required
                />
                {firstError('visitor_count') && (
                  <p className="text-[11px] text-destructive">{firstError('visitor_count')}</p>
                )}
              </div>

              <div className="space-y-1.5 sm:col-span-1">
                <Label htmlFor="gb-phone">No. HP / WhatsApp</Label>
                <Input
                  id="gb-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0812xxxxxxxx"
                />
                {firstError('phone') && (
                  <p className="text-[11px] text-destructive">{firstError('phone')}</p>
                )}
              </div>

              <div className="space-y-1.5 sm:col-span-1">
                <Label htmlFor="gb-inst">Asal Instansi / Alamat</Label>
                <Input
                  id="gb-inst"
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  placeholder="Wali murid / Dinas / PT"
                />
                {firstError('institution') && (
                  <p className="text-[11px] text-destructive">{firstError('institution')}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="gb-teacher">Pilih Guru / Staf Dituju</Label>
                <Select value={hostTeacherId} onValueChange={handleTeacherChange}>
                  <SelectTrigger id="gb-teacher" className="h-9 w-full">
                    <SelectValue placeholder="Pilih guru atau ketik manual" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={MANUAL_HOST}>Ketik Manual / Bagian Lain</SelectItem>
                    {teachers.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="gb-host">
                  Bertemu Dengan / Bagian <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="gb-host"
                  value={hostName}
                  onChange={(e) => setHostName(e.target.value)}
                  placeholder="Contoh: Kepala Sekolah / Tata Usaha"
                  required
                />
                {firstError('host_name') && (
                  <p className="text-[11px] text-destructive">{firstError('host_name')}</p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gb-purpose">
                Keperluan Kunjungan <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="gb-purpose"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                rows={2}
                placeholder="Tuliskan tujuan kedatangan tamu..."
                required
              />
              {firstError('purpose') && (
                <p className="text-[11px] text-destructive">{firstError('purpose')}</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="gb-idtype">Identitas Dititipkan (Opsional)</Label>
                <Select value={identityType} onValueChange={setIdentityType}>
                  <SelectTrigger id="gb-idtype" className="h-9 w-full">
                    <SelectValue placeholder="Tidak ada" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_IDENTITY}>Tidak ada</SelectItem>
                    {GUEST_IDENTITY_TYPES.map((type) => (
                      <SelectItem key={type} value={type}>
                        {GUEST_IDENTITY_TYPE_LABELS[type]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="gb-idnote">No. Kartu Tamu / Ket. Identitas</Label>
                <Input
                  id="gb-idnote"
                  value={identityNote}
                  onChange={(e) => setIdentityNote(e.target.value)}
                  placeholder="Contoh: Kartu Tamu #04"
                />
                {firstError('identity_note') && (
                  <p className="text-[11px] text-destructive">{firstError('identity_note')}</p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gb-notes">Catatan Petugas (Opsional)</Label>
              <Textarea
                id="gb-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                placeholder="Catatan tambahan terkait kunjungan..."
              />
              {firstError('notes') && (
                <p className="text-[11px] text-destructive">{firstError('notes')}</p>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsFormOpen(false)}
                disabled={isPending}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Kunjungan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Detail Kunjungan */}
      <Dialog open={Boolean(viewing)} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Detail Kunjungan Tamu</DialogTitle>
            <DialogDescription>
              Informasi lengkap catatan kunjungan di buku tamu sekolah.
            </DialogDescription>
          </DialogHeader>
          {viewing && (
            <div className="space-y-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                <div>
                  <p className="font-semibold text-base text-foreground">{viewing.visitor_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {viewing.institution || 'Tidak ada instansi'}
                  </p>
                </div>
                <Badge
                  variant="outline"
                  className={cn('font-medium', STATUS_BADGE_CLASSES[viewing.status])}
                >
                  {GUEST_STATUS_LABELS[viewing.status]}
                </Badge>
              </div>

              <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                <div>
                  <dt className="text-muted-foreground">Tanggal</dt>
                  <dd className="font-medium text-foreground">
                    {formatDisplayDate(viewing.visit_date)}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Waktu (WIB)</dt>
                  <dd className="font-mono font-medium text-foreground">
                    {viewing.check_in_time} – {viewing.check_out_time ?? 'Belum keluar'}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Kategori</dt>
                  <dd className="font-medium text-foreground">
                    {GUEST_CATEGORY_LABELS[viewing.visitor_category]}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Jumlah Orang</dt>
                  <dd className="font-medium text-foreground">{viewing.visitor_count} orang</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">No. HP / WhatsApp</dt>
                  <dd className="font-medium text-foreground">{viewing.phone || '-'}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Bertemu Dengan</dt>
                  <dd className="font-medium text-foreground">{viewing.host_name}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Identitas Dititipkan</dt>
                  <dd className="font-medium text-foreground">
                    {viewing.identity_type
                      ? GUEST_IDENTITY_TYPE_LABELS[viewing.identity_type]
                      : '-'}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">No. Kartu / Keterangan</dt>
                  <dd className="font-medium text-foreground">{viewing.identity_note || '-'}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-muted-foreground">Keperluan Kunjungan</dt>
                  <dd className="mt-0.5 rounded-md bg-muted/60 p-2.5 text-foreground">
                    {viewing.purpose}
                  </dd>
                </div>
                {viewing.notes && (
                  <div className="col-span-2">
                    <dt className="text-muted-foreground">Catatan Petugas</dt>
                    <dd className="mt-0.5 rounded-md bg-muted/40 p-2.5 text-foreground">
                      {viewing.notes}
                    </dd>
                  </div>
                )}
              </dl>

              <DialogFooter className="pt-2">
                {canManage && viewing.status === 'visiting' && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => {
                      const target = viewing;
                      setViewing(null);
                      handleQuickCheckOut(target);
                    }}
                    className="gap-1.5 text-emerald-700 border-emerald-200 hover:bg-emerald-50 dark:text-emerald-300 dark:border-emerald-900"
                  >
                    <LogOut className="size-3.5" />
                    Tandai Selesai
                  </Button>
                )}
                <Button type="button" onClick={() => setViewing(null)}>
                  Tutup
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog Konfirmasi Hapus */}
      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(open) => !open && setToDelete(null)}
        title="Hapus Data Kunjungan Tamu?"
        description={
          toDelete
            ? `Catatan kunjungan atas nama "${toDelete.visitor_name}" (${formatDisplayDate(toDelete.visit_date)}) akan dihapus permanen.`
            : ''
        }
        confirmLabel="Hapus"
        variant="destructive"
        pending={isPending}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
