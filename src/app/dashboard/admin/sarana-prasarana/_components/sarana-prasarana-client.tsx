'use client';

import * as React from 'react';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Plus,
  Printer,
  RotateCcw,
  Ruler,
} from 'lucide-react';
import {
  createFacilityAction,
  deleteFacilityAction,
  updateFacilityAction,
  type FacilityRow,
} from '@/actions/facility.actions';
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
import { cn } from '@/lib/utils';
import {
  FACILITY_CATEGORIES,
  FACILITY_CATEGORY_LABELS,
  FACILITY_CONDITIONS,
  FACILITY_CONDITION_LABELS,
  type FacilityCategory,
  type FacilityCondition,
} from '@/validations/facility.schema';
import {
  FacilityPrintReport,
  type SchoolPrintIdentity,
} from './facility-print-report';

const CONDITION_BADGE_CLASSES: Record<FacilityCondition, string> = {
  baik: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300',
  rusak_ringan:
    'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300',
  rusak_sedang:
    'border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-900 dark:bg-orange-950/50 dark:text-orange-300',
  rusak_berat:
    'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300',
};

const areaFormatter = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 2,
});

function formatAreaLabel(area: number | null): string {
  if (area === null || !Number.isFinite(area)) return '-';
  return `${areaFormatter.format(area)} m²`;
}

export interface FacilityUsage {
  classrooms: number;
  schedules: number;
  inventory: number;
}

export function SaranaPrasaranaClient({
  initialFacilities,
  school,
  usageByFacilityId = {},
}: {
  initialFacilities: FacilityRow[];
  school: SchoolPrintIdentity | null;
  usageByFacilityId?: Record<string, FacilityUsage>;
}) {
  const [facilities, setFacilities] = React.useState<FacilityRow[]>(initialFacilities);
  const [search, setSearch] = React.useState('');
  const [categoryFilter, setCategoryFilter] = React.useState<'all' | FacilityCategory>('all');
  const [conditionFilter, setConditionFilter] = React.useState<'all' | FacilityCondition>('all');
  const [isPending, startTransition] = React.useTransition();

  // Dialog states
  const [isFormOpen, setIsFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<FacilityRow | null>(null);
  const [toDelete, setToDelete] = React.useState<FacilityRow | null>(null);

  // Form states
  const [name, setName] = React.useState('');
  const [category, setCategory] = React.useState<FacilityCategory>('ruang_kelas');
  const [condition, setCondition] = React.useState<FacilityCondition>('baik');
  const [areaStr, setAreaStr] = React.useState('');
  const [capacity, setCapacity] = React.useState('');
  const [location, setLocation] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>({});

  const stats = React.useMemo(() => {
    const total = facilities.length;
    const good = facilities.filter((f) => f.condition === 'baik').length;
    const needsRepair = total - good;
    const totalArea = facilities.reduce((sum, f) => sum + (f.area_m2 ?? 0), 0);
    return { total, good, needsRepair, totalArea };
  }, [facilities]);

  const filtered = React.useMemo(() => {
    const query = search.trim().toLowerCase();
    return facilities.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (conditionFilter !== 'all' && item.condition !== conditionFilter) return false;
      if (!query) return true;
      const categoryLabel = FACILITY_CATEGORY_LABELS[item.category].toLowerCase();
      return (
        item.name.toLowerCase().includes(query) ||
        (item.location?.toLowerCase().includes(query) ?? false) ||
        (item.capacity?.toLowerCase().includes(query) ?? false) ||
        (item.description?.toLowerCase().includes(query) ?? false) ||
        categoryLabel.includes(query)
      );
    });
  }, [facilities, search, categoryFilter, conditionFilter]);

  const hasActiveFilter =
    search.trim() !== '' || categoryFilter !== 'all' || conditionFilter !== 'all';

  const filterSummary = React.useMemo(() => {
    const parts: string[] = [];
    if (search.trim()) parts.push(`Pencarian "${search.trim()}"`);
    if (categoryFilter !== 'all') {
      parts.push(`Kategori: ${FACILITY_CATEGORY_LABELS[categoryFilter]}`);
    }
    if (conditionFilter !== 'all') {
      parts.push(`Kondisi: ${FACILITY_CONDITION_LABELS[conditionFilter]}`);
    }
    return parts.length > 0 ? parts.join(' · ') : null;
  }, [search, categoryFilter, conditionFilter]);

  const pagination = useTablePagination(filtered);

  const resetFilters = () => {
    setSearch('');
    setCategoryFilter('all');
    setConditionFilter('all');
  };

  const openCreate = () => {
    setEditing(null);
    setName('');
    setCategory('ruang_kelas');
    setCondition('baik');
    setAreaStr('');
    setCapacity('');
    setLocation('');
    setDescription('');
    setFieldErrors({});
    setIsFormOpen(true);
  };

  const openEdit = (item: FacilityRow) => {
    setEditing(item);
    setName(item.name);
    setCategory(item.category);
    setCondition(item.condition);
    setAreaStr(item.area_m2 !== null ? String(item.area_m2) : '');
    setCapacity(item.capacity ?? '');
    setLocation(item.location ?? '');
    setDescription(item.description ?? '');
    setFieldErrors({});
    setIsFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});

    const trimmedArea = areaStr.trim();
    const parsedArea = trimmedArea === '' ? null : Number(trimmedArea);
    if (parsedArea !== null && !Number.isFinite(parsedArea)) {
      setFieldErrors({ area_m2: ['Luas harus berupa angka yang valid.'] });
      return;
    }

    const payload = {
      name,
      category,
      condition,
      area_m2: parsedArea,
      capacity,
      location,
      description,
    };

    startTransition(async () => {
      if (editing) {
        const res = await updateFacilityAction(editing.id, payload);
        if (!res.success) {
          if (res.fieldErrors) setFieldErrors(res.fieldErrors);
          toast.error(res.error);
          return;
        }
        toast.success(res.message);
        setFacilities((prev) =>
          prev.map((item) => (item.id === editing.id ? res.data : item))
        );
      } else {
        const res = await createFacilityAction(payload);
        if (!res.success) {
          if (res.fieldErrors) setFieldErrors(res.fieldErrors);
          toast.error(res.error);
          return;
        }
        toast.success(res.message);
        setFacilities((prev) => [res.data, ...prev]);
      }
      setIsFormOpen(false);
    });
  };

  const confirmDelete = () => {
    if (!toDelete) return;
    const item = toDelete;
    startTransition(async () => {
      const res = await deleteFacilityAction(item.id);
      if (res.success) {
        toast.success(res.message);
        setFacilities((prev) => prev.filter((f) => f.id !== item.id));
      } else {
        toast.error(res.error);
      }
      setToDelete(null);
    });
  };

  const pageOffset =
    (pagination.paginationProps.page - 1) * pagination.paginationProps.pageSize;

  const getUsage = React.useCallback(
    (id: string): FacilityUsage =>
      usageByFacilityId[id] ?? { classrooms: 0, schedules: 0, inventory: 0 },
    [usageByFacilityId]
  );

  const editingUsage = editing
    ? getUsage(editing.id)
    : { classrooms: 0, schedules: 0, inventory: 0 };
  const isCategoryLocked =
    editing?.category === 'ruang_kelas' &&
    (editingUsage.classrooms > 0 || editingUsage.schedules > 0);
  const toDeleteUsage = toDelete
    ? getUsage(toDelete.id)
    : { classrooms: 0, schedules: 0, inventory: 0 };
  const hasDeleteUsage =
    toDeleteUsage.classrooms > 0 ||
    toDeleteUsage.schedules > 0 ||
    toDeleteUsage.inventory > 0;

  const columns: ZebraColumn<FacilityRow>[] = [
    {
      header: 'No',
      isMono: true,
      align: 'center',
      headerClassName: 'w-12',
      className: 'w-12 text-muted-foreground',
      cell: (_item, index) => pageOffset + index + 1,
    },
    {
      header: 'Nama Sarana/Prasarana',
      cardSlot: 'title',
      cell: (item) => {
        const usage = getUsage(item.id);
        const usageParts: string[] = [];
        if (usage.classrooms > 0) usageParts.push(`${usage.classrooms} rombel`);
        if (usage.schedules > 0) usageParts.push(`${usage.schedules} jadwal`);
        if (usage.inventory > 0) usageParts.push(`${usage.inventory} inventaris`);
        return (
          <div className="min-w-0">
            <span className="font-semibold text-xs text-foreground block">
              {item.name}
            </span>
            {item.description && (
              <span className="text-[11px] text-muted-foreground line-clamp-1">
                {item.description}
              </span>
            )}
            {usageParts.length > 0 && (
              <span className="text-[10px] text-primary font-medium block mt-0.5">
                Dipakai: {usageParts.join(' · ')}
              </span>
            )}
          </div>
        );
      },
    },
    {
      header: 'Kategori',
      cell: (item) => (
        <Badge variant="outline" className="text-[11px] font-medium">
          {FACILITY_CATEGORY_LABELS[item.category]}
        </Badge>
      ),
    },
    {
      header: 'Kondisi',
      cardSlot: 'title',
      cell: (item) => (
        <Badge
          variant="outline"
          className={cn('text-[11px] font-medium', CONDITION_BADGE_CLASSES[item.condition])}
        >
          {FACILITY_CONDITION_LABELS[item.condition]}
        </Badge>
      ),
    },
    {
      header: 'Luas (m²)',
      isMono: true,
      align: 'right',
      cell: (item) => formatAreaLabel(item.area_m2),
    },
    {
      header: 'Kapasitas',
      cell: (item) => (
        <span className="text-xs text-foreground/90">{item.capacity || '-'}</span>
      ),
    },
    {
      header: 'Lokasi',
      cell: (item) => (
        <span className="text-xs text-foreground/90">{item.location || '-'}</span>
      ),
    },
    {
      header: 'Aksi',
      align: 'right',
      cardSlot: 'action',
      headerClassName: 'w-16',
      className: 'w-16',
      cell: (item) => (
        <RowActionsMenu
          label={`Aksi ${item.name}`}
          onEdit={() => openEdit(item)}
          onDelete={() => setToDelete(item)}
        />
      ),
    },
  ];

  return (
    <>
      <div className="space-y-6 print:hidden">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              Data Sarana Prasarana
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Kelola data sarana dan prasarana sekolah
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 text-xs"
              disabled={filtered.length === 0}
              onClick={() => window.print()}
            >
              <Printer className="size-3.5 mr-1.5" />
              Cetak PDF
            </Button>
            <Button
              type="button"
              size="sm"
              className="h-9 text-xs"
              onClick={openCreate}
            >
              <Plus className="size-3.5 mr-1.5" />
              Tambah Sarana Prasarana
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard
            title="Total Sarpras"
            value={stats.total}
            description="Unit sarana & prasarana"
            icon={<Building2 className="size-4" />}
            isMono
          />
          <StatCard
            title="Kondisi Baik"
            value={stats.good}
            description="Siap digunakan"
            icon={<CheckCircle2 className="size-4 text-emerald-600" />}
            isMono
          />
          <StatCard
            title="Perlu Perbaikan"
            value={stats.needsRepair}
            description="Rusak ringan / sedang / berat"
            icon={<AlertTriangle className="size-4 text-amber-600" />}
            isMono
          />
          <StatCard
            title="Total Luas"
            value={`${areaFormatter.format(stats.totalArea)} m²`}
            description="Akumulasi luas tercatat"
            icon={<Ruler className="size-4" />}
            isMono
          />
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <SearchInput
            containerClassName="flex-1 sm:max-w-sm"
            placeholder="Cari nama, kategori, lokasi, atau keterangan..."
            aria-label="Cari sarana prasarana"
            value={search}
            onValueChange={setSearch}
          />
          <Select
            value={categoryFilter}
            onValueChange={(value) => setCategoryFilter(value as 'all' | FacilityCategory)}
          >
            <SelectTrigger aria-label="Filter kategori" className="h-9 w-full sm:w-48 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Kategori</SelectItem>
              {FACILITY_CATEGORIES.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {FACILITY_CATEGORY_LABELS[cat]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={conditionFilter}
            onValueChange={(value) => setConditionFilter(value as 'all' | FacilityCondition)}
          >
            <SelectTrigger aria-label="Filter kondisi" className="h-9 w-full sm:w-44 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Kondisi</SelectItem>
              {FACILITY_CONDITIONS.map((cond) => (
                <SelectItem key={cond} value={cond}>
                  {FACILITY_CONDITION_LABELS[cond]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {hasActiveFilter && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-9 text-xs shrink-0"
              onClick={resetFilters}
            >
              <RotateCcw className="size-3.5 mr-1.5" />
              Reset Filter
            </Button>
          )}
        </div>

        <div className="space-y-3">
          <ZebraDataTable
            data={pagination.paginatedItems}
            columns={columns}
            keyExtractor={(item) => item.id}
            emptyText={
              hasActiveFilter
                ? 'Tidak ada data sarana prasarana yang cocok dengan filter.'
                : 'Belum ada data sarana prasarana. Klik "Tambah Sarana Prasarana" untuk memulai.'
            }
            mobileCards
          />
          <DataTablePagination {...pagination.paginationProps} />
        </div>

        <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="text-base font-semibold">
                {editing ? 'Edit Sarana Prasarana' : 'Tambah Sarana Prasarana'}
              </DialogTitle>
            </DialogHeader>

            <form onSubmit={handleSubmit} className="space-y-4 pt-1">
              <div className="space-y-1.5">
                <Label htmlFor="facility-name" className="text-xs">
                  Nama Sarana/Prasarana <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="facility-name"
                  required
                  minLength={2}
                  maxLength={150}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="text-sm h-9"
                  aria-invalid={Boolean(fieldErrors.name?.length)}
                />
                {fieldErrors.name?.[0] && (
                  <p className="text-[11px] text-destructive">{fieldErrors.name[0]}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="facility-category" className="text-xs">
                    Kategori <span className="text-destructive">*</span>
                  </Label>
                  <Select
                    value={category}
                    onValueChange={(value) => setCategory(value as FacilityCategory)}
                    disabled={isCategoryLocked}
                  >
                    <SelectTrigger id="facility-category" className="w-full h-9 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FACILITY_CATEGORIES.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {FACILITY_CATEGORY_LABELS[cat]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {isCategoryLocked && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-400">
                      Kategori terkunci sebagai Ruang Kelas karena sedang dipakai di Rombel/Jadwal.
                    </p>
                  )}
                  {fieldErrors.category?.[0] && (
                    <p className="text-[11px] text-destructive">{fieldErrors.category[0]}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="facility-condition" className="text-xs">
                    Kondisi <span className="text-destructive">*</span>
                  </Label>
                  <Select
                    value={condition}
                    onValueChange={(value) => setCondition(value as FacilityCondition)}
                  >
                    <SelectTrigger id="facility-condition" className="w-full h-9 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FACILITY_CONDITIONS.map((cond) => (
                        <SelectItem key={cond} value={cond}>
                          {FACILITY_CONDITION_LABELS[cond]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {fieldErrors.condition?.[0] && (
                    <p className="text-[11px] text-destructive">{fieldErrors.condition[0]}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="facility-area" className="text-xs">
                    Luas (m²)
                  </Label>
                  <Input
                    id="facility-area"
                    type="number"
                    step="0.01"
                    min="0.01"
                    max="100000"
                    placeholder="Contoh: 64"
                    value={areaStr}
                    onChange={(e) => setAreaStr(e.target.value)}
                    className="text-sm h-9"
                    aria-invalid={Boolean(fieldErrors.area_m2?.length)}
                  />
                  {fieldErrors.area_m2?.[0] && (
                    <p className="text-[11px] text-destructive">{fieldErrors.area_m2[0]}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="facility-capacity" className="text-xs">
                    Kapasitas
                  </Label>
                  <Input
                    id="facility-capacity"
                    maxLength={100}
                    placeholder="Contoh: 32 siswa"
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value)}
                    className="text-sm h-9"
                    aria-invalid={Boolean(fieldErrors.capacity?.length)}
                  />
                  {fieldErrors.capacity?.[0] && (
                    <p className="text-[11px] text-destructive">{fieldErrors.capacity[0]}</p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="facility-location" className="text-xs">
                  Lokasi
                </Label>
                <Input
                  id="facility-location"
                  maxLength={150}
                  placeholder="Contoh: Lantai 1"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="text-sm h-9"
                  aria-invalid={Boolean(fieldErrors.location?.length)}
                />
                {fieldErrors.location?.[0] && (
                  <p className="text-[11px] text-destructive">{fieldErrors.location[0]}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="facility-description" className="text-xs">
                  Keterangan
                </Label>
                <Textarea
                  id="facility-description"
                  rows={3}
                  maxLength={1000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="text-sm resize-y"
                  aria-invalid={Boolean(fieldErrors.description?.length)}
                />
                {fieldErrors.description?.[0] && (
                  <p className="text-[11px] text-destructive">{fieldErrors.description[0]}</p>
                )}
              </div>

              <DialogFooter className="pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-xs h-9"
                  onClick={() => setIsFormOpen(false)}
                >
                  Batal
                </Button>
                <Button type="submit" size="sm" className="text-xs h-9" disabled={isPending}>
                  {isPending ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Tambah'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        <ConfirmDialog
          open={Boolean(toDelete)}
          onOpenChange={(open) => !open && setToDelete(null)}
          title="Hapus sarana prasarana?"
          description={
            hasDeleteUsage
              ? `Ruang "${toDelete?.name ?? ''}" terhubung dengan ${[
                  toDeleteUsage.classrooms > 0 ? `${toDeleteUsage.classrooms} rombel` : null,
                  toDeleteUsage.schedules > 0 ? `${toDeleteUsage.schedules} jadwal pelajaran` : null,
                  toDeleteUsage.inventory > 0 ? `${toDeleteUsage.inventory} barang inventaris` : null,
                ]
                  .filter(Boolean)
                  .join(', ')}. Jika dihapus, tautan ruang pada data terkait akan dilepas (nama lokasi inventaris tetap tersimpan). Tindakan ini tidak dapat dibatalkan.`
              : `Data "${toDelete?.name ?? ''}" akan dihapus secara permanen. Tindakan ini tidak dapat dibatalkan.`
          }
          pending={isPending}
          onConfirm={confirmDelete}
        />
      </div>

      <FacilityPrintReport
        items={filtered}
        school={school}
        filterSummary={filterSummary}
      />
    </>
  );
}
