'use client';

import * as React from 'react';
import { toast } from 'sonner';
import {
  AlertCircle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  FileText,
  Paperclip,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  createSopAction,
  deleteSopAction,
  getSopAttachmentSignedUrlAction,
  updateSopAction,
  type SopRow,
} from '@/actions/sop.actions';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { DataTablePagination } from '@/components/common/data-table-pagination';
import { NewsContent } from '@/components/common/news-content';
import { RowActionsMenu } from '@/components/common/row-actions-menu';
import { SearchInput } from '@/components/common/search-input';
import { StatCard } from '@/components/common/stat-card';
import { ZebraDataTable, type ZebraColumn } from '@/components/common/zebra-data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import { useTablePagination } from '@/hooks/use-table-pagination';
import { formatDate } from '@/lib/date';
import { cn } from '@/lib/utils';
import {
  SOP_CATEGORIES,
  SOP_CATEGORY_LABELS,
  SOP_STATUSES,
  SOP_STATUS_LABELS,
  type SopCategory,
  type SopStatus,
} from '@/validations/sop.schema';
import { SopPrintView, type SopSchoolIdentity } from './sop-print-view';

const STATUS_BADGE_CLASSES: Record<SopStatus, string> = {
  active:
    'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300',
  draft:
    'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300',
  archived:
    'border-border bg-muted/60 text-muted-foreground',
};

const MAX_PDF_BYTES = 10 * 1024 * 1024;

export function SopClient({
  initialSops,
  school,
  canManage,
  todayIso,
}: {
  initialSops: SopRow[];
  school: SopSchoolIdentity | null;
  canManage: boolean;
  todayIso: string;
}) {
  const [sops, setSops] = React.useState<SopRow[]>(initialSops);
  const [search, setSearch] = React.useState('');
  const [categoryFilter, setCategoryFilter] = React.useState<'all' | SopCategory>('all');
  const [statusFilter, setStatusFilter] = React.useState<'all' | SopStatus>('all');
  const [isPending, startTransition] = React.useTransition();
  const [isOpeningPdf, setIsOpeningPdf] = React.useState(false);

  // Reader, form, delete, and print target states
  const [viewing, setViewing] = React.useState<SopRow | null>(null);
  const [printTarget, setPrintTarget] = React.useState<SopRow | null>(null);
  const [isFormOpen, setIsFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<SopRow | null>(null);
  const [toDelete, setToDelete] = React.useState<SopRow | null>(null);

  // Form fields
  const [code, setCode] = React.useState('');
  const [title, setTitle] = React.useState('');
  const [category, setCategory] = React.useState<SopCategory>('kepemimpinan');
  const [status, setStatus] = React.useState<SopStatus>('active');
  const [version, setVersion] = React.useState('1.0');
  const [effectiveDate, setEffectiveDate] = React.useState(todayIso);
  const [reviewDate, setReviewDate] = React.useState('');
  const [responsibleParty, setResponsibleParty] = React.useState('');
  const [legalBasis, setLegalBasis] = React.useState('');
  const [summary, setSummary] = React.useState('');
  const [content, setContent] = React.useState('');
  const [pdfFile, setPdfFile] = React.useState<File | null>(null);
  const [removeAttachment, setRemoveAttachment] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>({});
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    const onAfterPrint = () => setPrintTarget(null);
    window.addEventListener('afterprint', onAfterPrint);
    return () => window.removeEventListener('afterprint', onAfterPrint);
  }, []);

  const isDueForReview = React.useCallback(
    (item: SopRow) =>
      item.status === 'active' &&
      Boolean(item.review_date) &&
      (item.review_date as string) <= todayIso,
    [todayIso]
  );

  const stats = React.useMemo(() => {
    const total = sops.length;
    const active = sops.filter((s) => s.status === 'active').length;
    const draft = sops.filter((s) => s.status === 'draft').length;
    const reviewDue = sops.filter(isDueForReview).length;
    return { total, active, draft, reviewDue };
  }, [sops, isDueForReview]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return sops.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.code.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        SOP_CATEGORY_LABELS[item.category].toLowerCase().includes(q) ||
        (item.summary?.toLowerCase().includes(q) ?? false) ||
        (item.responsible_party?.toLowerCase().includes(q) ?? false) ||
        (item.legal_basis?.toLowerCase().includes(q) ?? false) ||
        item.content.toLowerCase().includes(q)
      );
    });
  }, [sops, search, categoryFilter, statusFilter]);

  const pagination = useTablePagination(filtered);

  const hasActiveFilter =
    search.trim() !== '' || categoryFilter !== 'all' || statusFilter !== 'all';

  const filterSummary = React.useMemo(() => {
    const parts: string[] = [];
    if (search.trim()) parts.push(`Pencarian "${search.trim()}"`);
    if (categoryFilter !== 'all') {
      parts.push(`Bidang: ${SOP_CATEGORY_LABELS[categoryFilter]}`);
    }
    if (statusFilter !== 'all') {
      parts.push(`Status: ${SOP_STATUS_LABELS[statusFilter]}`);
    }
    return parts.length > 0 ? parts.join(' · ') : null;
  }, [search, categoryFilter, statusFilter]);

  const resetFilters = () => {
    setSearch('');
    setCategoryFilter('all');
    setStatusFilter('all');
  };

  const triggerPrint = (target: SopRow | null) => {
    setPrintTarget(target);
    window.setTimeout(() => window.print(), 80);
  };

  const openCreate = () => {
    setEditing(null);
    setCode('');
    setTitle('');
    setCategory('kepemimpinan');
    setStatus('active');
    setVersion('1.0');
    setEffectiveDate(todayIso);
    setReviewDate('');
    setResponsibleParty('');
    setLegalBasis('');
    setSummary('');
    setContent('');
    setPdfFile(null);
    setRemoveAttachment(false);
    setFieldErrors({});
    if (fileInputRef.current) fileInputRef.current.value = '';
    setIsFormOpen(true);
  };

  const openEdit = (item: SopRow) => {
    setViewing(null);
    setEditing(item);
    setCode(item.code);
    setTitle(item.title);
    setCategory(item.category);
    setStatus(item.status);
    setVersion(item.version);
    setEffectiveDate(item.effective_date);
    setReviewDate(item.review_date ?? '');
    setResponsibleParty(item.responsible_party ?? '');
    setLegalBasis(item.legal_basis ?? '');
    setSummary(item.summary ?? '');
    setContent(item.content);
    setPdfFile(null);
    setRemoveAttachment(false);
    setFieldErrors({});
    if (fileInputRef.current) fileInputRef.current.value = '';
    setIsFormOpen(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setPdfFile(null);
      return;
    }
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      toast.error('Lampiran SOP harus berupa berkas PDF.');
      e.target.value = '';
      setPdfFile(null);
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      toast.error('Ukuran lampiran PDF maksimal 10 MB.');
      e.target.value = '';
      setPdfFile(null);
      return;
    }
    setPdfFile(file);
    setRemoveAttachment(false);
  };

  const handleOpenAttachment = async (sop: SopRow) => {
    setIsOpeningPdf(true);
    try {
      const res = await getSopAttachmentSignedUrlAction(sop.id);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      window.open(res.data.url, '_blank', 'noopener,noreferrer');
    } finally {
      setIsOpeningPdf(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});

    const payload = {
      code,
      title,
      category,
      status,
      version,
      effective_date: effectiveDate,
      review_date: reviewDate || null,
      responsible_party: responsibleParty,
      legal_basis: legalBasis,
      summary,
      content,
    };

    startTransition(async () => {
      if (editing) {
        const res = await updateSopAction(editing.id, payload, pdfFile, removeAttachment);
        if (!res.success) {
          if (res.fieldErrors) setFieldErrors(res.fieldErrors);
          toast.error(res.error);
          return;
        }
        toast.success(res.message);
        setSops((prev) =>
          prev
            .map((item) => (item.id === editing.id ? res.data : item))
            .sort((a, b) => a.code.localeCompare(b.code))
        );
      } else {
        const res = await createSopAction(payload, pdfFile);
        if (!res.success) {
          if (res.fieldErrors) setFieldErrors(res.fieldErrors);
          toast.error(res.error);
          return;
        }
        toast.success(res.message);
        setSops((prev) =>
          [...prev, res.data].sort((a, b) => a.code.localeCompare(b.code))
        );
      }
      setIsFormOpen(false);
    });
  };

  const confirmDelete = () => {
    if (!toDelete) return;
    const item = toDelete;
    startTransition(async () => {
      const res = await deleteSopAction(item.id);
      if (res.success) {
        toast.success(res.message);
        setSops((prev) => prev.filter((s) => s.id !== item.id));
        if (viewing?.id === item.id) setViewing(null);
      } else {
        toast.error(res.error);
      }
      setToDelete(null);
    });
  };

  const columns: ZebraColumn<SopRow>[] = [
    {
      header: 'Kode',
      isMono: true,
      headerClassName: 'w-28',
      cell: (item) => (
        <Badge
          variant="outline"
          className="border-primary/30 text-primary font-mono text-[11px] whitespace-nowrap"
        >
          {item.code}
        </Badge>
      ),
    },
    {
      header: 'Judul & Ringkasan',
      cardSlot: 'title',
      cell: (item) => {
        const reviewDue = isDueForReview(item);
        return (
          <div className="min-w-0 space-y-0.5">
            <button
              type="button"
              onClick={() => setViewing(item)}
              className="text-left font-semibold text-xs text-foreground hover:text-primary hover:underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
            >
              {item.title}
            </button>
            {item.summary && (
              <p className="text-[11px] text-muted-foreground line-clamp-1">{item.summary}</p>
            )}
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {item.attachment_path && (
                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-muted-foreground">
                  <Paperclip className="size-3" />
                  Lampiran PDF
                </span>
              )}
              {reviewDue && (
                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-700 dark:text-amber-400">
                  <AlertCircle className="size-3" />
                  Perlu tinjau ulang
                </span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      header: 'Bidang',
      cell: (item) => (
        <Badge variant="outline" className="text-[11px] font-medium whitespace-nowrap">
          {SOP_CATEGORY_LABELS[item.category]}
        </Badge>
      ),
    },
    {
      header: 'Penanggung Jawab',
      cell: (item) => (
        <span className="text-xs text-foreground/90">{item.responsible_party || '-'}</span>
      ),
    },
    {
      header: 'Versi & Berlaku',
      isMono: true,
      cell: (item) => (
        <div className="whitespace-nowrap">
          <span className="text-xs font-medium text-foreground block">v{item.version}</span>
          <span className="text-[10px] text-muted-foreground">
            {formatDate(item.effective_date)}
          </span>
        </div>
      ),
    },
    {
      header: 'Status',
      cardSlot: 'title',
      cell: (item) => (
        <Badge
          variant="outline"
          className={cn('text-[11px] font-medium', STATUS_BADGE_CLASSES[item.status])}
        >
          {SOP_STATUS_LABELS[item.status]}
        </Badge>
      ),
    },
    {
      header: 'Aksi',
      align: 'right',
      cardSlot: 'footer',
      headerClassName: 'w-28',
      cell: (item) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2.5 text-[11px]"
            onClick={() => setViewing(item)}
          >
            <BookOpen className="size-3 mr-1" />
            Baca
          </Button>
          {canManage && (
            <RowActionsMenu
              label={`Aksi ${item.code}`}
              onEdit={() => openEdit(item)}
              onDelete={() => setToDelete(item)}
            />
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <div className="space-y-6 print:hidden">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">SOP Sekolah</h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Standar Operasional Prosedur pegangan Kepala Sekolah dan manajemen{' '}
              {school?.school_name ?? 'SDIT Fajar'}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 text-xs"
              disabled={filtered.length === 0}
              onClick={() => triggerPrint(null)}
            >
              <Printer className="size-3.5 mr-1.5" />
              Cetak Daftar SOP
            </Button>
            {canManage && (
              <Button type="button" size="sm" className="h-9 text-xs" onClick={openCreate}>
                <Plus className="size-3.5 mr-1.5" />
                Tambah SOP
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard
            title="Total SOP"
            value={stats.total}
            description="Dokumen tercatat"
            icon={<FileCheck2 className="size-4" />}
            isMono
          />
          <StatCard
            title="SOP Berlaku"
            value={stats.active}
            description="Pedoman aktif digunakan"
            icon={<CheckCircle2 className="size-4 text-emerald-600" />}
            isMono
          />
          <StatCard
            title="Draf"
            value={stats.draft}
            description={canManage ? 'Menunggu pengesahan' : 'Khusus pengelola SOP'}
            icon={<FileText className="size-4 text-amber-600" />}
            isMono
          />
          <StatCard
            title="Perlu Tinjau Ulang"
            value={stats.reviewDue}
            description="Melewati jadwal evaluasi"
            icon={<CalendarClock className="size-4 text-rose-600" />}
            isMono
          />
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <SearchInput
            containerClassName="flex-1 sm:max-w-sm"
            placeholder="Cari kode, judul, penanggung jawab, atau isi SOP..."
            aria-label="Cari SOP sekolah"
            value={search}
            onValueChange={setSearch}
          />
          <Select
            value={categoryFilter}
            onValueChange={(value) => setCategoryFilter(value as 'all' | SopCategory)}
          >
            <SelectTrigger aria-label="Filter bidang SOP" className="h-9 w-full sm:w-56 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Bidang</SelectItem>
              {SOP_CATEGORIES.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {SOP_CATEGORY_LABELS[cat]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {canManage && (
            <Select
              value={statusFilter}
              onValueChange={(value) => setStatusFilter(value as 'all' | SopStatus)}
            >
              <SelectTrigger aria-label="Filter status SOP" className="h-9 w-full sm:w-40 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Status</SelectItem>
                {SOP_STATUSES.map((st) => (
                  <SelectItem key={st} value={st}>
                    {SOP_STATUS_LABELS[st]}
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

        <div className="space-y-3">
          <ZebraDataTable
            data={pagination.paginatedItems}
            columns={columns}
            keyExtractor={(item) => item.id}
            emptyText={
              hasActiveFilter
                ? 'Tidak ada dokumen SOP yang cocok dengan filter.'
                : 'Belum ada dokumen SOP sekolah.'
            }
            mobileCards
          />
          <DataTablePagination {...pagination.paginationProps} />
        </div>

        {/* Dialog Baca SOP Lengkap */}
        <Dialog open={Boolean(viewing)} onOpenChange={(open) => !open && setViewing(null)}>
          <DialogContent className="sm:max-w-3xl max-h-[88vh] overflow-y-auto print:hidden">
            {viewing && (
              <>
                <DialogHeader className="space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline" className="border-primary/30 text-primary font-mono text-[11px]">
                      {viewing.code}
                    </Badge>
                    <Badge variant="outline" className="font-mono text-[11px]">
                      v{viewing.version}
                    </Badge>
                    <Badge
                      variant="outline"
                      className={cn('text-[11px] font-medium', STATUS_BADGE_CLASSES[viewing.status])}
                    >
                      {SOP_STATUS_LABELS[viewing.status]}
                    </Badge>
                    <Badge variant="outline" className="text-[11px]">
                      {SOP_CATEGORY_LABELS[viewing.category]}
                    </Badge>
                  </div>
                  <DialogTitle className="text-lg font-bold leading-snug">
                    {viewing.title}
                  </DialogTitle>
                  {viewing.summary && (
                    <DialogDescription className="text-xs leading-relaxed">
                      {viewing.summary}
                    </DialogDescription>
                  )}
                </DialogHeader>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-border/80 bg-muted/30 p-3 text-xs">
                  <div>
                    <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Penanggung Jawab
                    </dt>
                    <dd className="mt-0.5 font-medium text-foreground">
                      {viewing.responsible_party || '-'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Tanggal Berlaku / Tinjau Ulang
                    </dt>
                    <dd className="mt-0.5 font-mono text-foreground">
                      {formatDate(viewing.effective_date)}
                      {viewing.review_date ? ` · Tinjau: ${formatDate(viewing.review_date)}` : ''}
                    </dd>
                  </div>
                  {viewing.legal_basis && (
                    <div className="sm:col-span-2">
                      <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        Dasar Hukum / Acuan
                      </dt>
                      <dd className="mt-0.5 text-foreground/90">{viewing.legal_basis}</dd>
                    </div>
                  )}
                </dl>

                <div className="rounded-lg border border-border/70 bg-card p-4">
                  <NewsContent
                    content={viewing.content}
                    className="text-xs sm:text-sm space-y-3 [&_h2]:text-sm [&_h3]:text-xs"
                  />
                </div>

                <DialogFooter className="flex-col sm:flex-row sm:justify-between gap-2 pt-2">
                  <div className="flex flex-wrap gap-2">
                    {viewing.attachment_path && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="text-xs h-8"
                        disabled={isOpeningPdf}
                        onClick={() => handleOpenAttachment(viewing)}
                      >
                        <ExternalLink className="size-3.5 mr-1.5" />
                        {isOpeningPdf ? 'Membuka...' : 'Buka Lampiran PDF'}
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="text-xs h-8"
                      onClick={() => triggerPrint(viewing)}
                    >
                      <Printer className="size-3.5 mr-1.5" />
                      Cetak PDF SOP Ini
                    </Button>
                  </div>
                  <div className="flex flex-wrap justify-end gap-2">
                    {canManage && (
                      <Button
                        type="button"
                        size="sm"
                        className="text-xs h-8"
                        onClick={() => openEdit(viewing)}
                      >
                        <Pencil className="size-3.5 mr-1.5" />
                        Ubah SOP
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-xs h-8"
                      onClick={() => setViewing(null)}
                    >
                      Tutup
                    </Button>
                  </div>
                </DialogFooter>
              </>
            )}
          </DialogContent>
        </Dialog>

        {/* Dialog Tambah / Edit SOP */}
        {canManage && (
          <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
            <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto print:hidden">
              <DialogHeader>
                <DialogTitle className="text-base font-semibold">
                  {editing ? 'Edit SOP Sekolah' : 'Tambah SOP Sekolah'}
                </DialogTitle>
                <DialogDescription className="text-xs">
                  Isi prosedur secara terstruktur. Daftar bernomor (1. 2. 3.) dan teks tebal (**tebal**) didukung otomatis.
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleSubmit} className="space-y-3.5 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="sop-code" className="text-xs">
                      Kode SOP <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="sop-code"
                      required
                      maxLength={30}
                      placeholder="Contoh: SOP-KS-009"
                      value={code}
                      onChange={(e) => setCode(e.target.value.toUpperCase())}
                      className="h-9 text-xs font-mono uppercase placeholder:font-sans placeholder:normal-case"
                      aria-invalid={Boolean(fieldErrors.code?.length)}
                    />
                    {fieldErrors.code?.[0] && (
                      <p className="text-[11px] text-destructive">{fieldErrors.code[0]}</p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="sop-version" className="text-xs">
                      Versi <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="sop-version"
                      required
                      maxLength={20}
                      placeholder="1.0"
                      value={version}
                      onChange={(e) => setVersion(e.target.value)}
                      className="h-9 text-xs font-mono"
                      aria-invalid={Boolean(fieldErrors.version?.length)}
                    />
                    {fieldErrors.version?.[0] && (
                      <p className="text-[11px] text-destructive">{fieldErrors.version[0]}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="sop-title" className="text-xs">
                    Judul SOP <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="sop-title"
                    required
                    minLength={3}
                    maxLength={180}
                    placeholder="Contoh: Pengelolaan Kegiatan Outing Class"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="h-9 text-xs"
                    aria-invalid={Boolean(fieldErrors.title?.length)}
                  />
                  {fieldErrors.title?.[0] && (
                    <p className="text-[11px] text-destructive">{fieldErrors.title[0]}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="sop-category" className="text-xs">
                      Bidang <span className="text-destructive">*</span>
                    </Label>
                    <Select
                      value={category}
                      onValueChange={(value) => setCategory(value as SopCategory)}
                    >
                      <SelectTrigger id="sop-category" className="h-9 w-full text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {SOP_CATEGORIES.map((cat) => (
                          <SelectItem key={cat} value={cat}>
                            {SOP_CATEGORY_LABELS[cat]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="sop-status" className="text-xs">
                      Status <span className="text-destructive">*</span>
                    </Label>
                    <Select
                      value={status}
                      onValueChange={(value) => setStatus(value as SopStatus)}
                    >
                      <SelectTrigger id="sop-status" className="h-9 w-full text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {SOP_STATUSES.map((st) => (
                          <SelectItem key={st} value={st}>
                            {SOP_STATUS_LABELS[st]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="sop-effective" className="text-xs">
                      Tanggal Berlaku <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="sop-effective"
                      type="date"
                      required
                      value={effectiveDate}
                      onChange={(e) => setEffectiveDate(e.target.value)}
                      className="h-9 text-xs font-mono"
                      aria-invalid={Boolean(fieldErrors.effective_date?.length)}
                    />
                    {fieldErrors.effective_date?.[0] && (
                      <p className="text-[11px] text-destructive">
                        {fieldErrors.effective_date[0]}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="sop-review" className="text-xs">
                      Tanggal Tinjau Ulang (opsional)
                    </Label>
                    <Input
                      id="sop-review"
                      type="date"
                      value={reviewDate}
                      onChange={(e) => setReviewDate(e.target.value)}
                      className="h-9 text-xs font-mono"
                      aria-invalid={Boolean(fieldErrors.review_date?.length)}
                    />
                    {fieldErrors.review_date?.[0] && (
                      <p className="text-[11px] text-destructive">{fieldErrors.review_date[0]}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="sop-responsible" className="text-xs">
                    Penanggung Jawab / Pelaksana
                  </Label>
                  <Input
                    id="sop-responsible"
                    maxLength={150}
                    placeholder="Contoh: Kepala Sekolah & Wakil Kepala Sekolah"
                    value={responsibleParty}
                    onChange={(e) => setResponsibleParty(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="sop-legal" className="text-xs">
                    Dasar Hukum / Acuan (opsional)
                  </Label>
                  <Input
                    id="sop-legal"
                    maxLength={500}
                    placeholder="Contoh: Kebijakan Kurikulum & Tata Tertib SDIT Fajar"
                    value={legalBasis}
                    onChange={(e) => setLegalBasis(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="sop-summary" className="text-xs">
                    Tujuan &amp; Ruang Lingkup (opsional)
                  </Label>
                  <Textarea
                    id="sop-summary"
                    rows={2}
                    maxLength={500}
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    className="text-xs resize-y"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="sop-content" className="text-xs">
                    Prosedur / Langkah Pelaksanaan <span className="text-destructive">*</span>
                  </Label>
                  <Textarea
                    id="sop-content"
                    required
                    minLength={10}
                    maxLength={20000}
                    rows={7}
                    placeholder={'## Prosedur Pelaksanaan\n\n1. **Langkah pertama**: ...\n2. **Langkah kedua**: ...'}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    className="text-xs font-mono leading-relaxed resize-y"
                    aria-invalid={Boolean(fieldErrors.content?.length)}
                  />
                  {fieldErrors.content?.[0] && (
                    <p className="text-[11px] text-destructive">{fieldErrors.content[0]}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="sop-pdf" className="text-xs">
                    Lampiran PDF Resmi (opsional, maks. 10 MB)
                  </Label>
                  <Input
                    ref={fileInputRef}
                    id="sop-pdf"
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={handleFileChange}
                    className="h-9 text-xs file:text-xs"
                  />
                  {editing?.attachment_path && !pdfFile && (
                    <div className="flex items-center justify-between gap-2 rounded-md border border-border/80 bg-muted/30 px-2.5 py-1.5 text-[11px]">
                      <span className="truncate text-muted-foreground">
                        {removeAttachment
                          ? 'Lampiran PDF saat ini akan dihapus saat disimpan.'
                          : 'SOP ini sudah memiliki lampiran PDF.'}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-[11px]"
                        onClick={() => setRemoveAttachment((prev) => !prev)}
                      >
                        {removeAttachment ? (
                          'Batalkan hapus'
                        ) : (
                          <>
                            <Trash2 className="size-3 mr-1 text-destructive" />
                            Hapus PDF
                          </>
                        )}
                      </Button>
                    </div>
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
                    {isPending ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan SOP'}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        )}

        <ConfirmDialog
          open={Boolean(toDelete)}
          onOpenChange={(open) => !open && setToDelete(null)}
          title="Hapus SOP sekolah?"
          description={`SOP "${toDelete?.code ?? ''} — ${toDelete?.title ?? ''}" beserta lampiran PDF-nya akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`}
          pending={isPending}
          onConfirm={confirmDelete}
        />
      </div>

      <SopPrintView
        sop={printTarget}
        items={filtered}
        school={school}
        filterSummary={filterSummary}
      />
    </>
  );
}
