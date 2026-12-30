'use client';

import * as React from 'react';
import { toast } from 'sonner';
import {
  Boxes,
  CheckCircle2,
  Package,
  Plus,
  Printer,
  RotateCcw,
  Wallet,
} from 'lucide-react';
import {
  createInventoryItemAction,
  deleteInventoryItemAction,
  updateInventoryItemAction,
  type InventoryItemRow,
} from '@/actions/inventory.actions';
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
import { formatDate } from '@/lib/date';
import { cn } from '@/lib/utils';
import {
  FACILITY_CATEGORY_LABELS,
  type FacilityCategory,
} from '@/validations/facility.schema';
import {
  INVENTORY_CATEGORIES,
  INVENTORY_CATEGORY_LABELS,
  INVENTORY_CONDITIONS,
  INVENTORY_CONDITION_LABELS,
  INVENTORY_FUNDING_SOURCES,
  INVENTORY_FUNDING_SOURCE_LABELS,
  INVENTORY_UNITS,
  INVENTORY_UNIT_LABELS,
  type InventoryCategory,
  type InventoryCondition,
  type InventoryFundingSource,
  type InventoryUnit,
} from '@/validations/inventory.schema';
import {
  InventoryPrintReport,
  type InventorySchoolIdentity,
} from './inventory-print-report';

export interface InventoryFacilityOption {
  id: string;
  name: string;
  category: FacilityCategory;
  location: string | null;
}

const NO_FUNDING = '__none_funding__';
const MANUAL_LOCATION = '__manual__';

const CONDITION_BADGE_CLASSES: Record<InventoryCondition, string> = {
  baik: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300',
  rusak_ringan:
    'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300',
  rusak_sedang:
    'border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-900 dark:bg-orange-950/50 dark:text-orange-300',
  rusak_berat:
    'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300',
};

const currencyFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

const intFormatter = new Intl.NumberFormat('id-ID');

export function InventarisClient({
  initialItems,
  facilities,
  school,
}: {
  initialItems: InventoryItemRow[];
  facilities: InventoryFacilityOption[];
  school: InventorySchoolIdentity | null;
}) {
  const [items, setItems] = React.useState<InventoryItemRow[]>(initialItems);
  const [search, setSearch] = React.useState('');
  const [categoryFilter, setCategoryFilter] = React.useState<'all' | InventoryCategory>('all');
  const [conditionFilter, setConditionFilter] = React.useState<'all' | InventoryCondition>('all');
  const [fundingFilter, setFundingFilter] = React.useState<'all' | InventoryFundingSource>('all');
  const [facilityFilter, setFacilityFilter] = React.useState<string>('all');
  const [isPending, startTransition] = React.useTransition();

  // Dialog states
  const [isFormOpen, setIsFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<InventoryItemRow | null>(null);
  const [toDelete, setToDelete] = React.useState<InventoryItemRow | null>(null);

  // Form states matching reference modal
  const [itemCode, setItemCode] = React.useState('');
  const [name, setName] = React.useState('');
  const [category, setCategory] = React.useState<InventoryCategory>('mebel');
  const [brand, setBrand] = React.useState('');
  const [quantityStr, setQuantityStr] = React.useState('1');
  const [unit, setUnit] = React.useState<InventoryUnit>('unit');
  const [condition, setCondition] = React.useState<InventoryCondition>('baik');
  const [acquisitionDate, setAcquisitionDate] = React.useState('');
  const [unitPriceStr, setUnitPriceStr] = React.useState('0');
  const [fundingSource, setFundingSource] = React.useState<string>(NO_FUNDING);
  const [facilityMode, setFacilityMode] = React.useState<string>(
    facilities.length > 0 ? MANUAL_LOCATION : MANUAL_LOCATION
  );
  const [manualLocation, setManualLocation] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>({});

  const stats = React.useMemo(() => {
    const totalTypes = items.length;
    const totalUnits = items.reduce((sum, item) => sum + item.quantity, 0);
    const goodUnits = items
      .filter((item) => item.condition === 'baik')
      .reduce((sum, item) => sum + item.quantity, 0);
    const totalValue = items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);
    return { totalTypes, totalUnits, goodUnits, totalValue };
  }, [items]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (conditionFilter !== 'all' && item.condition !== conditionFilter) return false;
      if (fundingFilter !== 'all' && item.funding_source !== fundingFilter) return false;
      if (facilityFilter !== 'all' && item.facility_id !== facilityFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.item_code?.toLowerCase().includes(q) ?? false) ||
        (item.brand?.toLowerCase().includes(q) ?? false) ||
        (item.location?.toLowerCase().includes(q) ?? false) ||
        (item.description?.toLowerCase().includes(q) ?? false) ||
        INVENTORY_CATEGORY_LABELS[item.category].toLowerCase().includes(q)
      );
    });
  }, [items, search, categoryFilter, conditionFilter, fundingFilter, facilityFilter]);

  const hasActiveFilter =
    search.trim() !== '' ||
    categoryFilter !== 'all' ||
    conditionFilter !== 'all' ||
    fundingFilter !== 'all' ||
    facilityFilter !== 'all';

  const filterSummary = React.useMemo(() => {
    const parts: string[] = [];
    if (search.trim()) parts.push(`Pencarian "${search.trim()}"`);
    if (categoryFilter !== 'all') {
      parts.push(`Kategori: ${INVENTORY_CATEGORY_LABELS[categoryFilter]}`);
    }
    if (conditionFilter !== 'all') {
      parts.push(`Kondisi: ${INVENTORY_CONDITION_LABELS[conditionFilter]}`);
    }
    if (fundingFilter !== 'all') {
      parts.push(`Sumber Dana: ${INVENTORY_FUNDING_SOURCE_LABELS[fundingFilter]}`);
    }
    if (facilityFilter !== 'all') {
      const f = facilities.find((row) => row.id === facilityFilter);
      if (f) parts.push(`Ruang: ${f.name}`);
    }
    return parts.length > 0 ? parts.join(' · ') : null;
  }, [search, categoryFilter, conditionFilter, fundingFilter, facilityFilter, facilities]);

  const pagination = useTablePagination(filtered);

  const resetFilters = () => {
    setSearch('');
    setCategoryFilter('all');
    setConditionFilter('all');
    setFundingFilter('all');
    setFacilityFilter('all');
  };

  const openCreate = () => {
    setEditing(null);
    setItemCode('');
    setName('');
    setCategory('mebel');
    setBrand('');
    setQuantityStr('');
    setUnit('unit');
    setCondition('baik');
    setAcquisitionDate('');
    setUnitPriceStr('0');
    setFundingSource(NO_FUNDING);
    setFacilityMode(MANUAL_LOCATION);
    setManualLocation('');
    setDescription('');
    setFieldErrors({});
    setIsFormOpen(true);
  };

  const openEdit = (item: InventoryItemRow) => {
    setEditing(item);
    setItemCode(item.item_code ?? '');
    setName(item.name);
    setCategory(item.category);
    setBrand(item.brand ?? '');
    setQuantityStr(String(item.quantity));
    setUnit(item.unit);
    setCondition(item.condition);
    setAcquisitionDate(item.acquisition_date ?? '');
    setUnitPriceStr(String(item.unit_price));
    setFundingSource(item.funding_source ?? NO_FUNDING);
    const hasLinkedFacility =
      Boolean(item.facility_id) && facilities.some((f) => f.id === item.facility_id);
    setFacilityMode(hasLinkedFacility ? (item.facility_id as string) : MANUAL_LOCATION);
    setManualLocation(hasLinkedFacility ? '' : (item.location ?? ''));
    setDescription(item.description ?? '');
    setFieldErrors({});
    setIsFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});

    const qty = Number(quantityStr);
    if (!quantityStr.trim() || !Number.isInteger(qty) || qty < 1) {
      setFieldErrors({ quantity: ['Jumlah harus berupa bilangan bulat minimal 1.'] });
      return;
    }

    const price = unitPriceStr.trim() === '' ? 0 : Number(unitPriceStr);
    if (!Number.isFinite(price) || price < 0) {
      setFieldErrors({ unit_price: ['Harga perolehan tidak valid.'] });
      return;
    }

    const isLinked = facilityMode !== MANUAL_LOCATION;
    const payload = {
      item_code: itemCode,
      name,
      category,
      brand,
      quantity: qty,
      unit,
      condition,
      acquisition_date: acquisitionDate || null,
      unit_price: price,
      funding_source:
        fundingSource === NO_FUNDING ? null : (fundingSource as InventoryFundingSource),
      facility_id: isLinked ? facilityMode : null,
      location: isLinked ? null : manualLocation,
      description,
    };

    startTransition(async () => {
      if (editing) {
        const res = await updateInventoryItemAction(editing.id, payload);
        if (!res.success) {
          if (res.fieldErrors) setFieldErrors(res.fieldErrors);
          toast.error(res.error);
          return;
        }
        toast.success(res.message);
        setItems((prev) =>
          prev.map((item) => (item.id === editing.id ? res.data : item))
        );
      } else {
        const res = await createInventoryItemAction(payload);
        if (!res.success) {
          if (res.fieldErrors) setFieldErrors(res.fieldErrors);
          toast.error(res.error);
          return;
        }
        toast.success(res.message);
        setItems((prev) => [res.data, ...prev]);
      }
      setIsFormOpen(false);
    });
  };

  const confirmDelete = () => {
    if (!toDelete) return;
    const item = toDelete;
    startTransition(async () => {
      const res = await deleteInventoryItemAction(item.id);
      if (res.success) {
        toast.success(res.message);
        setItems((prev) => prev.filter((row) => row.id !== item.id));
      } else {
        toast.error(res.error);
      }
      setToDelete(null);
    });
  };

  const pageOffset =
    (pagination.paginationProps.page - 1) * pagination.paginationProps.pageSize;

  const columns: ZebraColumn<InventoryItemRow>[] = [
    {
      header: 'No',
      isMono: true,
      align: 'center',
      headerClassName: 'w-12',
      className: 'w-12 text-muted-foreground',
      cell: (_item, index) => pageOffset + index + 1,
    },
    {
      header: 'Barang',
      cardSlot: 'title',
      cell: (item) => (
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {item.item_code && (
              <Badge
                variant="outline"
                className="border-primary/30 text-primary font-mono text-[10px]"
              >
                {item.item_code}
              </Badge>
            )}
            <span className="font-semibold text-xs text-foreground">{item.name}</span>
          </div>
          {(item.brand || item.description) && (
            <span className="text-[11px] text-muted-foreground line-clamp-1">
              {[item.brand ? `Merk: ${item.brand}` : null, item.description]
                .filter(Boolean)
                .join(' · ')}
            </span>
          )}
        </div>
      ),
    },
    {
      header: 'Kategori',
      cell: (item) => (
        <Badge variant="outline" className="text-[11px] font-medium whitespace-nowrap">
          {INVENTORY_CATEGORY_LABELS[item.category]}
        </Badge>
      ),
    },
    {
      header: 'Jumlah',
      isMono: true,
      align: 'right',
      cell: (item) => (
        <span className="whitespace-nowrap">
          {intFormatter.format(item.quantity)} {INVENTORY_UNIT_LABELS[item.unit]}
        </span>
      ),
    },
    {
      header: 'Kondisi',
      cardSlot: 'title',
      cell: (item) => (
        <Badge
          variant="outline"
          className={cn(
            'text-[11px] font-medium whitespace-nowrap',
            CONDITION_BADGE_CLASSES[item.condition]
          )}
        >
          {INVENTORY_CONDITION_LABELS[item.condition]}
        </Badge>
      ),
    },
    {
      header: 'Nilai Perolehan',
      isMono: true,
      align: 'right',
      cell: (item) => (
        <div className="whitespace-nowrap">
          <span className="text-xs font-medium text-foreground block">
            {currencyFormatter.format(item.quantity * item.unit_price)}
          </span>
          {item.quantity > 1 && item.unit_price > 0 && (
            <span className="text-[10px] text-muted-foreground">
              @ {currencyFormatter.format(item.unit_price)}
            </span>
          )}
        </div>
      ),
    },
    {
      header: 'Sumber & Tgl',
      cell: (item) => (
        <div className="whitespace-nowrap">
          <span className="text-xs text-foreground/90 block">
            {item.funding_source
              ? INVENTORY_FUNDING_SOURCE_LABELS[item.funding_source]
              : '-'}
          </span>
          {item.acquisition_date && (
            <span className="text-[10px] text-muted-foreground font-mono">
              {formatDate(item.acquisition_date)}
            </span>
          )}
        </div>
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
      headerClassName: 'w-14',
      className: 'w-14',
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
              Inventaris Barang
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Kelola data inventaris barang dan aset sekolah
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
            <Button type="button" size="sm" className="h-9 text-xs" onClick={openCreate}>
              <Plus className="size-3.5 mr-1.5" />
              Tambah Inventaris
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard
            title="Total Jenis Barang"
            value={intFormatter.format(stats.totalTypes)}
            description="Item inventaris tercatat"
            icon={<Package className="size-4" />}
            isMono
          />
          <StatCard
            title="Total Unit"
            value={intFormatter.format(stats.totalUnits)}
            description="Akumulasi seluruh jumlah"
            icon={<Boxes className="size-4" />}
            isMono
          />
          <StatCard
            title="Unit Kondisi Baik"
            value={intFormatter.format(stats.goodUnits)}
            description="Siap dipakai operasional"
            icon={<CheckCircle2 className="size-4 text-emerald-600" />}
            isMono
          />
          <StatCard
            title="Total Nilai Aset"
            value={currencyFormatter.format(stats.totalValue)}
            description="Berdasarkan harga perolehan"
            icon={<Wallet className="size-4" />}
            isMono
          />
        </div>

        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2">
          <SearchInput
            containerClassName="flex-1 lg:max-w-xs"
            placeholder="Cari kode, nama, merk, atau lokasi..."
            aria-label="Cari inventaris barang"
            value={search}
            onValueChange={setSearch}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={categoryFilter}
              onValueChange={(value) => setCategoryFilter(value as 'all' | InventoryCategory)}
            >
              <SelectTrigger aria-label="Filter kategori" className="h-9 w-full sm:w-44 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Kategori</SelectItem>
                {INVENTORY_CATEGORIES.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {INVENTORY_CATEGORY_LABELS[cat]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={conditionFilter}
              onValueChange={(value) => setConditionFilter(value as 'all' | InventoryCondition)}
            >
              <SelectTrigger aria-label="Filter kondisi" className="h-9 w-full sm:w-36 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Kondisi</SelectItem>
                {INVENTORY_CONDITIONS.map((cond) => (
                  <SelectItem key={cond} value={cond}>
                    {INVENTORY_CONDITION_LABELS[cond]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={fundingFilter}
              onValueChange={(value) =>
                setFundingFilter(value as 'all' | InventoryFundingSource)
              }
            >
              <SelectTrigger aria-label="Filter sumber dana" className="h-9 w-full sm:w-40 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Sumber Dana</SelectItem>
                {INVENTORY_FUNDING_SOURCES.map((src) => (
                  <SelectItem key={src} value={src}>
                    {INVENTORY_FUNDING_SOURCE_LABELS[src]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {facilities.length > 0 && (
              <Select value={facilityFilter} onValueChange={setFacilityFilter}>
                <SelectTrigger aria-label="Filter ruang" className="h-9 w-full sm:w-44 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Ruang</SelectItem>
                  {facilities.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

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
        </div>

        <div className="space-y-3">
          <ZebraDataTable
            data={pagination.paginatedItems}
            columns={columns}
            keyExtractor={(item) => item.id}
            emptyText={
              hasActiveFilter
                ? 'Tidak ada barang inventaris yang cocok dengan filter.'
                : 'Belum ada data inventaris barang. Klik "Tambah Inventaris" untuk memulai.'
            }
            mobileCards
          />
          <DataTablePagination {...pagination.paginationProps} />
        </div>

        {/* Modal Tambah / Edit Inventaris */}
        <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
          <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-base font-semibold">
                {editing ? 'Edit Inventaris' : 'Tambah Inventaris'}
              </DialogTitle>
            </DialogHeader>

            <form onSubmit={handleSubmit} className="space-y-4 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="inv-code" className="text-xs">
                    Kode Barang
                  </Label>
                  <Input
                    id="inv-code"
                    maxLength={30}
                    placeholder="Contoh: INV-001"
                    value={itemCode}
                    onChange={(e) => setItemCode(e.target.value.toUpperCase())}
                    className="h-9 text-sm font-mono uppercase placeholder:font-sans placeholder:normal-case"
                    aria-invalid={Boolean(fieldErrors.item_code?.length)}
                  />
                  {fieldErrors.item_code?.[0] && (
                    <p className="text-[11px] text-destructive">{fieldErrors.item_code[0]}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="inv-name" className="text-xs">
                    Nama Barang <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="inv-name"
                    required
                    minLength={2}
                    maxLength={150}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="h-9 text-sm"
                    aria-invalid={Boolean(fieldErrors.name?.length)}
                  />
                  {fieldErrors.name?.[0] && (
                    <p className="text-[11px] text-destructive">{fieldErrors.name[0]}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="inv-category" className="text-xs">
                    Kategori <span className="text-destructive">*</span>
                  </Label>
                  <Select
                    value={category}
                    onValueChange={(value) => setCategory(value as InventoryCategory)}
                  >
                    <SelectTrigger id="inv-category" className="w-full h-9 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {INVENTORY_CATEGORIES.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {INVENTORY_CATEGORY_LABELS[cat]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="inv-brand" className="text-xs">
                    Merk/Brand
                  </Label>
                  <Input
                    id="inv-brand"
                    maxLength={100}
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="h-9 text-sm"
                    aria-invalid={Boolean(fieldErrors.brand?.length)}
                  />
                  {fieldErrors.brand?.[0] && (
                    <p className="text-[11px] text-destructive">{fieldErrors.brand[0]}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="inv-qty" className="text-xs">
                    Jumlah <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="inv-qty"
                    type="number"
                    required
                    min="1"
                    max="1000000"
                    step="1"
                    value={quantityStr}
                    onChange={(e) => setQuantityStr(e.target.value)}
                    className="h-9 text-sm"
                    aria-invalid={Boolean(fieldErrors.quantity?.length)}
                  />
                  {fieldErrors.quantity?.[0] && (
                    <p className="text-[11px] text-destructive">{fieldErrors.quantity[0]}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="inv-unit" className="text-xs">
                    Satuan <span className="text-destructive">*</span>
                  </Label>
                  <Select
                    value={unit}
                    onValueChange={(value) => setUnit(value as InventoryUnit)}
                  >
                    <SelectTrigger id="inv-unit" className="w-full h-9 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {INVENTORY_UNITS.map((u) => (
                        <SelectItem key={u} value={u}>
                          {INVENTORY_UNIT_LABELS[u]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="inv-condition" className="text-xs">
                    Kondisi <span className="text-destructive">*</span>
                  </Label>
                  <Select
                    value={condition}
                    onValueChange={(value) => setCondition(value as InventoryCondition)}
                  >
                    <SelectTrigger id="inv-condition" className="w-full h-9 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {INVENTORY_CONDITIONS.map((cond) => (
                        <SelectItem key={cond} value={cond}>
                          {INVENTORY_CONDITION_LABELS[cond]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="inv-date" className="text-xs">
                    Tanggal Perolehan
                  </Label>
                  <Input
                    id="inv-date"
                    type="date"
                    value={acquisitionDate}
                    onChange={(e) => setAcquisitionDate(e.target.value)}
                    className="h-9 text-sm font-mono"
                    aria-invalid={Boolean(fieldErrors.acquisition_date?.length)}
                  />
                  {fieldErrors.acquisition_date?.[0] && (
                    <p className="text-[11px] text-destructive">
                      {fieldErrors.acquisition_date[0]}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="inv-price" className="text-xs">
                    Harga Perolehan (per unit)
                  </Label>
                  <Input
                    id="inv-price"
                    type="number"
                    min="0"
                    max="100000000000"
                    step="100"
                    placeholder="0"
                    value={unitPriceStr}
                    onChange={(e) => setUnitPriceStr(e.target.value)}
                    className="h-9 text-sm"
                    aria-invalid={Boolean(fieldErrors.unit_price?.length)}
                  />
                  {fieldErrors.unit_price?.[0] && (
                    <p className="text-[11px] text-destructive">{fieldErrors.unit_price[0]}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="inv-funding" className="text-xs">
                    Sumber Dana
                  </Label>
                  <Select value={fundingSource} onValueChange={setFundingSource}>
                    <SelectTrigger id="inv-funding" className="w-full h-9 text-sm">
                      <SelectValue placeholder="Pilih sumber dana" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NO_FUNDING}>Pilih sumber dana</SelectItem>
                      {INVENTORY_FUNDING_SOURCES.map((src) => (
                        <SelectItem key={src} value={src}>
                          {INVENTORY_FUNDING_SOURCE_LABELS[src]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="inv-location-select" className="text-xs">
                  Lokasi
                </Label>
                {facilities.length > 0 && (
                  <Select value={facilityMode} onValueChange={setFacilityMode}>
                    <SelectTrigger id="inv-location-select" className="w-full h-9 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={MANUAL_LOCATION}>
                        Lainnya (ketik manual)
                      </SelectItem>
                      {facilities.map((f) => (
                        <SelectItem key={f.id} value={f.id}>
                          {f.name} — {FACILITY_CATEGORY_LABELS[f.category]}
                          {f.location ? ` · ${f.location}` : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                {facilityMode === MANUAL_LOCATION && (
                  <Input
                    id="inv-location-manual"
                    maxLength={150}
                    placeholder="Contoh: Ruang Kelas 1-A"
                    value={manualLocation}
                    onChange={(e) => setManualLocation(e.target.value)}
                    className="h-9 text-sm"
                    aria-invalid={Boolean(fieldErrors.location?.length)}
                  />
                )}
                {fieldErrors.location?.[0] && (
                  <p className="text-[11px] text-destructive">{fieldErrors.location[0]}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="inv-description" className="text-xs">
                  Keterangan
                </Label>
                <Textarea
                  id="inv-description"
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
          title="Hapus barang inventaris?"
          description={`Data "${toDelete?.name ?? ''}" akan dihapus secara permanen. Tindakan ini tidak dapat dibatalkan.`}
          pending={isPending}
          onConfirm={confirmDelete}
        />
      </div>

      <InventoryPrintReport
        items={filtered}
        school={school}
        filterSummary={filterSummary}
      />
    </>
  );
}
