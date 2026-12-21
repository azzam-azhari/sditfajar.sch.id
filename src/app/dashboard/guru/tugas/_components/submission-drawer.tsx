'use client';

import * as React from 'react';
import { toast } from 'sonner';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  CircleDashed,
  Clock,
  Columns3,
  FileCheck2,
  FileText,
  Loader2,
  Maximize2,
  MessageSquareText,
  Minimize2,
  MoreVertical,
  Search,
  X,
} from 'lucide-react';
import {
  columnFilteringFeature,
  columnVisibilityFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  FlexRender,
  rowPaginationFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
  useTable,
  type ColumnFiltersState,
  type ColumnVisibilityState,
  type SortingState,
} from '@tanstack/react-table';

import { useIsMobile } from '@/hooks/use-mobile';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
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
import { Separator } from '@/components/ui/separator';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { LmsFileButton } from '@/components/lms/lms-file-button';
import { getLmsFileUrlAction, gradeSubmissionAction } from '@/actions/lms.actions';
import { formatDateTime, SCHOOL_TIME_ZONE } from '@/lib/date';
import { cn } from '@/lib/utils';
import { SubmissionAnalytics } from './submission-analytics';
import type { AssignmentItem, RosterRow, SubmissionItem } from './tugas-types';

type SubmissionFilter = 'all' | 'needs_grading' | 'graded' | 'not_submitted';

const ASSIGNMENT_STATUS_LABEL = {
  draft: 'Draf',
  published: 'Dibuka',
  closed: 'Ditutup',
} as const;

const SUB_STATUS_META = {
  graded: {
    label: 'Dinilai',
    icon: CheckCircle2,
    iconClass: 'text-emerald-600 dark:text-emerald-400',
    badgeClass: 'border-emerald-200 bg-emerald-50/70 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400',
  },
  submitted: {
    label: 'Terkumpul',
    icon: FileCheck2,
    iconClass: 'text-blue-600 dark:text-blue-400',
    badgeClass: 'border-blue-200 bg-blue-50/70 text-blue-700 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-400',
  },
  late: {
    label: 'Terlambat',
    icon: Clock,
    iconClass: 'text-amber-600 dark:text-amber-400',
    badgeClass: 'border-amber-200 bg-amber-50/70 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-400',
  },
  not_submitted: {
    label: 'Belum',
    icon: CircleDashed,
    iconClass: 'text-muted-foreground',
    badgeClass: 'border-border bg-muted/40 text-muted-foreground',
  },
} as const;

const STATUS_SORT_ORDER = {
  submitted: 0,
  late: 1,
  graded: 2,
  not_submitted: 3,
} as const;

const COLUMN_LABEL: Record<string, string> = {
  status: 'Status',
  score: 'Nilai',
};

const features = tableFeatures({
  columnFilteringFeature,
  columnVisibilityFeature,
  rowPaginationFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortedRowModel: createSortedRowModel(),
  sortFns,
});

const columnHelper = createColumnHelper<typeof features, RosterRow>();

function formatCompactDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: SCHOOL_TIME_ZONE,
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(d);
}

function openSubmissionFile(submissionId: string) {
  const win = window.open('about:blank', '_blank');
  void getLmsFileUrlAction({ kind: 'submission', id: submissionId }).then((res) => {
    if (res.success) {
      if (win) win.location.href = res.data.url;
      else window.open(res.data.url, '_blank', 'noopener,noreferrer');
    } else {
      win?.close();
      toast.error(res.error);
    }
  });
}

const MOBILE_SNAPS: (number | string)[] = [0.62, 0.96];

export function SubmissionDrawer({
  assignment,
  roster,
  open,
  onOpenChange,
  onGraded,
}: {
  assignment: AssignmentItem | null;
  roster: RosterRow[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onGraded: () => void;
}) {
  const isMobile = useIsMobile();
  const [snap, setSnap] = React.useState<number | string | null>(0.62);

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) {
        setSnap(0.62);
      }
      onOpenChange(nextOpen);
    },
    [onOpenChange]
  );

  const isExpanded = !isMobile || snap === 0.96;

  const drawerContent = (
    <DrawerContent
      showHandle={isMobile}
      className={cn(
        'flex flex-col overflow-hidden bg-popover',
        isMobile
          ? 'data-[vaul-drawer-direction=bottom]:mt-0 data-[vaul-drawer-direction=bottom]:h-[96dvh] data-[vaul-drawer-direction=bottom]:max-h-[96dvh] data-[vaul-drawer-direction=bottom]:rounded-t-2xl'
          : 'data-[vaul-drawer-direction=right]:w-full data-[vaul-drawer-direction=right]:sm:max-w-2xl data-[vaul-drawer-direction=right]:lg:max-w-3xl'
      )}
    >
      {assignment ? (
        <SubmissionDrawerBody
          key={assignment.id}
          assignment={assignment}
          roster={roster}
          isMobile={isMobile}
          isExpanded={isExpanded}
          onToggleExpand={() => setSnap((prev) => (prev === 0.96 ? 0.62 : 0.96))}
          onGraded={onGraded}
        />
      ) : null}
    </DrawerContent>
  );

  if (isMobile) {
    return (
      <Drawer
        key="sub-drawer-mobile"
        open={open}
        onOpenChange={handleOpenChange}
        direction="bottom"
        dismissible
        snapPoints={MOBILE_SNAPS}
        activeSnapPoint={snap}
        setActiveSnapPoint={setSnap}
        fadeFromIndex={0}
      >
        {drawerContent}
      </Drawer>
    );
  }

  return (
    <Drawer
      key="sub-drawer-desktop"
      open={open}
      onOpenChange={handleOpenChange}
      direction="right"
      dismissible
    >
      {drawerContent}
    </Drawer>
  );
}

function SubmissionDrawerBody({
  assignment,
  roster,
  isMobile,
  isExpanded,
  onToggleExpand,
  onGraded,
}: {
  assignment: AssignmentItem;
  roster: RosterRow[];
  isMobile: boolean;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onGraded: () => void;
}) {
  const [statusTab, setStatusTab] = React.useState<SubmissionFilter>('all');
  const [search, setSearch] = React.useState('');
  const [showInstructions, setShowInstructions] = React.useState(false);
  const [gradingStudentId, setGradingStudentId] = React.useState<string | null>(null);
  const [columnVisibility, setColumnVisibility] = React.useState<ColumnVisibilityState>({});
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [pagination, setPagination] = React.useState({ pageIndex: 0, pageSize: 20 });

  const maxScore = Number(assignment.max_score ?? 100);

  const counts = React.useMemo(() => {
    let needsGrading = 0;
    let graded = 0;
    let notSubmitted = 0;
    for (const r of roster) {
      const st = r.submission?.status ?? 'not_submitted';
      if (st === 'submitted' || st === 'late') needsGrading++;
      else if (st === 'graded') graded++;
      else notSubmitted++;
    }
    return { all: roster.length, needsGrading, graded, notSubmitted };
  }, [roster]);

  const submittedList = React.useMemo(
    () => roster.filter((r) => r.submission && r.submission.status !== 'not_submitted'),
    [roster]
  );

  const gradingIndex = React.useMemo(
    () => (gradingStudentId ? submittedList.findIndex((r) => r.studentId === gradingStudentId) : -1),
    [gradingStudentId, submittedList]
  );
  const gradingRow = gradingIndex >= 0 ? submittedList[gradingIndex] : null;

  const filteredData = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return roster.filter((r) => {
      const st = r.submission?.status ?? 'not_submitted';
      if (statusTab === 'needs_grading' && st !== 'submitted' && st !== 'late') return false;
      if (statusTab === 'graded' && st !== 'graded') return false;
      if (statusTab === 'not_submitted' && st !== 'not_submitted') return false;
      if (q && !r.name.toLowerCase().includes(q) && !r.nis.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [roster, statusTab, search]);

  const columns = React.useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor('name', {
          id: 'name',
          header: ({ column }) => (
            <SortableHeader
              label="Murid"
              sorted={column.getIsSorted()}
              onToggle={() => column.toggleSorting(column.getIsSorted() === 'asc')}
            />
          ),
          cell: ({ row }) => {
            const r = row.original;
            const sub = r.submission;
            const hasSub = Boolean(sub && sub.status !== 'not_submitted');
            return (
              <div className="min-w-0 space-y-0.5">
                {hasSub ? (
                  <Button
                    type="button"
                    variant="link"
                    onClick={() => setGradingStudentId(r.studentId)}
                    className="h-auto max-w-full justify-start p-0 text-left text-xs leading-snug font-medium whitespace-normal break-words text-foreground hover:text-primary"
                  >
                    {r.name}
                  </Button>
                ) : (
                  <div className="text-xs leading-snug font-medium break-words text-foreground/80">
                    {r.name}
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] leading-tight text-muted-foreground">
                  <span className="font-mono">{r.nis}</span>
                  {hasSub && sub?.submitted_at && (
                    <span className="font-mono">· {formatCompactDateTime(sub.submitted_at)}</span>
                  )}
                  {sub?.feedback && (
                    <span
                      className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400"
                      title="Ada catatan umpan balik"
                    >
                      <MessageSquareText className="size-2.5" />
                    </span>
                  )}
                </div>
              </div>
            );
          },
          enableHiding: false,
        }),
        columnHelper.accessor(
          (row) => STATUS_SORT_ORDER[row.submission?.status ?? 'not_submitted'],
          {
            id: 'status',
            header: ({ column }) => (
              <SortableHeader
                label="Status"
                sorted={column.getIsSorted()}
                onToggle={() => column.toggleSorting(column.getIsSorted() === 'asc')}
              />
            ),
            cell: ({ row }) => {
              const st = row.original.submission?.status ?? 'not_submitted';
              const meta = SUB_STATUS_META[st];
              const Icon = meta.icon;
              return (
                <Badge
                  variant="outline"
                  className={cn(
                    'h-5 max-w-full gap-1 px-1.5 text-[10px] font-medium whitespace-nowrap',
                    meta.badgeClass
                  )}
                >
                  <Icon className={cn('size-3 shrink-0', meta.iconClass)} />
                  <span className="truncate">{meta.label}</span>
                </Badge>
              );
            },
          }
        ),
        columnHelper.accessor((row) => row.submission?.score ?? -1, {
          id: 'score',
          header: ({ column }) => (
            <div className="flex justify-end">
              <SortableHeader
                label="Nilai"
                sorted={column.getIsSorted()}
                onToggle={() => column.toggleSorting(column.getIsSorted() === 'asc')}
              />
            </div>
          ),
          cell: ({ row }) => {
            const sub = row.original.submission;
            if (!sub || sub.status === 'not_submitted') {
              return <span className="block text-right text-xs text-muted-foreground">—</span>;
            }
            return (
              <InlineScoreCell
                key={`${sub.id}-${sub.score ?? 'empty'}`}
                studentName={row.original.name}
                submission={sub}
                maxScore={maxScore}
                onGraded={onGraded}
              />
            );
          },
        }),
        columnHelper.display({
          id: 'actions',
          header: () => <span className="sr-only">Aksi</span>,
          cell: ({ row }) => {
            const r = row.original;
            const sub = r.submission;
            if (!sub || sub.status === 'not_submitted') {
              return <span className="block text-right text-xs text-muted-foreground">—</span>;
            }
            return (
              <div className="flex items-center justify-end gap-0.5" data-vaul-no-drag>
                {sub.file_path && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    className="hidden text-muted-foreground hover:text-foreground sm:inline-flex"
                    aria-label={`Buka berkas jawaban ${r.name}`}
                    title="Buka berkas jawaban"
                    onClick={() => openSubmissionFile(sub.id)}
                  >
                    <FileText className="size-3.5" />
                  </Button>
                )}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      className="text-muted-foreground data-[state=open]:bg-muted"
                      aria-label={`Aksi untuk ${r.name}`}
                    >
                      <MoreVertical className="size-3.5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-44">
                    <DropdownMenuItem onClick={() => setGradingStudentId(r.studentId)}>
                      <MessageSquareText className="size-3.5" />
                      Detail & Umpan Balik
                    </DropdownMenuItem>
                    {sub.file_path && (
                      <DropdownMenuItem onClick={() => openSubmissionFile(sub.id)}>
                        <FileText className="size-3.5" />
                        Buka Berkas Jawaban
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            );
          },
          enableHiding: false,
          enableSorting: false,
        }),
      ]),
    [maxScore, onGraded]
  );

  const table = useTable({
    features,
    data: filteredData,
    columns,
    state: {
      sorting,
      columnVisibility,
      columnFilters,
      pagination,
    },
    getRowId: (row) => row.studentId,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
  });

  const handleTabChange = (value: string) => {
    setStatusTab(value as SubmissionFilter);
    setPagination((p) => ({ ...p, pageIndex: 0 }));
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPagination((p) => ({ ...p, pageIndex: 0 }));
  };

  const columnMenuContent = (
    <DropdownMenuContent align="end" className="w-40">
      {table
        .getAllColumns()
        .filter(
          (column) => typeof column.accessorFn !== 'undefined' && column.getCanHide()
        )
        .map((column) => (
          <DropdownMenuCheckboxItem
            key={column.id}
            checked={column.getIsVisible()}
            onCheckedChange={(value) => column.toggleVisibility(!!value)}
            className="text-xs"
          >
            {COLUMN_LABEL[column.id] ?? column.id}
          </DropdownMenuCheckboxItem>
        ))}
    </DropdownMenuContent>
  );

  const hasDetails = Boolean(assignment.description || assignment.instructions);

  return (
    <>
      {/* Header non-scroll: area ideal untuk geser naik/turun di mobile */}
      <DrawerHeader className="shrink-0 gap-1.5 border-b border-border/70 px-3.5 pt-2 pb-2.5 sm:px-5 sm:pt-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <DrawerTitle className="text-sm leading-snug font-semibold break-words sm:text-base">
                {assignment.title}
              </DrawerTitle>
              <Badge variant="outline" className="h-5 px-1.5 text-[10px] font-medium">
                {ASSIGNMENT_STATUS_LABEL[assignment.status]}
              </Badge>
            </div>
            <DrawerDescription className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] leading-snug">
              <span>{assignment.classrooms?.name ?? '-'}</span>
              <span>·</span>
              <span>{assignment.subjects?.name ?? '-'}</span>
              <span>·</span>
              <span className="font-mono">Batas {formatDateTime(assignment.due_at)}</span>
              <span>·</span>
              <span className="font-mono">Maks. {maxScore}</span>
            </DrawerDescription>
          </div>
          <div className="flex shrink-0 items-center gap-1" data-vaul-no-drag>
            {isMobile && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={onToggleExpand}
                aria-label={isExpanded ? 'Perkecil panel' : 'Perluas panel penuh'}
                title={isExpanded ? 'Perkecil' : 'Perluas'}
              >
                {isExpanded ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
              </Button>
            )}
            <DrawerClose asChild>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Tutup panel">
                <X className="size-4" />
              </Button>
            </DrawerClose>
          </div>
        </div>

        {(assignment.file_path || hasDetails) && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5" data-vaul-no-drag>
            {assignment.file_path && (
              <LmsFileButton kind="assignment" id={assignment.id} label="Lampiran tugas" />
            )}
            {hasDetails && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className="text-muted-foreground"
                onClick={() => setShowInstructions((v) => !v)}
              >
                {showInstructions ? 'Tutup instruksi' : 'Lihat instruksi'}
                <ChevronDown
                  className={cn('size-3 transition-transform', showInstructions && 'rotate-180')}
                />
              </Button>
            )}
          </div>
        )}

        {showInstructions && hasDetails && (
          <div
            className="mt-1 max-h-32 overflow-y-auto rounded-lg border border-border/70 bg-muted/30 p-2.5 text-xs leading-relaxed whitespace-pre-wrap break-words text-foreground/90"
            data-vaul-no-drag
          >
            {assignment.description}
            {assignment.instructions ? `\n\n${assignment.instructions}` : ''}
          </div>
        )}
      </DrawerHeader>

      {/* Isi utama: di mobile baru boleh scroll saat expanded agar swipe-up mulus */}
      <div
        className={cn(
          'flex min-h-0 flex-1 flex-col gap-2.5 px-3.5 py-2.5 sm:px-5 sm:py-3',
          isExpanded ? 'overflow-y-auto overscroll-contain' : 'overflow-y-hidden'
        )}
      >
        <SubmissionAnalytics roster={roster} maxScore={maxScore} />

        {gradingRow && gradingRow.submission ? (
          <StudentGradePanel
            key={gradingRow.studentId}
            row={gradingRow}
            submission={gradingRow.submission}
            maxScore={maxScore}
            currentIndex={gradingIndex}
            totalSubmitted={submittedList.length}
            onBack={() => setGradingStudentId(null)}
            onPrev={
              gradingIndex > 0
                ? () => setGradingStudentId(submittedList[gradingIndex - 1].studentId)
                : undefined
            }
            onNext={
              gradingIndex < submittedList.length - 1
                ? () => setGradingStudentId(submittedList[gradingIndex + 1].studentId)
                : undefined
            }
            onGraded={onGraded}
          />
        ) : (
          <div className="flex flex-col gap-2" data-vaul-no-drag>
            {/* Toolbar padat sejajar: mobile 2 baris, drawer medium 2 baris, lebar 1 baris */}
            <div className="flex flex-col gap-2">
              {/* Mobile (< sm): baris 1 search lebar penuh, baris 2 filter + Kolom */}
              <div className="flex flex-col gap-2 sm:hidden">
                <div className="relative w-full">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    placeholder="Cari nama atau NIS..."
                    className="h-8 pr-7 pl-7.5 text-xs"
                    aria-label="Cari murid"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => handleSearchChange('')}
                      className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                      aria-label="Hapus pencarian"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <Select value={statusTab} onValueChange={handleTabChange}>
                    <SelectTrigger size="sm" className="h-8 flex-1 text-xs" aria-label="Filter status pengumpulan">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all" className="text-xs">Semua ({counts.all})</SelectItem>
                      <SelectItem value="needs_grading" className="text-xs">Perlu Dinilai ({counts.needsGrading})</SelectItem>
                      <SelectItem value="graded" className="text-xs">Dinilai ({counts.graded})</SelectItem>
                      <SelectItem value="not_submitted" className="text-xs">Belum ({counts.notSubmitted})</SelectItem>
                    </SelectContent>
                  </Select>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="sm" className="h-8 shrink-0 gap-1 px-2.5 text-xs">
                        <Columns3 className="size-3.5" />
                        <span>Kolom</span>
                        <ChevronDown className="size-3" />
                      </Button>
                    </DropdownMenuTrigger>
                    {columnMenuContent}
                  </DropdownMenu>
                </div>
              </div>

              {/* Tablet & Desktop Drawer (sm+) */}
              <div className="hidden flex-col gap-2 sm:flex lg:flex-row lg:items-center lg:justify-between">
                <Tabs value={statusTab} onValueChange={handleTabChange}>
                  <TabsList className="h-7 p-0.5 **:data-[slot=badge]:h-4 **:data-[slot=badge]:min-w-4 **:data-[slot=badge]:rounded-full **:data-[slot=badge]:px-1 **:data-[slot=badge]:text-[10px]">
                    <TabsTrigger value="all" className="px-2 text-[11px]">
                      Semua <Badge variant="secondary">{counts.all}</Badge>
                    </TabsTrigger>
                    <TabsTrigger value="needs_grading" className="px-2 text-[11px]">
                      Perlu Dinilai <Badge variant="secondary">{counts.needsGrading}</Badge>
                    </TabsTrigger>
                    <TabsTrigger value="graded" className="px-2 text-[11px]">
                      Dinilai <Badge variant="secondary">{counts.graded}</Badge>
                    </TabsTrigger>
                    <TabsTrigger value="not_submitted" className="px-2 text-[11px]">
                      Belum <Badge variant="secondary">{counts.notSubmitted}</Badge>
                    </TabsTrigger>
                  </TabsList>
                </Tabs>

                <div className="flex items-center gap-1.5 lg:shrink-0">
                  <div className="relative flex-1 lg:w-44 lg:flex-initial">
                    <Search className="pointer-events-none absolute top-1/2 left-2 size-3 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={search}
                      onChange={(e) => handleSearchChange(e.target.value)}
                      placeholder="Cari nama/NIS..."
                      className="h-7 pr-6.5 pl-6.5 text-xs"
                      aria-label="Cari murid"
                    />
                    {search && (
                      <button
                        type="button"
                        onClick={() => handleSearchChange('')}
                        className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        aria-label="Hapus pencarian"
                      >
                        <X className="size-3" />
                      </button>
                    )}
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="sm" className="h-7 shrink-0 gap-1 px-2 text-xs">
                        <Columns3 className="size-3.5" />
                        <span>Kolom</span>
                        <ChevronDown className="size-3" />
                      </Button>
                    </DropdownMenuTrigger>
                    {columnMenuContent}
                  </DropdownMenu>
                </div>
              </div>
            </div>

            {/* Tabel padat tanpa scroll horizontal */}
            <div className="overflow-hidden rounded-lg border border-border bg-card [&_[data-slot=table-container]]:overflow-x-hidden">
              <Table className="w-full table-fixed">
                <TableHeader className="sticky top-0 z-10 bg-muted/90 backdrop-blur-xs">
                  {table.getHeaderGroups().map((headerGroup) => (
                    <TableRow key={headerGroup.id} className="hover:bg-transparent">
                      {headerGroup.headers.map((header) => (
                        <TableHead
                          key={header.id}
                          colSpan={header.colSpan}
                          className={cn(
                            'h-8 px-2 text-[11px] font-semibold whitespace-normal',
                            header.id === 'name' && 'w-[44%] sm:w-[46%]',
                            header.id === 'status' && 'w-[26%] sm:w-[22%]',
                            header.id === 'score' && 'w-[18%] sm:w-[16%] text-right',
                            header.id === 'actions' && 'w-[12%] sm:w-[16%] text-right'
                          )}
                        >
                          {header.isPlaceholder ? null : <FlexRender header={header} />}
                        </TableHead>
                      ))}
                    </TableRow>
                  ))}
                </TableHeader>
                <TableBody>
                  {table.getRowModel().rows.length ? (
                    table.getRowModel().rows.map((row) => (
                      <TableRow key={row.id}>
                        {row.getVisibleCells().map((cell) => (
                          <TableCell
                            key={cell.id}
                            className={cn(
                              'px-2 py-1.5 align-middle text-xs whitespace-normal break-words',
                              cell.column.id === 'score' && 'text-right',
                              cell.column.id === 'actions' && 'text-right'
                            )}
                          >
                            <FlexRender cell={cell} />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell
                        colSpan={table.getVisibleLeafColumns().length}
                        className="h-20 text-center text-xs text-muted-foreground"
                      >
                        Tidak ada murid yang sesuai filter.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Paginasi ringkas */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] text-muted-foreground">
              <div className="tabular-nums">
                {table.getFilteredRowModel().rows.length} murid
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="hidden items-center gap-1.5 sm:flex">
                  <Label htmlFor="sub-page-size" className="text-[11px] font-normal text-muted-foreground">
                    Baris
                  </Label>
                  <Select
                    value={`${table.state.pagination.pageSize}`}
                    onValueChange={(value) => table.setPageSize(Number(value))}
                  >
                    <SelectTrigger size="sm" className="h-7 w-16 text-xs" id="sub-page-size">
                      <SelectValue placeholder={table.state.pagination.pageSize} />
                    </SelectTrigger>
                    <SelectContent side="top">
                      {[10, 20, 30, 50].map((size) => (
                        <SelectItem key={size} value={`${size}`} className="text-xs">
                          {size}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="font-medium text-foreground tabular-nums">
                  Hal. {table.state.pagination.pageIndex + 1} / {Math.max(1, table.getPageCount())}
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="icon-sm"
                    onClick={() => table.setPageIndex(0)}
                    disabled={!table.getCanPreviousPage()}
                    aria-label="Halaman pertama"
                  >
                    <ChevronsLeft className="size-3.5" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon-sm"
                    onClick={() => table.previousPage()}
                    disabled={!table.getCanPreviousPage()}
                    aria-label="Halaman sebelumnya"
                  >
                    <ChevronLeft className="size-3.5" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon-sm"
                    onClick={() => table.nextPage()}
                    disabled={!table.getCanNextPage()}
                    aria-label="Halaman berikutnya"
                  >
                    <ChevronRight className="size-3.5" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon-sm"
                    onClick={() => table.setPageIndex(Math.max(0, table.getPageCount() - 1))}
                    disabled={!table.getCanNextPage()}
                    aria-label="Halaman terakhir"
                  >
                    <ChevronsRight className="size-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

function SortableHeader({
  label,
  sorted,
  onToggle,
}: {
  label: string;
  sorted: false | 'asc' | 'desc';
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="inline-flex items-center gap-1 text-left font-semibold text-foreground/85 transition-colors hover:text-foreground"
    >
      <span>{label}</span>
      {sorted === 'asc' ? (
        <ArrowUp className="size-3 shrink-0" />
      ) : sorted === 'desc' ? (
        <ArrowDown className="size-3 shrink-0" />
      ) : (
        <ArrowUpDown className="size-3 shrink-0 text-muted-foreground/60" />
      )}
    </button>
  );
}

function InlineScoreCell({
  studentName,
  submission,
  maxScore,
  onGraded,
}: {
  studentName: string;
  submission: SubmissionItem;
  maxScore: number;
  onGraded: () => void;
}) {
  const initial = submission.score !== null && submission.score !== undefined ? String(submission.score) : '';
  const [draft, setDraft] = React.useState(initial);
  const [saving, setSaving] = React.useState(false);

  const commit = async () => {
    const trimmed = draft.trim();
    if (trimmed === initial || trimmed === '') {
      setDraft(initial);
      return;
    }
    const numeric = Number(trimmed);
    if (Number.isNaN(numeric) || numeric < 0 || numeric > maxScore) {
      toast.error(`Nilai harus antara 0 dan ${maxScore}.`);
      setDraft(initial);
      return;
    }

    setSaving(true);
    const promise = gradeSubmissionAction({
      submission_id: submission.id,
      score: numeric,
      feedback: submission.feedback ?? '',
    }).then((res) => {
      if (!res.success) {
        throw new Error(res.error);
      }
      onGraded();
      return res;
    });

    toast.promise(promise, {
      loading: `Menyimpan nilai ${studentName}...`,
      success: `Nilai ${studentName} disimpan (${numeric}).`,
      error: (err: Error) => err.message || 'Gagal menyimpan nilai.',
    });

    try {
      await promise;
    } catch {
      setDraft(initial);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        (e.currentTarget.querySelector('input') as HTMLInputElement | null)?.blur();
      }}
      className="flex items-center justify-end gap-1"
      data-vaul-no-drag
    >
      {saving && <Loader2 className="size-3 shrink-0 animate-spin text-muted-foreground" />}
      <Label htmlFor={`inline-score-${submission.id}`} className="sr-only">
        Nilai {studentName}
      </Label>
      <Input
        id={`inline-score-${submission.id}`}
        type="number"
        min={0}
        max={maxScore}
        step="0.5"
        inputMode="decimal"
        disabled={saving}
        value={draft}
        placeholder="—"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => void commit()}
        className="h-7 w-13 border-transparent bg-transparent px-1.5 text-right font-mono text-xs tabular-nums shadow-none hover:bg-input/30 focus-visible:border focus-visible:bg-background dark:bg-transparent dark:hover:bg-input/30 dark:focus-visible:bg-input/30"
      />
    </form>
  );
}

function StudentGradePanel({
  row,
  submission,
  maxScore,
  currentIndex,
  totalSubmitted,
  onBack,
  onPrev,
  onNext,
  onGraded,
}: {
  row: RosterRow;
  submission: SubmissionItem;
  maxScore: number;
  currentIndex: number;
  totalSubmitted: number;
  onBack: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onGraded: () => void;
}) {
  const [score, setScore] = React.useState(
    submission.score !== null && submission.score !== undefined ? String(submission.score) : ''
  );
  const [feedback, setFeedback] = React.useState(submission.feedback ?? '');
  const [isPending, startTransition] = React.useTransition();

  const statusMeta = SUB_STATUS_META[submission.status];
  const StatusIcon = statusMeta.icon;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(score);
    if (score.trim() === '' || Number.isNaN(numeric) || numeric < 0 || numeric > maxScore) {
      toast.error(`Nilai harus antara 0 dan ${maxScore}.`);
      return;
    }
    startTransition(async () => {
      const res = await gradeSubmissionAction({
        submission_id: submission.id,
        score: numeric,
        feedback,
      });
      if (res.success) {
        toast.success(res.message);
        onGraded();
      } else {
        toast.error(res.error);
      }
    });
  };

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border/80 bg-background p-3" data-vaul-no-drag>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 px-1.5 text-xs" onClick={onBack}>
          <ArrowLeft className="size-3.5" />
          Daftar Pengumpulan
        </Button>
        <div className="flex items-center gap-1">
          <span className="mr-1 font-mono text-[11px] text-muted-foreground tabular-nums">
            {currentIndex + 1}/{totalSubmitted}
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={onPrev}
            disabled={!onPrev}
            aria-label="Murid sebelumnya"
          >
            <ChevronLeft className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={onNext}
            disabled={!onNext}
            aria-label="Murid berikutnya"
          >
            <ChevronRight className="size-3.5" />
          </Button>
        </div>
      </div>

      <Separator />

      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <div className="text-sm font-semibold break-words text-foreground">{row.name}</div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
            <span className="font-mono">NIS {row.nis}</span>
            <span>·</span>
            <span>Dikumpulkan {formatDateTime(submission.submitted_at)}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="outline" className={cn('h-5 gap-1 px-1.5 text-[10px]', statusMeta.badgeClass)}>
            <StatusIcon className={cn('size-3', statusMeta.iconClass)} />
            {statusMeta.label}
          </Badge>
          {submission.file_path && (
            <LmsFileButton kind="submission" id={submission.id} label="Berkas Jawaban" />
          )}
        </div>
      </div>

      {submission.answer_text ? (
        <div className="space-y-1">
          <div className="text-[11px] font-medium text-muted-foreground">Jawaban Teks</div>
          <div className="max-h-48 overflow-y-auto rounded-lg border border-border/80 bg-muted/30 p-3 text-xs leading-relaxed whitespace-pre-wrap break-words">
            {submission.answer_text}
          </div>
        </div>
      ) : !submission.file_path ? (
        <div className="rounded-lg border border-dashed border-border/80 p-3 text-xs text-muted-foreground">
          Tidak ada teks jawaban maupun lampiran.
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="drawer-grade-score" className="text-xs">
            Nilai (0–{maxScore})
          </Label>
          <Input
            id="drawer-grade-score"
            type="number"
            min={0}
            max={maxScore}
            step="0.5"
            inputMode="decimal"
            value={score}
            onChange={(e) => setScore(e.target.value)}
            required
            className="h-9 max-w-[140px] font-mono text-sm tabular-nums"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="drawer-grade-feedback" className="text-xs">
            Catatan evaluasi / umpan balik
          </Label>
          <Textarea
            id="drawer-grade-feedback"
            rows={4}
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            maxLength={4000}
            placeholder="Tuliskan apresiasi atau saran perbaikan untuk murid..."
            className="text-xs"
          />
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <Button type="button" variant="outline" size="sm" onClick={onBack}>
            Batal
          </Button>
          <Button type="submit" size="sm" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                Menyimpan...
              </>
            ) : (
              'Simpan Nilai'
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
