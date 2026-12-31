'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { debounce, parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { toast } from 'sonner';
import Link from 'next/link';
import {
  Eye,
  EyeOff,
  MoreHorizontal,
  Pencil,
  Plus,
  Sparkles,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { AdminTableToolbar } from '@/components/common/admin-table-toolbar';
import { AvatarPhotoPicker } from '@/components/common/avatar-photo-picker';
import { UploadProgressBar } from '@/components/common/upload-progress-bar';
import { useUploadProgress } from '@/hooks/use-upload-progress';
import { ZebraDataTable, ZebraColumn } from '@/components/common/zebra-data-table';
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
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import {
  BLOOD_TYPE_OPTIONS,
  CITIZENSHIP_VALUES,
  GENDER_OPTIONS,
  LIVING_WITH_OPTIONS,
  RELIGION_VALUES,
  STUDENT_STATUS_META,
  STUDENT_STATUS_VALUES,
  TRANSPORTATION_OPTIONS,
  calculateAge,
  resolveStudentStatus,
  suggestStudentUsername,
  type BloodType,
  type Citizenship,
  type LivingWith,
  type Religion,
  type StudentStatus,
  type Transportation,
} from '@/constants/student';
import {
  createStudentAction,
  deleteStudentAction,
  removeStudentAvatarAction,
  updateStudentAction,
  updateStudentPasswordAction,
} from '@/actions/student.actions';
import { StudentDetailDialog } from './student-detail-dialog';

const NO_CLASS = '__none__';
const EMPTY_SELECT = '__none__';
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'Semua Status' },
  { value: 'active', label: 'Aktif' },
  { value: 'inactive', label: 'Nonaktif' },
] as const;

type StudentEditTab = 'pribadi' | 'akademik' | 'kesehatan' | 'akun';

const STUDENT_AKADEMIK_ERROR_KEYS = new Set([
  'status',
  'classroom_id',
  'nis',
  'nisn',
  'enrollment_date',
  'previous_school',
  'has_kip',
  'kip_number',
]);
const STUDENT_KESEHATAN_ERROR_KEYS = new Set([
  'blood_type',
  'height_cm',
  'weight_kg',
  'medical_history',
  'special_needs',
  'hobby',
  'special_notes',
]);
const STUDENT_AKUN_ERROR_KEYS = new Set(['username', 'password', 'must_change_password']);

function getStudentEditErrorTab(keys: string[]): StudentEditTab {
  for (const key of keys) {
    if (STUDENT_AKADEMIK_ERROR_KEYS.has(key)) return 'akademik';
    if (STUDENT_KESEHATAN_ERROR_KEYS.has(key)) return 'kesehatan';
    if (STUDENT_AKUN_ERROR_KEYS.has(key)) return 'akun';
  }
  return 'pribadi';
}

function parseOptionalNumeric(
  raw: string,
  allowDecimal = false
): { ok: true; value: number | null } | { ok: false } {
  const normalized = allowDecimal ? raw.trim().replace(',', '.') : raw.trim();
  if (!normalized) return { ok: true, value: null };
  const num = Number(normalized);
  if (!Number.isFinite(num) || (!allowDecimal && !Number.isInteger(num))) {
    return { ok: false };
  }
  return { ok: true, value: num };
}

function InlineError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-[11px] font-medium text-destructive">{message}</p>;
}

export interface StudentPersonalData {
  nik: string | null;
  kk_number: string | null;
  birth_certificate_number: string | null;
  religion: string | null;
  citizenship: string | null;
  child_number: number | null;
  total_siblings: number | null;
  living_with: string | null;
  transportation: string | null;
  kk_address: string | null;
  domicile_address: string | null;
  blood_type: string | null;
  height_cm: number | null;
  weight_kg: number | null;
  medical_history: string | null;
  special_needs: string | null;
}

export interface StudentParentLink {
  relationship: string;
  is_primary?: boolean;
  parents: {
    id: string;
    profiles: {
      name: string;
      phone: string | null;
    } | null;
  } | null;
}

export interface StudentItem {
  id: string;
  profile_id?: string;
  nis: string;
  nisn: string | null;
  nickname: string | null;
  gender: string | null;
  birth_place: string | null;
  birth_date: string | null;
  address: string | null;
  status: string | null;
  enrollment_date: string | null;
  previous_school: string | null;
  has_kip: boolean;
  kip_number: string | null;
  hobby: string | null;
  special_notes: string | null;
  is_active: boolean;
  profiles?: {
    name: string;
    email: string | null;
    login_identifier?: string | null;
    avatar_url?: string | null;
    must_change_password?: boolean;
  };
  student_personal_data?: StudentPersonalData | StudentPersonalData[] | null;
  class_students?: {
    status: string;
    classrooms?: {
      id: string;
      name: string;
    };
  }[];
  parent_students?: StudentParentLink[] | null;
}

export function getStudentPersonalData(student: StudentItem): StudentPersonalData | null {
  const raw = student.student_personal_data;
  if (!raw) return null;
  return Array.isArray(raw) ? raw[0] ?? null : raw;
}

export function studentInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('') || 'M'
  );
}

function todayLocalYMD(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

type CreateForm = {
  name: string;
  nis: string;
  nisn: string;
  gender: 'L' | 'P';
  birth_place: string;
  birth_date: string;
  address: string;
  classroom_id: string;
};

const EMPTY_CREATE: CreateForm = {
  name: '',
  nis: '',
  nisn: '',
  gender: 'L',
  birth_place: '',
  birth_date: '',
  address: '',
  classroom_id: NO_CLASS,
};

type EditForm = {
  id: string;
  // Data Pribadi
  name: string;
  nickname: string;
  gender: 'L' | 'P';
  nik: string;
  kk_number: string;
  birth_certificate_number: string;
  birth_place: string;
  birth_date: string;
  religion: Religion | '';
  citizenship: Citizenship | '';
  child_number: string;
  total_siblings: string;
  living_with: LivingWith | '';
  transportation: Transportation | '';
  kk_address: string;
  domicile_address: string;
  sameAsKk: boolean;
  // Akademik
  nis: string;
  nisn: string;
  status: StudentStatus;
  classroom_id: string;
  enrollment_date: string;
  previous_school: string;
  has_kip: boolean;
  kip_number: string;
  // Kesehatan & Minat
  blood_type: BloodType | '';
  height_cm: string;
  weight_kg: string;
  medical_history: string;
  special_needs: string;
  hobby: string;
  special_notes: string;
  // Akun & Password
  username: string;
  password: string;
  must_change_password: boolean;
};

interface SiswaClientProps {
  /** Satu halaman murid yang sudah difilter di server. */
  students: StudentItem[];
  classrooms: { id: string; name: string }[];
  total: number;
  page: number;
  pageSize: number;
  filters: { q: string; kelas: string; status: string };
}

export function SiswaClient({ students, classrooms, total, page, pageSize, filters }: SiswaClientProps) {
  const router = useRouter();
  const [isLoading, startLoading] = React.useTransition();
  const [, setQuery] = useQueryStates(
    { q: parseAsString, kelas: parseAsString, status: parseAsString, page: parseAsInteger, limit: parseAsInteger },
    { history: 'replace', shallow: false, startTransition: startLoading }
  );
  const [search, setSearch] = React.useState(filters.q);
  const [isPending, startTransition] = React.useTransition();
  const [avatarPending, startAvatarTransition] = React.useTransition();

  const [createForm, setCreateForm] = React.useState<CreateForm | null>(null);
  const [editForm, setEditForm] = React.useState<EditForm | null>(null);
  const [editTab, setEditTab] = React.useState<StudentEditTab>('pribadi');
  const [editErrors, setEditErrors] = React.useState<Record<string, string>>({});
  const [avatarUrl, setAvatarUrl] = React.useState<string | null>(null);
  const [showPassword, setShowPassword] = React.useState(false);
  const [confirmRemoveAvatar, setConfirmRemoveAvatar] = React.useState(false);
  const [viewingStudent, setViewingStudent] = React.useState<StudentItem | null>(null);
  const [importOpen, setImportOpen] = React.useState(false);
  const [toDelete, setToDelete] = React.useState<StudentItem | null>(null);
  const [credential, setCredential] = React.useState<{ name: string; login: string; password: string } | null>(null);

  const currentYear = React.useMemo(() => new Date().getFullYear(), []);
  const todayYMD = React.useMemo(() => todayLocalYMD(), []);

  const editingStudent = editForm ? students.find((s) => s.id === editForm.id) ?? null : null;
  const activeViewingStudent = viewingStudent
    ? students.find((s) => s.id === viewingStudent.id) ?? viewingStudent
    : null;

  const editBirthDate = editForm?.birth_date ?? '';
  const computedAge = React.useMemo(
    () => (editBirthDate ? calculateAge(editBirthDate) : null),
    [editBirthDate]
  );

  const activeClassroomId = (student: StudentItem) => student.class_students?.[0]?.classrooms?.id ?? NO_CLASS;

  const openEditModal = (student: StudentItem) => {
    setShowPassword(false);
    setConfirmRemoveAvatar(false);
    setEditTab('pribadi');
    setEditErrors({});
    const personal = getStudentPersonalData(student);
    const kkAddr = personal?.kk_address ?? '';
    const domAddr = personal?.domicile_address ?? student.address ?? '';
    const sameAsKk = Boolean(kkAddr) && kkAddr === domAddr;
    const rawLogin = student.profiles?.login_identifier?.trim() || student.nis;
    const initialUsername = rawLogin.includes('@')
      ? suggestStudentUsername(student.profiles?.name ?? '', student.nis)
      : rawLogin.toLowerCase();

    setAvatarUrl(student.profiles?.avatar_url ?? null);
    setEditForm({
      id: student.id,
      name: student.profiles?.name ?? '',
      nickname: student.nickname ?? '',
      gender: student.gender === 'P' ? 'P' : 'L',
      nik: personal?.nik ?? '',
      kk_number: personal?.kk_number ?? '',
      birth_certificate_number: personal?.birth_certificate_number ?? '',
      birth_place: student.birth_place ?? '',
      birth_date: student.birth_date ?? '',
      religion: (personal?.religion ?? '') as Religion | '',
      citizenship: (personal?.citizenship ?? 'WNI') as Citizenship | '',
      child_number: personal?.child_number !== null && personal?.child_number !== undefined ? String(personal.child_number) : '',
      total_siblings:
        personal?.total_siblings !== null && personal?.total_siblings !== undefined
          ? String(personal.total_siblings)
          : '',
      living_with: (personal?.living_with ?? '') as LivingWith | '',
      transportation: (personal?.transportation ?? '') as Transportation | '',
      kk_address: kkAddr,
      domicile_address: domAddr,
      sameAsKk,
      nis: student.nis,
      nisn: student.nisn ?? '',
      status: resolveStudentStatus(student.status, student.is_active),
      classroom_id: activeClassroomId(student),
      enrollment_date: student.enrollment_date ?? '',
      previous_school: student.previous_school ?? '',
      has_kip: student.has_kip ?? false,
      kip_number: student.kip_number ?? '',
      blood_type: (personal?.blood_type ?? '') as BloodType | '',
      height_cm: personal?.height_cm !== null && personal?.height_cm !== undefined ? String(personal.height_cm) : '',
      weight_kg: personal?.weight_kg !== null && personal?.weight_kg !== undefined ? String(personal.weight_kg) : '',
      medical_history: personal?.medical_history ?? '',
      special_needs: personal?.special_needs ?? '',
      hobby: student.hobby ?? '',
      special_notes: student.special_notes ?? '',
      username: initialUsername,
      password: '',
      must_change_password: student.profiles?.must_change_password ?? false,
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

  const clearAvatarPreview = () => {
    if (avatarPreviewRef.current) {
      URL.revokeObjectURL(avatarPreviewRef.current);
      avatarPreviewRef.current = null;
    }
    setAvatarPreviewUrl(null);
  };

  React.useEffect(
    () => () => {
      if (avatarPreviewRef.current) {
        URL.revokeObjectURL(avatarPreviewRef.current);
        avatarPreviewRef.current = null;
      }
    },
    []
  );

  const closeEdit = () => {
    if (isAvatarUploading) return;
    clearAvatarPreview();
    resetAvatarUpload();
    setShowPassword(false);
    setConfirmRemoveAvatar(false);
    setEditTab('pribadi');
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
    formData.append('studentId', targetId);
    formData.append('file', file);
    const res = await uploadAvatar<{ avatar_url: string }>('/api/uploads/student-avatar', formData, {
      fileName: file.name,
      uploadingLabel: 'Mengunggah foto murid…',
      processingLabel: 'Menyimpan foto murid…',
    });

    clearAvatarPreview();
    if (res.cancelled) {
      toast.info('Unggahan foto profil dibatalkan.');
      return;
    }
    if (res.success) {
      setAvatarUrl(res.data.avatar_url);
      toast.success(res.message ?? 'Foto profil murid berhasil diperbarui.');
      router.refresh();
    } else {
      toast.error(res.error);
    }
  };

  const handleRemoveAvatar = () => {
    if (!editForm) return;
    const targetId = editForm.id;
    startAvatarTransition(async () => {
      const res = await removeStudentAvatarAction(targetId);
      if (res.success) {
        setAvatarUrl(null);
        setConfirmRemoveAvatar(false);
        toast.success(res.message ?? 'Foto profil murid berhasil dihapus permanen.');
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm) return;
    const studentName = createForm.name;
    startTransition(async () => {
      const res = await createStudentAction({
        name: createForm.name,
        nis: createForm.nis,
        nisn: createForm.nisn || null,
        gender: createForm.gender,
        birth_place: createForm.birth_place,
        birth_date: createForm.birth_date,
        address: createForm.address || null,
        classroom_id: createForm.classroom_id === NO_CLASS ? null : createForm.classroom_id,
      });
      if (res.success) {
        toast.success(res.message);
        setCreateForm(null);
        setCredential({ name: studentName, login: res.data.login, password: res.data.initialPassword });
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

    const childNumParsed = parseOptionalNumeric(editForm.child_number, false);
    const siblingsParsed = parseOptionalNumeric(editForm.total_siblings, false);
    const heightParsed = parseOptionalNumeric(editForm.height_cm, false);
    const weightParsed = parseOptionalNumeric(editForm.weight_kg, true);

    const localErrors: Record<string, string> = {};
    if (!childNumParsed.ok) localErrors.child_number = 'Urutan anak harus bilangan bulat.';
    if (!siblingsParsed.ok) localErrors.total_siblings = 'Jumlah saudara harus bilangan bulat.';
    if (!heightParsed.ok) localErrors.height_cm = 'Tinggi badan harus bilangan bulat (cm).';
    if (!weightParsed.ok) localErrors.weight_kg = 'Berat badan harus berupa angka (kg).';
    if (Object.keys(localErrors).length > 0) {
      setEditErrors(localErrors);
      setEditTab(getStudentEditErrorTab(Object.keys(localErrors)));
      toast.error('Periksa kolom angka yang belum valid.');
      return;
    }

    const finalDomicile = editForm.sameAsKk ? editForm.kk_address : editForm.domicile_address;
    startTransition(async () => {
      const res = await updateStudentAction({
        id: editForm.id,
        name: editForm.name,
        nickname: editForm.nickname || null,
        gender: editForm.gender,
        nik: editForm.nik || null,
        kk_number: editForm.kk_number || null,
        birth_certificate_number: editForm.birth_certificate_number || null,
        birth_place: editForm.birth_place,
        birth_date: editForm.birth_date,
        religion: editForm.religion || null,
        citizenship: editForm.citizenship || null,
        child_number: childNumParsed.ok ? childNumParsed.value : null,
        total_siblings: siblingsParsed.ok ? siblingsParsed.value : null,
        living_with: editForm.living_with || null,
        transportation: editForm.transportation || null,
        kk_address: editForm.kk_address || null,
        domicile_address: finalDomicile || null,
        nis: editForm.nis,
        nisn: editForm.nisn || null,
        status: editForm.status,
        classroom_id: editForm.classroom_id === NO_CLASS ? null : editForm.classroom_id,
        enrollment_date: editForm.enrollment_date || null,
        previous_school: editForm.previous_school || null,
        has_kip: editForm.has_kip,
        kip_number: editForm.has_kip ? editForm.kip_number || null : null,
        blood_type: editForm.blood_type || null,
        height_cm: heightParsed.ok ? heightParsed.value : null,
        weight_kg: weightParsed.ok ? weightParsed.value : null,
        medical_history: editForm.medical_history || null,
        special_needs: editForm.special_needs || null,
        hobby: editForm.hobby || null,
        special_notes: editForm.special_notes || null,
        username: editForm.username,
        password: editForm.password || null,
        must_change_password: editForm.must_change_password,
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
          setEditTab(getStudentEditErrorTab(errKeys));
        }
        toast.error(res.error);
      }
    });
  };

  const savePasswordOnly = () => {
    if (!editForm) return;
    startTransition(async () => {
      const res = await updateStudentPasswordAction({ id: editForm.id, password: editForm.password });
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
      const res = await deleteStudentAction(toDelete.id);
      if (res.success) {
        toast.success(res.message);
        router.refresh();
      } else toast.error(res.error);
      setToDelete(null);
    });
  };

  const columns: ZebraColumn<StudentItem>[] = [
    {
      header: 'Nama Lengkap Murid',
      cardSlot: 'title',
      cell: (item) => {
        const loginId = item.profiles?.login_identifier;
        const hasCustomUsername = Boolean(loginId && loginId !== item.nis && !loginId.includes('@'));
        return (
          <div className="flex items-center gap-2.5 min-w-0">
            <Avatar size="sm" className="shrink-0">
              {item.profiles?.avatar_url && <AvatarImage src={item.profiles.avatar_url} alt="" />}
              <AvatarFallback className="text-[10px]">{studentInitials(item.profiles?.name ?? '')}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <span className="font-semibold text-xs text-foreground block truncate">
                {item.profiles?.name || 'Tanpa Nama'}
              </span>
              <span className="text-[11px] text-muted-foreground block truncate">
                {hasCustomUsername ? `@${loginId} · ` : ''}
                {item.gender === 'L' ? 'Laki-laki' : 'Perempuan'} • {item.birth_place || '-'},{' '}
                {item.birth_date || '-'}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      header: 'NIS / NISN',
      mobileLabel: 'NIS / NISN',
      isMono: true,
      cell: (item) => (
        <div className="flex flex-wrap items-baseline gap-x-1.5 lg:block">
          <span className="font-mono text-xs font-bold text-primary lg:block">{item.nis}</span>
          <span className="font-mono text-[10px] text-muted-foreground">{item.nisn || 'NISN: -'}</span>
        </div>
      ),
    },
    {
      header: 'Rombongan Belajar',
      mobileLabel: 'Rombel',
      cell: (item) => {
        const activeRoom = item.class_students?.[0]?.classrooms?.name;
        return activeRoom ? (
          <Badge variant="outline" className="border-primary/40 text-primary font-mono text-[11px] max-w-full truncate">
            {activeRoom}
          </Badge>
        ) : (
          <span className="text-xs text-muted-foreground italic">Belum Ada Rombel</span>
        );
      },
    },
    {
      header: 'Status',
      cell: (item) => {
        const status = resolveStudentStatus(item.status, item.is_active);
        const meta = STUDENT_STATUS_META[status];
        return (
          <Badge variant="outline" className={cn('text-[10px] font-medium gap-1.5', meta.badgeClass)}>
            <span className={cn('size-1.5 rounded-full', meta.dotClass)} />
            {meta.label}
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
              aria-label={`Aksi murid ${item.profiles?.name ?? ''}`}
            >
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuLabel>Aksi Murid</DropdownMenuLabel>
            <DropdownMenuItem onClick={() => setViewingStudent(item)} className="cursor-pointer">
              <Eye className="size-3.5 mr-2" />
              Lihat Detail
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => openEditModal(item)} className="cursor-pointer">
              <Pencil className="size-3.5 mr-2" />
              Edit Murid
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

  const activeEditStatusMeta = editForm ? STUDENT_STATUS_META[editForm.status] : null;
  const editActiveRoomName =
    editForm && editForm.classroom_id !== NO_CLASS
      ? classrooms.find((c) => c.id === editForm.classroom_id)?.name ?? null
      : null;
  const linkedParents = (editingStudent?.parent_students ?? []).filter((ps) => ps.parents?.profiles?.name);
  const editErrorKeys = Object.keys(editErrors).filter((k) => Boolean(editErrors[k]));
  const hasEditAkademikErrors = editErrorKeys.some((k) => STUDENT_AKADEMIK_ERROR_KEYS.has(k));
  const hasEditKesehatanErrors = editErrorKeys.some((k) => STUDENT_KESEHATAN_ERROR_KEYS.has(k));
  const hasEditAkunErrors = editErrorKeys.some((k) => STUDENT_AKUN_ERROR_KEYS.has(k));
  const hasEditPribadiErrors = editErrorKeys.some(
    (k) =>
      !STUDENT_AKADEMIK_ERROR_KEYS.has(k) &&
      !STUDENT_KESEHATAN_ERROR_KEYS.has(k) &&
      !STUDENT_AKUN_ERROR_KEYS.has(k)
  );

  return (
    <div className="space-y-4">
      <AdminTableToolbar
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setQuery({ q: val || null, page: null }, { limitUrlUpdates: debounce(300) });
        }}
        searchPlaceholder="Cari NIS, NISN, username, atau nama murid..."
        searchAriaLabel="Cari murid"
        filters={
          <>
            <Select value={filters.kelas} onValueChange={(v) => setQuery({ kelas: v === 'all' ? null : v, page: null })}>
              <SelectTrigger className="min-w-0 flex-1 sm:flex-none sm:w-[155px] text-xs h-9" aria-label="Filter kelas murid">
                <SelectValue placeholder="Semua Kelas" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Kelas</SelectItem>
                {classrooms.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={filters.status} onValueChange={(v) => setQuery({ status: v === 'all' ? null : v, page: null })}>
              <SelectTrigger className="min-w-0 flex-1 sm:flex-none sm:w-[140px] text-xs h-9" aria-label="Filter status murid">
                <SelectValue placeholder="Semua Status" />
              </SelectTrigger>
              <SelectContent>
                {STATUS_FILTER_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        }
        actions={
          <>
            <Button variant="outline" size="sm" className="h-9 flex-1 sm:flex-none gap-1.5 text-xs" onClick={() => setImportOpen(true)}>
              <Upload className="size-3.5" /> Import
            </Button>
            <Button size="sm" className="h-9 flex-1 sm:flex-none gap-1.5 text-xs" onClick={() => setCreateForm({ ...EMPTY_CREATE })}>
              <Plus className="size-3.5" /> Tambah Murid
            </Button>
          </>
        }
      />

      <div aria-busy={isLoading} className={cn('space-y-3 transition-opacity', isLoading && 'opacity-60')}>
        <ZebraDataTable
          data={students}
          columns={columns}
          keyExtractor={(s) => s.id}
          emptyText="Tidak ada data murid yang sesuai."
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

      {/* Dialog lihat detail murid (read-only + avatar zoom) */}
      <StudentDetailDialog
        student={activeViewingStudent}
        open={activeViewingStudent !== null}
        onOpenChange={(open) => !open && setViewingStudent(null)}
        onEdit={(s) => {
          setViewingStudent(null);
          openEditModal(s);
        }}
      />

      {/* Dialog edit data murid (4 tab: Data Pribadi, Akademik, Kesehatan & Minat, Akun & Password) */}
      <Dialog open={editForm !== null} onOpenChange={(open) => !open && closeEdit()}>
        <DialogContent className="sm:max-w-3xl max-h-[90vh] flex flex-col gap-0 p-0 overflow-hidden">
          <Tabs value={editTab} onValueChange={(v) => setEditTab(v as StudentEditTab)} className="flex-1 min-h-0 gap-0">
            <DialogHeader className="shrink-0 gap-3.5 border-b border-border px-5 pt-4 pb-3">
              <DialogTitle className="sr-only">Edit Data Murid</DialogTitle>
              <DialogDescription className="sr-only">
                Perbarui foto profil, biodata pribadi, akademik, kesehatan, dan akun murid.
              </DialogDescription>
              {editForm && editingStudent && activeEditStatusMeta && (
                <div className="space-y-2.5 pr-7 text-left">
                  <div className="flex items-start sm:items-center gap-3.5">
                    <AvatarPhotoPicker
                      size="md"
                      src={avatarUrl}
                      previewOverrideSrc={avatarPreviewUrl}
                      uploadProgress={avatarProgress}
                      name={editForm.name || 'Murid'}
                      fallback={studentInitials(editForm.name)}
                      pending={avatarPending || isAvatarUploading}
                      onSelectFile={handleAvatarFileSelect}
                      onRequestRemove={() => setConfirmRemoveAvatar(true)}
                      ariaLabel="Ubah foto profil murid"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-sm sm:text-base font-semibold text-foreground truncate">
                        {editForm.name || 'Tanpa Nama'}
                      </p>
                      <p className="text-[11px] sm:text-xs text-muted-foreground font-mono truncate">
                        @{editForm.username || '-'} · NIS {editForm.nis || '-'}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <Badge variant="outline" className={cn('text-[10px] gap-1.5', activeEditStatusMeta.badgeClass)}>
                          <span className={cn('size-1.5 rounded-full', activeEditStatusMeta.dotClass)} />
                          {activeEditStatusMeta.label}
                        </Badge>
                        {editActiveRoomName && (
                          <Badge variant="outline" className="border-primary/40 text-primary font-mono text-[10px]">
                            {editActiveRoomName}
                          </Badge>
                        )}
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
              )}

              {editForm && editingStudent && (
                <div className="w-full shrink-0 overflow-x-auto overflow-y-hidden sm:overflow-visible">
                  <TabsList className="flex w-max min-w-full sm:grid sm:w-full sm:grid-cols-4">
                    <TabsTrigger value="pribadi" className="text-xs px-3 gap-1.5 whitespace-nowrap">
                      Data Pribadi
                      {hasEditPribadiErrors && (
                        <span className="size-1.5 rounded-full bg-destructive shrink-0" aria-hidden="true" />
                      )}
                    </TabsTrigger>
                    <TabsTrigger value="akademik" className="text-xs px-3 gap-1.5 whitespace-nowrap">
                      Akademik
                      {hasEditAkademikErrors && (
                        <span className="size-1.5 rounded-full bg-destructive shrink-0" aria-hidden="true" />
                      )}
                    </TabsTrigger>
                    <TabsTrigger value="kesehatan" className="text-xs px-3 gap-1.5 whitespace-nowrap">
                      Kesehatan & Minat
                      {hasEditKesehatanErrors && (
                        <span className="size-1.5 rounded-full bg-destructive shrink-0" aria-hidden="true" />
                      )}
                    </TabsTrigger>
                    <TabsTrigger value="akun" className="text-xs px-3 gap-1.5 whitespace-nowrap">
                      Akun & Password
                      {hasEditAkunErrors && (
                        <span className="size-1.5 rounded-full bg-destructive shrink-0" aria-hidden="true" />
                      )}
                    </TabsTrigger>
                  </TabsList>
                </div>
              )}
            </DialogHeader>

            {editForm && editingStudent && (
              <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">
                <form id="edit-student-form" noValidate onSubmit={handleEditSubmit}>
                  {/* TAB 1: DATA PRIBADI */}
                  <TabsContent value="pribadi" className="space-y-4">
                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label htmlFor="student-name" className="text-xs">
                          Nama Lengkap <span className="text-destructive">*</span>
                        </Label>
                        <Input
                          id="student-name"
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
                        <Label htmlFor="student-nickname" className="text-xs">Nama Panggilan (opsional)</Label>
                        <Input
                          id="student-nickname"
                          maxLength={50}
                          className="h-9 text-xs"
                          placeholder="Contoh: Fajar"
                          value={editForm.nickname}
                          onChange={(e) => setEditForm({ ...editForm, nickname: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">
                          Jenis Kelamin <span className="text-destructive">*</span>
                        </Label>
                        <Select
                          value={editForm.gender}
                          onValueChange={(v) => setEditForm({ ...editForm, gender: v as 'L' | 'P' })}
                        >
                          <SelectTrigger className="h-9 text-xs w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {GENDER_OPTIONS.map((g) => (
                              <SelectItem key={g.value} value={g.value}>
                                {g.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="student-nik" className="text-xs">NIK Anak (16 digit)</Label>
                        <Input
                          id="student-nik"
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
                      <div className="space-y-1">
                        <Label htmlFor="student-kk" className="text-xs">No. Kartu Keluarga / KK (16 digit)</Label>
                        <Input
                          id="student-kk"
                          inputMode="numeric"
                          pattern="\d{16}"
                          maxLength={16}
                          title="Nomor KK terdiri dari 16 digit angka"
                          className="h-9 text-xs font-mono"
                          placeholder="3276xxxxxxxxxxxx"
                          value={editForm.kk_number}
                          onChange={(e) => setEditForm({ ...editForm, kk_number: e.target.value.replace(/\D/g, '') })}
                        />
                        <InlineError message={editErrors.kk_number} />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="student-akta" className="text-xs">No. Registrasi Akta Lahir</Label>
                        <Input
                          id="student-akta"
                          maxLength={60}
                          className="h-9 text-xs font-mono"
                          placeholder="Opsional"
                          value={editForm.birth_certificate_number}
                          onChange={(e) =>
                            setEditForm({ ...editForm, birth_certificate_number: e.target.value })
                          }
                        />
                      </div>
                    </div>

                    {/* Tempat, Tanggal Lahir & Umur Otomatis */}
                    <div className="grid gap-3.5 sm:grid-cols-3">
                      <div className="space-y-1">
                        <Label htmlFor="student-birth-place" className="text-xs">
                          Tempat Lahir <span className="text-destructive">*</span>
                        </Label>
                        <Input
                          id="student-birth-place"
                          required
                          minLength={2}
                          maxLength={100}
                          className="h-9 text-xs"
                          value={editForm.birth_place}
                          onChange={(e) => setEditForm({ ...editForm, birth_place: e.target.value })}
                        />
                        <InlineError message={editErrors.birth_place} />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="student-birth-date" className="text-xs">
                          Tanggal Lahir <span className="text-destructive">*</span>
                        </Label>
                        <DatePicker
                          id="student-birth-date"
                          required
                          value={editForm.birth_date}
                          onChange={(val) => setEditForm({ ...editForm, birth_date: val })}
                          className="h-9"
                          startYear={currentYear - 20}
                          endYear={currentYear}
                          max={todayYMD}
                          defaultMonth={`${currentYear - 8}-07-01`}
                          placeholder="Pilih tanggal lahir"
                        />
                        <InlineError message={editErrors.birth_date} />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="student-age" className="text-xs">Umur (Otomatis)</Label>
                        <Input
                          id="student-age"
                          readOnly
                          disabled
                          className="h-9 text-xs bg-muted/50 text-foreground disabled:opacity-100"
                          value={computedAge ? computedAge.label : 'Isi tanggal lahir'}
                        />
                      </div>
                    </div>

                    <div className="grid gap-3.5 sm:grid-cols-2 md:grid-cols-4">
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
                        <Label className="text-xs">Kewarganegaraan</Label>
                        <Select
                          value={editForm.citizenship || EMPTY_SELECT}
                          onValueChange={(v) =>
                            setEditForm({
                              ...editForm,
                              citizenship: v === EMPTY_SELECT ? '' : (v as Citizenship),
                            })
                          }
                        >
                          <SelectTrigger className="h-9 text-xs w-full">
                            <SelectValue placeholder="Pilih" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={EMPTY_SELECT}>— Belum diisi —</SelectItem>
                            {CITIZENSHIP_VALUES.map((c) => (
                              <SelectItem key={c} value={c}>
                                {c}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="student-child-num" className="text-xs">Anak ke-</Label>
                        <Input
                          id="student-child-num"
                          type="number"
                          min={1}
                          max={20}
                          className="h-9 text-xs font-mono"
                          placeholder="1"
                          value={editForm.child_number}
                          onChange={(e) => setEditForm({ ...editForm, child_number: e.target.value })}
                        />
                        <InlineError message={editErrors.child_number} />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="student-siblings" className="text-xs">Jumlah Saudara</Label>
                        <Input
                          id="student-siblings"
                          type="number"
                          min={0}
                          max={20}
                          className="h-9 text-xs font-mono"
                          placeholder="0"
                          value={editForm.total_siblings}
                          onChange={(e) => setEditForm({ ...editForm, total_siblings: e.target.value })}
                        />
                        <InlineError message={editErrors.total_siblings} />
                      </div>
                    </div>

                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label className="text-xs">Jenis Tinggal</Label>
                        <Select
                          value={editForm.living_with || EMPTY_SELECT}
                          onValueChange={(v) =>
                            setEditForm({
                              ...editForm,
                              living_with: v === EMPTY_SELECT ? '' : (v as LivingWith),
                            })
                          }
                        >
                          <SelectTrigger className="h-9 text-xs w-full">
                            <SelectValue placeholder="Pilih jenis tinggal" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={EMPTY_SELECT}>— Belum diisi —</SelectItem>
                            {LIVING_WITH_OPTIONS.map((opt) => (
                              <SelectItem key={opt.value} value={opt.value}>
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Moda Transportasi ke Sekolah</Label>
                        <Select
                          value={editForm.transportation || EMPTY_SELECT}
                          onValueChange={(v) =>
                            setEditForm({
                              ...editForm,
                              transportation: v === EMPTY_SELECT ? '' : (v as Transportation),
                            })
                          }
                        >
                          <SelectTrigger className="h-9 text-xs w-full">
                            <SelectValue placeholder="Pilih transportasi" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={EMPTY_SELECT}>— Belum diisi —</SelectItem>
                            {TRANSPORTATION_OPTIONS.map((opt) => (
                              <SelectItem key={opt.value} value={opt.value}>
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {/* Alamat KK & Domisili */}
                    <div className="space-y-3 rounded-lg border border-border/80 bg-muted/20 p-3.5">
                      <div className="space-y-1">
                        <Label htmlFor="student-kk-address" className="text-xs">Alamat Sesuai Kartu Keluarga (KK)</Label>
                        <Textarea
                          id="student-kk-address"
                          maxLength={500}
                          className="text-xs min-h-16 bg-background"
                          placeholder="Jalan, RT/RW, Kelurahan, Kecamatan, Kota/Kab, Kode Pos"
                          value={editForm.kk_address}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditForm((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    kk_address: val,
                                    domicile_address: prev.sameAsKk ? val : prev.domicile_address,
                                  }
                                : prev
                            );
                          }}
                        />
                      </div>
                      <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
                        <Checkbox
                          checked={editForm.sameAsKk}
                          onCheckedChange={(checked) => {
                            const isSame = checked === true;
                            setEditForm((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    sameAsKk: isSame,
                                    domicile_address: isSame ? prev.kk_address : prev.domicile_address,
                                  }
                                : prev
                            );
                          }}
                        />
                        <span>Alamat domisili sama dengan alamat KK</span>
                      </label>
                      <div className="space-y-1">
                        <Label htmlFor="student-domicile-address" className="text-xs">Alamat Domisili</Label>
                        <Textarea
                          id="student-domicile-address"
                          maxLength={500}
                          disabled={editForm.sameAsKk}
                          className="text-xs min-h-16 bg-background disabled:opacity-70"
                          placeholder="Alamat tempat tinggal murid saat ini"
                          value={editForm.sameAsKk ? editForm.kk_address : editForm.domicile_address}
                          onChange={(e) => setEditForm({ ...editForm, domicile_address: e.target.value })}
                        />
                      </div>
                    </div>
                  </TabsContent>

                  {/* TAB 2: AKADEMIK */}
                  <TabsContent value="akademik" className="space-y-4">
                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label className="text-xs">Status Murid</Label>
                        <Select
                          value={editForm.status}
                          onValueChange={(v) => setEditForm({ ...editForm, status: v as StudentStatus })}
                        >
                          <SelectTrigger className="h-9 text-xs w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {STUDENT_STATUS_VALUES.map((s) => (
                              <SelectItem key={s} value={s}>
                                {STUDENT_STATUS_META[s].label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {editForm.status !== 'aktif' && (
                          <p className="text-[11px] text-amber-600 dark:text-amber-400">
                            Status selain Aktif Belajar akan menonaktifkan akses login murid.
                          </p>
                        )}
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Rombongan Belajar</Label>
                        <Select
                          value={editForm.classroom_id}
                          onValueChange={(v) => setEditForm({ ...editForm, classroom_id: v })}
                        >
                          <SelectTrigger className="h-9 text-xs w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={NO_CLASS}>Tanpa rombel</SelectItem>
                            {classrooms.map((c) => (
                              <SelectItem key={c.id} value={c.id}>
                                {c.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="student-nis" className="text-xs">
                          NIS (Nomor Induk Sekolah) <span className="text-destructive">*</span>
                        </Label>
                        <Input
                          id="student-nis"
                          required
                          minLength={4}
                          maxLength={30}
                          className="h-9 text-xs font-mono"
                          value={editForm.nis}
                          onChange={(e) => setEditForm({ ...editForm, nis: e.target.value })}
                        />
                        <InlineError message={editErrors.nis} />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="student-nisn" className="text-xs">NISN (10 digit, opsional)</Label>
                        <Input
                          id="student-nisn"
                          inputMode="numeric"
                          pattern="\d{10}"
                          maxLength={10}
                          title="NISN terdiri dari 10 digit angka"
                          className="h-9 text-xs font-mono"
                          placeholder="0012345678"
                          value={editForm.nisn}
                          onChange={(e) => setEditForm({ ...editForm, nisn: e.target.value.replace(/\D/g, '') })}
                        />
                        <InlineError message={editErrors.nisn} />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="student-enrollment-date" className="text-xs">Tanggal Masuk Sekolah</Label>
                        <DatePicker
                          id="student-enrollment-date"
                          value={editForm.enrollment_date}
                          onChange={(val) => setEditForm({ ...editForm, enrollment_date: val })}
                          className="h-9"
                          startYear={currentYear - 10}
                          endYear={currentYear}
                          max={todayYMD}
                          placeholder="Pilih tanggal masuk"
                        />
                        <InlineError message={editErrors.enrollment_date} />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="student-prev-school" className="text-xs">Asal Sekolah (TK / RA / SD)</Label>
                        <Input
                          id="student-prev-school"
                          maxLength={120}
                          className="h-9 text-xs"
                          placeholder="Contoh: TKIT Al-Falah Depok"
                          value={editForm.previous_school}
                          onChange={(e) => setEditForm({ ...editForm, previous_school: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="space-y-3 rounded-lg border border-border/80 bg-muted/20 p-3.5">
                      <label className="flex items-start gap-2.5 text-xs cursor-pointer">
                        <Checkbox
                          className="mt-0.5"
                          checked={editForm.has_kip}
                          onCheckedChange={(checked) =>
                            setEditForm({
                              ...editForm,
                              has_kip: checked === true,
                              kip_number: checked === true ? editForm.kip_number : '',
                            })
                          }
                        />
                        <span>
                          <span className="block font-medium text-foreground">Penerima KIP / PIP</span>
                          <span className="block text-[11px] text-muted-foreground">
                            Centang bila murid terdaftar sebagai penerima Kartu Indonesia Pintar / Program Indonesia Pintar.
                          </span>
                        </span>
                      </label>
                      {editForm.has_kip && (
                        <div className="space-y-1 sm:max-w-xs">
                          <Label htmlFor="student-kip-number" className="text-xs">Nomor KIP / PIP</Label>
                          <Input
                            id="student-kip-number"
                            maxLength={40}
                            className="h-9 text-xs font-mono bg-background"
                            placeholder="Nomor kartu KIP/PIP"
                            value={editForm.kip_number}
                            onChange={(e) => setEditForm({ ...editForm, kip_number: e.target.value })}
                          />
                          <InlineError message={editErrors.kip_number} />
                        </div>
                      )}
                    </div>

                    {/* Ringkasan Wali Murid Tertaut */}
                    <div className="space-y-2 rounded-lg border border-border/80 p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-foreground">Wali Murid Tertaut</p>
                        <Button asChild type="button" variant="outline" size="sm" className="h-7 text-[11px]">
                          <Link href="/dashboard/admin/wali-murid">Kelola di Wali Murid</Link>
                        </Button>
                      </div>
                      {linkedParents.length === 0 ? (
                        <p className="text-[11px] text-muted-foreground italic">
                          Belum ada wali murid yang ditautkan. Tautkan melalui menu Data Wali Murid.
                        </p>
                      ) : (
                        <div className="grid gap-2 sm:grid-cols-2">
                          {linkedParents.map((ps, idx) => (
                            <div
                              key={ps.parents?.id ?? idx}
                              className="rounded-md border border-border bg-muted/20 px-3 py-2 text-xs"
                            >
                              <div className="flex flex-wrap items-center gap-1.5 font-medium text-foreground">
                                <span>{ps.parents?.profiles?.name}</span>
                                <Badge variant="outline" className="text-[10px] capitalize font-normal">
                                  {ps.relationship}
                                </Badge>
                                {ps.is_primary && (
                                  <Badge
                                    variant="secondary"
                                    className="text-[10px] gap-1 font-normal"
                                  >
                                    <Star className="size-2.5 fill-amber-500 text-amber-500" />
                                    Utama
                                  </Badge>
                                )}
                              </div>
                              <p className="text-[11px] text-muted-foreground font-mono mt-0.5">
                                {ps.parents?.profiles?.phone || '-'}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </TabsContent>

                  {/* TAB 3: KESEHATAN & MINAT */}
                  <TabsContent value="kesehatan" className="space-y-4">
                    <div className="grid gap-3.5 sm:grid-cols-3">
                      <div className="space-y-1">
                        <Label className="text-xs">Golongan Darah</Label>
                        <Select
                          value={editForm.blood_type || EMPTY_SELECT}
                          onValueChange={(v) =>
                            setEditForm({ ...editForm, blood_type: v === EMPTY_SELECT ? '' : (v as BloodType) })
                          }
                        >
                          <SelectTrigger className="h-9 text-xs w-full">
                            <SelectValue placeholder="Pilih gol. darah" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={EMPTY_SELECT}>— Belum diisi —</SelectItem>
                            {BLOOD_TYPE_OPTIONS.map((b) => (
                              <SelectItem key={b.value} value={b.value}>
                                {b.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="student-height" className="text-xs">Tinggi Badan (cm)</Label>
                        <Input
                          id="student-height"
                          type="number"
                          min={50}
                          max={220}
                          className="h-9 text-xs font-mono"
                          placeholder="Contoh: 120"
                          value={editForm.height_cm}
                          onChange={(e) => setEditForm({ ...editForm, height_cm: e.target.value })}
                        />
                        <InlineError message={editErrors.height_cm} />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="student-weight" className="text-xs">Berat Badan (kg)</Label>
                        <Input
                          id="student-weight"
                          type="number"
                          step="0.1"
                          min={5}
                          max={150}
                          className="h-9 text-xs font-mono"
                          placeholder="Contoh: 24.5"
                          value={editForm.weight_kg}
                          onChange={(e) => setEditForm({ ...editForm, weight_kg: e.target.value })}
                        />
                        <InlineError message={editErrors.weight_kg} />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="student-medical" className="text-xs">Riwayat Kesehatan / Alergi (opsional)</Label>
                      <Textarea
                        id="student-medical"
                        maxLength={500}
                        className="text-xs min-h-20"
                        placeholder="Contoh: Alergi makanan laut, asma ringan, atau kosongkan bila tidak ada"
                        value={editForm.medical_history}
                        onChange={(e) => setEditForm({ ...editForm, medical_history: e.target.value })}
                      />
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="student-special-needs" className="text-xs">Kebutuhan Khusus (opsional)</Label>
                      <Input
                        id="student-special-needs"
                        maxLength={200}
                        className="h-9 text-xs"
                        placeholder="Kosongkan bila tidak ada"
                        value={editForm.special_needs}
                        onChange={(e) => setEditForm({ ...editForm, special_needs: e.target.value })}
                      />
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="student-hobby" className="text-xs">Hobi / Minat (opsional)</Label>
                      <Input
                        id="student-hobby"
                        maxLength={200}
                        className="h-9 text-xs"
                        placeholder="Contoh: Membaca, Memanah, Menggambar, Robotic"
                        value={editForm.hobby}
                        onChange={(e) => setEditForm({ ...editForm, hobby: e.target.value })}
                      />
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="student-notes" className="text-xs">Catatan Khusus / Bakat (opsional)</Label>
                      <Textarea
                        id="student-notes"
                        maxLength={1000}
                        className="text-xs min-h-20"
                        placeholder="Catatan pembinaan, bakat menonjol, atau informasi tambahan untuk wali kelas"
                        value={editForm.special_notes}
                        onChange={(e) => setEditForm({ ...editForm, special_notes: e.target.value })}
                      />
                    </div>
                  </TabsContent>

                  {/* TAB 4: AKUN & PASSWORD (tanpa Reset Password) */}
                  <TabsContent value="akun" className="space-y-4">
                    <div className="space-y-1">
                      <Label htmlFor="student-username" className="text-xs">
                        Username (untuk login) <span className="text-destructive">*</span>
                      </Label>
                      <div className="flex flex-wrap items-center gap-2">
                        <Input
                          id="student-username"
                          required
                          minLength={3}
                          maxLength={30}
                          autoComplete="off"
                          className="h-9 text-xs font-mono flex-1 min-w-[180px]"
                          placeholder="contoh: ahmad.fajar"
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
                              username: suggestStudentUsername(editForm.name, editForm.nis),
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
                              username: editForm.nis.toLowerCase().replace(/[^a-z0-9._-]/g, ''),
                            })
                          }
                        >
                          Pakai NIS
                        </Button>
                      </div>
                      <InlineError message={editErrors.username} />
                      <p className="text-[11px] text-muted-foreground">
                        3–30 karakter (huruf kecil, angka, titik, garis bawah, strip) dan unik lintas seluruh pengguna.
                        Murid dapat login menggunakan Username ini maupun NIS (<code className="font-mono">{editForm.nis}</code>).
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <Label htmlFor="student-password" className="text-xs">Password baru (opsional)</Label>
                        {editForm.password.length > 0 && (
                          <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                            {editForm.password.length}/72 karakter
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1 min-w-0">
                          <Input
                            id="student-password"
                            name="student-new-password"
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
                          Murid diminta membuat password baru saat login berikutnya.
                        </span>
                      </span>
                    </label>
                  </TabsContent>
                </form>
              </div>
            )}
          </Tabs>

          <DialogFooter className="shrink-0 border-t border-border px-5 py-3">
            <Button type="button" variant="outline" size="sm" className="text-xs" onClick={closeEdit}>
              Batal
            </Button>
            <Button type="submit" form="edit-student-form" size="sm" className="text-xs" disabled={isPending}>
              {isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Konfirmasi hapus permanen foto profil murid */}
      <ConfirmDialog
        open={confirmRemoveAvatar}
        onOpenChange={setConfirmRemoveAvatar}
        title="Hapus foto profil permanen?"
        description="Foto profil murid akan dihapus permanen dari penyimpanan Supabase Storage dan tidak dapat dikembalikan."
        confirmLabel={avatarPending ? 'Menghapus...' : 'Ya, Hapus Permanen'}
        variant="destructive"
        onConfirm={handleRemoveAvatar}
      />

      {/* Dialog tambah murid (ringkas) */}
      <Dialog open={createForm !== null} onOpenChange={(open) => !open && setCreateForm(null)}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">Tambah Murid</DialogTitle>
            <DialogDescription className="text-xs">
              Akun murid dibuat otomatis. Login memakai NIS; password awal ditampilkan sekali setelah disimpan.
            </DialogDescription>
          </DialogHeader>

          {createForm && (
            <form onSubmit={handleCreateSubmit} className="space-y-3.5 py-2">
              <div className="space-y-1">
                <Label className="text-xs">Nama Lengkap</Label>
                <Input
                  required
                  value={createForm.name}
                  onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                  className="text-xs h-8"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">NIS (Nomor Induk)</Label>
                  <Input
                    required
                    value={createForm.nis}
                    onChange={(e) => setCreateForm({ ...createForm, nis: e.target.value })}
                    className="text-xs h-8 font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">NISN (10 digit)</Label>
                  <Input
                    inputMode="numeric"
                    maxLength={10}
                    value={createForm.nisn}
                    onChange={(e) => setCreateForm({ ...createForm, nisn: e.target.value.replace(/\D/g, '') })}
                    placeholder="0012345678"
                    className="text-xs h-8 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Jenis Kelamin</Label>
                  <Select
                    value={createForm.gender}
                    onValueChange={(v: 'L' | 'P') => setCreateForm({ ...createForm, gender: v })}
                  >
                    <SelectTrigger className="text-xs h-8 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="L">Laki-laki (L)</SelectItem>
                      <SelectItem value="P">Perempuan (P)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Tempat Lahir</Label>
                  <Input
                    required
                    value={createForm.birth_place}
                    onChange={(e) => setCreateForm({ ...createForm, birth_place: e.target.value })}
                    className="text-xs h-8"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Tanggal Lahir</Label>
                <DatePicker
                  required
                  value={createForm.birth_date}
                  onChange={(val) => setCreateForm({ ...createForm, birth_date: val })}
                  className="h-8"
                  startYear={currentYear - 20}
                  endYear={currentYear}
                  max={todayYMD}
                  defaultMonth={`${currentYear - 8}-07-01`}
                  placeholder="Pilih tanggal lahir"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Alamat Tinggal</Label>
                <Input
                  value={createForm.address}
                  onChange={(e) => setCreateForm({ ...createForm, address: e.target.value })}
                  placeholder="Jl. Margonda Raya..."
                  className="text-xs h-8"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Rombongan Belajar</Label>
                <Select
                  value={createForm.classroom_id}
                  onValueChange={(v) => setCreateForm({ ...createForm, classroom_id: v })}
                >
                  <SelectTrigger className="text-xs h-8 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_CLASS}>Tanpa rombel</SelectItem>
                    {classrooms.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <DialogFooter className="pt-2">
                <Button type="button" variant="outline" size="sm" className="text-xs" onClick={() => setCreateForm(null)}>
                  Batal
                </Button>
                <Button type="submit" size="sm" className="text-xs" disabled={isPending}>
                  {isPending ? 'Menyimpan...' : 'Tambah Murid'}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <ExcelImportDialog type="siswa" open={importOpen} onOpenChange={setImportOpen} />

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title="Hapus murid?"
        description={
          toDelete
            ? `${toDelete.profiles?.name ?? 'Murid'} (NIS ${toDelete.nis}) beserta akun dan foto profilnya akan dihapus permanen. Murid yang sudah punya riwayat (presensi, nilai, tabungan, tagihan, dll.) tidak dapat dihapus; ubah statusnya menjadi nonaktif.`
            : undefined
        }
        pending={isPending}
        onConfirm={handleDelete}
      />

      <Dialog open={credential !== null} onOpenChange={(open) => !open && setCredential(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">Kredensial Murid</DialogTitle>
            <DialogDescription className="text-xs">
              Catat sekarang; password hanya tampil sekali. Murid wajib menggantinya saat login pertama.
            </DialogDescription>
          </DialogHeader>
          {credential && (
            <dl className="space-y-2 rounded-md border border-border bg-muted/40 p-3 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Nama</dt>
                <dd className="font-medium">{credential.name}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Login (NIS)</dt>
                <dd className="font-mono">{credential.login}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Password</dt>
                <dd className="font-mono font-bold select-all">{credential.password}</dd>
              </div>
            </dl>
          )}
          <DialogFooter>
            <Button size="sm" className="text-xs" onClick={() => setCredential(null)}>
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
