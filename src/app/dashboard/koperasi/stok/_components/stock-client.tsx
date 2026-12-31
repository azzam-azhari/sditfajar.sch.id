'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Globe,
  Package,
  PackageCheck,
  Pencil,
  Plus,
  Printer,
  ShoppingBag,
  Store,
  Trash2,
  XCircle,
} from 'lucide-react';
import { StatCard } from '@/components/common/stat-card';
import { SearchInput } from '@/components/common/search-input';
import { FileDropzone } from '@/components/common/file-dropzone';
import { UploadProgressBar } from '@/components/common/upload-progress-bar';
import { ZebraDataTable } from '@/components/common/zebra-data-table';
import { StatusBadge } from '@/components/common/status-badge';
import { DataTablePagination } from '@/components/common/data-table-pagination';
import { useTablePagination } from '@/hooks/use-table-pagination';
import { useUploadProgress } from '@/hooks/use-upload-progress';
import { STORAGE_BUCKET_RULES } from '@/types/storage.types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import {
  cancelOrderAction,
  createProductAction,
  deleteProductAction,
  markOrderFulfilledAction,
  toggleProductMarketplaceAction,
  updateProductAction,
} from '@/actions/marketplace.actions';
import { formatDateTime } from '@/lib/date';
import {
  INVOICE_LABEL,
  INVOICE_VARIANT,
  ORDER_LABEL,
  ORDER_VARIANT,
  rupiah,
} from '@/components/lms/marketplace-labels';
import {
  COOPERATIVE_CATEGORIES,
  COOPERATIVE_CATEGORY_LABELS,
  COOPERATIVE_UNITS,
  COOPERATIVE_UNIT_LABELS,
  type CooperativeCategory,
  type CooperativeUnit,
} from '@/validations/cooperative.schema';
import type { SchoolPrintIdentity } from '@/app/dashboard/admin/sarana-prasarana/_components/facility-print-report';
import { CooperativeStockPrintReport } from './stock-print-report';

export interface CooperativeProductRow {
  id: string;
  product_code: string | null;
  title: string;
  description: string | null;
  category: CooperativeCategory;
  unit: CooperativeUnit;
  cost_price: number;
  price: number;
  product_type: 'physical' | 'digital';
  stock: number | null;
  min_stock: number;
  is_active: boolean;
  is_published: boolean;
  cover_url: string | null;
  file_path: string | null;
  created_at: string;
}

export interface MarketplaceOrderRow {
  id: string;
  order_number: string | null;
  status: string;
  total_amount: number;
  created_at: string;
  fulfilled_at: string | null;
  parents: { profiles: { name: string } | null } | null;
  students: { nis: string; profiles: { name: string } | null } | null;
  marketplace_order_items: {
    quantity: number;
    unit_price: number;
    marketplace_products: { title: string; product_type: string } | null;
  }[];
  payment_invoices: {
    status: string;
    due_date: string | null;
    invoice_number: string | null;
    payment_proofs: { status: string }[] | null;
  }[];
}

interface ProductFormState {
  id: string | null;
  product_code: string;
  title: string;
  description: string;
  category: CooperativeCategory;
  unit: CooperativeUnit;
  cost_price: string;
  price: string;
  product_type: 'physical' | 'digital';
  stock: string;
  min_stock: string;
  is_active: boolean;
  is_published: boolean;
  hasFile: boolean;
  existingCoverUrl: string | null;
}

const BLANK_FORM: ProductFormState = {
  id: null,
  product_code: '',
  title: '',
  description: '',
  category: 'alat_tulis',
  unit: 'pcs',
  cost_price: '0',
  price: '0',
  product_type: 'physical',
  stock: '0',
  min_stock: '5',
  is_active: true,
  is_published: false,
  hasFile: false,
  existingCoverUrl: null,
};

export function CooperativeStockClient({
  products,
  orders,
  orderPage,
  invoiceBaseHref,
  school,
}: {
  products: CooperativeProductRow[];
  orders: MarketplaceOrderRow[];
  orderPage: { page: number; pageSize: number; total: number };
  invoiceBaseHref: string;
  school: SchoolPrintIdentity | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  const [search, setSearch] = React.useState('');
  const [categoryFilter, setCategoryFilter] = React.useState<string>('all');
  const [typeFilter, setTypeFilter] = React.useState<string>('all');
  const [statusFilter, setStatusFilter] = React.useState<string>('all');
  const [publishFilter, setPublishFilter] = React.useState<string>('all');

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [form, setForm] = React.useState<ProductFormState>(BLANK_FORM);
  const [cover, setCover] = React.useState<File | null>(null);
  const [digital, setDigital] = React.useState<File | null>(null);
  const [toDelete, setToDelete] = React.useState<CooperativeProductRow | null>(null);
  const {
    progress: uploadProgress,
    isUploading,
    upload: uploadProduct,
    cancel: cancelUpload,
    reset: resetUpload,
  } = useUploadProgress();

  const update = <K extends keyof ProductFormState>(k: K, v: ProductFormState[K]) =>
    setForm((prev) => ({ ...prev, [k]: v }));

  const filteredProducts = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (typeFilter !== 'all' && p.product_type !== typeFilter) return false;
      if (statusFilter === 'active' && !p.is_active) return false;
      if (statusFilter === 'inactive' && p.is_active) return false;
      if (publishFilter === 'published' && !(p.is_published && p.is_active)) return false;
      if (publishFilter === 'internal' && p.is_published && p.is_active) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        (p.product_code?.toLowerCase().includes(q) ?? false) ||
        (p.description?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [products, search, categoryFilter, typeFilter, statusFilter, publishFilter]);

  const productPagination = useTablePagination(filteredProducts);

  const stats = React.useMemo(() => {
    const lowStock = products.filter(
      (p) =>
        p.is_active &&
        p.product_type === 'physical' &&
        p.stock !== null &&
        p.stock <= p.min_stock
    ).length;
    const publishedCount = products.filter((p) => p.is_active && p.is_published).length;
    return {
      total: products.length,
      lowStock,
      publishedCount,
      ordersTotal: orderPage.total,
    };
  }, [products, orderPage.total]);

  const filterSummary = React.useMemo(() => {
    const parts: string[] = [];
    if (search.trim()) parts.push(`Cari: "${search.trim()}"`);
    if (categoryFilter !== 'all') {
      parts.push(
        `Kategori: ${COOPERATIVE_CATEGORY_LABELS[categoryFilter as CooperativeCategory]}`
      );
    }
    if (typeFilter !== 'all') parts.push(`Jenis: ${typeFilter === 'digital' ? 'Digital' : 'Fisik'}`);
    if (statusFilter !== 'all') parts.push(`Status: ${statusFilter === 'active' ? 'Aktif' : 'Nonaktif'}`);
    if (publishFilter !== 'all') {
      parts.push(
        `Marketplace: ${publishFilter === 'published' ? 'Tampil di Publik' : 'Khusus Koperasi'}`
      );
    }
    return parts.length > 0 ? parts.join(' · ') : null;
  }, [search, categoryFilter, typeFilter, statusFilter, publishFilter]);

  const runAction = (
    fn: () => Promise<{ success: boolean; message?: string; error?: string }>,
    after?: () => void
  ) => {
    startTransition(async () => {
      const res = await fn();
      if (res.success) {
        toast.success(res.message ?? 'Berhasil disimpan.');
        after?.();
        router.refresh();
      } else {
        toast.error(res.error ?? 'Terjadi kesalahan.');
      }
    });
  };

  const openCreate = () => {
    setForm(BLANK_FORM);
    setCover(null);
    setDigital(null);
    resetUpload();
    setDialogOpen(true);
  };

  const openEdit = (p: CooperativeProductRow) => {
    setForm({
      id: p.id,
      product_code: p.product_code ?? '',
      title: p.title,
      description: p.description ?? '',
      category: p.category,
      unit: p.unit,
      cost_price: String(p.cost_price),
      price: String(p.price),
      product_type: p.product_type,
      stock: p.stock?.toString() ?? '',
      min_stock: String(p.min_stock),
      is_active: p.is_active,
      is_published: p.is_published,
      hasFile: Boolean(p.file_path),
      existingCoverUrl: p.cover_url,
    });
    setCover(null);
    setDigital(null);
    resetUpload();
    setDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isUploading) return;
    const payload = {
      product_code: form.product_code.trim() || null,
      title: form.title,
      description: form.description,
      category: form.category,
      unit: form.unit,
      cost_price: Number(form.cost_price || 0),
      price: Number(form.price || 0),
      product_type: form.product_type,
      stock:
        form.product_type === 'physical' && form.stock.trim() !== ''
          ? Number(form.stock)
          : null,
      min_stock: Number(form.min_stock || 0),
      is_active: form.is_active,
      is_published: form.is_published,
    };

    const hasDigitalUpload = form.product_type === 'digital' && Boolean(digital);
    if (cover || hasDigitalUpload) {
      const formData = new FormData();
      formData.append(
        'payload',
        JSON.stringify(
          form.id
            ? { mode: 'update', values: { ...payload, id: form.id } }
            : { mode: 'create', values: payload }
        )
      );
      if (cover) formData.append('cover', cover);
      if (hasDigitalUpload && digital) formData.append('digital', digital);

      const labelName = [cover?.name, hasDigitalUpload ? digital?.name : null]
        .filter(Boolean)
        .join(', ');
      const res = await uploadProduct<{ id: string } | void>(
        '/api/uploads/marketplace-product',
        formData,
        {
          fileName: labelName,
          uploadingLabel: 'Mengunggah berkas produk…',
          processingLabel: 'Menyimpan produk…',
        }
      );
      if (res.cancelled) {
        toast.info('Unggahan berkas produk dibatalkan.');
        return;
      }
      if (res.success) {
        toast.success(res.message ?? 'Berhasil disimpan.');
        setDialogOpen(false);
        router.refresh();
      } else {
        toast.error(res.error ?? 'Terjadi kesalahan.');
      }
      return;
    }

    runAction(
      () =>
        form.id
          ? updateProductAction({ ...payload, id: form.id }, null, null)
          : createProductAction(payload, null, null),
      () => setDialogOpen(false)
    );
  };

  return (
    <>
      <div className="space-y-5 print:hidden">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Store className="size-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                Manajemen Stok Koperasi
              </h1>
              <p className="text-sm text-muted-foreground">
                Kelola produk, stok koperasi sekolah, etalase Marketplace publik, dan pesanan wali murid.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              className="gap-1.5"
            >
              <Printer className="size-4" />
              <span>Cetak PDF</span>
            </Button>
            <Button type="button" size="sm" onClick={openCreate} className="gap-1.5">
              <Plus className="size-4" />
              <span>Tambah Produk</span>
            </Button>
          </div>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            title="Total Produk"
            value={stats.total}
            icon={<Package className="size-4" />}
          />
          <StatCard
            title="Stok Menipis / Habis"
            value={stats.lowStock}
            icon={<AlertTriangle className="size-4" />}
          />
          <StatCard
            title="Tampil di Marketplace"
            value={stats.publishedCount}
            icon={<Globe className="size-4" />}
          />
          <StatCard
            title="Pesanan Marketplace"
            value={stats.ordersTotal}
            icon={<ShoppingBag className="size-4" />}
          />
        </div>

        {/* Tabs */}
        <Tabs defaultValue="produk" className="space-y-4">
          <TabsList>
            <TabsTrigger value="produk" className="text-xs sm:text-sm">
              Katalog &amp; Stok Produk ({products.length})
            </TabsTrigger>
            <TabsTrigger value="pesanan" className="text-xs sm:text-sm">
              Pesanan Marketplace ({orderPage.total})
            </TabsTrigger>
          </TabsList>

          {/* Tab 1: Produk & Stok */}
          <TabsContent value="produk" className="space-y-4">
            <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_172px_136px_148px_180px]">
              <SearchInput
                value={search}
                onValueChange={setSearch}
                placeholder="Cari kode atau nama produk..."
                containerClassName="sm:col-span-2 lg:col-span-1"
              />
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="h-9 w-full text-xs">
                  <SelectValue placeholder="Kategori" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-xs">Semua Kategori</SelectItem>
                  {COOPERATIVE_CATEGORIES.map((cat) => (
                    <SelectItem key={cat} value={cat} className="text-xs">
                      {COOPERATIVE_CATEGORY_LABELS[cat]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="h-9 w-full text-xs">
                  <SelectValue placeholder="Jenis" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-xs">Semua Jenis</SelectItem>
                  <SelectItem value="physical" className="text-xs">Fisik</SelectItem>
                  <SelectItem value="digital" className="text-xs">Digital</SelectItem>
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-9 w-full text-xs">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-xs">Semua Status</SelectItem>
                  <SelectItem value="active" className="text-xs">Aktif</SelectItem>
                  <SelectItem value="inactive" className="text-xs">Nonaktif</SelectItem>
                </SelectContent>
              </Select>
              <Select value={publishFilter} onValueChange={setPublishFilter}>
                <SelectTrigger className="h-9 w-full text-xs">
                  <SelectValue placeholder="Marketplace" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-xs">Semua Visibilitas</SelectItem>
                  <SelectItem value="published" className="text-xs">Tampil di Publik</SelectItem>
                  <SelectItem value="internal" className="text-xs">Khusus Koperasi</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <ZebraDataTable<CooperativeProductRow>
              data={productPagination.paginatedItems}
              keyExtractor={(p) => p.id}
              emptyText="Belum ada produk koperasi yang sesuai filter."
              columns={[
                {
                  header: 'Kode',
                  isMono: true,
                  cell: (p) => (
                    <span className="text-xs font-medium text-muted-foreground">
                      {p.product_code ?? '-'}
                    </span>
                  ),
                },
                {
                  header: 'Produk',
                  cell: (p) => (
                    <div className="flex items-center gap-3">
                      {p.cover_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={p.cover_url}
                          alt=""
                          className="size-10 shrink-0 rounded-md border border-border/60 object-cover"
                        />
                      ) : (
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-md border border-dashed border-border/80 bg-muted/30 text-muted-foreground">
                          <Package className="size-4" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="truncate font-medium text-foreground">
                          {p.title}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {p.product_type === 'digital'
                            ? `Digital${p.file_path ? '' : ' · berkas belum ada'}`
                            : `Fisik · ${COOPERATIVE_UNIT_LABELS[p.unit] ?? p.unit}`}
                        </div>
                      </div>
                    </div>
                  ),
                },
                {
                  header: 'Kategori',
                  cell: (p) => (
                    <Badge variant="secondary" className="text-[11px] font-normal">
                      {COOPERATIVE_CATEGORY_LABELS[p.category] ?? p.category}
                    </Badge>
                  ),
                },
                {
                  header: 'Harga Beli',
                  isMono: true,
                  align: 'right',
                  cell: (p) => (
                    <span className="text-xs text-muted-foreground">
                      {rupiah(p.cost_price)}
                    </span>
                  ),
                },
                {
                  header: 'Harga Jual',
                  isMono: true,
                  align: 'right',
                  cell: (p) => (
                    <span className="text-xs font-semibold text-foreground">
                      {rupiah(p.price)}
                    </span>
                  ),
                },
                {
                  header: 'Stok',
                  align: 'center',
                  cell: (p) => {
                    if (p.product_type === 'digital') {
                      return <span className="font-mono text-xs text-muted-foreground">∞</span>;
                    }
                    if (p.stock === null) {
                      return <Badge variant="outline" className="text-[10px]">Tak terbatas</Badge>;
                    }
                    const isOut = p.stock === 0;
                    const isLow = p.stock > 0 && p.stock <= p.min_stock;
                    return (
                      <Badge
                        variant="outline"
                        className={
                          isOut
                            ? 'border-destructive/40 bg-destructive/10 text-destructive font-mono text-[11px]'
                            : isLow
                              ? 'border-amber-400/60 bg-amber-50 text-amber-800 dark:bg-amber-950/30 dark:text-amber-300 font-mono text-[11px]'
                              : 'font-mono text-[11px]'
                        }
                      >
                        {p.stock} {isOut ? '(Habis)' : isLow ? '(Menipis)' : ''}
                      </Badge>
                    );
                  },
                },
                {
                  header: 'Marketplace Publik',
                  align: 'center',
                  cell: (p) => {
                    const livePublic = p.is_active && p.is_published;
                    return (
                      <Button
                        type="button"
                        variant={livePublic ? 'outline' : 'ghost'}
                        size="sm"
                        disabled={isPending}
                        onClick={() =>
                          runAction(() =>
                            toggleProductMarketplaceAction(p.id, !p.is_published)
                          )
                        }
                        className={
                          livePublic
                            ? 'h-7 gap-1 border-emerald-300 bg-emerald-50/70 px-2 text-[11px] text-emerald-700 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300'
                            : 'h-7 gap-1 px-2 text-[11px] text-muted-foreground'
                        }
                        title="Klik untuk menampilkan atau menyembunyikan di halaman publik /marketplace"
                      >
                        <Globe className="size-3" />
                        <span>{p.is_published ? (p.is_active ? 'Tampil' : 'Tertahan') : 'Tidak'}</span>
                      </Button>
                    );
                  },
                },
                {
                  header: 'Status',
                  cell: (p) => (
                    <StatusBadge
                      status={p.is_active ? 'Aktif' : 'Nonaktif'}
                      variant={p.is_active ? 'success' : 'neutral'}
                      size="sm"
                    />
                  ),
                },
                {
                  header: 'Aksi',
                  align: 'right',
                  cell: (p) => (
                    <div className="flex justify-end gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 w-7 p-0"
                        aria-label={`Ubah ${p.title}`}
                        onClick={() => openEdit(p)}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                        aria-label={`Hapus ${p.title}`}
                        onClick={() => setToDelete(p)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
            <DataTablePagination {...productPagination.paginationProps} />
          </TabsContent>

          {/* Tab 2: Pesanan Marketplace (Migrasi penuh dari /dashboard/marketplace) */}
          <TabsContent value="pesanan" className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Pesanan dari halaman Marketplace Wali Murid. Barang fisik diserahkan di koperasi setelah tagihan lunas; berkas digital terbuka otomatis setelah lunas.
            </p>
            <ZebraDataTable<MarketplaceOrderRow>
              data={orders}
              keyExtractor={(o) => o.id}
              emptyText="Belum ada pesanan Marketplace."
              columns={[
                {
                  header: 'Pesanan',
                  cell: (o) => (
                    <div className="space-y-0.5">
                      <div className="font-mono text-xs font-semibold">
                        {o.order_number ?? o.id.slice(0, 8)}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {formatDateTime(o.created_at)}
                      </div>
                    </div>
                  ),
                },
                {
                  header: 'Wali · Murid',
                  cell: (o) => (
                    <div className="text-xs">
                      <div>{o.parents?.profiles?.name ?? '-'}</div>
                      <div className="text-muted-foreground">
                        {o.students?.profiles?.name ?? '-'}
                      </div>
                    </div>
                  ),
                },
                {
                  header: 'Item',
                  cell: (o) => (
                    <ul className="space-y-0.5 text-xs">
                      {o.marketplace_order_items.map((i, idx) => (
                        <li key={idx}>
                          {i.quantity}× {i.marketplace_products?.title ?? '-'}
                        </li>
                      ))}
                    </ul>
                  ),
                },
                {
                  header: 'Total',
                  isMono: true,
                  align: 'right',
                  cell: (o) => rupiah(o.total_amount),
                },
                {
                  header: 'Pesanan',
                  cell: (o) => (
                    <StatusBadge
                      status={ORDER_LABEL[o.status] ?? o.status}
                      variant={ORDER_VARIANT[o.status] ?? 'neutral'}
                      size="sm"
                    />
                  ),
                },
                {
                  header: 'Tagihan',
                  cell: (o) => {
                    const inv = o.payment_invoices[0];
                    return inv ? (
                      <StatusBadge
                        status={INVOICE_LABEL[inv.status] ?? inv.status}
                        variant={INVOICE_VARIANT[inv.status] ?? 'neutral'}
                        size="sm"
                      />
                    ) : (
                      '-'
                    );
                  },
                },
                {
                  header: 'Aksi',
                  align: 'right',
                  cell: (o) => (
                    <div className="flex flex-wrap justify-end gap-1">
                      {o.status === 'pending_payment' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 text-xs text-destructive"
                          onClick={() => runAction(() => cancelOrderAction(o.id))}
                          disabled={isPending}
                        >
                          <XCircle className="mr-1 size-3.5" /> Batalkan
                        </Button>
                      )}
                      {o.status !== 'fulfilled' &&
                        o.status !== 'cancelled' &&
                        (() => {
                          const inv = o.payment_invoices[0];
                          if (inv?.status === 'paid') {
                            return (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs"
                                onClick={() =>
                                  runAction(() => markOrderFulfilledAction(o.id))
                                }
                                disabled={isPending}
                              >
                                <PackageCheck className="mr-1 size-3.5" /> Tandai diambil
                              </Button>
                            );
                          }
                          const proofPending = (inv?.payment_proofs ?? []).some(
                            (p) => p.status === 'pending'
                          );
                          const href = inv?.invoice_number
                            ? `${invoiceBaseHref}?q=${encodeURIComponent(inv.invoice_number)}`
                            : invoiceBaseHref;
                          return (
                            <Button
                              asChild
                              size="sm"
                              variant={proofPending ? 'default' : 'outline'}
                              className="h-7 text-xs"
                            >
                              <Link href={href}>
                                {proofPending ? 'Verifikasi' : 'Lihat tagihan'}
                              </Link>
                            </Button>
                          );
                        })()}
                    </div>
                  ),
                },
              ]}
            />
            <DataTablePagination
              page={orderPage.page}
              pageSize={orderPage.pageSize}
              total={orderPage.total}
            />
          </TabsContent>
        </Tabs>

        {/* Dialog Tambah / Edit Produk */}
        <Dialog open={dialogOpen} onOpenChange={(next) => !(isPending || isUploading) && setDialogOpen(next)}>
          <DialogContent className="p-0 gap-0 overflow-hidden sm:max-w-2xl">
            <form onSubmit={handleSubmit} className="flex flex-col">
              <DialogHeader className="border-b px-5 py-4">
                <DialogTitle>
                  {form.id ? 'Ubah Produk Koperasi' : 'Tambah Produk Baru'}
                </DialogTitle>
                <DialogDescription>
                  Lengkapi data produk untuk kasir koperasi dan atur apakah produk ditampilkan di Marketplace beranda publik.
                </DialogDescription>
              </DialogHeader>

              <div className="max-h-[70vh] space-y-4 overflow-y-auto px-5 py-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="kop-code">Kode Produk</Label>
                    <Input
                      id="kop-code"
                      value={form.product_code}
                      onChange={(e) => update('product_code', e.target.value)}
                      placeholder="Contoh: ATK-001"
                      maxLength={32}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="kop-title">Nama Produk *</Label>
                    <Input
                      id="kop-title"
                      value={form.title}
                      onChange={(e) => update('title', e.target.value)}
                      placeholder="Contoh: Buku Tulis Sinar Dunia"
                      required
                      minLength={2}
                      maxLength={160}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>Kategori *</Label>
                    <Select
                      value={form.category}
                      onValueChange={(v) => update('category', v as CooperativeCategory)}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {COOPERATIVE_CATEGORIES.map((cat) => (
                          <SelectItem key={cat} value={cat}>
                            {COOPERATIVE_CATEGORY_LABELS[cat]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Satuan *</Label>
                    <Select
                      value={form.unit}
                      onValueChange={(v) => update('unit', v as CooperativeUnit)}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {COOPERATIVE_UNITS.map((u) => (
                          <SelectItem key={u} value={u}>
                            {COOPERATIVE_UNIT_LABELS[u]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Jenis Produk *</Label>
                    <Select
                      value={form.product_type}
                      onValueChange={(v) =>
                        update('product_type', v as 'physical' | 'digital')
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="physical">Fisik (Barang)</SelectItem>
                        <SelectItem value="digital">Digital (PDF/EPUB)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="kop-cost">Harga Beli / Modal (Rp)</Label>
                    <Input
                      id="kop-cost"
                      type="number"
                      min={0}
                      value={form.cost_price}
                      onChange={(e) => update('cost_price', e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="kop-price">Harga Jual (Rp) *</Label>
                    <Input
                      id="kop-price"
                      type="number"
                      min={100}
                      value={form.price}
                      onChange={(e) => update('price', e.target.value)}
                      required
                    />
                  </div>
                </div>

                {form.product_type === 'physical' ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="kop-stock">
                        Stok (kosongkan = tak terbatas)
                      </Label>
                      <Input
                        id="kop-stock"
                        type="number"
                        min={0}
                        value={form.stock}
                        onChange={(e) => update('stock', e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="kop-min-stock">Stok Minimum (peringatan)</Label>
                      <Input
                        id="kop-min-stock"
                        type="number"
                        min={0}
                        value={form.min_stock}
                        onChange={(e) => update('min_stock', e.target.value)}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5 rounded-xl border bg-muted/20 p-3">
                    <Label htmlFor="kop-file" className="text-xs">
                      Berkas Digital {form.hasFile ? '(opsional untuk mengganti)' : '(wajib PDF/EPUB maks. 10 MB)'}
                    </Label>
                    <FileDropzone
                      id="kop-file"
                      file={digital}
                      onChange={(next) => {
                        resetUpload();
                        setDigital(next);
                      }}
                      accept={STORAGE_BUCKET_RULES['marketplace-files'].allowedExtensions}
                      maxSizeBytes={STORAGE_BUCKET_RULES['marketplace-files'].maxSizeBytes}
                      existingFileLabel={form.hasFile ? 'Berkas digital tersimpan' : null}
                      disabled={isPending || isUploading}
                      onReject={(msg) => toast.error(msg)}
                      emptyTitle="Pilih berkas digital (PDF/EPUB)"
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label className="text-xs">Status di Koperasi *</Label>
                  <Select
                    value={form.is_active ? 'active' : 'inactive'}
                    onValueChange={(v) => update('is_active', v === 'active')}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Aktif</SelectItem>
                      <SelectItem value="inactive">Nonaktif</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="kop-cover" className="text-xs">Foto / Cover Produk (opsional)</Label>
                  <FileDropzone
                    id="kop-cover"
                    file={cover}
                    onChange={(next) => {
                      resetUpload();
                      setCover(next);
                    }}
                    accept={STORAGE_BUCKET_RULES.images.allowedExtensions}
                    maxSizeBytes={STORAGE_BUCKET_RULES.images.maxSizeBytes}
                    previewVariant="cover"
                    compressionPreset="cover"
                    existingPreviewUrl={form.existingCoverUrl}
                    existingFileLabel={form.existingCoverUrl ? 'Foto produk tersimpan' : null}
                    disabled={isPending || isUploading}
                    onReject={(msg) => toast.error(msg)}
                    emptyTitle="Pilih foto cover produk"
                  />
                </div>

                <UploadProgressBar progress={uploadProgress} onCancel={cancelUpload} />

                <div className="space-y-1.5">
                  <Label htmlFor="kop-desc">Deskripsi</Label>
                  <Textarea
                    id="kop-desc"
                    rows={3}
                    value={form.description}
                    onChange={(e) => update('description', e.target.value)}
                    placeholder="Keterangan singkat produk..."
                    maxLength={5000}
                  />
                </div>

                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-primary/30 bg-primary/5 p-3.5 transition-colors hover:bg-primary/10">
                  <Checkbox
                    checked={form.is_published}
                    onCheckedChange={(v) => update('is_published', v === true)}
                    className="mt-0.5"
                  />
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      <Globe className="size-4 text-primary" />
                      <span>Tampilkan di Marketplace Beranda Publik</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Jika dicentang dan status produk Aktif, produk ini akan muncul di halaman publik <code className="text-[11px]">/marketplace</code> dan dapat dipesan oleh wali murid melalui portalnya.
                    </p>
                  </div>
                </label>
              </div>

              <DialogFooter className="border-t bg-muted/20 px-5 py-3.5">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending || isUploading}
                  onClick={() => setDialogOpen(false)}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={isPending || isUploading}>
                  {isUploading ? 'Mengunggah…' : isPending ? 'Menyimpan...' : 'Simpan'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Dialog Konfirmasi Hapus */}
        <Dialog open={Boolean(toDelete)} onOpenChange={(v) => !v && setToDelete(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Hapus produk?</DialogTitle>
              <DialogDescription>
                &ldquo;{toDelete?.title}&rdquo; beserta berkasnya akan dihapus permanen. Produk yang sudah pernah terjual atau dipesan tidak dapat dihapus.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setToDelete(null)}>
                Batal
              </Button>
              <Button
                variant="destructive"
                disabled={isPending}
                onClick={() =>
                  toDelete &&
                  runAction(
                    () => deleteProductAction(toDelete.id),
                    () => setToDelete(null)
                  )
                }
              >
                Hapus
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <CooperativeStockPrintReport
        school={school}
        items={filteredProducts}
        filterSummary={filterSummary}
      />
    </>
  );
}
