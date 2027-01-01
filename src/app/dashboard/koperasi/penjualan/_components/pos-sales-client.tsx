'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Banknote,
  CreditCard,
  Eye,
  Minus,
  Package,
  Plus,
  Printer,
  ShoppingCart,
  Trash2,
  TrendingUp,
  Wallet,
  XCircle,
} from 'lucide-react';
import { SearchInput } from '@/components/common/search-input';
import { ZebraDataTable } from '@/components/common/zebra-data-table';
import { StatusBadge } from '@/components/common/status-badge';
import { DataTablePagination } from '@/components/common/data-table-pagination';
import { useTablePagination } from '@/hooks/use-table-pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ButtonGroup, ButtonGroupText } from '@/components/ui/button-group';
import { Card, CardContent } from '@/components/ui/card';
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
import { cn } from '@/lib/utils';
import { formatDateTime } from '@/lib/date';
import { rupiah } from '@/components/lms/marketplace-labels';
import {
  createCooperativeSaleAction,
  voidCooperativeSaleAction,
} from '@/actions/cooperative.actions';
import {
  COOPERATIVE_BUYER_LABELS,
  COOPERATIVE_BUYER_TYPES,
  COOPERATIVE_CATEGORIES,
  COOPERATIVE_CATEGORY_LABELS,
  COOPERATIVE_PAYMENT_LABELS,
  COOPERATIVE_PAYMENT_METHODS,
  COOPERATIVE_UNIT_LABELS,
  type CooperativeBuyerType,
  type CooperativeCategory,
  type CooperativePaymentMethod,
  type CooperativeUnit,
} from '@/validations/cooperative.schema';
import type { SchoolPrintIdentity } from '@/app/dashboard/admin/sarana-prasarana/_components/facility-print-report';
import { SalesPrintReport } from './sales-print-report';

export interface PosProduct {
  id: string;
  product_code: string | null;
  title: string;
  category: CooperativeCategory;
  unit: CooperativeUnit;
  price: number;
  cost_price: number;
  product_type: 'physical' | 'digital';
  stock: number | null;
  min_stock: number;
  cover_url: string | null;
  is_active: boolean;
}

export interface CooperativeSaleItemRow {
  id: string;
  product_id: string;
  product_title: string;
  product_category: string;
  quantity: number;
  unit_price: number;
  unit_cost: number;
  line_total: number;
  line_cost: number;
}

export interface CooperativeSaleRow {
  id: string;
  sale_number: string;
  sale_date: string;
  buyer_type: CooperativeBuyerType;
  buyer_name: string | null;
  payment_method: CooperativePaymentMethod;
  subtotal: number;
  discount_amount: number;
  total_amount: number;
  total_cost: number;
  amount_paid: number;
  change_amount: number;
  status: 'completed' | 'voided';
  notes: string | null;
  void_reason: string | null;
  voided_at: string | null;
  cashier_id: string | null;
  cashier_name: string;
  cooperative_sale_items: CooperativeSaleItemRow[];
}

interface CartItem {
  product: PosProduct;
  quantity: number;
}

const QUICK_CASH_AMOUNTS = [5000, 10000, 20000, 50000, 100000];

function getJakartaDateKey(iso: string | Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(typeof iso === 'string' ? new Date(iso) : iso);
}

export function PosSalesClient({
  products,
  sales,
  school,
}: {
  products: PosProduct[];
  sales: CooperativeSaleRow[];
  school: SchoolPrintIdentity | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  // Filter riwayat penjualan
  const [historySearch, setHistorySearch] = React.useState('');
  const [paymentFilter, setPaymentFilter] = React.useState('all');
  const [statusFilter, setStatusFilter] = React.useState('all');

  // Dialog Kasir (+ Transaksi Baru)
  const [posOpen, setPosOpen] = React.useState(false);
  const [productSearch, setProductSearch] = React.useState('');
  const [productCategory, setProductCategory] = React.useState('all');
  const [cart, setCart] = React.useState<CartItem[]>([]);
  const [buyerType, setBuyerType] = React.useState<CooperativeBuyerType>('umum');
  const [buyerName, setBuyerName] = React.useState('');
  const [paymentMethod, setPaymentMethod] =
    React.useState<CooperativePaymentMethod>('tunai');
  const [discountInput, setDiscountInput] = React.useState('0');
  const [amountPaidInput, setAmountPaidInput] = React.useState('');
  const [notes, setNotes] = React.useState('');

  // Dialog Detail / Struk & Void
  const [detailSale, setDetailSale] = React.useState<CooperativeSaleRow | null>(null);
  const [voidTarget, setVoidTarget] = React.useState<CooperativeSaleRow | null>(null);
  const [voidReason, setVoidReason] = React.useState('');
  const [printModeSale, setPrintModeSale] = React.useState<CooperativeSaleRow | null>(null);

  const printTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    const onAfterPrint = () => setPrintModeSale(null);
    window.addEventListener('afterprint', onAfterPrint);
    return () => {
      window.removeEventListener('afterprint', onAfterPrint);
      if (printTimerRef.current !== null) window.clearTimeout(printTimerRef.current);
    };
  }, []);

  const todayKey = React.useMemo(() => getJakartaDateKey(new Date()), []);

  const todayStats = React.useMemo(() => {
    let tunai = 0;
    let nonTunai = 0;
    let count = 0;
    for (const s of sales) {
      if (s.status !== 'completed') continue;
      if (getJakartaDateKey(s.sale_date) !== todayKey) continue;
      count += 1;
      if (s.payment_method === 'tunai') tunai += s.total_amount;
      else nonTunai += s.total_amount;
    }
    return { tunai, nonTunai, total: tunai + nonTunai, count };
  }, [sales, todayKey]);

  const filteredSales = React.useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return sales.filter((s) => {
      if (paymentFilter !== 'all' && s.payment_method !== paymentFilter) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.sale_number.toLowerCase().includes(q) ||
        (s.buyer_name?.toLowerCase().includes(q) ?? false) ||
        s.cooperative_sale_items.some((item) =>
          item.product_title.toLowerCase().includes(q)
        )
      );
    });
  }, [sales, historySearch, paymentFilter, statusFilter]);

  const salesPagination = useTablePagination(filteredSales);

  const filteredPosProducts = React.useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (productCategory !== 'all' && p.category !== productCategory) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        (p.product_code?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [products, productSearch, productCategory]);

  const cartQtyMap = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const item of cart) map.set(item.product.id, item.quantity);
    return map;
  }, [cart]);

  const subtotal = React.useMemo(
    () => cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [cart]
  );

  const discountAmount = Math.max(0, Number.parseInt(discountInput || '0', 10) || 0);
  const grandTotal = Math.max(0, subtotal - discountAmount);
  const numericPaid =
    paymentMethod === 'tunai'
      ? Math.max(0, Number.parseInt(amountPaidInput || '0', 10) || 0)
      : grandTotal;
  const changeAmount =
    paymentMethod === 'tunai' ? Math.max(0, numericPaid - grandTotal) : 0;

  const openPosDialog = () => {
    setProductSearch('');
    setProductCategory('all');
    setCart([]);
    setBuyerType('umum');
    setBuyerName('');
    setPaymentMethod('tunai');
    setDiscountInput('0');
    setAmountPaidInput('');
    setNotes('');
    setPosOpen(true);
  };

  const addToCart = (product: PosProduct) => {
    const isTracked = product.product_type === 'physical' && product.stock !== null;
    if (isTracked && (product.stock ?? 0) <= 0) {
      toast.error(`Stok "${product.title}" sedang habis.`);
      return;
    }
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product.id === product.id);
      if (idx === -1) {
        return [...prev, { product, quantity: 1 }];
      }
      const existing = prev[idx];
      if (isTracked && existing.quantity >= (product.stock ?? 0)) {
        toast.error(`Stok "${product.title}" tersisa ${product.stock}.`);
        return prev;
      }
      const next = prev.slice();
      next[idx] = { ...existing, quantity: existing.quantity + 1 };
      return next;
    });
  };

  const stepCartQty = (productId: string, delta: -1 | 1) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product.id === productId);
      if (idx === -1) return prev;
      const item = prev[idx];
      const nextQty = item.quantity + delta;
      if (nextQty <= 0) {
        return prev.filter((i) => i.product.id !== productId);
      }
      if (
        delta > 0 &&
        item.product.product_type === 'physical' &&
        item.product.stock !== null &&
        nextQty > item.product.stock
      ) {
        toast.error(`Stok "${item.product.title}" tersisa ${item.product.stock}.`);
        return prev;
      }
      const next = prev.slice();
      next[idx] = { ...item, quantity: nextQty };
      return next;
    });
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((i) => i.product.id !== productId));
  };

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      toast.error('Pilih minimal 1 produk terlebih dahulu.');
      return;
    }
    if (discountAmount > subtotal) {
      toast.error('Diskon tidak boleh melebihi subtotal.');
      return;
    }
    if (paymentMethod === 'tunai' && numericPaid < grandTotal) {
      toast.error('Uang diterima masih kurang dari total tagihan.');
      return;
    }

    startTransition(async () => {
      const res = await createCooperativeSaleAction({
        items: cart.map((item) => ({
          product_id: item.product.id,
          quantity: item.quantity,
        })),
        payment_method: paymentMethod,
        amount_paid: paymentMethod === 'tunai' ? numericPaid : grandTotal,
        buyer_type: buyerType,
        buyer_name: buyerName.trim() || null,
        discount_amount: discountAmount,
        notes: notes.trim() || null,
      });

      if (!res.success) {
        toast.error(res.error ?? 'Gagal menyimpan transaksi.');
        return;
      }

      toast.success(
        `${res.message}${
          paymentMethod === 'tunai' && res.data.change_amount > 0
            ? ` Kembalian: ${rupiah(res.data.change_amount)}`
            : ''
        }`
      );
      setPosOpen(false);
      router.refresh();
    });
  };

  const handleConfirmVoid = () => {
    if (!voidTarget) return;
    startTransition(async () => {
      const res = await voidCooperativeSaleAction({
        sale_id: voidTarget.id,
        reason: voidReason.trim() || null,
      });
      if (!res.success) {
        toast.error(res.error ?? 'Gagal membatalkan transaksi.');
        return;
      }
      toast.success(res.message);
      setVoidTarget(null);
      setVoidReason('');
      router.refresh();
    });
  };

  const triggerPrintReceipt = (sale: CooperativeSaleRow) => {
    setPrintModeSale(sale);
    if (printTimerRef.current !== null) window.clearTimeout(printTimerRef.current);
    printTimerRef.current = window.setTimeout(() => {
      window.print();
    }, 100);
  };

  return (
    <>
      <div className="space-y-5 print:hidden">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <CreditCard className="size-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Penjualan Koperasi</h1>
              <p className="text-sm text-muted-foreground">
                Kasir penjualan produk koperasi sekolah (stok otomatis berkurang).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setPrintModeSale(null);
                if (printTimerRef.current !== null) window.clearTimeout(printTimerRef.current);
                printTimerRef.current = window.setTimeout(() => window.print(), 80);
              }}
              className="gap-1.5"
            >
              <Printer className="size-4" />
              <span>Cetak Rekap</span>
            </Button>
            <Button type="button" size="sm" onClick={openPosDialog} className="gap-1.5">
              <Plus className="size-4" />
              <span>Transaksi Baru</span>
            </Button>
          </div>
        </div>

        {/* 3 Summary Cards (Sesuai referensi) */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card className="border-border/80 shadow-sm">
            <CardContent className="p-5 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <Banknote className="size-4 text-emerald-600" />
                <span>Pendapatan Tunai Hari Ini</span>
              </div>
              <p className="font-mono text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                {rupiah(todayStats.tunai)}
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/80 shadow-sm">
            <CardContent className="p-5 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <Wallet className="size-4 text-blue-600" />
                <span>Pendapatan Non-Tunai Hari Ini</span>
              </div>
              <p className="font-mono text-2xl font-extrabold text-blue-600 dark:text-blue-400">
                {rupiah(todayStats.nonTunai)}
              </p>
              <p className="text-[11px] text-muted-foreground">
                Transfer &amp; QRIS · E-Money segera hadir
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/80 shadow-sm">
            <CardContent className="p-5 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <TrendingUp className="size-4 text-violet-600" />
                <span>Total Pendapatan Hari Ini</span>
              </div>
              <p className="font-mono text-2xl font-extrabold text-violet-600 dark:text-violet-400">
                {rupiah(todayStats.total)}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {todayStats.count} transaksi selesai hari ini
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-nowrap sm:items-center">
          <SearchInput
            value={historySearch}
            onValueChange={setHistorySearch}
            placeholder="Cari no. transaksi, nama pembeli, atau produk..."
            containerClassName="min-w-0 flex-1"
          />
          <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0 sm:items-center">
            <Select value={paymentFilter} onValueChange={setPaymentFilter}>
              <SelectTrigger className="h-9 w-full text-xs sm:w-[172px]">
                <SelectValue placeholder="Metode Bayar" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">Semua Metode</SelectItem>
                {COOPERATIVE_PAYMENT_METHODS.map((m) => (
                  <SelectItem key={m} value={m} className="text-xs">
                    {COOPERATIVE_PAYMENT_LABELS[m]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-9 w-full text-xs sm:w-[160px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">Semua Status</SelectItem>
                <SelectItem value="completed" className="text-xs">Selesai</SelectItem>
                <SelectItem value="voided" className="text-xs">Dibatalkan</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Sales History Table */}
        <ZebraDataTable<CooperativeSaleRow>
          data={salesPagination.paginatedItems}
          keyExtractor={(s) => s.id}
          emptyText="Belum ada transaksi penjualan kasir."
          columns={[
            {
              header: 'Transaksi',
              cell: (s) => (
                <div className="space-y-0.5">
                  <div className="font-mono text-xs font-semibold">{s.sale_number}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {formatDateTime(s.sale_date)}
                  </div>
                </div>
              ),
            },
            {
              header: 'Pembeli',
              cell: (s) => (
                <div className="text-xs">
                  <div className="font-medium">
                    {s.buyer_name || COOPERATIVE_BUYER_LABELS[s.buyer_type]}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {COOPERATIVE_BUYER_LABELS[s.buyer_type]} · Kasir: {s.cashier_name}
                  </div>
                </div>
              ),
            },
            {
              header: 'Produk',
              cell: (s) => (
                <ul className="space-y-0.5 text-xs">
                  {s.cooperative_sale_items.slice(0, 3).map((item) => (
                    <li key={item.id}>
                      {item.quantity}× {item.product_title}
                    </li>
                  ))}
                  {s.cooperative_sale_items.length > 3 && (
                    <li className="text-[11px] text-muted-foreground">
                      +{s.cooperative_sale_items.length - 3} item lainnya
                    </li>
                  )}
                </ul>
              ),
            },
            {
              header: 'Metode',
              cell: (s) => (
                <Badge variant="outline" className="text-[11px]">
                  {COOPERATIVE_PAYMENT_LABELS[s.payment_method]}
                </Badge>
              ),
            },
            {
              header: 'Total',
              isMono: true,
              align: 'right',
              cell: (s) => (
                <span className="font-semibold">{rupiah(s.total_amount)}</span>
              ),
            },
            {
              header: 'Status',
              cell: (s) => (
                <StatusBadge
                  status={s.status === 'completed' ? 'Selesai' : 'Dibatalkan'}
                  variant={s.status === 'completed' ? 'success' : 'neutral'}
                  size="sm"
                />
              ),
            },
            {
              header: 'Aksi',
              align: 'right',
              cell: (s) => (
                <div className="flex justify-end gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 w-7 p-0"
                    title="Detail & Cetak Struk"
                    onClick={() => setDetailSale(s)}
                  >
                    <Eye className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 w-7 p-0"
                    title="Cetak Struk"
                    onClick={() => triggerPrintReceipt(s)}
                  >
                    <Printer className="size-3.5" />
                  </Button>
                  {s.status === 'completed' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                      title="Batalkan Transaksi (Void)"
                      onClick={() => {
                        setVoidTarget(s);
                        setVoidReason('');
                      }}
                    >
                      <XCircle className="size-3.5" />
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
        />
        <DataTablePagination {...salesPagination.paginationProps} />

        {/* DIALOG KASIR: TRANSAKSI BARU (Product Cards + Keranjang) */}
        <Dialog open={posOpen} onOpenChange={setPosOpen}>
          <DialogContent className="p-0 gap-0 overflow-hidden sm:max-w-5xl max-h-[92vh] flex flex-col">
            <DialogHeader className="shrink-0 border-b px-5 py-3.5">
              <DialogTitle>Transaksi Baru</DialogTitle>
              <DialogDescription>
                Klik kartu produk untuk menambahkan ke keranjang; harga dan total dihitung otomatis.
              </DialogDescription>
            </DialogHeader>

            <form
              onSubmit={handleCheckout}
              className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[minmax(0,1fr)_370px]"
            >
              {/* LEFT: Daftar Produk Berbentuk Card */}
              <div className="flex min-h-0 flex-col border-b p-4 lg:border-b-0 lg:border-r">
                <div className="space-y-2.5 pb-3">
                  <SearchInput
                    value={productSearch}
                    onValueChange={setProductSearch}
                    placeholder="Cari produk atau kode..."
                  />
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setProductCategory('all')}
                      className={cn(
                        'rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors',
                        productCategory === 'all'
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'bg-background text-muted-foreground hover:bg-muted'
                      )}
                    >
                      Semua ({products.length})
                    </button>
                    {COOPERATIVE_CATEGORIES.map((cat) => {
                      const catCount = products.filter((p) => p.category === cat).length;
                      if (catCount === 0) return null;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setProductCategory(cat)}
                          className={cn(
                            'rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors',
                            productCategory === cat
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'bg-background text-muted-foreground hover:bg-muted'
                          )}
                        >
                          {COOPERATIVE_CATEGORY_LABELS[cat]} ({catCount})
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto pr-1">
                  {filteredPosProducts.length === 0 ? (
                    <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed text-center text-muted-foreground">
                      <Package className="mb-2 size-8 opacity-60" />
                      <p className="text-sm font-medium">Produk tidak ditemukan</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                      {filteredPosProducts.map((product) => {
                        const qtyInCart = cartQtyMap.get(product.id) ?? 0;
                        const isTracked =
                          product.product_type === 'physical' && product.stock !== null;
                        const isOut = isTracked && (product.stock ?? 0) <= 0;
                        const isLow =
                          isTracked &&
                          (product.stock ?? 0) > 0 &&
                          (product.stock ?? 0) <= product.min_stock;
                        return (
                          <button
                            key={product.id}
                            type="button"
                            disabled={isOut}
                            onClick={() => addToCart(product)}
                            className={cn(
                              'group relative flex flex-col overflow-hidden rounded-xl border bg-card text-left transition-all',
                              isOut
                                ? 'cursor-not-allowed opacity-55'
                                : 'hover:border-primary/60 hover:shadow-md active:scale-[0.99]',
                              qtyInCart > 0 && 'border-primary ring-2 ring-primary/25'
                            )}
                          >
                            {qtyInCart > 0 && (
                              <span className="absolute top-2 right-2 z-10 flex size-6 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground shadow-sm">
                                {qtyInCart}
                              </span>
                            )}

                            <div className="relative flex h-24 w-full items-center justify-center overflow-hidden bg-muted/40">
                              {product.cover_url ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={product.cover_url}
                                  alt={product.title}
                                  className="h-full w-full object-cover transition-transform group-hover:scale-105"
                                />
                              ) : (
                                <Package className="size-8 text-muted-foreground/50" />
                              )}
                            </div>

                            <div className="flex flex-1 flex-col justify-between gap-2 p-2.5">
                              <div className="space-y-0.5">
                                {product.product_code && (
                                  <p className="font-mono text-[10px] text-muted-foreground">
                                    {product.product_code}
                                  </p>
                                )}
                                <p className="line-clamp-2 text-xs font-semibold leading-snug text-foreground">
                                  {product.title}
                                </p>
                              </div>

                              <div className="space-y-1">
                                <p className="font-mono text-sm font-extrabold text-primary">
                                  {rupiah(product.price)}
                                </p>
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-[10px] text-muted-foreground">
                                    /{COOPERATIVE_UNIT_LABELS[product.unit] ?? product.unit}
                                  </span>
                                  <Badge
                                    variant="outline"
                                    className={cn(
                                      'px-1.5 py-0 text-[10px]',
                                      isOut
                                        ? 'border-destructive/50 text-destructive'
                                        : isLow
                                          ? 'border-amber-400 text-amber-700 dark:text-amber-300'
                                          : 'text-muted-foreground'
                                    )}
                                  >
                                    {product.product_type === 'digital'
                                      ? 'Digital'
                                      : product.stock === null
                                        ? 'Tersedia'
                                        : isOut
                                          ? 'Habis'
                                          : `Stok: ${product.stock}`}
                                  </Badge>
                                </div>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* RIGHT: Keranjang & Pembayaran */}
              <div className="flex min-h-0 flex-col bg-muted/15 p-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-sm font-bold">
                    <ShoppingCart className="size-4 text-primary" />
                    <span>Keranjang</span>
                    {cart.length > 0 && (
                      <Badge variant="secondary" className="text-[10px]">
                        {cart.reduce((s, i) => s + i.quantity, 0)} item
                      </Badge>
                    )}
                  </h3>
                  {cart.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCart([])}
                      className="text-[11px] font-medium text-destructive hover:underline"
                    >
                      Kosongkan
                    </button>
                  )}
                </div>

                {/* Cart Items */}
                <div className="min-h-[120px] max-h-[200px] flex-1 overflow-y-auto rounded-lg border bg-background p-2">
                  {cart.length === 0 ? (
                    <div className="flex h-full min-h-[110px] items-center justify-center text-xs text-muted-foreground">
                      Keranjang kosong
                    </div>
                  ) : (
                    <ul className="space-y-1.5">
                      {cart.map((item) => (
                        <li
                          key={item.product.id}
                          className="flex items-center justify-between gap-2 rounded-md border bg-muted/20 px-2.5 py-1.5"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold">
                              {item.product.title}
                            </p>
                            <p className="font-mono text-[11px] text-muted-foreground">
                              {rupiah(item.product.price)} × {item.quantity} ={' '}
                              <span className="font-semibold text-foreground">
                                {rupiah(item.product.price * item.quantity)}
                              </span>
                            </p>
                          </div>
                          <ButtonGroup className="shrink-0" aria-label={`Atur jumlah ${item.product.title}`}>
                            <ButtonGroup>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon-xs"
                                aria-label={`Kurangi ${item.product.title}`}
                                onClick={() => stepCartQty(item.product.id, -1)}
                              >
                                <Minus className="size-3" />
                              </Button>
                              <ButtonGroupText className="min-w-6 justify-center bg-background px-1 font-mono text-xs font-bold tabular-nums">
                                {item.quantity}
                              </ButtonGroupText>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon-xs"
                                aria-label={`Tambah ${item.product.title}`}
                                onClick={() => stepCartQty(item.product.id, 1)}
                              >
                                <Plus className="size-3" />
                              </Button>
                            </ButtonGroup>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon-xs"
                              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                              aria-label={`Hapus ${item.product.title}`}
                              onClick={() => removeFromCart(item.product.id)}
                            >
                              <Trash2 className="size-3" />
                            </Button>
                          </ButtonGroup>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Payment Controls */}
                <div className="mt-3 space-y-2.5 overflow-y-auto pr-0.5">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-[11px]">Pembeli</Label>
                      <Select
                        value={buyerType}
                        onValueChange={(v) => setBuyerType(v as CooperativeBuyerType)}
                      >
                        <SelectTrigger className="h-8 w-full text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {COOPERATIVE_BUYER_TYPES.map((t) => (
                            <SelectItem key={t} value={t} className="text-xs">
                              {COOPERATIVE_BUYER_LABELS[t]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="pos-buyer-name" className="text-[11px]">
                        Nama (opsional)
                      </Label>
                      <Input
                        id="pos-buyer-name"
                        value={buyerName}
                        onChange={(e) => setBuyerName(e.target.value)}
                        placeholder="Nama pembeli..."
                        className="h-8 text-xs"
                        maxLength={120}
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-[11px]">Metode Pembayaran</Label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {COOPERATIVE_PAYMENT_METHODS.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setPaymentMethod(m)}
                          className={cn(
                            'rounded-md border px-2 py-1.5 text-xs font-medium transition-colors',
                            paymentMethod === m
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'bg-background hover:bg-muted'
                          )}
                        >
                          {COOPERATIVE_PAYMENT_LABELS[m]}
                        </button>
                      ))}
                      <button
                        type="button"
                        disabled
                        className="cursor-not-allowed rounded-md border border-dashed bg-muted/40 px-2 py-1.5 text-[11px] text-muted-foreground"
                      >
                        E-Money (Segera)
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label htmlFor="pos-discount" className="text-[11px]">
                        Diskon (Rp)
                      </Label>
                      <Input
                        id="pos-discount"
                        type="number"
                        min={0}
                        value={discountInput}
                        onChange={(e) => setDiscountInput(e.target.value)}
                        className="h-8 font-mono text-xs"
                      />
                    </div>
                    {paymentMethod === 'tunai' && (
                      <div className="space-y-1">
                        <Label htmlFor="pos-paid" className="text-[11px]">
                          Uang Diterima (Rp)
                        </Label>
                        <Input
                          id="pos-paid"
                          type="number"
                          min={0}
                          value={amountPaidInput}
                          onChange={(e) => setAmountPaidInput(e.target.value)}
                          placeholder={String(grandTotal)}
                          className="h-8 font-mono text-xs"
                        />
                      </div>
                    )}
                  </div>

                  {paymentMethod === 'tunai' && grandTotal > 0 && (
                    <div className="flex flex-wrap gap-1">
                      <button
                        type="button"
                        onClick={() => setAmountPaidInput(String(grandTotal))}
                        className="rounded border bg-background px-2 py-0.5 text-[10px] font-medium hover:bg-muted"
                      >
                        Uang Pas
                      </button>
                      {QUICK_CASH_AMOUNTS.map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setAmountPaidInput(String(amt))}
                          className="rounded border bg-background px-2 py-0.5 font-mono text-[10px] hover:bg-muted"
                        >
                          {amt >= 1000 ? `${amt / 1000}rb` : amt}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="space-y-1">
                    <Label htmlFor="pos-notes" className="text-[11px]">
                      Catatan (opsional)
                    </Label>
                    <Input
                      id="pos-notes"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Catatan singkat..."
                      className="h-8 text-xs"
                      maxLength={500}
                    />
                  </div>
                </div>

                {/* Totals + Submit */}
                <div className="mt-3 space-y-2 border-t pt-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm font-bold">TOTAL:</span>
                    <span className="font-mono text-xl font-extrabold text-primary">
                      {rupiah(grandTotal)}
                    </span>
                  </div>
                  {paymentMethod === 'tunai' && numericPaid > 0 && (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">Kembalian</span>
                      <span
                        className={cn(
                          'font-mono font-bold',
                          numericPaid < grandTotal
                            ? 'text-destructive'
                            : 'text-emerald-600 dark:text-emerald-400'
                        )}
                      >
                        {numericPaid < grandTotal
                          ? `Kurang ${rupiah(grandTotal - numericPaid)}`
                          : rupiah(changeAmount)}
                      </span>
                    </div>
                  )}
                  <Button
                    type="submit"
                    disabled={isPending || cart.length === 0}
                    className="h-10 w-full font-bold"
                  >
                    {isPending ? 'Menyimpan...' : 'Selesaikan Transaksi'}
                  </Button>
                </div>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Dialog Detail Transaksi */}
        <Dialog open={Boolean(detailSale)} onOpenChange={(v) => !v && setDetailSale(null)}>
          <DialogContent className="p-0 gap-0 overflow-hidden sm:max-w-md">
            <DialogHeader className="border-b px-5 py-4">
              <DialogTitle>Detail Transaksi {detailSale?.sale_number}</DialogTitle>
              <DialogDescription>
                {detailSale ? formatDateTime(detailSale.sale_date) : ''}
              </DialogDescription>
            </DialogHeader>
            {detailSale && (
              <div className="space-y-4 px-5 py-4 text-sm">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-muted-foreground">Pembeli</span>
                    <p className="font-medium">
                      {detailSale.buyer_name ||
                        COOPERATIVE_BUYER_LABELS[detailSale.buyer_type]}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Metode</span>
                    <p className="font-medium">
                      {COOPERATIVE_PAYMENT_LABELS[detailSale.payment_method]}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Kasir</span>
                    <p className="font-medium">{detailSale.cashier_name}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Status</span>
                    <p className="font-medium">
                      {detailSale.status === 'completed' ? 'Selesai' : 'Dibatalkan'}
                    </p>
                  </div>
                </div>

                <div className="rounded-lg border divide-y">
                  {detailSale.cooperative_sale_items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-medium">{item.product_title}</p>
                        <p className="text-muted-foreground">
                          {item.quantity} × {rupiah(item.unit_price)}
                        </p>
                      </div>
                      <span className="font-mono font-semibold">
                        {rupiah(item.line_total)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span className="font-mono">{rupiah(detailSale.subtotal)}</span>
                  </div>
                  {detailSale.discount_amount > 0 && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Diskon</span>
                      <span className="font-mono">
                        -{rupiah(detailSale.discount_amount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between border-t pt-1.5 text-sm font-bold">
                    <span>Total</span>
                    <span className="font-mono text-primary">
                      {rupiah(detailSale.total_amount)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Dibayar</span>
                    <span className="font-mono">{rupiah(detailSale.amount_paid)}</span>
                  </div>
                  {detailSale.payment_method === 'tunai' && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Kembalian</span>
                      <span className="font-mono">{rupiah(detailSale.change_amount)}</span>
                    </div>
                  )}
                </div>

                {detailSale.void_reason && (
                  <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive">
                    Alasan batal: {detailSale.void_reason}
                  </div>
                )}
              </div>
            )}
            <DialogFooter className="border-t bg-muted/20 px-5 py-3.5">
              <Button variant="outline" onClick={() => setDetailSale(null)}>
                Tutup
              </Button>
              {detailSale && (
                <Button onClick={() => triggerPrintReceipt(detailSale)} className="gap-1.5">
                  <Printer className="size-4" />
                  <span>Cetak Struk</span>
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Dialog Konfirmasi Void */}
        <Dialog open={Boolean(voidTarget)} onOpenChange={(v) => !v && setVoidTarget(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Batalkan transaksi {voidTarget?.sale_number}?</DialogTitle>
              <DialogDescription>
                Transaksi akan ditandai dibatalkan dan seluruh stok barang fisik akan dikembalikan otomatis ke Manajemen Stok.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label htmlFor="void-reason">Alasan pembatalan (opsional)</Label>
              <Textarea
                id="void-reason"
                rows={2}
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                placeholder="Contoh: Salah input jumlah barang"
                maxLength={300}
              />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setVoidTarget(null)}>
                Tutup
              </Button>
              <Button
                variant="destructive"
                disabled={isPending}
                onClick={handleConfirmVoid}
              >
                {isPending ? 'Membatalkan...' : 'Ya, Batalkan Transaksi'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <SalesPrintReport
        school={school}
        sales={filteredSales}
        receiptSale={printModeSale}
      />
    </>
  );
}
