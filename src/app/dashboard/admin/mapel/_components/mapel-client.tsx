'use client';

import * as React from 'react';
import { DataTablePagination } from '@/components/common/data-table-pagination';
import { ZebraDataTable, ZebraColumn } from '@/components/common/zebra-data-table';
import { useTablePagination } from '@/hooks/use-table-pagination';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import {
  createSubjectAction,
  updateSubjectAction,
  deleteSubjectAction,
  toggleSubjectStatusAction,
} from '@/actions/academic.actions';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Plus,
  CheckCircle2,
  XCircle,
  Search,
  MoreHorizontal,
  Pencil,
  Trash2,
} from 'lucide-react';

interface SubjectItem {
  id: string;
  name: string;
  code: string | null;
  grade_level: number | null;
  is_active: boolean;
  created_at: string;
}

type SortKey = 'grade' | 'name' | 'code' | 'status';
type SortDir = 'asc' | 'desc';

/** Pilihan urutan untuk tampilan kartu (ponsel & tablet potret), setara klik header tabel. */
const SORT_OPTIONS: { value: `${SortKey}-${SortDir}`; label: string }[] = [
  { value: 'grade-asc', label: 'Tingkat: Kelas 1 → 6' },
  { value: 'grade-desc', label: 'Tingkat: Kelas 6 → 1' },
  { value: 'name-asc', label: 'Nama: A → Z' },
  { value: 'name-desc', label: 'Nama: Z → A' },
  { value: 'code-asc', label: 'Kode: A → Z' },
  { value: 'code-desc', label: 'Kode: Z → A' },
  { value: 'status-asc', label: 'Status: Aktif dulu' },
  { value: 'status-desc', label: 'Status: Nonaktif dulu' },
];

/** Tingkat Kelas 1 → 6 (atau sebaliknya); mapel semua tingkat selalu di akhir, lalu nama A–Z. */
function compareGrade(a: SubjectItem, b: SubjectItem, sign: number): number {
  if (a.grade_level !== b.grade_level) {
    if (a.grade_level === null) return 1;
    if (b.grade_level === null) return -1;
    return (a.grade_level - b.grade_level) * sign;
  }
  return a.name.localeCompare(b.name);
}

/**
 * Urutan tabel. Nama/kode: A–Z atau Z–A, kode kosong selalu di akhir.
 * Status: Aktif dulu (atau Nonaktif dulu), lalu per tingkat dan nama.
 */
function compareSubjects(a: SubjectItem, b: SubjectItem, key: SortKey, dir: SortDir): number {
  const sign = dir === 'asc' ? 1 : -1;
  if (key === 'grade') return compareGrade(a, b, sign);
  if (key === 'status') {
    if (a.is_active !== b.is_active) return (a.is_active ? -1 : 1) * sign;
    return compareGrade(a, b, 1);
  }
  if (key === 'code') {
    if (!a.code !== !b.code) return a.code ? -1 : 1;
    if (a.code && b.code && a.code !== b.code) return a.code.localeCompare(b.code) * sign;
    return a.name.localeCompare(b.name);
  }
  return a.name.localeCompare(b.name) * sign;
}

/** Header kolom yang mengurutkan saat diklik; panah hanya tampil di kolom yang sedang aktif. */
function SortHeader({
  label,
  dir,
  onClick,
}: {
  label: string;
  dir: SortDir | null;
  onClick: () => void;
}) {
  const Arrow = dir === 'asc' ? ArrowUp : ArrowDown;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Urutkan berdasarkan ${label}`}
      className={cn(
        'inline-flex cursor-pointer items-center gap-1 rounded-sm uppercase tracking-wider transition-colors',
        'hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        dir && 'text-foreground'
      )}
    >
      {label}
      {dir && <Arrow className="size-3" aria-hidden="true" />}
    </button>
  );
}

interface RombelOption {
  id: string;
  name: string;
  grade_level: number;
}

/** Filter: 'all' = tanpa filter, 'general' = mapel semua tingkat, selain itu id rombel. */
type RombelFilter = 'all' | 'general' | (string & {});

export function MapelClient({
  initialSubjects,
  rombels,
}: {
  initialSubjects: SubjectItem[];
  rombels: RombelOption[];
}) {
  const [subjects, setSubjects] = React.useState<SubjectItem[]>(initialSubjects);
  const [search, setSearch] = React.useState('');
  const [rombelFilter, setRombelFilter] = React.useState<RombelFilter>('all');
  const [sort, setSort] = React.useState<{ key: SortKey; dir: SortDir }>({ key: 'grade', dir: 'asc' });
  const [isPending, startTransition] = React.useTransition();

  // Form tambah/edit: editing = null berarti mode tambah.
  const [isFormOpen, setIsFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<SubjectItem | null>(null);
  const [toDelete, setToDelete] = React.useState<SubjectItem | null>(null);

  // Form State
  const [name, setName] = React.useState('');
  const [code, setCode] = React.useState('');
  const [gradeLevel, setGradeLevel] = React.useState('');

  const filtered = React.useMemo(() => {
    const query = search.toLowerCase();
    // Rombel dipetakan ke tingkat kelasnya; mapel hanya menyimpan tingkat, bukan rombel.
    const rombelGrade = rombels.find((r) => r.id === rombelFilter)?.grade_level;
    return subjects
      .filter((s) => {
        const matchName = s.name.toLowerCase().includes(query);
        const matchCode = s.code?.toLowerCase().includes(query) || false;
        // Rombel tertentu juga memuat mapel semua tingkat (grade_level kosong), karena mapel itu diajarkan di sana.
        const matchRombel =
          rombelFilter === 'all' ||
          (rombelFilter === 'general'
            ? s.grade_level === null
            : s.grade_level === null || s.grade_level === rombelGrade);
        return (matchName || matchCode) && matchRombel;
      })
      .sort((a, b) => compareSubjects(a, b, sort.key, sort.dir));
  }, [subjects, search, rombelFilter, rombels, sort]);

  const pagination = useTablePagination(filtered);

  // Klik kolom baru → naik; klik kolom yang sama → balik arah.
  const toggleSort = (key: SortKey) =>
    setSort((prev) => (prev.key === key ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }));
  const sortHeader = (key: SortKey, label: string) => (
    <SortHeader label={label} dir={sort.key === key ? sort.dir : null} onClick={() => toggleSort(key)} />
  );
  const ariaSort = (key: SortKey) =>
    sort.key === key ? (sort.dir === 'asc' ? ('ascending' as const) : ('descending' as const)) : undefined;
  const hasActiveFilter = search !== '' || rombelFilter !== 'all';

  const openCreate = () => {
    setEditing(null);
    setName('');
    setCode('');
    setGradeLevel('');
    setIsFormOpen(true);
  };

  const openEdit = (item: SubjectItem) => {
    setEditing(item);
    setName(item.name);
    setCode((item.code ?? '').toUpperCase());
    setGradeLevel(item.grade_level ? String(item.grade_level) : '');
    setIsFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: name.trim(),
      code: code.trim() || null,
      grade_level: gradeLevel ? parseInt(gradeLevel, 10) : null,
      is_active: editing ? editing.is_active : true,
    };

    startTransition(async () => {
      if (editing) {
        const res = await updateSubjectAction(editing.id, payload);
        if (!res.success) {
          toast.error(res.error);
          return;
        }
        toast.success(res.message);
        setSubjects((prev) => prev.map((s) => (s.id === editing.id ? { ...s, ...payload } : s)));
      } else {
        const res = await createSubjectAction(payload);
        if (!res.success) {
          toast.error(res.error);
          return;
        }
        toast.success(res.message);
        setSubjects((prev) => [...prev, { id: res.data.id, created_at: new Date().toISOString(), ...payload }]);
      }
      setIsFormOpen(false);
    });
  };

  const handleToggle = (item: SubjectItem) => {
    startTransition(async () => {
      const res = await toggleSubjectStatusAction(item.id, !item.is_active);
      if (res.success) {
        toast.success(res.message);
        setSubjects((prev) =>
          prev.map((s) => (s.id === item.id ? { ...s, is_active: !item.is_active } : s))
        );
      } else {
        toast.error(res.error);
      }
    });
  };

  const confirmDelete = () => {
    if (!toDelete) return;
    const item = toDelete;
    startTransition(async () => {
      const res = await deleteSubjectAction(item.id);
      if (res.success) {
        toast.success(res.message);
        setSubjects((prev) => prev.filter((s) => s.id !== item.id));
      } else {
        toast.error(res.error);
      }
      setToDelete(null);
    });
  };

  const columns: ZebraColumn<SubjectItem>[] = [
    {
      header: 'Nama Mata Pelajaran',
      headerContent: sortHeader('name', 'Nama Mata Pelajaran'),
      sortDirection: ariaSort('name'),
      cardSlot: 'title',
      cell: (item) => (
        <span className="font-semibold text-xs text-foreground block">
          {item.name}
        </span>
      ),
    },
    {
      header: 'Kode Mapel',
      headerContent: sortHeader('code', 'Kode Mapel'),
      sortDirection: ariaSort('code'),
      isMono: true,
      cell: (item) => (
        <Badge variant="outline" className="border-primary/30 text-primary font-mono text-[11px]">
          {item.code || '-'}
        </Badge>
      ),
    },
    {
      header: 'Tingkat Kelas',
      headerContent: sortHeader('grade', 'Tingkat Kelas'),
      sortDirection: ariaSort('grade'),
      cell: (item) => (
        <span className="text-xs text-muted-foreground font-mono">
          {item.grade_level ? `Kelas ${item.grade_level}` : 'Semua Tingkat (1-6)'}
        </span>
      ),
    },
    {
      header: 'Status',
      headerContent: sortHeader('status', 'Status'),
      sortDirection: ariaSort('status'),
      cardSlot: 'title',
      cell: (item) => (
        <div className="flex items-center gap-1.5">
          {item.is_active ? (
            <>
              <CheckCircle2 className="size-3.5 text-emerald-600" />
              <span className="text-xs text-emerald-600 font-medium">Aktif</span>
            </>
          ) : (
            <>
              <XCircle className="size-3.5 text-muted-foreground" />
              <span className="text-xs text-muted-foreground font-medium">Nonaktif</span>
            </>
          )}
        </div>
      ),
    },
    {
      header: 'Aksi',
      align: 'right',
      cardSlot: 'footer',
      cell: (item) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-7 p-0 text-muted-foreground hover:text-foreground"
              aria-label={`Aksi mapel ${item.name}`}
            >
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuLabel>Aksi Mata Pelajaran</DropdownMenuLabel>
            <DropdownMenuItem
              disabled={isPending}
              onClick={() => openEdit(item)}
              className="cursor-pointer"
            >
              <Pencil className="size-3.5 mr-2" />
              Edit Mapel
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={isPending}
              onClick={() => handleToggle(item)}
              className="cursor-pointer"
            >
              {item.is_active ? (
                <>
                  <XCircle className="size-3.5 mr-2 text-rose-600" />
                  Nonaktifkan Mapel
                </>
              ) : (
                <>
                  <CheckCircle2 className="size-3.5 mr-2 text-emerald-600" />
                  Aktifkan Mapel
                </>
              )}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              disabled={isPending}
              onClick={() => setToDelete(item)}
              className="cursor-pointer text-rose-600 focus:text-rose-600"
            >
              <Trash2 className="size-3.5 mr-2" />
              Hapus Mapel
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex flex-1 flex-col sm:flex-row gap-2">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              placeholder="Cari mata pelajaran atau kode..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 text-xs h-9"
            />
          </div>
          <Select value={rombelFilter} onValueChange={setRombelFilter}>
            <SelectTrigger aria-label="Filter kelas" className="h-9 w-full sm:w-52 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Kelas</SelectItem>
              {rombels.map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  {r.name}
                </SelectItem>
              ))}
              <SelectItem value="general">Semua Tingkat</SelectItem>
            </SelectContent>
          </Select>
          {/* Tampilan kartu tidak punya header kolom, jadi urutan dipilih di sini. */}
          <Select
            value={`${sort.key}-${sort.dir}`}
            onValueChange={(v) => {
              const [key, dir] = v.split('-') as [SortKey, SortDir];
              setSort({ key, dir });
            }}
          >
            <SelectTrigger aria-label="Urutkan mata pelajaran" className="h-9 w-full sm:w-52 text-xs lg:hidden">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button size="sm" className="text-xs h-9" onClick={openCreate}>
          <Plus className="size-3.5 mr-1.5" />
          Tambah Mata Pelajaran
        </Button>
      </div>

      <div className="space-y-3">
        <ZebraDataTable
          data={pagination.paginatedItems}
          columns={columns}
          keyExtractor={(item) => item.id}
          emptyText={hasActiveFilter ? 'Tidak ada mata pelajaran yang cocok dengan filter.' : 'Belum ada mata pelajaran.'}
          mobileCards
        />
        <DataTablePagination {...pagination.paginationProps} />
      </div>

      {/* Modal Tambah / Edit Mapel */}
      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold flex items-center gap-2">
              <BookOpen className="size-4 text-primary" />
              {editing ? 'Edit Mata Pelajaran' : 'Tambah Mata Pelajaran Baru'}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {editing
                ? 'Perubahan berlaku untuk jadwal dan materi yang memakai mapel ini.'
                : 'Mata pelajaran akan tersedia untuk jadwal dan materi pembelajaran.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-3.5 py-2">
            <div className="space-y-1">
              <Label htmlFor="subject-name" className="text-xs">Nama Mata Pelajaran</Label>
              <Input
                id="subject-name"
                required
                minLength={2}
                placeholder="Contoh: Tahfidz & Tahsin Al-Qur'an"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="text-xs h-8"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="subject-code" className="text-xs">Kode Mapel (Singkatan)</Label>
                <Input
                  id="subject-code"
                  placeholder="Contoh: TQ-01"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  autoCapitalize="characters"
                  className="text-xs h-8 font-mono uppercase placeholder:font-sans placeholder:normal-case"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="subject-grade" className="text-xs">Tingkat Kelas</Label>
                <Select value={gradeLevel || 'all'} onValueChange={(v) => setGradeLevel(v === 'all' ? '' : v)}>
                  <SelectTrigger id="subject-grade" className="text-xs h-8 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Tingkat</SelectItem>
                    {[1, 2, 3, 4, 5, 6].map((grade) => (
                      <SelectItem key={grade} value={String(grade)}>Kelas {grade}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" className="text-xs" onClick={() => setIsFormOpen(false)}>
                Batal
              </Button>
              <Button type="submit" size="sm" className="text-xs" disabled={isPending}>
                {isPending ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Mapel'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(open) => !open && setToDelete(null)}
        title="Hapus mata pelajaran?"
        description={`Mapel "${toDelete?.name ?? ''}" akan dihapus. Mapel yang sudah dipakai di penugasan, jadwal, materi, tugas, atau nilai tidak bisa dihapus; nonaktifkan saja. Tindakan ini tidak dapat dibatalkan.`}
        pending={isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
