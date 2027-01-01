'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  ClipboardCheck,
  ExternalLink,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  addExtracurricularMembersAction,
  createExtracurricularAction,
  deleteExtracurricularAction,
  removeExtracurricularMemberAction,
  updateExtracurricularAction,
  type ExtracurricularRow,
} from '@/actions/extracurricular.actions';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { DataTablePagination } from '@/components/common/data-table-pagination';
import { FileDropzone } from '@/components/common/file-dropzone';
import { RowActionsMenu } from '@/components/common/row-actions-menu';
import { SearchInput } from '@/components/common/search-input';
import { StatCard } from '@/components/common/stat-card';
import { ZebraDataTable, type ZebraColumn } from '@/components/common/zebra-data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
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
import { Textarea } from '@/components/ui/textarea';
import { useTablePagination } from '@/hooks/use-table-pagination';
import { useUploadProgress } from '@/hooks/use-upload-progress';
import { STORAGE_BUCKET_RULES } from '@/types/storage.types';
import { cn } from '@/lib/utils';
import {
  EXTRACURRICULAR_CATEGORIES,
  EXTRACURRICULAR_ICON_KEYS,
  EXTRACURRICULAR_ICON_LABELS,
  type ExtracurricularCategory,
  type ExtracurricularIconKey,
} from '@/validations/extracurricular.schema';
import {
  FACILITY_CATEGORY_LABELS,
  type FacilityCategory,
} from '@/validations/facility.schema';

export interface ExTeacherOption {
  id: string;
  name: string;
  nuptk: string | null;
}

export interface ExFacilityOption {
  id: string;
  name: string;
  category: FacilityCategory;
  location: string | null;
}

export interface ExStudentOption {
  id: string;
  nis: string;
  name: string;
  classroomName: string | null;
}

export interface ExMemberItem {
  id: string;
  extracurricular_id: string;
  student_id: string;
  studentName: string;
  nis: string;
  classroomName: string | null;
  joined_at: string;
}

const NONE_TEACHER = '__none_teacher__';
const MANUAL_LOCATION = '__manual_location__';

export function EkstrakurikulerClient({
  initialItems,
  initialMembers,
  teachers,
  facilities,
  students,
  activeYear,
}: {
  initialItems: ExtracurricularRow[];
  initialMembers: ExMemberItem[];
  teachers: ExTeacherOption[];
  facilities: ExFacilityOption[];
  students: ExStudentOption[];
  activeYear: { id: string; name: string } | null;
}) {
  const [items, setItems] = React.useState<ExtracurricularRow[]>(initialItems);
  const [members, setMembers] = React.useState<ExMemberItem[]>(initialMembers);
  const [search, setSearch] = React.useState('');
  const [categoryFilter, setCategoryFilter] = React.useState<'all' | ExtracurricularCategory>('all');
  const [visibilityFilter, setVisibilityFilter] = React.useState<
    'all' | 'public' | 'hidden' | 'inactive'
  >('all');
  const [isPending, startTransition] = React.useTransition();

  // Dialog states
  const [isFormOpen, setIsFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<ExtracurricularRow | null>(null);
  const [toDelete, setToDelete] = React.useState<ExtracurricularRow | null>(null);
  const [memberTarget, setMemberTarget] = React.useState<ExtracurricularRow | null>(null);
  const [studentSearch, setStudentSearch] = React.useState('');
  const [selectedStudentIds, setSelectedStudentIds] = React.useState<Set<string>>(new Set());

  // Form states
  const [name, setName] = React.useState('');
  const [category, setCategory] = React.useState<ExtracurricularCategory>('Wajib');
  const [iconKey, setIconKey] = React.useState<ExtracurricularIconKey>('sparkles');
  const [scheduleText, setScheduleText] = React.useState('');
  const [targetGrades, setTargetGrades] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [coachTeacherId, setCoachTeacherId] = React.useState(NONE_TEACHER);
  const [coachName, setCoachName] = React.useState('');
  const [facilityMode, setFacilityMode] = React.useState(MANUAL_LOCATION);
  const [manualLocation, setManualLocation] = React.useState('');
  const [quotaStr, setQuotaStr] = React.useState('');
  const [sortOrderStr, setSortOrderStr] = React.useState('0');
  const [isActive, setIsActive] = React.useState(true);
  const [showOnPublic, setShowOnPublic] = React.useState(true);
  const [coverAlt, setCoverAlt] = React.useState('');
  const [coverPosition, setCoverPosition] = React.useState('');
  const [coverFile, setCoverFile] = React.useState<File | null>(null);
  const [removeCover, setRemoveCover] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>({});
  const router = useRouter();
  const {
    progress: coverProgress,
    isUploading: isCoverUploading,
    upload: uploadExtracurricular,
    cancel: cancelCoverUpload,
    reset: resetCoverUpload,
  } = useUploadProgress();

  const memberCountByExId = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const m of members) {
      map.set(m.extracurricular_id, (map.get(m.extracurricular_id) ?? 0) + 1);
    }
    return map;
  }, [members]);

  const teacherNameById = React.useMemo(
    () => new Map(teachers.map((t) => [t.id, t.name])),
    [teachers]
  );

  const stats = React.useMemo(() => {
    const total = items.length;
    const publicCount = items.filter((i) => i.is_active && i.show_on_public).length;
    const wajibCount = items.filter((i) => i.is_active && i.category === 'Wajib').length;
    return { total, publicCount, wajibCount, totalMembers: members.length };
  }, [items, members.length]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (visibilityFilter === 'public' && !(item.is_active && item.show_on_public)) return false;
      if (visibilityFilter === 'hidden' && !(item.is_active && !item.show_on_public)) return false;
      if (visibilityFilter === 'inactive' && item.is_active) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.schedule_text.toLowerCase().includes(q) ||
        (item.coach_name?.toLowerCase().includes(q) ?? false) ||
        (item.location?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [items, search, categoryFilter, visibilityFilter]);

  const pagination = useTablePagination(filtered);
  const hasActiveFilter =
    search.trim() !== '' || categoryFilter !== 'all' || visibilityFilter !== 'all';

  const resetFilters = () => {
    setSearch('');
    setCategoryFilter('all');
    setVisibilityFilter('all');
  };

  const sortItems = (list: ExtracurricularRow[]) =>
    [...list].sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name, 'id'));

  const openCreate = () => {
    setEditing(null);
    setName('');
    setCategory('Olahraga Prestasi');
    setIconKey('sparkles');
    setScheduleText('');
    setTargetGrades('');
    setDescription('');
    setCoachTeacherId(NONE_TEACHER);
    setCoachName('');
    setFacilityMode(MANUAL_LOCATION);
    setManualLocation('');
    setQuotaStr('');
    setSortOrderStr(String(items.length + 1));
    setIsActive(true);
    setShowOnPublic(true);
    setCoverAlt('');
    setCoverPosition('');
    setCoverFile(null);
    setRemoveCover(false);
    resetCoverUpload();
    setFieldErrors({});
    setIsFormOpen(true);
  };

  const openEdit = (item: ExtracurricularRow) => {
    setEditing(item);
    setName(item.name);
    setCategory(item.category);
    setIconKey(item.icon_key);
    setScheduleText(item.schedule_text);
    setTargetGrades(item.target_grades);
    setDescription(item.description);
    setCoachTeacherId(item.coach_teacher_id ?? NONE_TEACHER);
    setCoachName(item.coach_name ?? '');
    const hasFacility =
      Boolean(item.facility_id) && facilities.some((f) => f.id === item.facility_id);
    setFacilityMode(hasFacility ? (item.facility_id as string) : MANUAL_LOCATION);
    setManualLocation(hasFacility ? '' : (item.location ?? ''));
    setQuotaStr(item.quota !== null ? String(item.quota) : '');
    setSortOrderStr(String(item.sort_order));
    setIsActive(item.is_active);
    setShowOnPublic(item.show_on_public);
    setCoverAlt(item.cover_alt ?? '');
    setCoverPosition(item.cover_position ?? '');
    setCoverFile(null);
    setRemoveCover(false);
    resetCoverUpload();
    setFieldErrors({});
    setIsFormOpen(true);
  };

  const handleCoverPick = (file: File | null) => {
    resetCoverUpload();
    setCoverFile(file);
    if (file) setRemoveCover(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCoverUploading) return;
    setFieldErrors({});

    const quota = quotaStr.trim() === '' ? null : Number(quotaStr);
    const sortOrder = sortOrderStr.trim() === '' ? 0 : Number(sortOrderStr);
    const isLinkedFacility = facilityMode !== MANUAL_LOCATION;

    const payload = {
      name,
      category,
      icon_key: iconKey,
      schedule_text: scheduleText,
      target_grades: targetGrades,
      description,
      coach_teacher_id: coachTeacherId === NONE_TEACHER ? null : coachTeacherId,
      coach_name: coachName,
      facility_id: isLinkedFacility ? facilityMode : null,
      location: isLinkedFacility ? null : manualLocation,
      quota: quota !== null && Number.isFinite(quota) ? quota : null,
      sort_order: Number.isFinite(sortOrder) ? sortOrder : 0,
      is_active: isActive,
      show_on_public: showOnPublic,
      cover_alt: coverAlt,
      cover_position: coverPosition,
    };

    const applySaved = (saved: ExtracurricularRow, message?: string) => {
      toast.success(message);
      setItems((prev) =>
        editing
          ? sortItems(prev.map((i) => (i.id === editing.id ? saved : i)))
          : sortItems([...prev, saved])
      );
      setIsFormOpen(false);
      router.refresh();
    };

    if (coverFile) {
      const formData = new FormData();
      formData.append(
        'payload',
        JSON.stringify({ id: editing?.id, values: payload, removeCover })
      );
      formData.append('file', coverFile);
      const res = await uploadExtracurricular<ExtracurricularRow>(
        '/api/uploads/extracurricular',
        formData,
        {
          fileName: coverFile.name,
          uploadingLabel: 'Mengunggah foto sampul…',
          processingLabel: 'Menyimpan ekstrakurikuler…',
        }
      );
      if (res.cancelled) {
        toast.info('Unggahan foto sampul dibatalkan.');
        return;
      }
      if (!res.success) {
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        toast.error(res.error);
        return;
      }
      applySaved(res.data, res.message);
      return;
    }

    startTransition(async () => {
      const res = editing
        ? await updateExtracurricularAction(editing.id, payload, null, removeCover)
        : await createExtracurricularAction(payload, null);
      if (!res.success) {
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        toast.error(res.error);
        return;
      }
      applySaved(res.data, res.message);
    });
  };

  const confirmDelete = () => {
    if (!toDelete) return;
    const target = toDelete;
    startTransition(async () => {
      const res = await deleteExtracurricularAction(target.id);
      if (res.success) {
        toast.success(res.message);
        setItems((prev) => prev.filter((i) => i.id !== target.id));
        setMembers((prev) => prev.filter((m) => m.extracurricular_id !== target.id));
      } else {
        toast.error(res.error);
      }
      setToDelete(null);
    });
  };

  // Member Manager helpers
  const openMembers = (item: ExtracurricularRow) => {
    setMemberTarget(item);
    setStudentSearch('');
    setSelectedStudentIds(new Set());
  };

  const currentMembers = React.useMemo(
    () =>
      memberTarget
        ? members.filter((m) => m.extracurricular_id === memberTarget.id)
        : [],
    [members, memberTarget]
  );

  const currentMemberStudentIds = React.useMemo(
    () => new Set(currentMembers.map((m) => m.student_id)),
    [currentMembers]
  );

  const availableStudents = React.useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return students
      .filter((s) => !currentMemberStudentIds.has(s.id))
      .filter(
        (s) =>
          !q ||
          s.name.toLowerCase().includes(q) ||
          s.nis.toLowerCase().includes(q) ||
          (s.classroomName?.toLowerCase().includes(q) ?? false)
      );
  }, [students, currentMemberStudentIds, studentSearch]);

  const toggleStudentSelection = (studentId: string) => {
    setSelectedStudentIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  };

  const handleAddMembers = () => {
    if (!memberTarget || !activeYear || selectedStudentIds.size === 0) return;
    const ids = Array.from(selectedStudentIds);
    startTransition(async () => {
      const res = await addExtracurricularMembersAction({
        extracurricular_id: memberTarget.id,
        academic_year_id: activeYear.id,
        student_ids: ids,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      // Reload page data cleanly via location or optimistic refresh — use window refresh via router
      window.location.reload();
    });
  };

  const handleRemoveMember = (member: ExMemberItem) => {
    startTransition(async () => {
      const res = await removeExtracurricularMemberAction(member.id);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      setMembers((prev) => prev.filter((m) => m.id !== member.id));
    });
  };

  const columns: ZebraColumn<ExtracurricularRow>[] = [
    {
      header: 'Kegiatan',
      cardSlot: 'title',
      cell: (item) => (
        <div className="flex items-center gap-3 min-w-0">
          {item.cover_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.cover_url}
              alt={item.cover_alt || item.name}
              className="size-11 shrink-0 rounded-lg object-cover border border-border/60"
            />
          ) : (
            <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Users className="size-4" />
            </div>
          )}
          <div className="min-w-0">
            <span className="font-semibold text-xs text-foreground block truncate">
              {item.name}
            </span>
            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
              <Badge variant="outline" className="text-[10px]">
                {item.category}
              </Badge>
              <span className="text-[10px] font-mono text-muted-foreground">
                #{item.sort_order}
              </span>
            </div>
          </div>
        </div>
      ),
    },
    {
      header: 'Jadwal & Sasaran',
      cell: (item) => (
        <div className="text-xs">
          <span className="font-mono text-foreground block">{item.schedule_text}</span>
          <span className="text-[11px] text-muted-foreground">{item.target_grades}</span>
        </div>
      ),
    },
    {
      header: 'Pembina & Lokasi',
      cell: (item) => {
        const coach =
          (item.coach_teacher_id ? teacherNameById.get(item.coach_teacher_id) : null) ||
          item.coach_name;
        return (
          <div className="text-xs">
            <span className="text-foreground block">{coach || '-'}</span>
            {item.location && (
              <span className="text-[11px] text-muted-foreground">{item.location}</span>
            )}
          </div>
        );
      },
    },
    {
      header: 'Peserta',
      align: 'center',
      cell: (item) => {
        const count = memberCountByExId.get(item.id) ?? 0;
        return (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2.5 text-[11px] font-mono"
            onClick={() => openMembers(item)}
          >
            <UserPlus className="size-3 mr-1" />
            {count}
            {item.quota ? `/${item.quota}` : ''}
          </Button>
        );
      },
    },
    {
      header: 'Status',
      cardSlot: 'title',
      cell: (item) => (
        <div className="flex flex-col gap-1 items-start">
          <Badge
            variant="outline"
            className={cn(
              'text-[10px] font-medium',
              item.is_active
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
                : 'border-border bg-muted/60 text-muted-foreground'
            )}
          >
            {item.is_active ? 'Aktif' : 'Nonaktif'}
          </Badge>
          {item.is_active && (
            <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
              {item.show_on_public ? (
                <>
                  <Eye className="size-3 text-primary" /> Publik
                </>
              ) : (
                <>
                  <EyeOff className="size-3" /> Internal
                </>
              )}
            </span>
          )}
        </div>
      ),
    },
    {
      header: 'Aksi',
      align: 'right',
      cardSlot: 'action',
      headerClassName: 'w-14',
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
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            Ekstrakurikuler
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Kelola daftar ekstrakurikuler yang tampil pada halaman publik{' '}
            <code className="font-mono text-[11px]">/ekstrakurikuler</code> serta peserta murid.
          </p>
        </div>
        <ButtonGroup className="flex-wrap" aria-label="Aksi halaman ekstrakurikuler">
          <ButtonGroup>
            <Button asChild variant="outline" size="lg" className="text-xs">
              <Link href="/ekstrakurikuler" target="_blank" rel="noopener noreferrer">
                <ExternalLink className="size-3.5" />
                Lihat Halaman Publik
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="text-xs">
              <Link href="/dashboard/ekstrakurikuler/kehadiran">
                <ClipboardCheck className="size-3.5" />
                Kehadiran
              </Link>
            </Button>
          </ButtonGroup>
          <ButtonGroup>
            <Button type="button" size="lg" className="text-xs" onClick={openCreate}>
              <Plus className="size-3.5" />
              Tambah Ekstrakurikuler
            </Button>
          </ButtonGroup>
        </ButtonGroup>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Total Ekskul"
          value={stats.total}
          description="Seluruh kegiatan tercatat"
          icon={<Users className="size-4" />}
          isMono
        />
        <StatCard
          title="Tampil di Publik"
          value={stats.publicCount}
          description="Halaman /ekstrakurikuler"
          icon={<Eye className="size-4 text-primary" />}
          isMono
        />
        <StatCard
          title="Ekskul Wajib"
          value={stats.wajibCount}
          description="Kegiatan wajib murid"
          icon={<ClipboardCheck className="size-4 text-emerald-600" />}
          isMono
        />
        <StatCard
          title="Peserta Terdaftar"
          value={stats.totalMembers}
          description={activeYear ? `TA ${activeYear.name}` : 'Belum ada TA aktif'}
          icon={<UserPlus className="size-4" />}
          isMono
        />
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <SearchInput
          containerClassName="flex-1 sm:max-w-sm"
          placeholder="Cari nama, kategori, jadwal, pembina..."
          aria-label="Cari ekstrakurikuler"
          value={search}
          onValueChange={setSearch}
        />
        <Select
          value={categoryFilter}
          onValueChange={(v) => setCategoryFilter(v as 'all' | ExtracurricularCategory)}
        >
          <SelectTrigger aria-label="Filter kategori" className="h-9 w-full sm:w-48 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Kategori</SelectItem>
            {EXTRACURRICULAR_CATEGORIES.map((cat) => (
              <SelectItem key={cat} value={cat}>
                {cat}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={visibilityFilter}
          onValueChange={(v) =>
            setVisibilityFilter(v as 'all' | 'public' | 'hidden' | 'inactive')
          }
        >
          <SelectTrigger aria-label="Filter status tampil" className="h-9 w-full sm:w-44 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Status</SelectItem>
            <SelectItem value="public">Tampil di Publik</SelectItem>
            <SelectItem value="hidden">Aktif (Internal)</SelectItem>
            <SelectItem value="inactive">Nonaktif</SelectItem>
          </SelectContent>
        </Select>
        {hasActiveFilter && (
          <Button type="button" variant="ghost" size="sm" className="h-9 text-xs" onClick={resetFilters}>
            <RotateCcw className="size-3.5 mr-1.5" />
            Reset
          </Button>
        )}
      </div>

      <div className="space-y-3">
        <ZebraDataTable
          data={pagination.paginatedItems}
          columns={columns}
          keyExtractor={(item) => item.id}
          emptyText="Belum ada data ekstrakurikuler."
          mobileCards
        />
        <DataTablePagination {...pagination.paginationProps} />
      </div>

      {/* Modal Tambah / Edit Ekstrakurikuler */}
      <Dialog open={isFormOpen} onOpenChange={(next) => !(isPending || isCoverUploading) && setIsFormOpen(next)}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">
              {editing ? 'Edit Ekstrakurikuler' : 'Tambah Ekstrakurikuler'}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Perubahan langsung disinkronkan ke halaman publik /ekstrakurikuler bila opsi tampil publik aktif.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-3.5 pt-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ex-name" className="text-xs">
                  Nama Ekstrakurikuler <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="ex-name"
                  required
                  minLength={2}
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-9 text-xs"
                />
                {fieldErrors.name?.[0] && (
                  <p className="text-[11px] text-destructive">{fieldErrors.name[0]}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ex-category" className="text-xs">
                  Kategori <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={category}
                  onValueChange={(v) => setCategory(v as ExtracurricularCategory)}
                >
                  <SelectTrigger id="ex-category" className="h-9 w-full text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EXTRACURRICULAR_CATEGORIES.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ex-icon" className="text-xs">
                  Ikon Kartu
                </Label>
                <Select
                  value={iconKey}
                  onValueChange={(v) => setIconKey(v as ExtracurricularIconKey)}
                >
                  <SelectTrigger id="ex-icon" className="h-9 w-full text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EXTRACURRICULAR_ICON_KEYS.map((key) => (
                      <SelectItem key={key} value={key}>
                        {EXTRACURRICULAR_ICON_LABELS[key]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ex-quota" className="text-xs">
                  Kuota Peserta (opsional)
                </Label>
                <Input
                  id="ex-quota"
                  type="number"
                  min="1"
                  max="500"
                  placeholder="Contoh: 30"
                  value={quotaStr}
                  onChange={(e) => setQuotaStr(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ex-order" className="text-xs">
                  Urutan Tampil
                </Label>
                <Input
                  id="ex-order"
                  type="number"
                  min="0"
                  max="9999"
                  value={sortOrderStr}
                  onChange={(e) => setSortOrderStr(e.target.value)}
                  className="h-9 text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ex-schedule" className="text-xs">
                  Jadwal Kegiatan <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="ex-schedule"
                  required
                  placeholder="Contoh: Jumat, 13.30 – 15.00 WIB"
                  value={scheduleText}
                  onChange={(e) => setScheduleText(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ex-target" className="text-xs">
                  Sasaran Kelas <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="ex-target"
                  required
                  placeholder="Contoh: Kelas 3 – 6"
                  value={targetGrades}
                  onChange={(e) => setTargetGrades(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ex-desc" className="text-xs">
                Deskripsi <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="ex-desc"
                required
                minLength={10}
                maxLength={1000}
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="text-xs resize-y"
              />
              {fieldErrors.description?.[0] && (
                <p className="text-[11px] text-destructive">{fieldErrors.description[0]}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ex-coach-teacher" className="text-xs">
                  Guru Pembina (opsional)
                </Label>
                <Select value={coachTeacherId} onValueChange={setCoachTeacherId}>
                  <SelectTrigger id="ex-coach-teacher" className="h-9 w-full text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE_TEACHER}>Tidak ditautkan / Pembina luar</SelectItem>
                    {teachers.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[10px] text-muted-foreground">
                  Guru yang dipilih otomatis dapat mengisi kehadiran ekskul ini.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ex-coach-name" className="text-xs">
                  Nama Pelatih / Pembina Eksternal (opsional)
                </Label>
                <Input
                  id="ex-coach-name"
                  maxLength={120}
                  placeholder="Contoh: Coach Ahmad"
                  value={coachName}
                  onChange={(e) => setCoachName(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ex-facility" className="text-xs">
                Lokasi Kegiatan (opsional)
              </Label>
              {facilities.length > 0 && (
                <Select value={facilityMode} onValueChange={setFacilityMode}>
                  <SelectTrigger id="ex-facility" className="h-9 w-full text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={MANUAL_LOCATION}>Lainnya (ketik manual)</SelectItem>
                    {facilities.map((f) => (
                      <SelectItem key={f.id} value={f.id}>
                        {f.name} — {FACILITY_CATEGORY_LABELS[f.category]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {facilityMode === MANUAL_LOCATION && (
                <Input
                  maxLength={150}
                  placeholder="Contoh: Lapangan Utama"
                  value={manualLocation}
                  onChange={(e) => setManualLocation(e.target.value)}
                  className="h-9 text-xs"
                />
              )}
            </div>

            <div className="space-y-2 rounded-lg border border-border/80 bg-muted/20 p-3">
              <Label htmlFor="ex-cover" className="text-xs">
                Foto Sampul Kartu Publik (opsional, otomatis dikompres WebP)
              </Label>
              <FileDropzone
                id="ex-cover"
                file={coverFile}
                onChange={handleCoverPick}
                accept={STORAGE_BUCKET_RULES.images.allowedExtensions}
                maxSizeBytes={STORAGE_BUCKET_RULES.images.maxSizeBytes}
                previewVariant="cover"
                compressionPreset="cover"
                existingPreviewUrl={editing?.cover_url ?? null}
                existingFileLabel={editing?.cover_url ? 'Foto sampul tersimpan' : null}
                markedForRemoval={removeCover}
                onRemoveExisting={() => setRemoveCover(true)}
                onUndoRemoveExisting={() => setRemoveCover(false)}
                disabled={isPending || isCoverUploading}
                uploadProgress={coverProgress}
                onCancelUpload={cancelCoverUpload}
                onReject={(msg) => toast.error(msg)}
                emptyTitle="Pilih foto sampul"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Input
                  maxLength={200}
                  placeholder="Deskripsi foto (alt text)"
                  value={coverAlt}
                  onChange={(e) => setCoverAlt(e.target.value)}
                  className="h-8 text-xs"
                />
                <Input
                  maxLength={40}
                  placeholder="Fokus crop, mis. 50% 62%"
                  value={coverPosition}
                  onChange={(e) => setCoverPosition(e.target.value)}
                  className="h-8 text-xs font-mono"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-6 pt-1">
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <Checkbox
                  checked={isActive}
                  onCheckedChange={(v) => setIsActive(v === true)}
                />
                <span>Ekskul Aktif</span>
              </label>
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <Checkbox
                  checked={showOnPublic}
                  onCheckedChange={(v) => setShowOnPublic(v === true)}
                />
                <span>Tampilkan di halaman publik /ekstrakurikuler</span>
              </label>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 text-xs"
                disabled={isPending || isCoverUploading}
                onClick={() => setIsFormOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" size="sm" className="h-9 text-xs" disabled={isPending || isCoverUploading}>
                {isCoverUploading ? 'Mengunggah…' : isPending ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Tambah Ekskul'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Kelola Peserta Murid */}
      <Dialog
        open={Boolean(memberTarget)}
        onOpenChange={(open) => !open && setMemberTarget(null)}
      >
        <DialogContent className="sm:max-w-2xl max-h-[88vh] overflow-y-auto">
          {memberTarget && (
            <>
              <DialogHeader>
                <DialogTitle className="text-base font-semibold">
                  Peserta: {memberTarget.name}
                </DialogTitle>
                <DialogDescription className="text-xs">
                  {activeYear
                    ? `Kelola anggota murid untuk Tahun Ajaran ${activeYear.name}.`
                    : 'Belum ada Tahun Ajaran aktif.'}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-foreground">
                    Anggota Saat Ini ({currentMembers.length}
                    {memberTarget.quota ? ` / ${memberTarget.quota}` : ''})
                  </span>
                  <Button asChild variant="outline" size="sm" className="h-7 text-[11px]">
                    <Link href={`/dashboard/ekstrakurikuler/kehadiran?ekskul=${memberTarget.id}`}>
                      <ClipboardCheck className="size-3 mr-1" />
                      Catat Kehadiran
                    </Link>
                  </Button>
                </div>

                {currentMembers.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border/80 p-3 text-xs text-muted-foreground">
                    Belum ada peserta terdaftar.
                  </p>
                ) : (
                  <ul className="max-h-44 overflow-y-auto divide-y divide-border/60 rounded-lg border border-border/80">
                    {currentMembers.map((m) => (
                      <li
                        key={m.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-medium text-foreground block truncate">
                            {m.studentName}
                          </span>
                          <span className="text-[11px] font-mono text-muted-foreground">
                            {m.nis}
                            {m.classroomName ? ` · ${m.classroomName}` : ''}
                          </span>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-7 text-destructive shrink-0"
                          aria-label={`Hapus ${m.studentName}`}
                          disabled={isPending}
                          onClick={() => handleRemoveMember(m)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}

                {activeYear && (
                  <div className="space-y-2 border-t border-border/60 pt-4">
                    <Label className="text-xs font-medium">Tambah Peserta Murid Aktif</Label>
                    <SearchInput
                      placeholder="Cari nama, NIS, atau rombel..."
                      value={studentSearch}
                      onValueChange={setStudentSearch}
                    />
                    <ul className="max-h-48 overflow-y-auto divide-y divide-border/60 rounded-lg border border-border/80">
                      {availableStudents.length === 0 ? (
                        <li className="p-3 text-xs text-muted-foreground text-center">
                          Tidak ada murid lain yang cocok.
                        </li>
                      ) : (
                        availableStudents.slice(0, 60).map((st) => (
                          <li key={st.id}>
                            <label className="flex items-center gap-2.5 px-3 py-2 text-xs cursor-pointer hover:bg-muted/40">
                              <Checkbox
                                checked={selectedStudentIds.has(st.id)}
                                onCheckedChange={() => toggleStudentSelection(st.id)}
                              />
                              <span className="min-w-0 flex-1">
                                <span className="font-medium text-foreground block truncate">
                                  {st.name}
                                </span>
                                <span className="text-[11px] font-mono text-muted-foreground">
                                  {st.nis}
                                  {st.classroomName ? ` · ${st.classroomName}` : ''}
                                </span>
                              </span>
                            </label>
                          </li>
                        ))
                      )}
                    </ul>
                    <div className="flex justify-end pt-1">
                      <Button
                        type="button"
                        size="sm"
                        className="h-8 text-xs"
                        disabled={isPending || selectedStudentIds.size === 0}
                        onClick={handleAddMembers}
                      >
                        <UserPlus className="size-3.5 mr-1.5" />
                        Tambahkan ({selectedStudentIds.size})
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(open) => !open && setToDelete(null)}
        title="Hapus ekstrakurikuler?"
        description={`Ekstrakurikuler "${toDelete?.name ?? ''}" beserta data peserta dan riwayat kehadirannya akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`}
        pending={isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
