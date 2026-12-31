'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { toast } from 'sonner';
import { Ban, CheckCircle2, Eye, MoreHorizontal, Paperclip, Plus, XCircle } from 'lucide-react';
import { ZebraDataTable, type ZebraColumn } from '@/components/common/zebra-data-table';
import { StatusBadge, type StatusBadgeVariant } from '@/components/common/status-badge';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { DatePicker } from '@/components/common/date-picker';
import { SearchableSelect, type SearchableOption } from '@/components/common/searchable-select';
import { SearchInput } from '@/components/common/search-input';
import { FileDropzone } from '@/components/common/file-dropzone';
import { DataTablePagination } from '@/components/common/data-table-pagination';
import { DEFAULT_PAGE_SIZE, clampPage, parsePageSize } from '@/lib/pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { formatDate, formatDateTime } from '@/lib/date';
import { STORAGE_BUCKET_RULES } from '@/types/storage.types';
import { useUploadProgress } from '@/hooks/use-upload-progress';
import {
  cancelLeaveRequestAction,
  getLeaveAttachmentUrlAction,
  reviewLeaveRequestAction,
} from '@/actions/leave.actions';
import {
  LEAVE_CATEGORIES,
  LEAVE_CATEGORY_LABELS,
  LEAVE_STATUSES,
  LEAVE_STATUS_LABELS,
  LEAVE_TIME_ZONES,
  LEAVE_TIME_ZONE_LABELS,
  type LeaveCategory,
  type LeaveStatus,
  type LeaveTimeZone,
} from '@/validations/leave.schema';

export interface LeaveItem {
  id: string;
  teacher_id: string;
  category: LeaveCategory;
  reason: string;
  start_date: string;
  end_date: string;
  time_zone: LeaveTimeZone;
  status: LeaveStatus;
  review_note: string | null;
  reviewed_at: string | null;
  created_at: string;
  teacherName: string;
  substituteName: string;
  reviewerName: string | null;
}

export type TeacherOption = SearchableOption;

interface LeaveClientProps {
  items: LeaveItem[];
  total: number;
  page: number;
  pageSize: number;
  canApprove: boolean;
  currentTeacherId: string;
  teacherOptions: TeacherOption[];
  summary: { pending: number; approved: number; rejected: number };
  filters: { q: string; status: string; category: string };
}

const STATUS_VARIANT: Record<LeaveStatus, StatusBadgeVariant> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
  cancelled: 'neutral',
};

const LEAVE_FILE_RULE = STORAGE_BUCKET_RULES['leave-files'];

function dayCount(start: string, end: string): number {
  return Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000) + 1;
}

function dateRange(item: Pick<LeaveItem, 'start_date' | 'end_date'>): string {
  const days = dayCount(item.start_date, item.end_date);
  const range = item.start_date === item.end_date ? formatDate(item.start_date) : `${formatDate(item.start_date)} – ${formatDate(item.end_date)}`;
  return `${range} · ${days} hari`;
}

type FormState = {
  category: string;
  reason: string;
  start_date: string;
  end_date: string;
  time_zone: LeaveTimeZone;
  substitute_teacher_id: string;
};

const EMPTY_FORM: FormState = { category: '', reason: '', start_date: '', end_date: '', time_zone: 'WIB', substitute_teacher_id: '' };

/** Baris form bergaya "label kiri, isian kanan" seperti desain Pengajuan Izin. */
function FormRow({ label, htmlFor, error, children }: { label: string; htmlFor?: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-2 border-b border-border/70 py-3 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-4 sm:py-4">
      <Label htmlFor={htmlFor} className="text-xs font-medium sm:pt-2">
        {label}
        <span className="text-destructive">*</span>
      </Label>
      <div className="min-w-0 space-y-1">
        {children}
        {error && <p className="text-[11px] font-medium text-destructive">{error}</p>}
      </div>
    </div>
  );
}

export function LeaveClient({
  items,
  total,
  page,
  pageSize,
  canApprove,
  currentTeacherId,
  teacherOptions,
  summary,
  filters,
}: LeaveClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [, setQuery] = useQueryStates(
    { q: parseAsString, status: parseAsString, kategori: parseAsString, page: parseAsInteger, limit: parseAsInteger },
    { shallow: false }
  );

  // Pencarian (debounce 400 ms, kembali ke halaman 1)
  const [search, setSearch] = React.useState(filters.q);
  React.useEffect(() => {
    if (search.trim() === filters.q.trim()) return;
    const handler = setTimeout(() => setQuery({ q: search.trim() || null, page: null }), 400);
    return () => clearTimeout(handler);
  }, [search, filters.q, setQuery]);

  // Form pengajuan
  const [formOpen, setFormOpen] = React.useState(false);
  const [form, setForm] = React.useState<FormState>(EMPTY_FORM);
  const [file, setFile] = React.useState<File | null>(null);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const {
    progress: uploadProgress,
    isUploading,
    upload: uploadLeaveRequest,
    cancel: cancelUpload,
    reset: resetUpload,
  } = useUploadProgress();
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: '' }));
  };

  const openForm = () => {
    setForm(EMPTY_FORM);
    setFile(null);
    setErrors({});
    resetUpload();
    setFormOpen(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isUploading) return;
    const missing: Record<string, string> = {};
    if (!form.category) missing.category = 'Pilih kategori.';
    if (form.reason.trim().length < 5) missing.reason = 'Keterangan minimal 5 karakter.';
    if (!form.start_date) missing.start_date = 'Pilih tanggal mulai.';
    if (!form.end_date) missing.end_date = 'Pilih tanggal selesai.';
    if (!form.substitute_teacher_id) missing.substitute_teacher_id = 'Pilih guru pengganti.';
    if (!file) missing.attachment = 'Lampiran / bukti wajib diunggah.';
    if (Object.keys(missing).length) {
      setErrors(missing);
      return;
    }

    const formData = new FormData();
    formData.append(
      'payload',
      JSON.stringify({ ...form, category: form.category as LeaveCategory })
    );
    formData.append('file', file!);

    const res = await uploadLeaveRequest<{ id: string; autoApproved: boolean }>(
      '/api/uploads/leave-request',
      formData,
      {
        fileName: file!.name,
        uploadingLabel: 'Mengunggah bukti izin…',
        processingLabel: 'Mengirim pengajuan izin…',
      }
    );
    if (res.cancelled) {
      toast.info('Unggahan bukti izin dibatalkan.');
      return;
    }
    if (res.success) {
      toast.success(res.message);
      setFormOpen(false);
      router.refresh();
    } else {
      if (res.fieldErrors) {
        setErrors(Object.fromEntries(Object.entries(res.fieldErrors).map(([k, v]) => [k, v[0] ?? ''])));
      }
      toast.error(res.error);
    }
  };

  // Detail, review, batal
  const [detail, setDetail] = React.useState<LeaveItem | null>(null);
  const [review, setReview] = React.useState<{ item: LeaveItem; decision: 'approved' | 'rejected' } | null>(null);
  const [reviewNote, setReviewNote] = React.useState('');
  const [toCancel, setToCancel] = React.useState<LeaveItem | null>(null);

  const openAttachment = (item: LeaveItem) => {
    // Buka tab lebih dulu agar tidak diblokir popup blocker, lalu isi URL bertanda tangan.
    const tab = window.open('', '_blank');
    startTransition(async () => {
      const res = await getLeaveAttachmentUrlAction(item.id);
      if (res.success && tab) {
        tab.location.href = res.data.url;
      } else {
        tab?.close();
        toast.error(res.success ? 'Tab baru diblokir browser.' : res.error);
      }
    });
  };

  const submitReview = () => {
    if (!review) return;
    startTransition(async () => {
      const res = await reviewLeaveRequestAction({ id: review.item.id, decision: review.decision, note: reviewNote.trim() || null });
      if (res.success) {
        toast.success(res.message);
        setReview(null);
        setDetail(null);
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  const confirmCancel = () => {
    if (!toCancel) return;
    const id = toCancel.id;
    startTransition(async () => {
      const res = await cancelLeaveRequestAction(id);
      if (res.success) {
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.error);
      }
      setToCancel(null);
    });
  };

  const columns: ZebraColumn<LeaveItem>[] = [
    ...(canApprove
      ? [
          {
            header: 'Guru',
            cardSlot: 'title' as const,
            cell: (item: LeaveItem) => (
              <span className="font-medium text-foreground">
                {item.teacherName}
                {item.teacher_id === currentTeacherId && <span className="ml-1 text-[11px] text-muted-foreground">(Anda)</span>}
              </span>
            ),
          },
        ]
      : []),
    {
      header: 'Keterangan Izin',
      cardSlot: canApprove ? ('full' as const) : ('title' as const),
      cell: (item) => (
        <span className="line-clamp-2 text-xs lg:max-w-64" title={item.reason}>
          {item.reason}
        </span>
      ),
    },
    {
      header: 'Kategori',
      cell: (item) => (
        <Badge variant="outline" className="text-[11px]">
          {LEAVE_CATEGORY_LABELS[item.category]}
        </Badge>
      ),
    },
    { header: 'Tanggal Izin', cardSlot: 'full', className: 'whitespace-nowrap', cell: (item) => <span className="text-xs">{dateRange(item)}</span> },
    { header: 'Zona Waktu', isMono: true, cell: (item) => item.time_zone },
    { header: 'Guru Pengganti', cell: (item) => <span className="text-xs">{item.substituteName}</span> },
    {
      header: 'Status',
      cardSlot: 'title',
      cell: (item) => <StatusBadge status={LEAVE_STATUS_LABELS[item.status]} variant={STATUS_VARIANT[item.status]} size="sm" />,
    },
    {
      header: 'Aksi',
      align: 'right',
      cardSlot: 'title',
      cell: (item) => {
        const isOwn = item.teacher_id === currentTeacherId;
        const canReview = canApprove && item.status === 'pending';
        const canCancel = isOwn && item.status === 'pending';
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-8" aria-label="Aksi perizinan">
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem className="cursor-pointer" onClick={() => setDetail(item)}>
                <Eye className="mr-2 size-3.5" />
                Detail
              </DropdownMenuItem>
              <DropdownMenuItem className="cursor-pointer" disabled={isPending} onClick={() => openAttachment(item)}>
                <Paperclip className="mr-2 size-3.5" />
                Lihat Lampiran
              </DropdownMenuItem>
              {canReview && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="cursor-pointer text-emerald-600 focus:text-emerald-600"
                    onClick={() => {
                      setReviewNote('');
                      setReview({ item, decision: 'approved' });
                    }}
                  >
                    <CheckCircle2 className="mr-2 size-3.5" />
                    Terima
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="cursor-pointer text-destructive focus:text-destructive"
                    onClick={() => {
                      setReviewNote('');
                      setReview({ item, decision: 'rejected' });
                    }}
                  >
                    <XCircle className="mr-2 size-3.5" />
                    Tolak
                  </DropdownMenuItem>
                </>
              )}
              {canCancel && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="cursor-pointer text-destructive focus:text-destructive" onClick={() => setToCancel(item)}>
                    <Ban className="mr-2 size-3.5" />
                    Batalkan
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  const hasFilter = Boolean(filters.q || filters.status !== 'all' || filters.category !== 'all');

  return (
    <div className="space-y-4">
      {/* Ringkasan status (klik untuk memfilter) */}
      <div className="grid grid-cols-3 gap-3">
        {(
          [
            ['pending', summary.pending, 'text-amber-600 dark:text-amber-400'],
            ['approved', summary.approved, 'text-emerald-600 dark:text-emerald-400'],
            ['rejected', summary.rejected, 'text-rose-600 dark:text-rose-400'],
          ] as const
        ).map(([key, value, tone]) => (
          <button
            key={key}
            type="button"
            onClick={() => setQuery({ status: filters.status === key ? null : key, page: null })}
            className={cn(
              'rounded-lg border border-border/80 bg-card p-3 text-center transition-colors hover:bg-muted/40',
              filters.status === key && 'border-primary ring-1 ring-primary'
            )}
          >
            <div className={cn('font-mono text-xl font-semibold', tone)}>{value}</div>
            <div className="text-[11px] text-muted-foreground">{LEAVE_STATUS_LABELS[key]}</div>
          </button>
        ))}
      </div>

      <section className="space-y-4 rounded-xl border border-border/80 bg-card p-4 sm:p-5">
        {/* Toolbar: di HP bertumpuk (cari, 2 filter berdampingan, tombol penuh) */}
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <SearchInput
            containerClassName="w-full sm:w-auto sm:min-w-52 sm:flex-1"
            value={search}
            onValueChange={setSearch}
            onClear={() => {
              setSearch('');
              if (filters.q) setQuery({ q: null, page: null });
            }}
            placeholder={canApprove ? 'Cari keterangan atau nama guru...' : 'Cari keterangan izin...'}
            aria-label="Cari perizinan"
          />
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <Select value={filters.status} onValueChange={(v) => setQuery({ status: v === 'all' ? null : v, page: null })}>
              <SelectTrigger className="h-9 w-full text-xs sm:w-40" aria-label="Filter status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Status</SelectItem>
                {LEAVE_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {LEAVE_STATUS_LABELS[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filters.category} onValueChange={(v) => setQuery({ kategori: v === 'all' ? null : v, page: null })}>
              <SelectTrigger className="h-9 w-full text-xs sm:w-40" aria-label="Filter kategori">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Kategori</SelectItem>
                {LEAVE_CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {LEAVE_CATEGORY_LABELS[c]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {hasFilter && (
            <Button
              variant="ghost"
              size="sm"
              className="h-9 self-start text-xs sm:self-auto"
              onClick={() => {
                setSearch('');
                setQuery({ q: null, status: null, kategori: null, page: null });
              }}
            >
              Reset
            </Button>
          )}
          <Button size="sm" className="h-9 w-full gap-1.5 text-xs sm:ml-auto sm:w-auto" onClick={openForm}>
            <Plus className="size-4" />
            Pengajuan Perizinan
          </Button>
        </div>

        <ZebraDataTable<LeaveItem>
          data={items}
          columns={columns}
          keyExtractor={(item) => item.id}
          emptyText={hasFilter ? 'Tidak ada perizinan yang cocok dengan pencarian atau filter.' : 'Belum ada pengajuan perizinan.'}
          mobileCards
        />

        <DataTablePagination
          page={page}
          pageSize={pageSize}
          total={total}
          onPageChange={(nextPage) => {
            const clamped = clampPage(nextPage, total, pageSize);
            setQuery({ page: clamped <= 1 ? null : clamped });
          }}
          onPageSizeChange={(nextSize) => {
            const valid = parsePageSize(nextSize);
            setQuery({ limit: valid === DEFAULT_PAGE_SIZE ? null : valid, page: null });
          }}
        />
      </section>

      {/* Dialog Pengajuan Izin */}
      <Dialog open={formOpen} onOpenChange={(open) => !(isPending || isUploading) && setFormOpen(open)}>
        <DialogContent className="max-h-[90dvh] w-[calc(100%-1.5rem)] gap-2 overflow-x-hidden overflow-y-auto p-4 pb-0 sm:max-w-2xl sm:p-6 sm:pb-0">
          <DialogHeader>
            <DialogTitle className="text-xl">Pengajuan Izin</DialogTitle>
            <DialogDescription className="sr-only">Isi formulir pengajuan izin, cuti, atau sakit.</DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} noValidate>
            <div className="border-t border-border/70">
              <FormRow label="Kategori" htmlFor="leave-category" error={errors.category}>
                <Select value={form.category} onValueChange={(v) => set('category', v)}>
                  <SelectTrigger id="leave-category" className={cn('h-9 w-full text-xs', errors.category && 'border-destructive')}>
                    <SelectValue placeholder="Pilih kategori" />
                  </SelectTrigger>
                  <SelectContent>
                    {LEAVE_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {LEAVE_CATEGORY_LABELS[c]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormRow>

              <FormRow label="Keterangan" htmlFor="leave-reason" error={errors.reason}>
                <Textarea
                  id="leave-reason"
                  rows={4}
                  maxLength={500}
                  value={form.reason}
                  onChange={(e) => set('reason', e.target.value)}
                  placeholder="Tuliskan alasan izin"
                  aria-invalid={Boolean(errors.reason) || undefined}
                  className="text-xs"
                />
                <p className="text-right text-[11px] text-muted-foreground">{form.reason.length}/500</p>
              </FormRow>

              <FormRow label="Tanggal Izin" error={errors.start_date || errors.end_date}>
                <div className="grid grid-cols-1 items-center gap-2 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
                  <DatePicker
                    value={form.start_date}
                    onChange={(v) => {
                      set('start_date', v);
                      if (form.end_date && v && form.end_date < v) set('end_date', v);
                    }}
                    placeholder="Tanggal mulai"
                    className={cn(errors.start_date && 'border-destructive')}
                  />
                  <span className="hidden text-muted-foreground md:block" aria-hidden>
                    –
                  </span>
                  <DatePicker
                    value={form.end_date}
                    onChange={(v) => set('end_date', v)}
                    min={form.start_date || undefined}
                    defaultMonth={form.start_date || undefined}
                    placeholder="Tanggal selesai"
                    className={cn(errors.end_date && 'border-destructive')}
                  />
                </div>
              </FormRow>

              <FormRow label="Zona Waktu" htmlFor="leave-tz">
                <Select value={form.time_zone} onValueChange={(v) => set('time_zone', v as LeaveTimeZone)}>
                  <SelectTrigger id="leave-tz" className="h-9 w-full text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LEAVE_TIME_ZONES.map((tz) => (
                      <SelectItem key={tz} value={tz}>
                        {LEAVE_TIME_ZONE_LABELS[tz]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormRow>

              <FormRow label="Guru Pengganti" htmlFor="leave-substitute" error={errors.substitute_teacher_id}>
                <SearchableSelect
                  id="leave-substitute"
                  options={teacherOptions}
                  value={form.substitute_teacher_id}
                  onChange={(v) => set('substitute_teacher_id', v)}
                  invalid={Boolean(errors.substitute_teacher_id)}
                  emptyText="Guru tidak ditemukan."
                />
              </FormRow>

              <FormRow label="Lampiran / Bukti" htmlFor="leave-file" error={errors.attachment}>
                <FileDropzone
                  id="leave-file"
                  file={file}
                  onChange={(f) => {
                    resetUpload();
                    setFile(f);
                    setErrors((e) => ({ ...e, attachment: '' }));
                  }}
                  accept={LEAVE_FILE_RULE.allowedExtensions}
                  maxSizeBytes={LEAVE_FILE_RULE.maxSizeBytes}
                  compressionPreset="document"
                  invalid={Boolean(errors.attachment)}
                  disabled={isPending || isUploading}
                  uploadProgress={uploadProgress}
                  onCancelUpload={cancelUpload}
                  onReject={(message) => setErrors((e) => ({ ...e, attachment: message }))}
                  emptyTitle="Pilih lampiran / bukti izin"
                />
              </FormRow>
            </div>

            {/* Sticky agar Batal/Simpan selalu terlihat saat form di-scroll di HP */}
            <DialogFooter className="sticky bottom-0 -mx-4 bg-background px-4 py-4 sm:-mx-6 sm:px-6">
              <Button type="button" variant="outline" disabled={isPending || isUploading} onClick={() => setFormOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={isPending || isUploading}>
                {isUploading ? 'Mengunggah…' : isPending ? 'Menyimpan...' : 'Simpan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Detail */}
      <Dialog open={!!detail} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent className="sm:max-w-lg">
          {detail && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-base">
                  {LEAVE_CATEGORY_LABELS[detail.category]} · {detail.teacherName}
                  <StatusBadge status={LEAVE_STATUS_LABELS[detail.status]} variant={STATUS_VARIANT[detail.status]} size="sm" />
                </DialogTitle>
                <DialogDescription className="text-xs">Diajukan {formatDateTime(detail.created_at)}</DialogDescription>
              </DialogHeader>
              <dl className="grid grid-cols-[130px_1fr] gap-x-3 gap-y-2 text-xs">
                <dt className="text-muted-foreground">Keterangan</dt>
                <dd className="whitespace-pre-wrap text-foreground">{detail.reason}</dd>
                <dt className="text-muted-foreground">Tanggal Izin</dt>
                <dd>{dateRange(detail)}</dd>
                <dt className="text-muted-foreground">Zona Waktu</dt>
                <dd>{LEAVE_TIME_ZONE_LABELS[detail.time_zone]}</dd>
                <dt className="text-muted-foreground">Guru Pengganti</dt>
                <dd>{detail.substituteName}</dd>
                {detail.reviewed_at && (
                  <>
                    <dt className="text-muted-foreground">Diproses</dt>
                    <dd>
                      {formatDateTime(detail.reviewed_at)}
                      {detail.reviewerName && ` oleh ${detail.reviewerName}`}
                    </dd>
                  </>
                )}
                {detail.review_note && (
                  <>
                    <dt className="text-muted-foreground">Catatan</dt>
                    <dd className="whitespace-pre-wrap">{detail.review_note}</dd>
                  </>
                )}
              </dl>
              <DialogFooter className="gap-2 sm:justify-between">
                <Button variant="outline" size="sm" className="gap-1.5 text-xs" disabled={isPending} onClick={() => openAttachment(detail)}>
                  <Paperclip className="size-3.5" />
                  Lihat Lampiran
                </Button>
                {canApprove && detail.status === 'pending' && (
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs text-destructive"
                      onClick={() => {
                        setReviewNote('');
                        setReview({ item: detail, decision: 'rejected' });
                      }}
                    >
                      Tolak
                    </Button>
                    <Button
                      size="sm"
                      className="text-xs"
                      onClick={() => {
                        setReviewNote('');
                        setReview({ item: detail, decision: 'approved' });
                      }}
                    >
                      Terima
                    </Button>
                  </div>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog Terima / Tolak */}
      <Dialog open={!!review} onOpenChange={(open) => !open && !isPending && setReview(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">{review?.decision === 'approved' ? 'Terima perizinan?' : 'Tolak perizinan?'}</DialogTitle>
            <DialogDescription className="text-xs">
              {review && `${LEAVE_CATEGORY_LABELS[review.item.category]} ${review.item.teacherName}, ${dateRange(review.item)}.`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="review-note" className="text-xs">
              Catatan {review?.decision === 'rejected' ? '(disarankan)' : '(opsional)'}
            </Label>
            <Textarea
              id="review-note"
              rows={3}
              maxLength={500}
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              placeholder={review?.decision === 'rejected' ? 'Alasan penolakan' : 'Catatan untuk guru'}
              className="text-xs"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" className="text-xs" disabled={isPending} onClick={() => setReview(null)}>
              Batal
            </Button>
            <Button
              size="sm"
              className="text-xs"
              variant={review?.decision === 'rejected' ? 'destructive' : 'default'}
              disabled={isPending}
              onClick={submitReview}
            >
              {isPending ? 'Memproses...' : review?.decision === 'approved' ? 'Terima' : 'Tolak'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!toCancel}
        onOpenChange={(open) => !open && setToCancel(null)}
        title="Batalkan pengajuan?"
        description={toCancel ? `Pengajuan ${LEAVE_CATEGORY_LABELS[toCancel.category].toLowerCase()} ${dateRange(toCancel)} akan dibatalkan.` : undefined}
        confirmLabel="Batalkan Pengajuan"
        pendingLabel="Membatalkan..."
        cancelLabel="Kembali"
        pending={isPending}
        onConfirm={confirmCancel}
      />
    </div>
  );
}
