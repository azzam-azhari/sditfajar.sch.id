'use client';

import * as React from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  Columns3,
  FileEdit,
  Lock,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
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

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatDateTime } from '@/lib/date';
import { cn } from '@/lib/utils';
import type { AssignmentItem, AssignmentStats } from './tugas-types';

type AssignmentFilter = 'all' | 'published' | 'draft' | 'closed';

const STATUS_META = {
  published: {
    label: 'Dibuka',
    icon: CheckCircle2,
    iconClass: 'text-emerald-600 dark:text-emerald-400',
    badgeClass: 'border-emerald-200 bg-emerald-50/70 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400',
  },
  closed: {
    label: 'Ditutup',
    icon: Clock,
    iconClass: 'text-amber-600 dark:text-amber-400',
    badgeClass: 'border-amber-200 bg-amber-50/70 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-400',
  },
  draft: {
    label: 'Draf',
    icon: FileEdit,
    iconClass: 'text-muted-foreground',
    badgeClass: 'border-border bg-muted/40 text-muted-foreground',
  },
} as const;

const COLUMN_LABEL: Record<string, string> = {
  due_at: 'Batas Waktu',
  status: 'Status',
  submissions: 'Pengumpulan',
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

const columnHelper = createColumnHelper<typeof features, AssignmentItem>();

function latePolicyLabel(a: AssignmentItem): string {
  if (!a.allow_late_submission) return 'Tanpa keterlambatan';
  if (a.late_tolerance_minutes !== null) return `Toleransi ${a.late_tolerance_minutes} mnt`;
  return 'Terlambat diterima';
}

export function AssignmentDataTable({
  assignments,
  statsMap,
  canCreate,
  onCreate,
  onEdit,
  onClose,
  onDelete,
  onViewSubmissions,
}: {
  assignments: AssignmentItem[];
  statsMap: Map<string, AssignmentStats>;
  canCreate: boolean;
  onCreate: () => void;
  onEdit: (a: AssignmentItem) => void;
  onClose: (a: AssignmentItem) => void;
  onDelete: (a: AssignmentItem) => void;
  onViewSubmissions: (a: AssignmentItem) => void;
}) {
  const [statusTab, setStatusTab] = React.useState<AssignmentFilter>('all');
  const [search, setSearch] = React.useState('');
  const [columnVisibility, setColumnVisibility] = React.useState<ColumnVisibilityState>({});
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [pagination, setPagination] = React.useState({ pageIndex: 0, pageSize: 10 });

  const counts = React.useMemo(() => {
    let published = 0;
    let draft = 0;
    let closed = 0;
    for (const a of assignments) {
      if (a.status === 'published') published++;
      else if (a.status === 'draft') draft++;
      else closed++;
    }
    return { all: assignments.length, published, draft, closed };
  }, [assignments]);

  const filteredData = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return assignments.filter((a) => {
      if (statusTab !== 'all' && a.status !== statusTab) return false;
      if (q) {
        const hay = `${a.title} ${a.classrooms?.name ?? ''} ${a.subjects?.name ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [assignments, statusTab, search]);

  const columns = React.useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor('title', {
          id: 'title',
          header: ({ column }) => (
            <SortableHeader
              label="Tugas"
              sorted={column.getIsSorted()}
              onToggle={() => column.toggleSorting(column.getIsSorted() === 'asc')}
            />
          ),
          cell: ({ row }) => {
            const a = row.original;
            const s = statsMap.get(a.id) ?? { submitted: 0, graded: 0, late: 0, total: 0 };
            return (
              <div className="min-w-0 space-y-0.5">
                <Button
                  type="button"
                  variant="link"
                  onClick={() => onViewSubmissions(a)}
                  className="h-auto max-w-full justify-start p-0 text-left text-xs leading-snug font-medium whitespace-normal break-words text-foreground hover:text-primary sm:text-[13px]"
                >
                  {a.title}
                </Button>
                <div className="text-[11px] leading-snug break-words text-muted-foreground">
                  {a.classrooms?.name ?? '-'} · {a.subjects?.name ?? '-'} · maks. {a.max_score}
                </div>
                {/* Metadata susun ke bawah di layar sempit agar tidak perlu scroll horizontal */}
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5 text-[10px] leading-tight text-muted-foreground md:hidden">
                  <span className="font-mono">{formatDateTime(a.due_at)}</span>
                  <button
                    type="button"
                    onClick={() => onViewSubmissions(a)}
                    className="inline-flex items-center gap-0.5 rounded-md bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-primary transition-colors hover:bg-primary/15 sm:hidden"
                  >
                    {s.submitted}/{s.total} · {s.graded} dinilai
                    <ChevronRight className="size-3" />
                  </button>
                </div>
              </div>
            );
          },
          enableHiding: false,
        }),
        columnHelper.accessor((row) => (row.due_at ? new Date(row.due_at).getTime() : 0), {
          id: 'due_at',
          header: ({ column }) => (
            <SortableHeader
              label="Batas Waktu"
              sorted={column.getIsSorted()}
              onToggle={() => column.toggleSorting(column.getIsSorted() === 'asc')}
            />
          ),
          cell: ({ row }) => {
            const a = row.original;
            return (
              <div className="space-y-0.5">
                <div className="font-mono text-[11px] leading-snug text-foreground">
                  {formatDateTime(a.due_at)}
                </div>
                <div className="text-[11px] leading-snug text-muted-foreground">
                  {latePolicyLabel(a)}
                </div>
              </div>
            );
          },
        }),
        columnHelper.accessor('status', {
          id: 'status',
          header: ({ column }) => (
            <SortableHeader
              label="Status"
              sorted={column.getIsSorted()}
              onToggle={() => column.toggleSorting(column.getIsSorted() === 'asc')}
            />
          ),
          cell: ({ row }) => {
            const meta = STATUS_META[row.original.status];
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
        }),
        columnHelper.accessor(
          (row) => {
            const s = statsMap.get(row.id);
            return s && s.total > 0 ? s.submitted / s.total : 0;
          },
          {
            id: 'submissions',
            header: ({ column }) => (
              <SortableHeader
                label="Pengumpulan"
                sorted={column.getIsSorted()}
                onToggle={() => column.toggleSorting(column.getIsSorted() === 'asc')}
              />
            ),
            cell: ({ row }) => {
              const a = row.original;
              const s = statsMap.get(a.id) ?? { submitted: 0, graded: 0, late: 0, total: 0 };
              return (
                <button
                  type="button"
                  onClick={() => onViewSubmissions(a)}
                  className="group/sub block text-left"
                >
                  <div className="font-mono text-xs font-medium text-foreground tabular-nums group-hover/sub:text-primary group-hover/sub:underline">
                    {s.submitted}/{s.total} terkumpul
                  </div>
                  <div className="text-[11px] text-muted-foreground tabular-nums">
                    {s.graded} dinilai{s.late > 0 ? ` · ${s.late} telat` : ''}
                  </div>
                </button>
              );
            },
          }
        ),
        columnHelper.display({
          id: 'actions',
          header: () => <span className="sr-only">Aksi</span>,
          cell: ({ row }) => {
            const a = row.original;
            return (
              <div className="flex items-center justify-end gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="hidden h-7 gap-1 px-2 text-xs xl:inline-flex"
                  onClick={() => onViewSubmissions(a)}
                >
                  <Users className="size-3.5" />
                  Pengumpulan
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="text-muted-foreground data-[state=open]:bg-muted"
                      aria-label={`Aksi tugas ${a.title}`}
                    >
                      <MoreVertical className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-44">
                    <DropdownMenuItem onClick={() => onViewSubmissions(a)}>
                      <Users className="size-3.5" />
                      Pengumpulan
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onEdit(a)}>
                      <Pencil className="size-3.5" />
                      Ubah
                    </DropdownMenuItem>
                    {a.status === 'published' && (
                      <DropdownMenuItem onClick={() => onClose(a)}>
                        <Lock className="size-3.5" />
                        Tutup pengumpulan
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onClick={() => onDelete(a)}>
                      <Trash2 className="size-3.5" />
                      Hapus
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            );
          },
          enableHiding: false,
          enableSorting: false,
        }),
      ]),
    [statsMap, onClose, onDelete, onEdit, onViewSubmissions]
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
    getRowId: (row) => row.id,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
  });

  const handleTabChange = (value: string) => {
    setStatusTab(value as AssignmentFilter);
    setPagination((p) => ({ ...p, pageIndex: 0 }));
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPagination((p) => ({ ...p, pageIndex: 0 }));
  };

  const hideableColumns = table
    .getAllColumns()
    .filter(
      (column) => typeof column.accessorFn !== 'undefined' && column.getCanHide()
    );

  return (
    <div className="flex w-full flex-col gap-3">
      {/* Toolbar responsif sejajar: mobile 2 baris rapi, tablet 2 baris, desktop 1 baris */}
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        {/* Mobile (< md): baris 1 search lebar penuh, baris 2 filter + tombol Tugas Baru */}
        <div className="flex flex-col gap-2 md:hidden">
          <div className="relative w-full">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Cari tugas, kelas, atau mapel..."
              className="h-9 pr-8 pl-8 text-xs"
              aria-label="Cari tugas"
            />
            {search && (
              <button
                type="button"
                onClick={() => handleSearchChange('')}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                aria-label="Hapus pencarian"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
          <div className="flex items-center justify-between gap-2">
            <Select value={statusTab} onValueChange={handleTabChange}>
              <SelectTrigger size="sm" className="h-9 flex-1 text-xs" aria-label="Filter status tugas">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">Semua ({counts.all})</SelectItem>
                <SelectItem value="published" className="text-xs">Dibuka ({counts.published})</SelectItem>
                <SelectItem value="draft" className="text-xs">Draf ({counts.draft})</SelectItem>
                <SelectItem value="closed" className="text-xs">Ditutup ({counts.closed})</SelectItem>
              </SelectContent>
            </Select>
            <Button
              size="sm"
              className="h-9 shrink-0 gap-1.5 px-3 text-xs"
              onClick={onCreate}
              disabled={!canCreate}
            >
              <Plus className="size-3.5" />
              <span>Tugas Baru</span>
            </Button>
          </div>
        </div>

        {/* Tablet & Desktop (md+) */}
        <Tabs value={statusTab} onValueChange={handleTabChange} className="hidden md:flex">
          <TabsList className="h-8 **:data-[slot=badge]:h-4.5 **:data-[slot=badge]:min-w-4.5 **:data-[slot=badge]:rounded-full **:data-[slot=badge]:px-1 **:data-[slot=badge]:text-[10px]">
            <TabsTrigger value="all" className="px-2.5 text-xs">
              Semua <Badge variant="secondary">{counts.all}</Badge>
            </TabsTrigger>
            <TabsTrigger value="published" className="px-2.5 text-xs">
              Dibuka <Badge variant="secondary">{counts.published}</Badge>
            </TabsTrigger>
            <TabsTrigger value="draft" className="px-2.5 text-xs">
              Draf <Badge variant="secondary">{counts.draft}</Badge>
            </TabsTrigger>
            <TabsTrigger value="closed" className="px-2.5 text-xs">
              Ditutup <Badge variant="secondary">{counts.closed}</Badge>
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="hidden items-center gap-2 md:flex lg:shrink-0">
          <div className="relative flex-1 lg:w-48 lg:flex-initial xl:w-56">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Cari tugas/kelas..."
              className="h-8 pr-7 pl-8 text-xs"
              aria-label="Cari tugas"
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
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 shrink-0 gap-1.5 text-xs">
                <Columns3 className="size-3.5" />
                <span>Kolom</span>
                <ChevronDown className="size-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              {hideableColumns.map((column) => (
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
          </DropdownMenu>
          <Button
            size="sm"
            className="h-8 shrink-0 gap-1 text-xs"
            onClick={onCreate}
            disabled={!canCreate}
          >
            <Plus className="size-3.5" />
            <span>Tugas Baru</span>
          </Button>
        </div>
      </div>

      {/* Tabel padat tanpa scroll horizontal di laptop & mobile */}
      <div className="overflow-hidden rounded-lg border border-border bg-card [&_[data-slot=table-container]]:overflow-x-hidden">
        <Table className="w-full table-fixed">
          <TableHeader className="bg-muted/80">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id} className="hover:bg-transparent">
                {headerGroup.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    colSpan={header.colSpan}
                    className={cn(
                      'h-9 px-2.5 text-[11px] font-semibold whitespace-normal',
                      header.id === 'due_at' && 'hidden w-[22%] md:table-cell',
                      header.id === 'status' && 'w-[96px] sm:w-[108px]',
                      header.id === 'submissions' && 'hidden w-[132px] sm:table-cell',
                      header.id === 'actions' && 'w-[36px] text-right xl:w-[144px]'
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
                        'px-2.5 py-2 align-middle text-xs whitespace-normal break-words',
                        cell.column.id === 'due_at' && 'hidden md:table-cell',
                        cell.column.id === 'submissions' && 'hidden sm:table-cell',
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
                  className="h-24 text-center text-xs text-muted-foreground"
                >
                  Belum ada tugas yang sesuai.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Paginasi ringkas */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 text-xs text-muted-foreground">
        <div className="tabular-nums">
          {table.getFilteredRowModel().rows.length} tugas
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <div className="hidden items-center gap-2 sm:flex">
            <Label htmlFor="assign-page-size" className="text-xs font-normal text-muted-foreground">
              Baris per halaman
            </Label>
            <Select
              value={`${table.state.pagination.pageSize}`}
              onValueChange={(value) => table.setPageSize(Number(value))}
            >
              <SelectTrigger size="sm" className="h-7 w-18 text-xs" id="assign-page-size">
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
              className="hidden sm:inline-flex"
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
              className="hidden sm:inline-flex"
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
