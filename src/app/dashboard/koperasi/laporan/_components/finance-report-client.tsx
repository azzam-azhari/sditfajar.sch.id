'use client';

import * as React from 'react';
import {
  Banknote,
  Package,
  Printer,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { StatCard } from '@/components/common/stat-card';
import { ZebraDataTable } from '@/components/common/zebra-data-table';
import { DataTablePagination } from '@/components/common/data-table-pagination';
import { useTablePagination } from '@/hooks/use-table-pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { formatDateTime } from '@/lib/date';
import { rupiah } from '@/components/lms/marketplace-labels';
import {
  COOPERATIVE_CATEGORY_LABELS,
  COOPERATIVE_PAYMENT_LABELS,
  type CooperativeCategory,
  type CooperativePaymentMethod,
} from '@/validations/cooperative.schema';
import type { SchoolPrintIdentity } from '@/app/dashboard/admin/sarana-prasarana/_components/facility-print-report';
import { CooperativeFinancePrintReport } from './finance-print-report';

export interface UnifiedLedgerRow {
  id: string;
  refNumber: string;
  date: string;
  source: 'kasir' | 'marketplace';
  paymentMethod: string;
  customer: string;
  unitCount: number;
  revenue: number;
  cost: number;
  profit: number;
}

export interface SoldItemStat {
  date: string;
  source: 'kasir' | 'marketplace';
  paymentMethod: string;
  productId: string;
  title: string;
  category: string;
  quantity: number;
  revenue: number;
  cost: number;
}

type PeriodPreset = 'today' | '7d' | 'month' | 'year' | 'all' | 'custom';

function toJakartaDateKey(value: string | Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(typeof value === 'string' ? new Date(value) : value);
}

export function CooperativeFinanceReportClient({
  rows,
  itemEntries,
  school,
}: {
  rows: UnifiedLedgerRow[];
  itemEntries: SoldItemStat[];
  school: SchoolPrintIdentity | null;
}) {
  const [period, setPeriod] = React.useState<PeriodPreset>('month');
  const [customFrom, setCustomFrom] = React.useState('');
  const [customTo, setCustomTo] = React.useState('');
  const [sourceFilter, setSourceFilter] = React.useState<'all' | 'kasir' | 'marketplace'>('all');
  const [paymentFilter, setPaymentFilter] = React.useState('all');

  const todayKey = React.useMemo(() => toJakartaDateKey(new Date()), []);

  const dateRange = React.useMemo(() => {
    const now = new Date();
    if (period === 'today') return { from: todayKey, to: todayKey, label: 'Hari Ini' };
    if (period === '7d') {
      const start = new Date(now);
      start.setDate(start.getDate() - 6);
      return { from: toJakartaDateKey(start), to: todayKey, label: '7 Hari Terakhir' };
    }
    if (period === 'month') {
      const monthStart = `${todayKey.slice(0, 7)}-01`;
      return { from: monthStart, to: todayKey, label: `Bulan Ini (${todayKey.slice(0, 7)})` };
    }
    if (period === 'year') {
      const yearStart = `${todayKey.slice(0, 4)}-01-01`;
      return { from: yearStart, to: todayKey, label: `Tahun ${todayKey.slice(0, 4)}` };
    }
    if (period === 'custom') {
      return {
        from: customFrom || '0000-01-01',
        to: customTo || '9999-12-31',
        label: `Kustom (${customFrom || 'Awal'} s.d. ${customTo || 'Sekarang'})`,
      };
    }
    return { from: '0000-01-01', to: '9999-12-31', label: 'Semua Periode' };
  }, [period, customFrom, customTo, todayKey]);

  const filteredRows = React.useMemo(() => {
    return rows.filter((r) => {
      const dayKey = toJakartaDateKey(r.date);
      if (dayKey < dateRange.from || dayKey > dateRange.to) return false;
      if (sourceFilter !== 'all' && r.source !== sourceFilter) return false;
      if (paymentFilter !== 'all' && r.paymentMethod !== paymentFilter) return false;
      return true;
    });
  }, [rows, dateRange, sourceFilter, paymentFilter]);

  const filteredItems = React.useMemo(() => {
    return itemEntries.filter((i) => {
      const dayKey = toJakartaDateKey(i.date);
      if (dayKey < dateRange.from || dayKey > dateRange.to) return false;
      if (sourceFilter !== 'all' && i.source !== sourceFilter) return false;
      if (paymentFilter !== 'all' && i.paymentMethod !== paymentFilter) return false;
      return true;
    });
  }, [itemEntries, dateRange, sourceFilter, paymentFilter]);

  const pagination = useTablePagination(filteredRows);

  const summary = React.useMemo(() => {
    const revenue = filteredRows.reduce((s, r) => s + r.revenue, 0);
    const cost = filteredRows.reduce((s, r) => s + r.cost, 0);
    const profit = revenue - cost;
    const marginPct = revenue > 0 ? (profit / revenue) * 100 : 0;
    const unitCount = filteredRows.reduce((s, r) => s + r.unitCount, 0);
    return {
      revenue,
      cost,
      profit,
      marginPct,
      txCount: filteredRows.length,
      unitCount,
    };
  }, [filteredRows]);

  const sourceBreakdown = React.useMemo(() => {
    let kasirRev = 0;
    let kasirCount = 0;
    let mpRev = 0;
    let mpCount = 0;
    let tunai = 0;
    let transfer = 0;
    let qris = 0;

    for (const r of filteredRows) {
      if (r.source === 'kasir') {
        kasirRev += r.revenue;
        kasirCount += 1;
        if (r.paymentMethod === 'tunai') tunai += r.revenue;
        else if (r.paymentMethod === 'transfer') transfer += r.revenue;
        else if (r.paymentMethod === 'qris') qris += r.revenue;
      } else {
        mpRev += r.revenue;
        mpCount += 1;
      }
    }

    return { kasirRev, kasirCount, mpRev, mpCount, tunai, transfer, qris };
  }, [filteredRows]);

  const categoryBreakdown = React.useMemo(() => {
    const map = new Map<string, { qty: number; revenue: number; profit: number }>();
    for (const i of filteredItems) {
      const prev = map.get(i.category) ?? { qty: 0, revenue: 0, profit: 0 };
      prev.qty += i.quantity;
      prev.revenue += i.revenue;
      prev.profit += i.revenue - i.cost;
      map.set(i.category, prev);
    }
    return Array.from(map.entries())
      .map(([category, stat]) => ({ category, ...stat }))
      .sort((a, b) => b.revenue - a.revenue);
  }, [filteredItems]);

  const topProducts = React.useMemo(() => {
    const map = new Map<string, { title: string; qty: number; revenue: number }>();
    for (const i of filteredItems) {
      const prev = map.get(i.productId) ?? { title: i.title, qty: 0, revenue: 0 };
      prev.qty += i.quantity;
      prev.revenue += i.revenue;
      map.set(i.productId, prev);
    }
    return Array.from(map.values())
      .sort((a, b) => b.qty - a.qty || b.revenue - a.revenue)
      .slice(0, 5);
  }, [filteredItems]);

  return (
    <>
      <div className="space-y-5 print:hidden">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <TrendingUp className="size-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                Laporan Keuangan Koperasi
              </h1>
              <p className="text-sm text-muted-foreground">
                Ringkasan omzet, HPP/modal, dan estimasi laba kotor dari kasir koperasi &amp; pesanan Marketplace lunas.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="gap-1.5"
          >
            <Printer className="size-4" />
            <span>Cetak Laporan PDF</span>
          </Button>
        </div>

        {/* Filters */}
        <Card className="border-border/80 shadow-sm">
          <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label>Periode</Label>
              <Select
                value={period}
                onValueChange={(v) => setPeriod(v as PeriodPreset)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="today">Hari Ini</SelectItem>
                  <SelectItem value="7d">7 Hari Terakhir</SelectItem>
                  <SelectItem value="month">Bulan Ini</SelectItem>
                  <SelectItem value="year">Tahun Ini</SelectItem>
                  <SelectItem value="all">Semua Periode</SelectItem>
                  <SelectItem value="custom">Rentang Kustom</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Sumber Transaksi</Label>
              <Select
                value={sourceFilter}
                onValueChange={(v) =>
                  setSourceFilter(v as 'all' | 'kasir' | 'marketplace')
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Sumber</SelectItem>
                  <SelectItem value="kasir">Kasir Koperasi</SelectItem>
                  <SelectItem value="marketplace">Marketplace Lunas</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Metode Pembayaran</Label>
              <Select value={paymentFilter} onValueChange={setPaymentFilter}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Metode</SelectItem>
                  <SelectItem value="tunai">Tunai</SelectItem>
                  <SelectItem value="transfer">Transfer</SelectItem>
                  <SelectItem value="qris">QRIS</SelectItem>
                  <SelectItem value="marketplace">Marketplace (Tagihan)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {period === 'custom' && (
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <Label htmlFor="rep-from">Dari</Label>
                  <Input
                    id="rep-from"
                    type="date"
                    value={customFrom}
                    onChange={(e) => setCustomFrom(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rep-to">Sampai</Label>
                  <Input
                    id="rep-to"
                    type="date"
                    value={customTo}
                    onChange={(e) => setCustomTo(e.target.value)}
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 4 Summary StatCards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            title="Total Omzet"
            value={rupiah(summary.revenue)}
            icon={<Banknote className="size-4" />}
          />
          <StatCard
            title="Total HPP / Modal"
            value={rupiah(summary.cost)}
            icon={<Package className="size-4" />}
          />
          <StatCard
            title={`Laba Kotor (${summary.marginPct.toFixed(1)}%)`}
            value={rupiah(summary.profit)}
            icon={<TrendingUp className="size-4" />}
          />
          <StatCard
            title="Transaksi / Unit"
            value={`${summary.txCount} / ${summary.unitCount}`}
            icon={<ShoppingBag className="size-4" />}
          />
        </div>

        {/* Breakdown Cards */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card className="border-border/80 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                <Wallet className="size-4 text-primary" />
                Sumber &amp; Metode Pembayaran
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div className="flex justify-between rounded-md bg-muted/40 px-3 py-2">
                <span>Kasir Koperasi ({sourceBreakdown.kasirCount} tx)</span>
                <span className="font-mono font-semibold">{rupiah(sourceBreakdown.kasirRev)}</span>
              </div>
              <div className="flex justify-between rounded-md bg-muted/40 px-3 py-2">
                <span>Marketplace Lunas ({sourceBreakdown.mpCount} tx)</span>
                <span className="font-mono font-semibold">{rupiah(sourceBreakdown.mpRev)}</span>
              </div>
              <div className="border-t pt-2 space-y-1 text-muted-foreground">
                <div className="flex justify-between">
                  <span>Kasir Tunai</span>
                  <span className="font-mono text-foreground">{rupiah(sourceBreakdown.tunai)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Kasir Transfer</span>
                  <span className="font-mono text-foreground">{rupiah(sourceBreakdown.transfer)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Kasir QRIS</span>
                  <span className="font-mono text-foreground">{rupiah(sourceBreakdown.qris)}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/80 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">Per Kategori Produk</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {categoryBreakdown.length === 0 ? (
                <p className="py-6 text-center text-muted-foreground">
                  Belum ada data penjualan.
                </p>
              ) : (
                categoryBreakdown.map((item) => (
                  <div
                    key={item.category}
                    className="flex items-center justify-between gap-2 rounded-md border px-3 py-2"
                  >
                    <div>
                      <p className="font-medium">
                        {COOPERATIVE_CATEGORY_LABELS[item.category as CooperativeCategory] ??
                          item.category}
                      </p>
                      <p className="text-[11px] text-muted-foreground">{item.qty} unit terjual</p>
                    </div>
                    <div className="text-right font-mono">
                      <p className="font-semibold">{rupiah(item.revenue)}</p>
                      <p className="text-[10px] text-emerald-600 dark:text-emerald-400">
                        Laba {rupiah(item.profit)}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="border-border/80 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">Top 5 Produk Terlaris</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {topProducts.length === 0 ? (
                <p className="py-6 text-center text-muted-foreground">
                  Belum ada produk terjual.
                </p>
              ) : (
                <ol className="space-y-2">
                  {topProducts.map((p, idx) => (
                    <li
                      key={`${p.title}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-md border px-3 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
                          {idx + 1}
                        </span>
                        <span className="truncate font-medium">{p.title}</span>
                      </div>
                      <div className="shrink-0 text-right font-mono">
                        <span className="font-semibold">{p.qty}×</span>
                        <span className="ml-2 text-muted-foreground">{rupiah(p.revenue)}</span>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Ledger Table */}
        <div className="space-y-3">
          <h2 className="text-sm font-semibold">Rincian Transaksi ({filteredRows.length})</h2>
          <ZebraDataTable<UnifiedLedgerRow>
            data={pagination.paginatedItems}
            keyExtractor={(r) => r.id}
            emptyText="Tidak ada transaksi pada periode ini."
            columns={[
              {
                header: 'No. Referensi',
                isMono: true,
                cell: (r) => <span className="text-xs font-semibold">{r.refNumber}</span>,
              },
              {
                header: 'Tanggal',
                cell: (r) => <span className="text-xs">{formatDateTime(r.date)}</span>,
              },
              {
                header: 'Sumber',
                cell: (r) => (
                  <Badge variant={r.source === 'kasir' ? 'secondary' : 'outline'} className="text-[11px]">
                    {r.source === 'kasir' ? 'Kasir' : 'Marketplace'}
                  </Badge>
                ),
              },
              {
                header: 'Metode',
                cell: (r) => (
                  <span className="text-xs">
                    {r.paymentMethod === 'marketplace'
                      ? 'Tagihan Lunas'
                      : COOPERATIVE_PAYMENT_LABELS[r.paymentMethod as CooperativePaymentMethod] ??
                        r.paymentMethod}
                  </span>
                ),
              },
              {
                header: 'Pembeli',
                cell: (r) => <span className="text-xs">{r.customer}</span>,
              },
              {
                header: 'Unit',
                isMono: true,
                align: 'center',
                cell: (r) => r.unitCount,
              },
              {
                header: 'Omzet',
                isMono: true,
                align: 'right',
                cell: (r) => <span className="font-semibold">{rupiah(r.revenue)}</span>,
              },
              {
                header: 'HPP',
                isMono: true,
                align: 'right',
                cell: (r) => <span className="text-muted-foreground">{rupiah(r.cost)}</span>,
              },
              {
                header: 'Laba',
                isMono: true,
                align: 'right',
                cell: (r) => (
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {rupiah(r.profit)}
                  </span>
                ),
              },
            ]}
          />
          <DataTablePagination {...pagination.paginationProps} />
        </div>
      </div>

      <CooperativeFinancePrintReport
        school={school}
        periodLabel={dateRange.label}
        summary={summary}
        rows={filteredRows}
      />
    </>
  );
}
