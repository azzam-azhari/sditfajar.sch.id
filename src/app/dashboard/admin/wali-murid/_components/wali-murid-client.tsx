'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { debounce, parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { toast } from 'sonner';
import {
  Check,
  Eye,
  EyeOff,
  Link2,
  MoreHorizontal,
  Pencil,
  Plus,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { AdminTableToolbar } from '@/components/common/admin-table-toolbar';
import { SearchInput } from '@/components/common/search-input';
import { AvatarPhotoPicker } from '@/components/common/avatar-photo-picker';
import { UploadProgressBar } from '@/components/common/upload-progress-bar';
import { useUploadProgress } from '@/hooks/use-upload-progress';
import { ZebraDataTable, type ZebraColumn } from '@/components/common/zebra-data-table';
import { DataTablePagination } from '@/components/common/data-table-pagination';
import { DEFAULT_PAGE_SIZE, clampPage, parsePageSize } from '@/lib/pagination';
import { ExcelImportDialog } from '@/components/common/excel-import-dialog';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { DatePicker } from '@/components/common/date-picker';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Menubar } from '@/components/ui/menubar';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import {
  GENDER_OPTIONS,
  MONTHLY_INCOME_OPTIONS,
  PARENT_EDUCATION_VALUES,
  PARENT_RELATIONSHIPS,
  RELIGION_VALUES,
  calculateAge,
  suggestParentUsername,
  type MonthlyIncome,
  type ParentEducation,
  type ParentGender,
  type ParentRelationship,
  type Religion,
} from '@/constants/parent';
import {
  createParentAction,
  deleteParentAction,
  linkParentStudentAction,
  removeParentAvatarAction,
  unlinkParentStudentAction,
  updateParentAction,
  updateParentPasswordAction,
  updateParentStudentLinkAction,
} from '@/actions/parent.actions';
import { ParentCredentialDialog, type ParentCredential } from './parent-credential-dialog';
import { ParentDetailDialog } from './parent-detail-dialog';

export interface StudentOption {
  id: string;
  nis: string;
  name: string;
  className: string | null;
}

export interface ParentPersonalData {
  nik: string | null;
  birth_place: string | null;
  birth_date: string | null;
  religion: string | null;
  last_education: string | null;
  monthly_income: string | null;
  alternate_phone: string | null;
  ktp_address: string | null;
  domicile_address: string | null;
}

export interface ParentChildLink {
  id: string;
  relationship: string;
  is_primary: boolean;
  students?: {
    id: string;
    nis: string;
    status?: string | null;
    is_active?: boolean;
    profiles?: { name: string } | null;
    class_students?: {
      status: string;
      left_at: string | null;
      classrooms?: { name: string } | { name: string }[] | null;
    }[];
  } | null;
}

export interface ParentItem {
  id: string;
  profile_id?: string;
  gender: string | null;
  occupation: string | null;
  workplace: string | null;
  address: string | null;
  notes: string | null;
  created_at: string;
  profiles?: {
    name: string;
    phone: string | null;
    email: string | null;
    login_identifier: string;
    avatar_url?: string | null;
    is_active: boolean;
    must_change_password?: boolean;
  };
  parent_personal_data?: ParentPersonalData | ParentPersonalData[] | null;
  parent_students?: ParentChildLink[];
}

export function getParentPersonalData(parent: ParentItem): ParentPersonalData | null {
  const raw = parent.parent_personal_data;
  if (!raw) return null;
  return Array.isArray(raw) ? raw[0] ?? null : raw;
}

export function getActiveChildClassroom(link: ParentChildLink): string | null {
  const active = (link.students?.class_students ?? []).find((c) => c.status === 'active' && !c.left_at);
  const room = active?.classrooms;
  if (!room) return null;
  return Array.isArray(room) ? room[0]?.name ?? null : room.name;
}

export function parentInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('') || 'W'
  );
}

const EMPTY_SELECT = '__none__';
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const STATUS_FILTERS = [
  { value: 'all', label: 'Semua' },
  { value: 'active', label: 'Aktif' },
  { value: 'inactive', label: 'Nonaktif' },
  { value: 'unlinked', label: 'Belum Punya Anak' },
] as const;

const PARENT_JOB_ERROR_KEYS = new Set(['occupation', 'workplace', 'monthly_income', 'notes']);
const PARENT_AKUN_ERROR_KEYS = new Set(['username', 'email', 'password', 'must_change_password', 'is_active']);

function getParentEditErrorTab(keys: string[]): EditTab {
  for (const key of keys) {
    if (PARENT_JOB_ERROR_KEYS.has(key)) return 'pekerjaan';
    if (PARENT_AKUN_ERROR_KEYS.has(key)) return 'akun';
  }
  return 'pribadi';
}

function InlineError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-[11px] font-medium text-destructive">{message}</p>;
}

type EditTab = 'pribadi' | 'pekerjaan' | 'anak' | 'akun';

type CreateForm = {
  name: string;
  phone: string;
  email: string;
  occupation: string;
  address: string;
};

const EMPTY_CREATE: CreateForm = {
  name: '',
  phone: '',
  email: '',
  occupation: '',
  address: '',
};

type EditForm = {
  id: string;
  // Data Pribadi
  name: string;
  gender: ParentGender | '';
  nik: string;
  birth_place: string;
  birth_date: string;
  religion: Religion | '';
  last_education: ParentEducation | '';
  phone: string;
  alternate_phone: string;
  ktp_address: string;
  domicile_address: string;
  sameAsKtp: boolean;
  // Pekerjaan & Ekonomi
  occupation: string;
  workplace: string;
  monthly_income: MonthlyIncome | '';
  notes: string;
  // Akun & Password
  username: string;
  email: string;
  password: string;
  must_change_password: boolean;
  is_active: boolean;
};

function todayLocalYMD(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

interface Props {
  parents: ParentItem[];
  students: StudentOption[];
  total: number;
  page: number;
  pageSize: number;
  filters: { q: string; status: string };
}

export function WaliMuridClient({ parents, students, total, page, pageSize, filters }: Props) {
  const router = useRouter();
  const [isLoading, startLoading] = React.useTransition();
  const [, setQuery] = useQueryStates(
    { q: parseAsString, status: parseAsString, page: parseAsInteger, limit: parseAsInteger },
    { history: 'replace', shallow: false, startTransition: startLoading }
  );
  const [search, setSearch] = React.useState(filters.q);
  const [isPending, startTransition] = React.useTransition();
  const [avatarPending, startAvatarTransition] = React.useTransition();

  const [createForm, setCreateForm] = React.useState<CreateForm | null>(null);
  const [editForm, setEditForm] = React.useState<EditForm | null>(null);
  const [editTab, setEditTab] = React.useState<EditTab>('pribadi');
  const [editErrors, setEditErrors] = React.useState<Record<string, string>>({});
  const [avatarUrl, setAvatarUrl] = React.useState<string | null>(null);
  const [showPassword, setShowPassword] = React.useState(false);
  const [confirmRemoveAvatar, setConfirmRemoveAvatar] = React.useState(false);
  const [viewingParent, setViewingParent] = React.useState<ParentItem | null>(null);
  const [importOpen, setImportOpen] = React.useState(false);
  const [toDelete, setToDelete] = React.useState<ParentItem | null>(null);
  const [credential, setCredential] = React.useState<ParentCredential | null>(null);

  const currentYear = React.useMemo(() => new Date().getFullYear(), []);
  const todayYMD = React.useMemo(() => todayLocalYMD(), []);

  const editingParent = editForm ? parents.find((p) => p.id === editForm.id) ?? null : null;
  const activeViewingParent = viewingParent
    ? parents.find((p) => p.id === viewingParent.id) ?? viewingParent
    : null;

  const editBirthDate = editForm?.birth_date ?? '';
  const computedAge = React.useMemo(
    () => (editBirthDate ? calculateAge(editBirthDate) : null),
    [editBirthDate]
  );

  const openEditModal = (parent: ParentItem, initialTab: EditTab = 'pribadi') => {
    setShowPassword(false);
    setConfirmRemoveAvatar(false);
    setEditTab(initialTab);
    setEditErrors({});
    const personal = getParentPersonalData(parent);
    const phone = parent.profiles?.phone || parent.profiles?.login_identifier || '';
    const rawLogin = parent.profiles?.login_identifier?.trim() || phone;
    const initialUsername = rawLogin.includes('@')
      ? suggestParentUsername(parent.profiles?.name ?? '', phone)
      : rawLogin.toLowerCase();
    const rawEmail = parent.profiles?.email ?? '';
    const displayEmail = rawEmail.endsWith('@wali.sdit-fajar.sch.id') ? '' : rawEmail;
    const ktpAddr = personal?.ktp_address ?? '';
    const domAddr = personal?.domicile_address ?? parent.address ?? '';
    const sameAsKtp = Boolean(ktpAddr) && ktpAddr === domAddr;

    setAvatarUrl(parent.profiles?.avatar_url ?? null);
    setEditForm({
      id: parent.id,
      name: parent.profiles?.name ?? '',
      gender: (parent.gender === 'L' || parent.gender === 'P' ? parent.gender : '') as ParentGender | '',
      nik: personal?.nik ?? '',
      birth_place: personal?.birth_place ?? '',
      birth_date: personal?.birth_date ?? '',
      religion: (personal?.religion ?? '') as Religion | '',
      last_education: (personal?.last_education ?? '') as ParentEducation | '',
      phone,
      alternate_phone: personal?.alternate_phone ?? '',
      ktp_address: ktpAddr,
      domicile_address: domAddr,
      sameAsKtp,
      occupation: parent.occupation ?? '',
      workplace: parent.workplace ?? '',
      monthly_income: (personal?.monthly_income ?? '') as MonthlyIncome | '',
      notes: parent.notes ?? '',
      username: initialUsername,
      email: displayEmail,
      password: '',
      must_change_password: parent.profiles?.must_change_password ?? false,
      is_active: parent.profiles?.is_active ?? true,
    });
  };

  const [avatarPreviewUrl, setAvatarPreviewUrl] = React.useState<string | null>(null);
  const avatarPreviewRef = React.useRef<string | null>(null);
  const {
    progress: avatarProgress,
    isUploading: isAvatarUploading,
    upload: uploadAvatar,
    cancel: cancelAvatarUpload,
    reset: resetAvatarUpload,
  } = useUploadProgress();

  const clearAvatarPreview = React.useCallback(() => {
    if (avatarPreviewRef.current) {
      URL.revokeObjectURL(avatarPreviewRef.current);
      avatarPreviewRef.current = null;
    }
    setAvatarPreviewUrl(null);
  }, []);

  React.useEffect(() => () => clearAvatarPreview(), [clearAvatarPreview]);

  const closeEdit = () => {
    if (isAvatarUploading) return;
    clearAvatarPreview();
    resetAvatarUpload();
    setShowPassword(false);
    setConfirmRemoveAvatar(false);
    setEditErrors({});
    setEditForm(null);
    setAvatarUrl(null);
  };

  const handleAvatarFileSelect = async (file: File) => {
    if (!editForm) return;
    if (!ALLOWED_AVATAR_TYPES.has(file.type)) {
      toast.error('Format foto harus JPG, PNG, atau WebP.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      toast.error('Ukuran foto maksimal 5 MB.');
      return;
    }
    const targetId = editForm.id;
    clearAvatarPreview();
    const localUrl = URL.createObjectURL(file);
    avatarPreviewRef.current = localUrl;
    setAvatarPreviewUrl(localUrl);

    const formData = new FormData();
    formData.append('parentId', targetId);
    formData.append('file', file);
    const res = await uploadAvatar<{ avatar_url: string }>('/api/uploads/parent-avatar', formData, {
      fileName: file.name,
      uploadingLabel: 'Mengunggah foto wali…',
      processingLabel: 'Menyimpan foto wali…',
    });

    clearAvatarPreview();
    if (res.cancelled) {
      toast.info('Unggahan foto profil dibatalkan.');
      return;
    }
    if (res.success) {
      setAvatarUrl(res.data.avatar_url);
      toast.success(res.message ?? 'Foto profil wali berhasil diperbarui.');
      router.refresh();
    } else {
      toast.error(res.error);
    }
  };

  const handleRemoveAvatar = () => {
    if (!editForm) return;
    const targetId = editForm.id;
    startAvatarTransition(async () => {
      const res = await removeParentAvatarAction(targetId);
      if (res.success) {
        setAvatarUrl(null);
        setConfirmRemoveAvatar(false);
        toast.success(res.message ?? 'Foto profil wali berhasil dihapus permanen.');
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm) return;
    const name = createForm.name;
    startTransition(async () => {
      const res = await createParentAction({
        name: createForm.name,
        phone: createForm.phone,
        email: createForm.email || null,
        occupation: createForm.occupation || null,
        address: createForm.address || null,
      });
      if (res.success) {
        toast.success(res.message);
        setCreateForm(null);
        setCredential({ name, login: res.data.login, password: res.data.initialPassword });
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editForm) return;
    setEditErrors({});
    const finalDomicile = editForm.sameAsKtp ? editForm.ktp_address : editForm.domicile_address;
    startTransition(async () => {
      const res = await updateParentAction({
        id: editForm.id,
        name: editForm.name,
        gender: editForm.gender || null,
        nik: editForm.nik || null,
        birth_place: editForm.birth_place || null,
        birth_date: editForm.birth_date || null,
        religion: editForm.religion || null,
        last_education: editForm.last_education || null,
        phone: editForm.phone,
        alternate_phone: editForm.alternate_phone || null,
        ktp_address: editForm.ktp_address || null,
        domicile_address: finalDomicile || null,
        occupation: editForm.occupation || null,
        workplace: editForm.workplace || null,
        monthly_income: editForm.monthly_income || null,
        notes: editForm.notes || null,
        username: editForm.username,
        email: editForm.email || null,
        password: editForm.password || null,
        must_change_password: editForm.must_change_password,
        is_active: editForm.is_active,
      });
      if (res.success) {
        toast.success(res.message);
        closeEdit();
        router.refresh();
      } else {
        const nextErrors: Record<string, string> = {};
        if (res.fieldErrors) {
          for (const [key, list] of Object.entries(res.fieldErrors)) {
            if (list?.[0]) nextErrors[key] = list[0];
          }
        }
        setEditErrors(nextErrors);
        const errKeys = Object.keys(nextErrors);
        if (errKeys.length > 0) {
          setEditTab(getParentEditErrorTab(errKeys));
        }
        toast.error(res.error);
      }
    });
  };

  const savePasswordOnly = () => {
    if (!editForm) return;
    startTransition(async () => {
      const res = await updateParentPasswordAction({ id: editForm.id, password: editForm.password });
      if (res.success) {
        toast.success(res.message);
        setShowPassword(false);
        setEditForm((prev) => (prev ? { ...prev, password: '' } : prev));
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  const handleDelete = () => {
    if (!toDelete) return;
    startTransition(async () => {
      const res = await deleteParentAction(toDelete.id);
      if (res.success) {
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.error);
      }
      setToDelete(null);
    });
  };

  const columns: ZebraColumn<ParentItem>[] = [
    {
      header: 'Nama Orang Tua / Wali',
      cardSlot: 'title',
      cell: (item) => {
        const loginId = item.profiles?.login_identifier ?? '';
        const phone = item.profiles?.phone ?? '';
        const hasUsername = Boolean(loginId && loginId !== phone && !loginId.includes('@'));
        return (
          <div className="flex items-center gap-2.5 min-w-0">
            <Avatar size="sm" className="shrink-0">
              {item.profiles?.avatar_url && <AvatarImage src={item.profiles.avatar_url} alt="" />}
              <AvatarFallback className="text-[10px]">{parentInitials(item.profiles?.name ?? '')}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <span className="font-semibold text-xs text-foreground block truncate">
                {item.profiles?.name || 'Tanpa Nama'}
              </span>
              <span className="text-[11px] text-muted-foreground block truncate">
                {hasUsername ? `@${loginId}` : ''}
                {hasUsername && item.occupation ? ' · ' : ''}
                {item.occupation || (hasUsername ? '' : '-')}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      header: 'No. WhatsApp / HP',
      mobileLabel: 'No. WA / HP',
      isMono: true,
      cell: (item) => {
        const rawEmail = item.profiles?.email ?? '';
        const displayEmail = rawEmail && !rawEmail.endsWith('@wali.sdit-fajar.sch.id') ? rawEmail : null;
        return (
          <div className="min-w-0">
            <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400 block">
              {item.profiles?.phone || item.profiles?.login_identifier || '-'}
            </span>
            {displayEmail && (
              <span className="text-[10px] text-muted-foreground font-mono block truncate max-w-full lg:max-w-[200px]">
                {displayEmail}
              </span>
            )}
          </div>
        );
      },
    },
    {
      header: 'Anak / Murid Terhubung',
      mobileLabel: 'Anak',
      cell: (item) => {
        const relations = item.parent_students ?? [];
        if (relations.length === 0) {
          return <span className="text-xs text-muted-foreground italic">Belum terhubung</span>;
        }
        return (
          <div className="flex flex-col gap-1 min-w-0">
            {relations.map((rel) => {
              const room = getActiveChildClassroom(rel);
              return (
                <div
                  key={rel.id}
                  className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs min-w-0"
                >
                  <Badge variant="outline" className="border-primary/40 text-primary text-[10px] font-normal px-1.5 py-0">
                    {rel.relationship}
                  </Badge>
                  <span className="font-medium text-foreground break-words">{rel.students?.profiles?.name || 'Tanpa Nama'}</span>
                  {room && (
                    <span className="text-[10px] font-mono text-muted-foreground">({room})</span>
                  )}
                  {rel.is_primary && (
                    <Star
                      className="size-3 fill-amber-500 text-amber-500 shrink-0"
                      aria-label="Wali Utama"
                    />
                  )}
                </div>
              );
            })}
          </div>
        );
      },
    },
    {
      header: 'Alamat Domisili',
      mobileLabel: 'Alamat',
      cell: (item) => {
        const personal = getParentPersonalData(item);
        const addr = personal?.domicile_address || item.address;
        return (
          <span className="text-xs text-muted-foreground block break-words lg:truncate lg:max-w-[220px]">
            {addr || '-'}
          </span>
        );
      },
    },
    {
      header: 'Status',
      cell: (item) => {
        const active = item.profiles?.is_active ?? true;
        return (
          <Badge
            variant="outline"
            className={cn(
              'text-[10px] font-medium gap-1.5',
              active
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                : 'border-border bg-muted/40 text-muted-foreground'
            )}
          >
            <span className={cn('size-1.5 rounded-full', active ? 'bg-emerald-500' : 'bg-muted-foreground')} />
            {active ? 'Aktif' : 'Nonaktif'}
          </Badge>
        );
      },
    },
    {
      header: 'Aksi',
      align: 'right',
      cardSlot: 'action',
      cell: (item) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-7 shrink-0 p-0 text-muted-foreground hover:text-foreground"
              aria-label={`Aksi wali ${item.profiles?.name ?? ''}`}
            >
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuLabel>Aksi Wali Murid</DropdownMenuLabel>
            <DropdownMenuItem onClick={() => setViewingParent(item)} className="cursor-pointer">
              <Eye className="size-3.5 mr-2" />
              Lihat Detail
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => openEditModal(item, 'pribadi')} className="cursor-pointer">
              <Pencil className="size-3.5 mr-2" />
              Edit Wali
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => openEditModal(item, 'anak')} className="cursor-pointer">
              <Users className="size-3.5 mr-2" />
              Kelola Anak ({(item.parent_students ?? []).length})
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => setToDelete(item)}
              className="cursor-pointer text-destructive focus:text-destructive"
            >
              <Trash2 className="size-3.5 mr-2" />
              Hapus
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  const editingChildrenCount = (editingParent?.parent_students ?? []).length;
  const editErrorKeys = Object.keys(editErrors).filter((k) => Boolean(editErrors[k]));
  const hasEditJobErrors = editErrorKeys.some((k) => PARENT_JOB_ERROR_KEYS.has(k));
  const hasEditAkunErrors = editErrorKeys.some((k) => PARENT_AKUN_ERROR_KEYS.has(k));
  const hasEditPribadiErrors = editErrorKeys.some(
    (k) => !PARENT_JOB_ERROR_KEYS.has(k) && !PARENT_AKUN_ERROR_KEYS.has(k)
  );

  return (
    <div className="space-y-4">
      {/* Toolbar: pencarian, filter status, import & tambah wali */}
      <AdminTableToolbar
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setQuery({ q: val || null, page: null }, { limitUrlUpdates: debounce(300) });
        }}
        searchPlaceholder="Cari nama, username, email, atau No. WA..."
        searchAriaLabel="Cari wali murid"
        filters={
          <Menubar aria-label="Filter status wali murid" className="h-9 w-full sm:w-fit max-w-full shrink-0 overflow-x-auto">
            {STATUS_FILTERS.map((option) => {
              const active = filters.status === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setQuery({ status: option.value === 'all' ? null : option.value, page: null })}
                  className={cn(
                    'flex h-full flex-auto sm:flex-none shrink-0 items-center justify-center rounded-sm px-1.5 sm:px-2.5 text-xs font-medium whitespace-nowrap outline-hidden select-none transition-colors',
                    'text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50',
                    active && 'bg-muted text-foreground'
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </Menubar>
        }
        actions={
          <>
            <Button variant="outline" size="sm" className="h-9 flex-1 sm:flex-none gap-1.5 text-xs" onClick={() => setImportOpen(true)}>
              <Upload className="size-3.5" /> Import
            </Button>
            <Button size="sm" className="h-9 flex-1 sm:flex-none gap-1.5 text-xs" onClick={() => setCreateForm({ ...EMPTY_CREATE })}>
              <Plus className="size-3.5" /> Tambah Wali
            </Button>
          </>
        }
      />

      <div aria-busy={isLoading} className={cn('space-y-3 transition-opacity', isLoading && 'opacity-60')}>
        <ZebraDataTable
          data={parents}
          columns={columns}
          keyExtractor={(item) => item.id}
          emptyText={
            filters.q || filters.status !== 'all'
              ? 'Tidak ada wali murid yang cocok dengan filter.'
              : 'Belum ada data wali murid terdaftar.'
          }
          mobileLayout="stacked"
        />
        <DataTablePagination
          page={page}
          pageSize={pageSize}
          total={total}
          disabled={isLoading}
          onPageChange={(nextPage) => {
            const clamped = clampPage(nextPage, total, pageSize);
            setQuery({ page: clamped <= 1 ? null : clamped });
          }}
          onPageSizeChange={(nextSize) => {
            const valid = parsePageSize(nextSize);
            setQuery({ limit: valid === DEFAULT_PAGE_SIZE ? null : valid, page: null });
          }}
        />
      </div>

      {/* Dialog lihat detail wali murid */}
      <ParentDetailDialog
        parent={activeViewingParent}
        open={activeViewingParent !== null}
        onOpenChange={(open) => !open && setViewingParent(null)}
        onEdit={(p) => {
          setViewingParent(null);
          openEditModal(p, 'pribadi');
        }}
      />

      {/* Dialog edit data wali murid (4 tab: Data Pribadi, Pekerjaan & Ekonomi, Anak / Murid, Akun & Password) */}
      <Dialog open={editForm !== null} onOpenChange={(open) => !open && closeEdit()}>
        <DialogContent className="sm:max-w-3xl max-h-[90vh] flex flex-col gap-0 p-0 overflow-hidden">
          <Tabs value={editTab} onValueChange={(v) => setEditTab(v as EditTab)} className="flex-1 min-h-0 gap-0">
            <DialogHeader className="shrink-0 gap-3.5 border-b border-border px-5 pt-4 pb-3">
              <DialogTitle className="sr-only">Edit Data Wali Murid</DialogTitle>
              <DialogDescription className="sr-only">
                Perbarui foto profil, biodata pribadi, pekerjaan, tautan anak, dan akun wali murid.
              </DialogDescription>
              {editForm && editingParent && (
                <>
                  <div className="space-y-2.5 pr-7 text-left">
                    <div className="flex items-start sm:items-center gap-3.5">
                      <AvatarPhotoPicker
                        size="md"
                        src={avatarUrl}
                        previewOverrideSrc={avatarPreviewUrl}
                        uploadProgress={avatarProgress}
                        name={editForm.name || 'Wali Murid'}
                        fallback={parentInitials(editForm.name)}
                        pending={avatarPending || isAvatarUploading}
                        onSelectFile={handleAvatarFileSelect}
                        onRequestRemove={() => setConfirmRemoveAvatar(true)}
                        ariaLabel="Ubah foto profil wali murid"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-sm sm:text-base font-semibold text-foreground truncate">
                          {editForm.name || 'Tanpa Nama'}
                        </p>
                        <p className="text-[11px] sm:text-xs text-muted-foreground font-mono truncate">
                          @{editForm.username || '-'} · {editForm.phone || '-'}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <Badge
                            variant="outline"
                            className={cn(
                              'text-[10px] gap-1.5',
                              editForm.is_active
                                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                                : 'border-border bg-muted/40 text-muted-foreground'
                            )}
                          >
                            <span
                              className={cn(
                                'size-1.5 rounded-full',
                                editForm.is_active ? 'bg-emerald-500' : 'bg-muted-foreground'
                              )}
                            />
                            {editForm.is_active ? 'Aktif' : 'Nonaktif'}
                          </Badge>
                          <Badge variant="outline" className="border-primary/40 text-primary text-[10px] font-normal">
                            {editingChildrenCount} Anak Terhubung
                          </Badge>
                          {computedAge && (
                            <Badge variant="secondary" className="text-[10px] font-normal">
                              {computedAge.label}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                    <UploadProgressBar
                      compact
                      progress={avatarProgress}
                      onCancel={() => {
                        cancelAvatarUpload();
                        clearAvatarPreview();
                      }}
                    />
                  </div>

                  <div className="w-full shrink-0 overflow-x-auto overflow-y-hidden sm:overflow-visible">
                    <TabsList className="flex w-max min-w-full sm:grid sm:w-full sm:grid-cols-4">
                      <TabsTrigger value="pribadi" className="text-xs px-3 gap-1.5 whitespace-nowrap">
                        Data Pribadi
                        {hasEditPribadiErrors && (
                          <span className="size-1.5 rounded-full bg-destructive shrink-0" aria-hidden="true" />
                        )}
                      </TabsTrigger>
                      <TabsTrigger value="pekerjaan" className="text-xs px-3 gap-1.5 whitespace-nowrap">
                        Pekerjaan & Ekonomi
                        {hasEditJobErrors && (
                          <span className="size-1.5 rounded-full bg-destructive shrink-0" aria-hidden="true" />
                        )}
                      </TabsTrigger>
                      <TabsTrigger value="anak" className="text-xs px-3 whitespace-nowrap">
                        Anak / Murid
                      </TabsTrigger>
                      <TabsTrigger value="akun" className="text-xs px-3 gap-1.5 whitespace-nowrap">
                        Akun & Password
                        {hasEditAkunErrors && (
                          <span className="size-1.5 rounded-full bg-destructive shrink-0" aria-hidden="true" />
                        )}
                      </TabsTrigger>
                    </TabsList>
                  </div>
                </>
              )}
            </DialogHeader>

            {editForm && editingParent && (
              <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">
                <form id="edit-parent-form" noValidate onSubmit={handleEditSubmit}>
                  {/* TAB 1: DATA PRIBADI */}
                  <TabsContent value="pribadi" className="space-y-4">
                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <div className="space-y-1 sm:col-span-2">
                        <Label htmlFor="parent-name" className="text-xs">
                          Nama Lengkap <span className="text-destructive">*</span>
                        </Label>
                        <Input
                          id="parent-name"
                          required
                          minLength={3}
                          maxLength={120}
                          className="h-9 text-xs"
                          value={editForm.name}
                          onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        />
                        <InlineError message={editErrors.name} />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Jenis Kelamin</Label>
                        <Select
                          value={editForm.gender || EMPTY_SELECT}
                          onValueChange={(v) =>
                            setEditForm({ ...editForm, gender: v === EMPTY_SELECT ? '' : (v as ParentGender) })
                          }
                        >
                          <SelectTrigger className="h-9 text-xs w-full">
                            <SelectValue placeholder="Pilih jenis kelamin" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={EMPTY_SELECT}>— Belum diisi —</SelectItem>
                            {GENDER_OPTIONS.map((g) => (
                              <SelectItem key={g.value} value={g.value}>
                                {g.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="parent-nik" className="text-xs">NIK / No. KTP (16 digit)</Label>
                        <Input
                          id="parent-nik"
                          inputMode="numeric"
                          pattern="\d{16}"
                          maxLength={16}
                          title="NIK terdiri dari 16 digit angka"
                          className="h-9 text-xs font-mono"
                          placeholder="3276xxxxxxxxxxxx"
                          value={editForm.nik}
                          onChange={(e) => setEditForm({ ...editForm, nik: e.target.value.replace(/\D/g, '') })}
                        />
                        <InlineError message={editErrors.nik} />
                      </div>
                    </div>

                    <div className="grid gap-3.5 sm:grid-cols-3">
                      <div className="space-y-1">
                        <Label htmlFor="parent-birth-place" className="text-xs">Tempat Lahir</Label>
                        <Input
                          id="parent-birth-place"
                          maxLength={100}
                          className="h-9 text-xs"
                          placeholder="Contoh: Depok"
                          value={editForm.birth_place}
                          onChange={(e) => setEditForm({ ...editForm, birth_place: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="parent-birth-date" className="text-xs">Tanggal Lahir</Label>
                        <DatePicker
                          id="parent-birth-date"
                          value={editForm.birth_date}
                          onChange={(val) => setEditForm({ ...editForm, birth_date: val })}
                          className="h-9"
                          startYear={1940}
                          endYear={currentYear}
                          max={todayYMD}
                          defaultMonth="1985-01-01"
                          placeholder="Pilih tanggal lahir"
                        />
                        <InlineError message={editErrors.birth_date} />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="parent-age" className="text-xs">Umur (Otomatis)</Label>
                        <Input
                          id="parent-age"
                          readOnly
                          disabled
                          className="h-9 text-xs bg-muted/50 text-foreground disabled:opacity-100"
                          value={computedAge ? computedAge.label : 'Isi tanggal lahir'}
                        />
                      </div>
                    </div>

                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label className="text-xs">Agama</Label>
                        <Select
                          value={editForm.religion || EMPTY_SELECT}
                          onValueChange={(v) =>
                            setEditForm({ ...editForm, religion: v === EMPTY_SELECT ? '' : (v as Religion) })
                          }
                        >
                          <SelectTrigger className="h-9 text-xs w-full">
                            <SelectValue placeholder="Pilih agama" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={EMPTY_SELECT}>— Belum diisi —</SelectItem>
                            {RELIGION_VALUES.map((r) => (
                              <SelectItem key={r} value={r}>
                                {r}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Pendidikan Terakhir</Label>
                        <Select
                          value={editForm.last_education || EMPTY_SELECT}
                          onValueChange={(v) =>
                            setEditForm({
                              ...editForm,
                              last_education: v === EMPTY_SELECT ? '' : (v as ParentEducation),
                            })
                          }
                        >
                          <SelectTrigger className="h-9 text-xs w-full">
                            <SelectValue placeholder="Pilih pendidikan" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={EMPTY_SELECT}>— Belum diisi —</SelectItem>
                            {PARENT_EDUCATION_VALUES.map((edu) => (
                              <SelectItem key={edu} value={edu}>
                                {edu}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="parent-phone" className="text-xs">
                          No. WhatsApp / HP Utama <span className="text-destructive">*</span>
                        </Label>
                        <Input
                          id="parent-phone"
                          required
                          inputMode="tel"
                          className="h-9 text-xs font-mono"
                          placeholder="0812xxxxxxxx"
                          value={editForm.phone}
                          onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                        />
                        <InlineError message={editErrors.phone} />
                        <p className="text-[11px] text-muted-foreground">
                          Wali dapat login dengan Username maupun No. WA ini. Untuk menyamakan Username ke No. HP baru, klik &quot;Pakai No. HP&quot; di tab Akun &amp; Password.
                        </p>
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="parent-alt-phone" className="text-xs">No. HP Alternatif / Darurat</Label>
                        <Input
                          id="parent-alt-phone"
                          inputMode="tel"
                          className="h-9 text-xs font-mono"
                          placeholder="Opsional"
                          value={editForm.alternate_phone}
                          onChange={(e) => setEditForm({ ...editForm, alternate_phone: e.target.value })}
                        />
                        <InlineError message={editErrors.alternate_phone} />
                      </div>
                    </div>

                    <div className="space-y-3 rounded-lg border border-border/80 bg-muted/20 p-3.5">
                      <div className="space-y-1">
                        <Label htmlFor="parent-ktp-address" className="text-xs">Alamat Sesuai KTP</Label>
                        <Textarea
                          id="parent-ktp-address"
                          maxLength={500}
                          className="text-xs min-h-16 bg-background"
                          placeholder="Jalan, RT/RW, Kelurahan, Kecamatan, Kota/Kab, Kode Pos"
                          value={editForm.ktp_address}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditForm((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    ktp_address: val,
                                    domicile_address: prev.sameAsKtp ? val : prev.domicile_address,
                                  }
                                : prev
                            );
                          }}
                        />
                      </div>
                      <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
                        <Checkbox
                          checked={editForm.sameAsKtp}
                          onCheckedChange={(checked) => {
                            const isSame = checked === true;
                            setEditForm((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    sameAsKtp: isSame,
                                    domicile_address: isSame ? prev.ktp_address : prev.domicile_address,
                                  }
                                : prev
                            );
                          }}
                        />
                        <span>Alamat domisili sama dengan alamat KTP</span>
                      </label>
                      <div className="space-y-1">
                        <Label htmlFor="parent-domicile-address" className="text-xs">Alamat Domisili</Label>
                        <Textarea
                          id="parent-domicile-address"
                          maxLength={500}
                          disabled={editForm.sameAsKtp}
                          className="text-xs min-h-16 bg-background disabled:opacity-70"
                          placeholder="Alamat tempat tinggal saat ini"
                          value={editForm.sameAsKtp ? editForm.ktp_address : editForm.domicile_address}
                          onChange={(e) => setEditForm({ ...editForm, domicile_address: e.target.value })}
                        />
                      </div>
                    </div>
                  </TabsContent>

                  {/* TAB 2: PEKERJAAN & EKONOMI */}
                  <TabsContent value="pekerjaan" className="space-y-4">
                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label htmlFor="parent-occupation" className="text-xs">Pekerjaan</Label>
                        <Input
                          id="parent-occupation"
                          maxLength={100}
                          className="h-9 text-xs"
                          placeholder="Contoh: Wiraswasta / Karyawan Swasta / Guru"
                          value={editForm.occupation}
                          onChange={(e) => setEditForm({ ...editForm, occupation: e.target.value })}
                        />
                        <InlineError message={editErrors.occupation} />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="parent-workplace" className="text-xs">Instansi / Tempat Kerja</Label>
                        <Input
                          id="parent-workplace"
                          maxLength={120}
                          className="h-9 text-xs"
                          placeholder="Opsional"
                          value={editForm.workplace}
                          onChange={(e) => setEditForm({ ...editForm, workplace: e.target.value })}
                        />
                        <InlineError message={editErrors.workplace} />
                      </div>
                      <div className="space-y-1 sm:col-span-2 sm:max-w-sm">
                        <Label className="text-xs">Rentang Penghasilan Bulanan</Label>
                        <Select
                          value={editForm.monthly_income || EMPTY_SELECT}
                          onValueChange={(v) =>
                            setEditForm({
                              ...editForm,
                              monthly_income: v === EMPTY_SELECT ? '' : (v as MonthlyIncome),
                            })
                          }
                        >
                          <SelectTrigger className="h-9 text-xs w-full">
                            <SelectValue placeholder="Pilih rentang penghasilan" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={EMPTY_SELECT}>— Belum diisi —</SelectItem>
                            {MONTHLY_INCOME_OPTIONS.map((opt) => (
                              <SelectItem key={opt.value} value={opt.value}>
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="parent-notes" className="text-xs">Catatan Admin (opsional)</Label>
                      <Textarea
                        id="parent-notes"
                        maxLength={1000}
                        className="text-xs min-h-24"
                        placeholder="Catatan penjemputan, keringanan biaya, atau informasi khusus lainnya"
                        value={editForm.notes}
                        onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                      />
                    </div>
                  </TabsContent>

                  {/* TAB 4: AKUN & PASSWORD (tanpa Reset Password) */}
                  <TabsContent value="akun" className="space-y-4">
                    <div className="space-y-1">
                      <Label htmlFor="parent-username" className="text-xs">
                        Username (untuk login) <span className="text-destructive">*</span>
                      </Label>
                      <div className="flex flex-wrap items-center gap-2">
                        <Input
                          id="parent-username"
                          required
                          minLength={3}
                          maxLength={30}
                          autoComplete="off"
                          className="h-9 text-xs font-mono flex-1 min-w-[180px]"
                          placeholder="contoh: hendra.pratama"
                          value={editForm.username}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              username: e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''),
                            })
                          }
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-9 text-xs shrink-0"
                          onClick={() =>
                            setEditForm({
                              ...editForm,
                              username: suggestParentUsername(editForm.name, editForm.phone),
                            })
                          }
                        >
                          <Sparkles className="size-3.5 mr-1.5" />
                          Buat dari Nama
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-9 text-xs shrink-0"
                          onClick={() =>
                            setEditForm({
                              ...editForm,
                              username: editForm.phone.replace(/\D/g, '').toLowerCase(),
                            })
                          }
                        >
                          Pakai No. HP
                        </Button>
                      </div>
                      <InlineError message={editErrors.username} />
                      <p className="text-[11px] text-muted-foreground">
                        3–30 karakter dan unik lintas seluruh pengguna. Wali tetap dapat login menggunakan Username, No. WhatsApp, maupun Email.
                      </p>
                    </div>

                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label htmlFor="parent-email" className="text-xs">Email (opsional)</Label>
                        <Input
                          id="parent-email"
                          type="email"
                          autoComplete="off"
                          placeholder="Kosongkan untuk email internal otomatis"
                          className="h-9 text-xs"
                          value={editForm.email}
                          onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                        />
                        <InlineError message={editErrors.email} />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Status Akun</Label>
                        <Select
                          value={editForm.is_active ? 'active' : 'inactive'}
                          onValueChange={(v) => setEditForm({ ...editForm, is_active: v === 'active' })}
                        >
                          <SelectTrigger className="h-9 text-xs w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="active">Aktif</SelectItem>
                            <SelectItem value="inactive">Nonaktif</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <Label htmlFor="parent-password" className="text-xs">Password baru (opsional)</Label>
                        {editForm.password.length > 0 && (
                          <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                            {editForm.password.length}/72 karakter
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1 min-w-0">
                          <Input
                            id="parent-password"
                            name="parent-new-password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            minLength={8}
                            maxLength={72}
                            placeholder="Kosongkan bila tidak diubah"
                            className="h-9 pr-10 text-xs"
                            value={editForm.password}
                            onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((v) => !v)}
                            className="absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-r-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            aria-label={showPassword ? 'Sembunyikan password baru' : 'Tampilkan password baru'}
                          >
                            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                          </button>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          className="h-9 text-xs shrink-0"
                          disabled={isPending || editForm.password.length < 8}
                          onClick={savePasswordOnly}
                        >
                          Simpan Password
                        </Button>
                      </div>
                      <InlineError message={editErrors.password} />
                      <p className="text-[11px] text-muted-foreground">
                        Minimal 8 karakter. Klik Simpan Password atau Simpan Perubahan di bawah.
                      </p>
                    </div>

                    <label className="flex items-start gap-2.5 rounded-md border border-border p-3 text-xs cursor-pointer">
                      <Checkbox
                        className="mt-0.5"
                        checked={editForm.must_change_password}
                        onCheckedChange={(checked) =>
                          setEditForm({ ...editForm, must_change_password: checked === true })
                        }
                      />
                      <span>
                        <span className="block font-medium text-foreground">Wajib ganti password</span>
                        <span className="block text-[11px] text-muted-foreground">
                          Wali murid diminta membuat password baru saat login berikutnya.
                        </span>
                      </span>
                    </label>
                  </TabsContent>
                </form>

                {/* TAB 3: ANAK / MURID — di luar <form> agar aksi langsung tersimpan */}
                <TabsContent value="anak" className="space-y-4">
                  <p className="text-[11px] text-muted-foreground">
                    Perubahan tautan anak langsung tersimpan dan otomatis tersinkron ke halaman Data Murid serta dashboard wali murid.
                  </p>
                  <ParentChildrenEditor
                    parent={editingParent}
                    students={students}
                    isPending={isPending}
                    startTransition={startTransition}
                    onChanged={() => router.refresh()}
                  />
                </TabsContent>
              </div>
            )}
          </Tabs>

          <DialogFooter className="shrink-0 border-t border-border px-5 py-3 sm:justify-between gap-2">
            <p className="text-[11px] text-muted-foreground self-center text-left">
              {editTab === 'anak'
                ? 'Perubahan tautan anak tersimpan otomatis.'
                : 'Klik Simpan Perubahan untuk menyimpan tab biodata, pekerjaan & akun.'}
            </p>
            <div className="flex items-center justify-end gap-2">
              <Button type="button" variant="outline" size="sm" className="text-xs" onClick={closeEdit}>
                Batal
              </Button>
              <Button type="submit" form="edit-parent-form" size="sm" className="text-xs" disabled={isPending}>
                {isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Konfirmasi hapus permanen foto profil wali */}
      <ConfirmDialog
        open={confirmRemoveAvatar}
        onOpenChange={setConfirmRemoveAvatar}
        title="Hapus foto profil permanen?"
        description="Foto profil wali murid akan dihapus permanen dari penyimpanan Supabase Storage dan tidak dapat dikembalikan."
        confirmLabel={avatarPending ? 'Menghapus...' : 'Ya, Hapus Permanen'}
        variant="destructive"
        onConfirm={handleRemoveAvatar}
      />

      {/* Dialog tambah wali (ringkas) */}
      <Dialog open={createForm !== null} onOpenChange={(open) => !open && setCreateForm(null)}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">Tambah Wali Murid</DialogTitle>
            <DialogDescription className="text-xs">
              Nomor HP menjadi ID login awal. Anak dapat ditautkan setelah akun dibuat lewat aksi Kelola Anak.
            </DialogDescription>
          </DialogHeader>
          {createForm && (
            <form onSubmit={handleCreateSubmit} className="space-y-3 py-1">
              <div className="space-y-1">
                <Label htmlFor="new-parent-name" className="text-xs">Nama Lengkap</Label>
                <Input
                  id="new-parent-name"
                  required
                  value={createForm.name}
                  onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="new-parent-phone" className="text-xs">No. WhatsApp / HP (ID login)</Label>
                <Input
                  id="new-parent-phone"
                  required
                  inputMode="tel"
                  value={createForm.phone}
                  onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                  className="h-8 text-xs font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="new-parent-email" className="text-xs">Email (opsional)</Label>
                <Input
                  id="new-parent-email"
                  type="email"
                  value={createForm.email}
                  onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="new-parent-occupation" className="text-xs">Pekerjaan (opsional)</Label>
                <Input
                  id="new-parent-occupation"
                  value={createForm.occupation}
                  onChange={(e) => setCreateForm({ ...createForm, occupation: e.target.value })}
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="new-parent-address" className="text-xs">Alamat Domisili (opsional)</Label>
                <Input
                  id="new-parent-address"
                  value={createForm.address}
                  onChange={(e) => setCreateForm({ ...createForm, address: e.target.value })}
                  className="h-8 text-xs"
                />
              </div>
              <DialogFooter className="pt-2">
                <Button type="button" variant="outline" size="sm" className="text-xs" onClick={() => setCreateForm(null)}>
                  Batal
                </Button>
                <Button type="submit" size="sm" className="text-xs" disabled={isPending}>
                  {isPending ? 'Menyimpan...' : 'Tambah Wali'}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <ExcelImportDialog type="wali_murid" open={importOpen} onOpenChange={setImportOpen} />
      <ParentCredentialDialog credential={credential} onClose={() => setCredential(null)} />

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={`Hapus ${toDelete?.profiles?.name ?? 'wali murid'}?`}
        description={
          toDelete
            ? `Akun wali ini beserta foto profilnya dihapus permanen${
                (toDelete.parent_students ?? []).length > 0
                  ? `, termasuk ${(toDelete.parent_students ?? []).length} tautan anak (data murid tidak ikut terhapus)`
                  : ''
              }. Wali yang sudah punya tagihan atau pesanan tidak bisa dihapus; nonaktifkan lewat Edit Wali.`
            : undefined
        }
        pending={isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}

/** Editor relasi anak / murid (aktif di Tab "Anak / Murid" pada Dialog Edit Wali). */
function ParentChildrenEditor({
  parent,
  students,
  isPending,
  startTransition,
  onChanged,
}: {
  parent: ParentItem;
  students: StudentOption[];
  isPending: boolean;
  startTransition: React.TransitionStartFunction;
  onChanged: () => void;
}) {
  const [search, setSearch] = React.useState('');
  const [studentId, setStudentId] = React.useState<string | null>(null);
  const [relationship, setRelationship] = React.useState<ParentRelationship>('Orang Tua');
  const [isPrimary, setIsPrimary] = React.useState(false);
  const [unlinking, setUnlinking] = React.useState<ParentChildLink | null>(null);

  const relations = parent.parent_students ?? [];
  const linkedStudentIds = new Set(
    relations.map((r) => r.students?.id).filter((id): id is string => Boolean(id))
  );

  const q = search.trim().toLowerCase();
  const matchingCandidates = students
    .filter((s) => !linkedStudentIds.has(s.id))
    .filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        (s.className ?? '').toLowerCase().includes(q)
    );
  const totalMatchingCandidates = matchingCandidates.length;
  const candidates = matchingCandidates.slice(0, 50);

  const handleLink = () => {
    if (!studentId) {
      toast.error('Pilih murid yang akan ditautkan.');
      return;
    }
    startTransition(async () => {
      const res = await linkParentStudentAction({
        parent_id: parent.id,
        student_id: studentId,
        relationship,
        is_primary: isPrimary,
      });
      if (res.success) {
        toast.success(res.message);
        setStudentId(null);
        setSearch('');
        setRelationship('Orang Tua');
        setIsPrimary(false);
        onChanged();
      } else {
        toast.error(res.error);
      }
    });
  };

  const handleUpdateLink = (link: ParentChildLink, nextRel: ParentRelationship, nextPrimary: boolean) => {
    startTransition(async () => {
      const res = await updateParentStudentLinkAction({
        id: link.id,
        relationship: nextRel,
        is_primary: nextPrimary,
      });
      if (res.success) {
        toast.success(res.message);
        onChanged();
      } else {
        toast.error(res.error);
      }
    });
  };

  const handleUnlink = () => {
    if (!unlinking) return;
    startTransition(async () => {
      const res = await unlinkParentStudentAction(unlinking.id);
      if (res.success) {
        toast.success(res.message);
        setUnlinking(null);
        onChanged();
      } else {
        toast.error(res.error);
      }
    });
  };

  return (
    <div className="space-y-4">
      {/* Daftar anak terhubung */}
      <div className="space-y-2">
        {relations.length === 0 ? (
          <p className="rounded-md border border-dashed border-border p-3 text-center text-xs text-muted-foreground italic">
            Belum ada anak/murid terhubung dengan akun wali ini.
          </p>
        ) : (
          relations.map((rel) => {
            const studentName = rel.students?.profiles?.name || 'Tanpa Nama';
            const room = getActiveChildClassroom(rel);
            const currentRel = (PARENT_RELATIONSHIPS as readonly string[]).includes(rel.relationship)
              ? (rel.relationship as ParentRelationship)
              : 'Orang Tua';
            return (
              <div
                key={rel.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-md border border-border p-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-foreground">
                    <span>{studentName}</span>
                    {room && (
                      <Badge variant="secondary" className="text-[10px] font-mono">
                        {room}
                      </Badge>
                    )}
                    {rel.is_primary && (
                      <Badge
                        variant="outline"
                        className="text-[10px] gap-1 border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                      >
                        <Star className="size-2.5 fill-amber-500 text-amber-500" />
                        Wali Utama
                      </Badge>
                    )}
                  </div>
                  <p className="text-[11px] font-mono text-muted-foreground">NIS {rel.students?.nis || '-'}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Select
                    value={currentRel}
                    disabled={isPending}
                    onValueChange={(v) => handleUpdateLink(rel, v as ParentRelationship, rel.is_primary)}
                  >
                    <SelectTrigger className="h-8 text-xs w-[115px]" aria-label={`Hubungan dengan ${studentName}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PARENT_RELATIONSHIPS.map((r) => (
                        <SelectItem key={r} value={r}>
                          {r}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    variant={rel.is_primary ? 'secondary' : 'outline'}
                    size="sm"
                    className="h-8 text-xs"
                    disabled={isPending}
                    onClick={() => handleUpdateLink(rel, currentRel, !rel.is_primary)}
                  >
                    <Star className={cn('size-3 mr-1', rel.is_primary && 'fill-amber-500 text-amber-500')} />
                    {rel.is_primary ? 'Utama' : 'Set Utama'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs text-destructive hover:text-destructive"
                    disabled={isPending}
                    onClick={() => setUnlinking(rel)}
                  >
                    Lepas
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Form tautkan anak baru */}
      <div className="space-y-3 rounded-md border border-border bg-muted/30 p-3.5">
        <p className="text-xs font-medium text-foreground flex items-center gap-1.5">
          <Link2 className="size-3.5 text-primary" />
          Tautkan Anak / Murid Baru
        </p>

        <SearchInput
          size="sm"
          aria-label="Cari murid"
          placeholder="Cari nama, NIS, atau rombel murid..."
          value={search}
          onValueChange={setSearch}
          className="bg-background"
        />

        <ul
          role="listbox"
          aria-label="Daftar murid"
          className="max-h-44 overflow-y-auto rounded-md border border-border bg-background divide-y divide-border"
        >
          {candidates.length === 0 && (
            <li className="p-3 text-xs text-muted-foreground text-center">
              Tidak ada murid aktif yang tersedia untuk ditautkan.
            </li>
          )}
          {candidates.map((s) => {
            const selected = s.id === studentId;
            return (
              <li key={s.id} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onClick={() => setStudentId(s.id)}
                  className={cn(
                    'w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-muted/60',
                    selected && 'bg-primary/10'
                  )}
                >
                  <span className="min-w-0">
                    <span className="block font-medium text-foreground truncate">{s.name}</span>
                    <span className="block font-mono text-[11px] text-muted-foreground">
                      NIS {s.nis}
                      {s.className ? ` · ${s.className}` : ''}
                    </span>
                  </span>
                  {selected && <Check className="size-4 text-primary shrink-0" />}
                </button>
              </li>
            );
          })}
        </ul>
        {totalMatchingCandidates > 50 && (
          <p className="text-[11px] text-muted-foreground">
            Menampilkan 50 dari {totalMatchingCandidates} murid aktif — ketik nama atau NIS untuk menyaring.
          </p>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <Select value={relationship} onValueChange={(v) => setRelationship(v as ParentRelationship)}>
              <SelectTrigger className="h-8 text-xs w-[130px] bg-background" aria-label="Hubungan dengan murid">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PARENT_RELATIONSHIPS.map((r) => (
                  <SelectItem key={r} value={r}>
                    {r}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer select-none">
              <Checkbox checked={isPrimary} onCheckedChange={(c) => setIsPrimary(c === true)} />
              <span>Jadikan Wali Utama</span>
            </label>
          </div>

          <Button type="button" size="sm" className="h-8 text-xs" disabled={isPending || !studentId} onClick={handleLink}>
            {isPending ? 'Menyimpan...' : 'Tautkan Anak'}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={unlinking !== null}
        onOpenChange={(open) => !open && setUnlinking(null)}
        title="Lepas tautan anak?"
        description={
          unlinking
            ? `${unlinking.students?.profiles?.name ?? 'Murid'} akan dilepas dari akun wali ${
                parent.profiles?.name ?? ''
              }. Data murid tidak dihapus dan dapat ditautkan kembali kapan saja.`
            : undefined
        }
        confirmLabel="Ya, Lepas Tautan"
        variant="destructive"
        pending={isPending}
        onConfirm={handleUnlink}
      />
    </div>
  );
}
