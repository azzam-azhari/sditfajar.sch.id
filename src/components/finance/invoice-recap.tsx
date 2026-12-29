'use client';

import * as React from 'react';
import Link from 'next/link';
import { debounce, useQueryStates } from 'nuqs';
import { toast } from 'sonner';
import {
  AlertTriangle, Banknote, CalendarClock, CheckCircle2, Download, Eye,
  FileText, FilterX, MoreHorizontal, Pencil, Receipt, Wallet, XCircle,
} from 'lucide-react';
import { DataTablePagination } from '@/components/common/data-table-pagination';
import { SearchInput } from '@/components/common/search-input';
import { DEFAULT_PAGE_SIZE, clampPage, parsePageSize } from '@/lib/pagination';
import { StatusBadge } from '@/components/common/status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { INVOICE_VARIANT, invoiceStatusLabel, rupiah } from '@/components/lms/marketplace-labels';
import { INVOICE_TYPES, INVOICE_TYPE_LABELS } from '@/validations/payment.schema';
import { exportInvoiceRecapCsvAction } from '@/actions/payment.actions';
import { formatDate } from '@/lib/date';
import { cn } from '@/lib/utils';
import type { FinanceInvoice, FinanceRecapView } from './finance-console';
import { RECAP_STATUSES, RECAP_STATUS_LABELS, isOverdue, type RecapFilters } from './invoice-recap-utils';
import { recapParams } from './invoice-recap-params';
import { DatePicker } from "@/components/common/date-picker";

export interface InvoiceRecapActions {
  onDetail: (i: FinanceInvoice) => void;
  onCash: (i: FinanceInvoice) => void;
  onEdit: (i: FinanceInvoice) => void;
  onCancel: (i: FinanceInvoice) => void;
}

const statusLabel = invoiceStatusLabel;

function InvoiceStatus({ invoice, today }: { invoice: FinanceInvoice; today: string }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      <StatusBadge status={statusLabel(invoice.status)} variant={INVOICE_VARIANT[invoice.status] ?? 'neutral'} size="sm" />
      {isOverdue(invoice, today) && <StatusBadge status="Lewat tempo" variant="danger" size="sm" />}
    </div>
  );
}

function RowMenu({ invoice, canManage, actions }: { invoice: FinanceInvoice; canManage: boolean; actions: InvoiceRecapActions }) {
  const open = invoice.status === 'unpaid' || invoice.status === 'pending';
  const editable = canManage && invoice.status === 'unpaid' && !invoice.marketplace_order_id;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="size-8 p-0" aria-label={`Aksi untuk ${invoice.invoice_number ?? invoice.title}`}>
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => actions.onDetail(invoice)}>
          <Eye className="size-3.5" /> Detail
        </DropdownMenuItem>
        {invoice.status === 'paid' && (
          <DropdownMenuItem asChild>
            <Link href={`/dashboard/kuitansi/${invoice.id}`} target="_blank" rel="noopener noreferrer">
              <Receipt className="size-3.5" /> Kuitansi (tab baru)
            </Link>
          </DropdownMenuItem>
        )}
        {open && (
          <DropdownMenuItem onSelect={() => actions.onCash(invoice)}>
            <Banknote className="size-3.5" /> Catat tunai
          </DropdownMenuItem>
        )}
        {editable && (
          <>
            <DropdownMenuItem onSelect={() => actions.onEdit(invoice)}>
              <Pencil className="size-3.5" /> Ubah
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => actions.onCancel(invoice)}>
              <XCircle className="size-3.5" /> Batalkan tagihan
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SummaryCard({
  label, amount, count, icon: Icon, tone, hint,
}: {
  label: string;
  amount: number;
  count: number;
  icon: React.ComponentType<{ className?: string }>;
  tone: 'neutral' | 'success' | 'warning' | 'danger';
  hint: string;
}) {
  const toneClass = {
    neutral: 'bg-primary/10 text-primary',
    success: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400',
    warning: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-400',
    danger: 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400',
  }[tone];
  return (
    <div className="rounded-xl border border-border/80 bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <span className={cn('flex size-7 items-center justify-center rounded-md', toneClass)} aria-hidden="true">
          <Icon className="size-3.5" />
        </span>
      </div>
      <div className="mt-2 font-mono text-lg font-bold tracking-tight text-foreground sm:text-xl">{rupiah(amount)}</div>
      <div className="mt-0.5 text-[11px] text-muted-foreground">
        {count.toLocaleString('id-ID')} tagihan · {hint}
      </div>
    </div>
  );
}

export function InvoiceRecap({
  recap,
  academicYears,
  classrooms,
  canManage,
  actions,
}: {
  recap: FinanceRecapView;
  academicYears: { id: string; name: string; is_active: boolean }[];
  classrooms: { id: string; name: string }[];
  canManage: boolean;
  actions: InvoiceRecapActions;
}) {
  // Filter di URL; shallow:false membuat server memuat ulang halaman rekap sesuai filter.
  const [isLoading, startTransition] = React.useTransition();
  const [params, setParams] = useQueryStates(recapParams, { history: 'replace', shallow: false, startTransition });
  const [searchDraft, setSearchDraft] = React.useState(params.q);
  const [isExporting, startExport] = React.useTransition();

  const { rows: items, total, all, summary, page, pageSize, pageCount, today } = recap;

  const hasFilter = !!(params.q || params.status !== 'all' || params.jenis !== 'all' || params.kelas !== 'all' || params.ta !== 'active' || params.bulan || params.dari || params.sampai);
  /** Ubah filter dan kembali ke halaman 1. */
  const setFilter = (patch: Partial<typeof params>) => setParams({ ...patch, hal: 1 });
  const resetFilters = () => {
    setSearchDraft('');
    setParams({ q: '', status: 'all', jenis: 'all', kelas: 'all', ta: 'active', bulan: '', dari: '', sampai: '', hal: 1 });
  };

  const exportCsv = () =>
    startExport(async () => {
      const res = await exportInvoiceRecapCsvAction({
        q: params.q, status: params.status, type: params.jenis, classId: params.kelas,
        academicYearId: params.ta,
        month: params.bulan, from: params.dari, to: params.sampai,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      const blob = new Blob([res.data.csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const period = params.bulan || [params.dari, params.sampai].filter(Boolean).join('_sd_') || 'semua';
      a.href = url;
      a.download = `rekap-tagihan-${period}-${today}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    });

  const periodLabel = params.bulan
    ? new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(new Date(`${params.bulan}-01T00:00:00+07:00`))
    : params.dari || params.sampai
      ? `${params.dari ? formatDate(params.dari) : 'awal'} – ${params.sampai ? formatDate(params.sampai) : 'sekarang'}`
      : 'semua periode';

  return (
    <div className="space-y-4">
      {/* Ringkasan (mengikuti filter) */}
      <section aria-labelledby="recap-summary" className="space-y-2">
        <h2 id="recap-summary" className="sr-only">Ringkasan tagihan sesuai filter</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard label="Total tagihan" amount={summary.total.amount} count={summary.total.count} icon={Wallet} tone="neutral" hint={periodLabel} />
          <SummaryCard label="Total lunas" amount={summary.paid.amount} count={summary.paid.count} icon={CheckCircle2} tone="success" hint="sudah diterima" />
          <SummaryCard label="Belum dibayar" amount={summary.outstanding.amount} count={summary.outstanding.count} icon={CalendarClock} tone="warning" hint="termasuk menunggu verifikasi" />
          <SummaryCard label="Lewat jatuh tempo" amount={summary.overdue.amount} count={summary.overdue.count} icon={AlertTriangle} tone="danger" hint="perlu ditagih" />
        </div>
        {summary.cancelledCount > 0 && (
          <p className="text-[11px] text-muted-foreground">{summary.cancelledCount} tagihan dibatalkan tidak dihitung ke total.</p>
        )}
      </section>

      {/* Filter */}
      <section aria-label="Filter tagihan" className="space-y-3 rounded-xl border border-border/80 bg-card p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="recap-q" className="text-xs">Cari</Label>
            <SearchInput
              id="recap-q"
              placeholder="Nama murid, NIS, nomor atau judul tagihan…"
              value={searchDraft}
              onValueChange={(next) => {
                setSearchDraft(next);
                setParams({ q: next, hal: 1 }, { limitUrlUpdates: debounce(300) });
              }}
              onClear={() => {
                setSearchDraft('');
                setParams({ q: '', hal: 1 });
              }}
            />
          </div>
          <div className="space-y-1.5">
            <Label id="recap-status-label" className="text-xs">Status</Label>
            <Select value={params.status} onValueChange={(v) => setFilter({ status: v as RecapFilters['status'] })}>
              <SelectTrigger aria-labelledby="recap-status-label" className="h-9 w-full text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {RECAP_STATUSES.map((s) => <SelectItem key={s} value={s} className="text-xs">{RECAP_STATUS_LABELS[s]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label id="recap-type-label" className="text-xs">Jenis</Label>
            <Select value={params.jenis} onValueChange={(v) => setFilter({ jenis: v })}>
              <SelectTrigger aria-labelledby="recap-type-label" className="h-9 w-full text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">Semua jenis</SelectItem>
                {[...INVOICE_TYPES, 'marketplace'].map((t) => <SelectItem key={t} value={t} className="text-xs">{INVOICE_TYPE_LABELS[t]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label id="recap-year-label" className="text-xs">Tahun ajaran</Label>
            <Select value={params.ta} onValueChange={(v) => setFilter({ ta: v, kelas: 'all' })}>
              <SelectTrigger aria-labelledby="recap-year-label" className="h-9 w-full text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="active" className="text-xs">
                  Tahun Ajaran Aktif
                  {academicYears.find((y) => y.is_active) ? ` (${academicYears.find((y) => y.is_active)!.name})` : ''}
                </SelectItem>
                <SelectItem value="all" className="text-xs">Semua Tahun Ajaran</SelectItem>
                {academicYears.map((y) => (
                  <SelectItem key={y.id} value={y.id} className="text-xs">
                    {y.name} {y.is_active ? '(Aktif)' : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label id="recap-class-label" className="text-xs">Kelas</Label>
            <Select value={params.kelas} onValueChange={(v) => setFilter({ kelas: v })}>
              <SelectTrigger aria-labelledby="recap-class-label" className="h-9 w-full text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">Semua kelas</SelectItem>
                {classrooms.map((c) => <SelectItem key={c.id} value={c.id} className="text-xs">{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="recap-month" className="text-xs">Bulan jatuh tempo</Label>
            <Input
              id="recap-month"
              type="month"
              className="h-9 text-xs"
              value={params.bulan}
              onChange={(e) => setFilter({ bulan: e.target.value, dari: '', sampai: '' })}
            />
          </div>
          <fieldset className="grid grid-cols-2 gap-2 sm:col-span-2">
            <legend className="sr-only">Rentang tanggal jatuh tempo</legend>
            <div className="space-y-1.5">
              <Label htmlFor="recap-from" className="text-xs">Jatuh tempo dari</Label>
              <DatePicker id="recap-from" className="h-9" value={params.dari} max={params.sampai || undefined} onChange={(v) => setFilter({ dari: v, bulan: '' })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="recap-to" className="text-xs">sampai</Label>
              <DatePicker id="recap-to" className="h-9" value={params.sampai} min={params.dari || undefined} onChange={(v) => setFilter({ sampai: v, bulan: '' })} />
            </div>
          </fieldset>
        </div>
        <div className="flex flex-col gap-2 border-t border-border/60 pt-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground" aria-live="polite">
            Menampilkan <span className="font-semibold text-foreground">{total.toLocaleString('id-ID')}</span> dari {all.toLocaleString('id-ID')} tagihan
          </p>
          <div className="flex gap-2">
            {hasFilter && (
              <Button variant="ghost" size="sm" className="h-9 text-xs" onClick={resetFilters}>
                <FilterX className="size-3.5" /> Reset filter
              </Button>
            )}
            <Button variant="outline" size="sm" className="h-9 text-xs" onClick={exportCsv} disabled={total === 0 || isExporting}>
              <Download className="size-3.5" /> {isExporting ? 'Menyiapkan…' : `Export CSV (${total})`}
            </Button>
          </div>
        </div>
      </section>

      {/* Data */}
      {total === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border/80 bg-card px-6 py-12 text-center">
          <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground" aria-hidden="true">
            <FileText className="size-5" />
          </span>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-foreground">{all === 0 ? 'Belum ada tagihan' : 'Tidak ada tagihan sesuai filter'}</p>
            <p className="text-xs text-muted-foreground">
              {all === 0 ? 'Buat tagihan pertama lewat tombol "Buat Tagihan".' : 'Ubah kata kunci, status, atau periode untuk melihat data lain.'}
            </p>
          </div>
          {hasFilter && (
            <Button variant="outline" size="sm" className="text-xs" onClick={resetFilters}>
              <FilterX className="size-3.5" /> Reset filter
            </Button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop: tabel dengan header sticky */}
          <div aria-busy={isLoading} className={cn('hidden max-h-[65vh] overflow-auto rounded-xl border border-border/80 bg-card transition-opacity md:block', isLoading && 'opacity-60')}>
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">Daftar tagihan sesuai filter, halaman {page} dari {pageCount}</caption>
              <thead className="sticky top-0 z-10 whitespace-nowrap bg-muted text-[11px] font-semibold uppercase tracking-wider text-muted-foreground shadow-[0_1px_0_var(--border)]">
                <tr>
                  <th scope="col" className="px-4 py-3">Tagihan</th>
                  <th scope="col" className="px-4 py-3">Murid</th>
                  <th scope="col" className="px-4 py-3 text-right">Nominal</th>
                  <th scope="col" className="px-4 py-3">Jatuh Tempo</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3 text-right"><span className="sr-only">Aksi</span></th>
                </tr>
              </thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i.id} className="border-b border-border/60 last:border-0 even:bg-muted/25 hover:bg-muted/40 dark:even:bg-muted/15">
                    <td className="px-4 py-3 align-top">
                      <div className="font-medium text-foreground">{i.title}</div>
                      <div className="font-mono text-[11px] text-muted-foreground">{i.invoice_number} · {INVOICE_TYPE_LABELS[i.type] ?? i.type}</div>
                    </td>
                    <td className="px-4 py-3 align-top text-xs">
                      <div className="text-foreground">{i.studentName}</div>
                      <div className="font-mono text-muted-foreground">{i.nis} · {i.classroom?.name ?? '-'}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right align-top font-mono tabular-nums">{rupiah(i.amount)}</td>
                    <td className="whitespace-nowrap px-4 py-3 align-top font-mono text-xs">{formatDate(i.due_date)}</td>
                    <td className="px-4 py-3 align-top"><InvoiceStatus invoice={i} today={today} /></td>
                    <td className="px-2 py-2 text-right align-top"><RowMenu invoice={i} canManage={canManage} actions={actions} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile: kartu */}
          <ul role="list" aria-busy={isLoading} className={cn('space-y-2 transition-opacity md:hidden', isLoading && 'opacity-60')}>
            {items.map((i) => (
              <li key={i.id} className="rounded-xl border border-border/80 bg-card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <div className="truncate text-sm font-medium text-foreground">{i.title}</div>
                    <div className="font-mono text-[11px] text-muted-foreground">{i.invoice_number}</div>
                  </div>
                  <RowMenu invoice={i} canManage={canManage} actions={actions} />
                </div>
                <div className="mt-2 text-xs text-foreground">{i.studentName} <span className="font-mono text-muted-foreground">· {i.nis} · {i.classroom?.name ?? '-'}</span></div>
                <div className="mt-3 flex items-end justify-between gap-2">
                  <InvoiceStatus invoice={i} today={today} />
                  <div className="text-right">
                    <div className="font-mono text-sm font-semibold tabular-nums text-foreground">{rupiah(i.amount)}</div>
                    <div className="text-[11px] text-muted-foreground">Jatuh tempo {formatDate(i.due_date)}</div>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          {/* Pagination */}
          <DataTablePagination
            page={page}
            pageSize={pageSize}
            total={total}
            disabled={isLoading}
            onPageChange={(nextPage) => setParams({ hal: clampPage(nextPage, total, pageSize) })}
            onPageSizeChange={(nextSize) => {
              const valid = parsePageSize(nextSize);
              setParams({ limit: valid === DEFAULT_PAGE_SIZE ? null : valid, hal: 1 });
            }}
          />
        </>
      )}
    </div>
  );
}
