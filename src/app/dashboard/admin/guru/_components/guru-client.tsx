'use client';

import { ExcelImportDialog } from '@/components/common/excel-import-dialog';
import { DatePicker } from '@/components/common/date-picker';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  ImageUp,
  Loader2,
  MoreHorizontal,
  Pencil,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { TeacherDetailDialog } from './teacher-detail-dialog';
import { ZebraDataTable, type ZebraColumn } from '@/components/common/zebra-data-table';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Menubar } from '@/components/ui/menubar';
import { Textarea } from '@/components/ui/textarea';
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
import { HOMEROOM_POSITION_CODE, PERMISSION_LABELS, isPermission } from '@/constants/permissions';
import {
  BLOOD_TYPE_OPTIONS,
  GENDER_OPTIONS,
  MARITAL_STATUS_OPTIONS,
  RELIGION_VALUES,
  TEACHER_EDUCATION_VALUES,
  TEACHER_EMPLOYMENT_OPTIONS,
  TEACHER_STATUS_META,
  TEACHER_STATUS_VALUES,
  calculateAge,
  calculateTenure,
  composeTeacherFullName,
  resolveTeacherStatus,
  splitFullName,
  suggestUsername,
  type BloodType,
  type MaritalStatus,
  type Religion,
  type TeacherEducation,
  type TeacherEmploymentType,
  type TeacherGender,
  type TeacherStatus,
} from '@/constants/teacher';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { assignTeacherPositionAction, toggleTeacherPositionAction } from '@/actions/position.actions';
import {
  createTeacherAction,
  deleteTeacherAction,
  removeTeacherAvatarAction,
  updateTeacherAction,
  updateTeacherAvatarAction,
  updateTeacherPasswordAction,
} from '@/actions/teacher.actions';
import type { ActionResult } from '@/types/action.types';

export interface TeacherAssignment {
  id: string;
  is_active: boolean;
  positions: {
    id: string;
    code: string;
    name: string;
    is_active: boolean;
    position_permissions: { permission_code: string }[] | null;
  } | null;
  classrooms: { name: string } | null;
  academic_years: { name: string } | null;
}

export interface TeacherPersonalData {
  nik: string | null;
  birth_place: string | null;
  birth_date: string | null;
  religion: string | null;
  marital_status: string | null;
  blood_type: string | null;
  ktp_address: string | null;
  domicile_address: string | null;
  emergency_contact_name: string | null;
  emergency_contact_relation: string | null;
  emergency_contact_phone: string | null;
}

export interface TeacherItem {
  id: string;
  profile_id: string;
  first_name: string | null;
  last_name: string | null;
  title_prefix: string | null;
  title_suffix: string | null;
  gender: string | null;
  nuptk: string;
  status: string | null;
  employment_type: string | null;
  niy: string | null;
  join_date: string | null;
  last_education: string | null;
  education_major: string | null;
  university: string | null;
  specialization: string | null;
  is_certified: boolean;
  nrg: string | null;
  bio: string | null;
  is_active: boolean;
  profiles: {
    name: string;
    email: string | null;
    login_identifier: string;
    phone: string | null;
    avatar_url: string | null;
    must_change_password: boolean;
  } | null;
  teacher_personal_data: TeacherPersonalData | TeacherPersonalData[] | null;
  teacher_positions: TeacherAssignment[] | null;
}

export function getPersonalData(teacher: TeacherItem): TeacherPersonalData | null {
  const raw = teacher.teacher_personal_data;
  if (!raw) return null;
  return Array.isArray(raw) ? raw[0] ?? null : raw;
}

/** Hak akses dari jabatan (tabel position_permissions); wali kelas juga mengelola tabungan rombel yang diampu. */
export function positionAccessLabels(position: TeacherAssignment['positions']): string[] {
  if (!position) return [];
  const labels = (position.position_permissions ?? [])
    .map((pp) => pp.permission_code)
    .filter(isPermission)
    .map((code) => PERMISSION_LABELS[code]);
  if (position.code === HOMEROOM_POSITION_CODE) labels.unshift('Kelola Tabungan Rombel Diampu');
  return labels;
}

export interface PositionOption {
  id: string;
  code: string;
  name: string;
}

export interface ClassroomOption {
  id: string;
  name: string;
  academic_year_id: string;
  homeroom_teacher_id: string | null;
  academic_years: { name: string } | null;
  teachers: { profiles: { name: string } | null } | null;
}

interface Props {
  teachers: TeacherItem[];
  positions: PositionOption[];
  classrooms: ClassroomOption[];
  academicYears: { id: string; name: string; is_active: boolean }[];
  /** Admin & super admin: boleh tambah, edit akun, dan hapus guru. */
  canManageAccounts: boolean;
}

const NONE = 'none';
const EMPTY_SELECT = '__none__';
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const STATUS_FILTERS = [
  { value: 'all', label: 'Semua' },
  { value: 'active', label: 'Aktif' },
  { value: 'leave', label: 'Cuti / Belajar' },
  { value: 'inactive', label: 'Nonaktif' },
] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number]['value'];

type EditForm = {
  id: string;
  // Akun
  username: string;
  legacyLoginIdentifier: string | null;
  email: string;
  password: string;
  must_change_password: boolean;
  // Nama & gelar
  first_name: string;
  last_name: string;
  title_prefix: string;
  title_suffix: string;
  // Data pribadi
  gender: TeacherGender | '';
  nik: string;
  birth_place: string;
  birth_date: string;
  religion: Religion | '';
  marital_status: MaritalStatus | '';
  blood_type: BloodType | '';
  phone: string;
  ktp_address: string;
  domicile_address: string;
  sameAsKtp: boolean;
  emergency_contact_name: string;
  emergency_contact_relation: string;
  emergency_contact_phone: string;
  bio: string;
  // Kepegawaian
  nuptk: string;
  status: TeacherStatus;
  employment_type: TeacherEmploymentType | '';
  niy: string;
  join_date: string;
  last_education: TeacherEducation | '';
  education_major: string;
  university: string;
  specialization: string;
  is_certified: boolean;
  nrg: string;
};

const EMPTY_CREATE = { name: '', email: '', phone: '', nuptk: '' };

export function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('') || 'G'
  );
}

function activePositionNames(teacher: TeacherItem) {
  return [
    ...new Set(
      (teacher.teacher_positions ?? [])
        .filter((tp) => tp.is_active && tp.positions?.is_active)
        .map((tp) => tp.positions!.name)
    ),
  ];
}

type TeacherEditTab = 'pribadi' | 'kepegawaian' | 'akun' | 'jabatan';

const TEACHER_EMP_ERROR_KEYS = new Set([
  'status',
  'employment_type',
  'nuptk',
  'niy',
  'join_date',
  'last_education',
  'education_major',
  'university',
  'specialization',
  'is_certified',
  'nrg',
]);
const TEACHER_AKUN_ERROR_KEYS = new Set(['username', 'email', 'password', 'must_change_password']);

function getTeacherEditErrorTab(keys: string[]): TeacherEditTab {
  for (const key of keys) {
    if (TEACHER_EMP_ERROR_KEYS.has(key)) return 'kepegawaian';
    if (TEACHER_AKUN_ERROR_KEYS.has(key)) return 'akun';
  }
  return 'pribadi';
}

function InlineError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-[11px] font-medium text-destructive">{message}</p>;
}

function todayLocalYMD(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function GuruClient({ teachers, positions, classrooms, academicYears, canManageAccounts }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [avatarPending, startAvatarTransition] = React.useTransition();
  const avatarInputRef = React.useRef<HTMLInputElement | null>(null);

  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>('all');

  const [editForm, setEditForm] = React.useState<EditForm | null>(null);
  const [editTab, setEditTab] = React.useState<TeacherEditTab>('pribadi');
  const [editErrors, setEditErrors] = React.useState<Record<string, string>>({});
  const [viewingTeacher, setViewingTeacher] = React.useState<TeacherItem | null>(null);
  const [managingPositionsFor, setManagingPositionsFor] = React.useState<TeacherItem | null>(null);
  const [avatarUrl, setAvatarUrl] = React.useState<string | null>(null);
  const [showPassword, setShowPassword] = React.useState(false);
  const [deleting, setDeleting] = React.useState<TeacherItem | null>(null);
  const [confirmRemoveAvatar, setConfirmRemoveAvatar] = React.useState(false);
  const [createForm, setCreateForm] = React.useState<typeof EMPTY_CREATE | null>(null);
  const [importOpen, setImportOpen] = React.useState(false);
  const [credential, setCredential] = React.useState<{ name: string; password: string } | null>(null);

  const editingTeacher = editForm ? teachers.find((t) => t.id === editForm.id) ?? null : null;
  const activeViewingTeacher = viewingTeacher
    ? teachers.find((t) => t.id === viewingTeacher.id) ?? viewingTeacher
    : null;
  const activeManagingPositionsTeacher = managingPositionsFor
    ? teachers.find((t) => t.id === managingPositionsFor.id) ?? managingPositionsFor
    : null;
  const currentYear = React.useMemo(() => new Date().getFullYear(), []);
  const todayYMD = React.useMemo(() => todayLocalYMD(), []);

  const previewFullName = React.useMemo(() => {
    if (!editForm) return '';
    return (
      composeTeacherFullName({
        firstName: editForm.first_name,
        lastName: editForm.last_name,
        titlePrefix: editForm.title_prefix,
        titleSuffix: editForm.title_suffix,
      }) || 'Tanpa Nama'
    );
  }, [editForm]);

  const editBirthDate = editForm?.birth_date ?? '';
  const computedAge = React.useMemo(
    () => (editBirthDate ? calculateAge(editBirthDate) : null),
    [editBirthDate]
  );

  const editJoinDate = editForm?.join_date ?? '';
  const computedTenure = React.useMemo(
    () => (editJoinDate ? calculateTenure(editJoinDate) : null),
    [editJoinDate]
  );

  const filteredTeachers = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return teachers.filter((t) => {
      const status = resolveTeacherStatus(t.status, t.is_active);
      const group = TEACHER_STATUS_META[status].filterGroup;
      const matchStatus = statusFilter === 'all' || group === statusFilter;
      const matchSearch =
        !q ||
        (t.profiles?.name ?? '').toLowerCase().includes(q) ||
        (t.profiles?.email ?? '').toLowerCase().includes(q) ||
        (t.profiles?.login_identifier ?? '').toLowerCase().includes(q) ||
        (t.profiles?.phone ?? '').toLowerCase().includes(q) ||
        (t.niy ?? '').toLowerCase().includes(q) ||
        t.nuptk.includes(q);
      return matchStatus && matchSearch;
    });
  }, [teachers, search, statusFilter]);

  const run = <T,>(action: () => Promise<ActionResult<T>>, onSuccess?: (data: T) => void) => {
    startTransition(async () => {
      const res = await action();
      if (res.success) {
        toast.success(res.message ?? 'Berhasil disimpan.');
        onSuccess?.(res.data);
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  const openEdit = (teacher: TeacherItem) => {
    setShowPassword(false);
    setConfirmRemoveAvatar(false);
    setEditTab('pribadi');
    setEditErrors({});
    const personal = getPersonalData(teacher);
    const fallbackNames = splitFullName(teacher.profiles?.name ?? '');
    const firstName = teacher.first_name?.trim() || fallbackNames.firstName;
    const lastName = teacher.last_name !== null && teacher.last_name !== undefined ? teacher.last_name : fallbackNames.lastName;
    const rawLoginId = teacher.profiles?.login_identifier?.trim() ?? '';
    const isLegacyEmailLogin = !rawLoginId || rawLoginId.includes('@');
    const initialUsername = isLegacyEmailLogin
      ? suggestUsername(firstName, lastName, teacher.profiles?.email)
      : rawLoginId.toLowerCase();
    const ktpAddr = personal?.ktp_address ?? '';
    const domAddr = personal?.domicile_address ?? '';
    const sameAsKtp = Boolean(ktpAddr) && ktpAddr === domAddr;

    setAvatarUrl(teacher.profiles?.avatar_url ?? null);
    setEditForm({
      id: teacher.id,
      username: initialUsername,
      legacyLoginIdentifier: isLegacyEmailLogin && rawLoginId ? rawLoginId : null,
      email: teacher.profiles?.email ?? '',
      password: '',
      must_change_password: teacher.profiles?.must_change_password ?? false,
      first_name: firstName,
      last_name: lastName,
      title_prefix: teacher.title_prefix ?? '',
      title_suffix: teacher.title_suffix ?? '',
      gender: (teacher.gender === 'L' || teacher.gender === 'P' ? teacher.gender : '') as TeacherGender | '',
      nik: personal?.nik ?? '',
      birth_place: personal?.birth_place ?? '',
      birth_date: personal?.birth_date ?? '',
      religion: (personal?.religion ?? '') as Religion | '',
      marital_status: (personal?.marital_status ?? '') as MaritalStatus | '',
      blood_type: (personal?.blood_type ?? '') as BloodType | '',
      phone: teacher.profiles?.phone ?? '',
      ktp_address: ktpAddr,
      domicile_address: domAddr,
      sameAsKtp,
      emergency_contact_name: personal?.emergency_contact_name ?? '',
      emergency_contact_relation: personal?.emergency_contact_relation ?? '',
      emergency_contact_phone: personal?.emergency_contact_phone ?? '',
      bio: teacher.bio ?? '',
      nuptk: teacher.nuptk,
      status: resolveTeacherStatus(teacher.status, teacher.is_active),
      employment_type: (teacher.employment_type ?? '') as TeacherEmploymentType | '',
      niy: teacher.niy ?? '',
      join_date: teacher.join_date ?? '',
      last_education: (teacher.last_education ?? '') as TeacherEducation | '',
      education_major: teacher.education_major ?? '',
      university: teacher.university ?? '',
      specialization: teacher.specialization ?? '',
      is_certified: teacher.is_certified ?? false,
      nrg: teacher.nrg ?? '',
    });
  };

  const closeEdit = () => {
    setShowPassword(false);
    setConfirmRemoveAvatar(false);
    setEditTab('pribadi');
    setEditErrors({});
    setEditForm(null);
    setAvatarUrl(null);
  };

  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editForm) return;
    if (!ALLOWED_AVATAR_TYPES.has(file.type)) {
      toast.error('Format foto harus JPG, PNG, atau WebP.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      toast.error('Ukuran foto maksimal 5 MB.');
      return;
    }
    const targetId = editForm.id;
    startAvatarTransition(async () => {
      const res = await updateTeacherAvatarAction(targetId, file);
      if (res.success) {
        setAvatarUrl(res.data.avatar_url);
        toast.success(res.message ?? 'Foto profil berhasil diperbarui.');
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  const handleRemoveAvatar = () => {
    if (!editForm) return;
    const targetId = editForm.id;
    startAvatarTransition(async () => {
      const res = await removeTeacherAvatarAction(targetId);
      if (res.success) {
        setAvatarUrl(null);
        setConfirmRemoveAvatar(false);
        toast.success(res.message ?? 'Foto profil berhasil dihapus permanen.');
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  const submitEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editForm) return;
    setEditErrors({});
    const finalDomicile = editForm.sameAsKtp ? editForm.ktp_address : editForm.domicile_address;
    startTransition(async () => {
      const res = await updateTeacherAction({
        id: editForm.id,
        username: editForm.username,
        email: editForm.email,
        password: editForm.password || null,
        must_change_password: editForm.must_change_password,
        first_name: editForm.first_name,
        last_name: editForm.last_name,
        title_prefix: editForm.title_prefix || null,
        title_suffix: editForm.title_suffix || null,
        gender: editForm.gender || null,
        nik: editForm.nik || null,
        birth_place: editForm.birth_place || null,
        birth_date: editForm.birth_date || null,
        religion: editForm.religion || null,
        marital_status: editForm.marital_status || null,
        blood_type: editForm.blood_type || null,
        phone: editForm.phone || null,
        ktp_address: editForm.ktp_address || null,
        domicile_address: finalDomicile || null,
        emergency_contact_name: editForm.emergency_contact_name || null,
        emergency_contact_relation: editForm.emergency_contact_relation || null,
        emergency_contact_phone: editForm.emergency_contact_phone || null,
        bio: editForm.bio || null,
        nuptk: editForm.nuptk,
        status: editForm.status,
        employment_type: editForm.employment_type || null,
        niy: editForm.niy || null,
        join_date: editForm.join_date || null,
        last_education: editForm.last_education || null,
        education_major: editForm.education_major || null,
        university: editForm.university || null,
        specialization: editForm.specialization || null,
        is_certified: editForm.is_certified,
        nrg: editForm.is_certified ? editForm.nrg || null : null,
      });
      if (res.success) {
        toast.success(res.message ?? 'Berhasil disimpan.');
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
          setEditTab(getTeacherEditErrorTab(errKeys));
        }
        toast.error(res.error);
      }
    });
  };

  const savePasswordOnly = () => {
    if (!editForm) return;
    run(
      () => updateTeacherPasswordAction({ id: editForm.id, password: editForm.password }),
      () => {
        setShowPassword(false);
        setEditForm((prev) => (prev ? { ...prev, password: '' } : prev));
      }
    );
  };

  const submitCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm) return;
    const name = createForm.name;
    run(
      () => createTeacherAction({ ...createForm, phone: createForm.phone || null }),
      (data) => {
        setCreateForm(null);
        setCredential({ name, password: data.defaultPassword });
      }
    );
  };

  const columns: ZebraColumn<TeacherItem>[] = [
    {
      header: 'Nama Pendidik (Guru)',
      cardSlot: 'title',
      cell: (item) => {
        const loginId = item.profiles?.login_identifier;
        const hasUsername = Boolean(loginId && !loginId.includes('@'));
        return (
          <div className="flex items-center gap-2.5">
            <Avatar size="sm">
              {item.profiles?.avatar_url && <AvatarImage src={item.profiles.avatar_url} alt="" />}
              <AvatarFallback className="text-[10px]">{initials(item.profiles?.name ?? '')}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <span className="font-semibold text-xs text-foreground block">{item.profiles?.name || 'Tanpa Nama'}</span>
              <span className="text-[11px] text-muted-foreground font-mono">
                {hasUsername ? `@${loginId} · ` : ''}
                {item.profiles?.email || '-'}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      header: 'NUPTK',
      isMono: true,
      cell: (item) => <span className="font-mono text-xs text-foreground">{item.nuptk || '-'}</span>,
    },
    {
      header: 'No. WhatsApp / HP',
      isMono: true,
      cell: (item) => <span className="font-mono text-xs text-muted-foreground">{item.profiles?.phone || '-'}</span>,
    },
    {
      header: 'Jabatan',
      cardSlot: 'full',
      cell: (item) => {
        const names = activePositionNames(item);
        return names.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {names.map((name) => (
              <Badge key={name} variant="outline" className="border-primary/40 text-primary font-mono text-[10px]">
                {name}
              </Badge>
            ))}
          </div>
        ) : (
          <span className="text-xs text-muted-foreground italic">Guru Pengampu</span>
        );
      },
    },
    {
      header: 'Status',
      cell: (item) => {
        const status = resolveTeacherStatus(item.status, item.is_active);
        const meta = TEACHER_STATUS_META[status];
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
      cardSlot: 'footer',
      cell: (item) =>
        canManageAccounts ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-7 p-0 text-muted-foreground"
                aria-label={`Aksi guru ${item.profiles?.name ?? ''}`}
              >
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuLabel>Aksi Guru</DropdownMenuLabel>
              <DropdownMenuItem className="cursor-pointer" onClick={() => setViewingTeacher(item)}>
                <Eye className="size-3.5 mr-2" />
                Lihat Detail
              </DropdownMenuItem>
              <DropdownMenuItem className="cursor-pointer" onClick={() => openEdit(item)}>
                <Pencil className="size-3.5 mr-2" />
                Edit Data
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="cursor-pointer text-rose-600" onClick={() => setDeleting(item)}>
                <Trash2 className="size-3.5 mr-2" />
                Hapus
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <div className="inline-flex items-center justify-end gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => setViewingTeacher(item)}
              aria-label={`Lihat detail guru ${item.profiles?.name ?? ''}`}
            >
              <Eye className="size-3.5 mr-1" />
              Detail
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => setManagingPositionsFor(item)}
              aria-label={`Kelola jabatan guru ${item.profiles?.name ?? ''}`}
            >
              <ShieldCheck className="size-3.5 mr-1" />
              Jabatan
            </Button>
          </div>
        ),
    },
  ];

  const activeEditStatusMeta = editForm ? TEACHER_STATUS_META[editForm.status] : null;
  const editErrorKeys = Object.keys(editErrors).filter((k) => Boolean(editErrors[k]));
  const hasEditEmpErrors = editErrorKeys.some((k) => TEACHER_EMP_ERROR_KEYS.has(k));
  const hasEditAkunErrors = editErrorKeys.some((k) => TEACHER_AKUN_ERROR_KEYS.has(k));
  const hasEditPribadiErrors = editErrorKeys.some(
    (k) => !TEACHER_EMP_ERROR_KEYS.has(k) && !TEACHER_AKUN_ERROR_KEYS.has(k)
  );

  return (
    <div className="space-y-4">
      {/* Pencarian, filter status, tambah guru */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex flex-1 flex-col lg:flex-row lg:items-center gap-2 min-w-0">
          <div className="relative w-full lg:max-w-xs">
            <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              placeholder="Cari nama, username, email, No. WA, NIY, atau NUPTK..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 text-xs h-9"
              aria-label="Cari guru"
            />
          </div>
          <Menubar aria-label="Filter status guru" className="h-9 w-fit max-w-full shrink-0 overflow-x-auto">
            {STATUS_FILTERS.map((option) => {
              const active = statusFilter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusFilter(option.value)}
                  className={cn(
                    'flex h-full shrink-0 items-center rounded-sm px-2.5 text-xs font-medium whitespace-nowrap outline-hidden select-none transition-colors',
                    'text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50',
                    active && 'bg-muted text-foreground'
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </Menubar>
        </div>
        {canManageAccounts && (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" className="text-xs h-9" onClick={() => setImportOpen(true)}>
              <Upload className="size-3.5 mr-1.5" />
              Import
            </Button>
            <Button size="sm" className="text-xs h-9" onClick={() => setCreateForm({ ...EMPTY_CREATE })}>
              <UserPlus className="size-3.5 mr-1.5" />
              Tambah Guru
            </Button>
          </div>
        )}
      </div>

      <ZebraDataTable
        data={filteredTeachers}
        columns={columns}
        keyExtractor={(item) => item.id}
        emptyText={teachers.length === 0 ? 'Belum ada data tenaga pendidik.' : 'Tidak ada guru yang sesuai pencarian.'}
        mobileCards
      />

      {canManageAccounts && <ExcelImportDialog type="guru" open={importOpen} onOpenChange={setImportOpen} />}

      {/* Dialog lihat detail guru (read-only + avatar zoom) */}
      <TeacherDetailDialog
        teacher={activeViewingTeacher}
        open={activeViewingTeacher !== null}
        onOpenChange={(open) => !open && setViewingTeacher(null)}
        canManageAccounts={canManageAccounts}
        onEdit={(t) => {
          setViewingTeacher(null);
          openEdit(t);
        }}
      />

      {/* Dialog edit data guru (4 tab: Data Pribadi, Kepegawaian, Akun & Password, Jabatan) */}
      <Dialog open={editForm !== null} onOpenChange={(open) => !open && closeEdit()}>
        <DialogContent className="sm:max-w-3xl max-h-[90vh] flex flex-col gap-0 p-0 overflow-hidden">
          <Tabs value={editTab} onValueChange={(v) => setEditTab(v as TeacherEditTab)} className="flex-1 min-h-0 gap-0">
            <DialogHeader className="shrink-0 gap-3.5 border-b border-border px-5 pt-4 pb-3">
              <DialogTitle className="sr-only">Edit Data Guru</DialogTitle>
              <DialogDescription className="sr-only">
                Perbarui foto profil, data pribadi, kepegawaian, akun, dan jabatan guru.
              </DialogDescription>
              {editForm && editingTeacher && activeEditStatusMeta && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pr-6">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar className="size-16 shrink-0 border border-border/80">
                      {avatarUrl && <AvatarImage src={avatarUrl} alt={`Foto ${previewFullName}`} />}
                      <AvatarFallback className="text-base">{initials(previewFullName)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 text-left">
                      <p className="text-base font-semibold text-foreground truncate">{previewFullName}</p>
                      <p className="text-xs text-muted-foreground font-mono truncate">
                        @{editForm.username || '-'} · {editForm.email || '-'}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline" className={cn('text-[10px] gap-1.5', activeEditStatusMeta.badgeClass)}>
                          <span className={cn('size-1.5 rounded-full', activeEditStatusMeta.dotClass)} />
                          {activeEditStatusMeta.label}
                        </Badge>
                        {computedAge && (
                          <Badge variant="secondary" className="text-[10px] font-normal">
                            {computedAge.label}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Upload & Hapus Permanen Foto Profil (Supabase Storage: bucket images) */}
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      aria-label="Pilih foto profil guru"
                      onChange={handleAvatarFileChange}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 text-xs"
                      disabled={avatarPending}
                      onClick={() => avatarInputRef.current?.click()}
                    >
                      {avatarPending ? (
                        <Loader2 className="size-3.5 mr-1.5 animate-spin" />
                      ) : (
                        <ImageUp className="size-3.5 mr-1.5" />
                      )}
                      {avatarUrl ? 'Ganti Foto' : 'Unggah Foto'}
                    </Button>
                    {avatarUrl && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 text-xs text-destructive hover:text-destructive"
                        disabled={avatarPending}
                        onClick={() => setConfirmRemoveAvatar(true)}
                      >
                        <Trash2 className="size-3.5 mr-1.5" />
                        Hapus Foto
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {editForm && editingTeacher && (
                <div className="w-full shrink-0 overflow-x-auto overflow-y-hidden sm:overflow-visible">
                  <TabsList className="flex w-max min-w-full sm:grid sm:w-full sm:grid-cols-4">
                    <TabsTrigger value="pribadi" className="text-xs px-3 gap-1.5 whitespace-nowrap">
                      Data Pribadi
                      {hasEditPribadiErrors && (
                        <span className="size-1.5 rounded-full bg-destructive shrink-0" aria-hidden="true" />
                      )}
                    </TabsTrigger>
                    <TabsTrigger value="kepegawaian" className="text-xs px-3 gap-1.5 whitespace-nowrap">
                      Kepegawaian
                      {hasEditEmpErrors && (
                        <span className="size-1.5 rounded-full bg-destructive shrink-0" aria-hidden="true" />
                      )}
                    </TabsTrigger>
                    <TabsTrigger value="akun" className="text-xs px-3 gap-1.5 whitespace-nowrap">
                      Akun & Password
                      {hasEditAkunErrors && (
                        <span className="size-1.5 rounded-full bg-destructive shrink-0" aria-hidden="true" />
                      )}
                    </TabsTrigger>
                    <TabsTrigger value="jabatan" className="text-xs px-3 whitespace-nowrap">
                      Jabatan
                    </TabsTrigger>
                  </TabsList>
                </div>
              )}
            </DialogHeader>

            {editForm && editingTeacher && (
              <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">
                <form id="edit-teacher-form" noValidate onSubmit={submitEdit}>
                  {/* TAB 1: DATA PRIBADI */}
                  <TabsContent value="pribadi" className="space-y-4">
                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label htmlFor="teacher-first-name" className="text-xs">
                          Nama Depan <span className="text-destructive">*</span>
                        </Label>
                        <Input
                          id="teacher-first-name"
                          required
                          minLength={2}
                          maxLength={100}
                          className="h-9 text-xs"
                          placeholder="Contoh: Ahmad"
                          value={editForm.first_name}
                          onChange={(e) => setEditForm({ ...editForm, first_name: e.target.value })}
                        />
                        <InlineError message={editErrors.first_name} />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="teacher-last-name" className="text-xs">Nama Belakang</Label>
                        <Input
                          id="teacher-last-name"
                          maxLength={100}
                          className="h-9 text-xs"
                          placeholder="Contoh: Fauzi (kosongkan bila 1 kata)"
                          value={editForm.last_name}
                          onChange={(e) => setEditForm({ ...editForm, last_name: e.target.value })}
                        />
                        <InlineError message={editErrors.last_name} />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="teacher-title-prefix" className="text-xs">Gelar / Sapaan Depan (opsional)</Label>
                        <Input
                          id="teacher-title-prefix"
                          maxLength={30}
                          className="h-9 text-xs"
                          placeholder="Contoh: Ustadz, Ustadzah, Dr."
                          value={editForm.title_prefix}
                          onChange={(e) => setEditForm({ ...editForm, title_prefix: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="teacher-title-suffix" className="text-xs">Gelar Belakang (opsional)</Label>
                        <Input
                          id="teacher-title-suffix"
                          maxLength={30}
                          className="h-9 text-xs"
                          placeholder="Contoh: S.Pd.I, M.Pd"
                          value={editForm.title_suffix}
                          onChange={(e) => setEditForm({ ...editForm, title_suffix: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Jenis Kelamin</Label>
                        <Select
                          value={editForm.gender || EMPTY_SELECT}
                          onValueChange={(v) =>
                            setEditForm({ ...editForm, gender: v === EMPTY_SELECT ? '' : (v as TeacherGender) })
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
                        <Label htmlFor="teacher-nik" className="text-xs">NIK / No. KTP (16 digit)</Label>
                        <Input
                          id="teacher-nik"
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

                    {/* Tempat, Tanggal Lahir & Umur Otomatis */}
                    <div className="grid gap-3.5 sm:grid-cols-3">
                      <div className="space-y-1">
                        <Label htmlFor="teacher-birth-place" className="text-xs">Tempat Lahir</Label>
                        <Input
                          id="teacher-birth-place"
                          maxLength={100}
                          className="h-9 text-xs"
                          placeholder="Contoh: Depok"
                          value={editForm.birth_place}
                          onChange={(e) => setEditForm({ ...editForm, birth_place: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="teacher-birth-date" className="text-xs">Tanggal Lahir</Label>
                        <DatePicker
                          id="teacher-birth-date"
                          value={editForm.birth_date}
                          onChange={(val) => setEditForm({ ...editForm, birth_date: val })}
                          className="h-9"
                          startYear={1945}
                          endYear={currentYear}
                          max={todayYMD}
                          defaultMonth="1990-01-01"
                          placeholder="Pilih tanggal lahir"
                        />
                        <InlineError message={editErrors.birth_date} />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="teacher-age" className="text-xs">Umur (Otomatis)</Label>
                        <Input
                          id="teacher-age"
                          readOnly
                          disabled
                          className="h-9 text-xs bg-muted/50 text-foreground disabled:opacity-100"
                          value={computedAge ? computedAge.label : 'Isi tanggal lahir'}
                        />
                      </div>
                    </div>

                    <div className="grid gap-3.5 sm:grid-cols-3">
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
                        <Label className="text-xs">Status Pernikahan</Label>
                        <Select
                          value={editForm.marital_status || EMPTY_SELECT}
                          onValueChange={(v) =>
                            setEditForm({
                              ...editForm,
                              marital_status: v === EMPTY_SELECT ? '' : (v as MaritalStatus),
                            })
                          }
                        >
                          <SelectTrigger className="h-9 text-xs w-full">
                            <SelectValue placeholder="Pilih status" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={EMPTY_SELECT}>— Belum diisi —</SelectItem>
                            {MARITAL_STATUS_OPTIONS.map((m) => (
                              <SelectItem key={m.value} value={m.value}>
                                {m.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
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
                    </div>

                    <div className="space-y-1 sm:max-w-xs">
                      <Label htmlFor="teacher-phone" className="text-xs">No. WhatsApp / HP</Label>
                      <Input
                        id="teacher-phone"
                        className="h-9 text-xs font-mono"
                        placeholder="0812xxxxxxxx"
                        value={editForm.phone}
                        onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                      />
                      <InlineError message={editErrors.phone} />
                    </div>

                    {/* Alamat KTP & Domisili */}
                    <div className="space-y-3 rounded-lg border border-border/80 bg-muted/20 p-3.5">
                      <div className="space-y-1">
                        <Label htmlFor="teacher-ktp-address" className="text-xs">Alamat Sesuai KTP</Label>
                        <Textarea
                          id="teacher-ktp-address"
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
                        <Label htmlFor="teacher-domicile-address" className="text-xs">Alamat Domisili</Label>
                        <Textarea
                          id="teacher-domicile-address"
                          maxLength={500}
                          disabled={editForm.sameAsKtp}
                          className="text-xs min-h-16 bg-background disabled:opacity-70"
                          placeholder="Alamat tempat tinggal saat ini"
                          value={editForm.sameAsKtp ? editForm.ktp_address : editForm.domicile_address}
                          onChange={(e) => setEditForm({ ...editForm, domicile_address: e.target.value })}
                        />
                      </div>
                    </div>

                    {/* Kontak Darurat */}
                    <div className="space-y-2.5 rounded-lg border border-border/80 p-3.5">
                      <p className="text-xs font-medium text-foreground">Kontak Darurat (opsional)</p>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <div className="space-y-1">
                          <Label htmlFor="teacher-ec-name" className="text-xs">Nama Kontak</Label>
                          <Input
                            id="teacher-ec-name"
                            maxLength={100}
                            className="h-9 text-xs"
                            placeholder="Nama lengkap"
                            value={editForm.emergency_contact_name}
                            onChange={(e) =>
                              setEditForm({ ...editForm, emergency_contact_name: e.target.value })
                            }
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="teacher-ec-relation" className="text-xs">Hubungan</Label>
                          <Input
                            id="teacher-ec-relation"
                            maxLength={50}
                            className="h-9 text-xs"
                            placeholder="Suami / Istri / Orang Tua"
                            value={editForm.emergency_contact_relation}
                            onChange={(e) =>
                              setEditForm({ ...editForm, emergency_contact_relation: e.target.value })
                            }
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="teacher-ec-phone" className="text-xs">No. HP Darurat</Label>
                          <Input
                            id="teacher-ec-phone"
                            className="h-9 text-xs font-mono"
                            placeholder="0812xxxxxxxx"
                            value={editForm.emergency_contact_phone}
                            onChange={(e) =>
                              setEditForm({ ...editForm, emergency_contact_phone: e.target.value })
                            }
                          />
                          <InlineError message={editErrors.emergency_contact_phone} />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="teacher-bio" className="text-xs">Bio / Keterangan (opsional)</Label>
                      <Textarea
                        id="teacher-bio"
                        maxLength={1000}
                        className="text-xs min-h-20"
                        value={editForm.bio}
                        onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
                      />
                    </div>
                  </TabsContent>

                  {/* TAB 2: KEPEGAWAIAN */}
                  <TabsContent value="kepegawaian" className="space-y-4">
                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label className="text-xs">Status Guru</Label>
                        <Select
                          value={editForm.status}
                          onValueChange={(v) => setEditForm({ ...editForm, status: v as TeacherStatus })}
                        >
                          <SelectTrigger className="text-xs h-9 w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {TEACHER_STATUS_VALUES.map((s) => (
                              <SelectItem key={s} value={s}>
                                {TEACHER_STATUS_META[s].label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {editForm.status !== 'aktif' && (
                          <p className="text-[11px] text-amber-600 dark:text-amber-400">
                            Status selain Aktif Mengajar akan menonaktifkan akses login sementara.
                          </p>
                        )}
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Status Kepegawaian</Label>
                        <Select
                          value={editForm.employment_type || EMPTY_SELECT}
                          onValueChange={(v) =>
                            setEditForm({
                              ...editForm,
                              employment_type: v === EMPTY_SELECT ? '' : (v as TeacherEmploymentType),
                            })
                          }
                        >
                          <SelectTrigger className="text-xs h-9 w-full">
                            <SelectValue placeholder="Pilih status kepegawaian" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={EMPTY_SELECT}>— Belum diisi —</SelectItem>
                            {TEACHER_EMPLOYMENT_OPTIONS.map((opt) => (
                              <SelectItem key={opt.value} value={opt.value}>
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="teacher-nuptk" className="text-xs">
                          NUPTK (16 digit) <span className="text-destructive">*</span>
                        </Label>
                        <Input
                          id="teacher-nuptk"
                          required
                          inputMode="numeric"
                          pattern="\d{16}"
                          maxLength={16}
                          title="NUPTK terdiri dari 16 digit angka"
                          className="h-9 text-xs font-mono"
                          value={editForm.nuptk}
                          onChange={(e) => setEditForm({ ...editForm, nuptk: e.target.value.replace(/\D/g, '') })}
                        />
                        <InlineError message={editErrors.nuptk} />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="teacher-niy" className="text-xs">NIY / NIGY (opsional)</Label>
                        <Input
                          id="teacher-niy"
                          maxLength={30}
                          className="h-9 text-xs font-mono"
                          placeholder="Nomor Induk Yayasan"
                          value={editForm.niy}
                          onChange={(e) => setEditForm({ ...editForm, niy: e.target.value })}
                        />
                        <InlineError message={editErrors.niy} />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="teacher-join-date" className="text-xs">Tanggal Mulai Tugas (TMT)</Label>
                        <DatePicker
                          id="teacher-join-date"
                          value={editForm.join_date}
                          onChange={(val) => setEditForm({ ...editForm, join_date: val })}
                          className="h-9"
                          startYear={1975}
                          endYear={currentYear}
                          max={todayYMD}
                          placeholder="Pilih TMT"
                        />
                        <InlineError message={editErrors.join_date} />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="teacher-tenure" className="text-xs">Masa Kerja (Otomatis)</Label>
                        <Input
                          id="teacher-tenure"
                          readOnly
                          disabled
                          className="h-9 text-xs bg-muted/50 text-foreground disabled:opacity-100"
                          value={computedTenure ? computedTenure.label : 'Isi TMT'}
                        />
                      </div>
                    </div>

                    <div className="space-y-3 rounded-lg border border-border/80 p-3.5">
                      <p className="text-xs font-medium text-foreground">Pendidikan & Kompetensi</p>
                      <div className="grid gap-3.5 sm:grid-cols-2">
                        <div className="space-y-1">
                          <Label className="text-xs">Pendidikan Terakhir</Label>
                          <Select
                            value={editForm.last_education || EMPTY_SELECT}
                            onValueChange={(v) =>
                              setEditForm({
                                ...editForm,
                                last_education: v === EMPTY_SELECT ? '' : (v as TeacherEducation),
                              })
                            }
                          >
                            <SelectTrigger className="text-xs h-9 w-full">
                              <SelectValue placeholder="Pilih pendidikan" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value={EMPTY_SELECT}>— Belum diisi —</SelectItem>
                              {TEACHER_EDUCATION_VALUES.map((edu) => (
                                <SelectItem key={edu} value={edu}>
                                  {edu}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="teacher-major" className="text-xs">Jurusan / Program Studi</Label>
                          <Input
                            id="teacher-major"
                            maxLength={100}
                            className="h-9 text-xs"
                            placeholder="Contoh: PGSD / Pendidikan Agama Islam"
                            value={editForm.education_major}
                            onChange={(e) => setEditForm({ ...editForm, education_major: e.target.value })}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="teacher-university" className="text-xs">Perguruan Tinggi / Lembaga</Label>
                          <Input
                            id="teacher-university"
                            maxLength={120}
                            className="h-9 text-xs"
                            placeholder="Contoh: Universitas Negeri Jakarta"
                            value={editForm.university}
                            onChange={(e) => setEditForm({ ...editForm, university: e.target.value })}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="teacher-spec" className="text-xs">Bidang Keahlian / Mapel</Label>
                          <Input
                            id="teacher-spec"
                            maxLength={120}
                            className="h-9 text-xs"
                            placeholder="Contoh: Guru Kelas, Tahfidz, B. Arab"
                            value={editForm.specialization}
                            onChange={(e) => setEditForm({ ...editForm, specialization: e.target.value })}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3 rounded-lg border border-border/80 bg-muted/20 p-3.5">
                      <label className="flex items-start gap-2.5 text-xs cursor-pointer">
                        <Checkbox
                          className="mt-0.5"
                          checked={editForm.is_certified}
                          onCheckedChange={(checked) =>
                            setEditForm({
                              ...editForm,
                              is_certified: checked === true,
                              nrg: checked === true ? editForm.nrg : '',
                            })
                          }
                        />
                        <span>
                          <span className="block font-medium text-foreground">Sudah Sertifikasi Pendidik</span>
                          <span className="block text-[11px] text-muted-foreground">
                            Centang bila guru telah memiliki sertifikat pendidik resmi.
                          </span>
                        </span>
                      </label>
                      {editForm.is_certified && (
                        <div className="space-y-1 sm:max-w-xs">
                          <Label htmlFor="teacher-nrg" className="text-xs">NRG (Nomor Registrasi Guru)</Label>
                          <Input
                            id="teacher-nrg"
                            maxLength={30}
                            className="h-9 text-xs font-mono bg-background"
                            placeholder="Contoh: 123456789012"
                            value={editForm.nrg}
                            onChange={(e) => setEditForm({ ...editForm, nrg: e.target.value })}
                          />
                          <InlineError message={editErrors.nrg} />
                        </div>
                      )}
                    </div>
                  </TabsContent>

                  {/* TAB 3: AKUN & PASSWORD */}
                  <TabsContent value="akun" className="space-y-4">
                    <div className="space-y-1">
                      <Label htmlFor="teacher-username" className="text-xs">
                        Username (untuk login) <span className="text-destructive">*</span>
                      </Label>
                      <div className="flex items-center gap-2">
                        <Input
                          id="teacher-username"
                          required
                          minLength={3}
                          maxLength={30}
                          autoComplete="off"
                          className="h-9 text-xs font-mono flex-1"
                          placeholder="contoh: ust.ahmad"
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
                              username: suggestUsername(editForm.first_name, editForm.last_name, editForm.email),
                            })
                          }
                        >
                          <Sparkles className="size-3.5 mr-1.5" />
                          Buat dari Nama
                        </Button>
                      </div>
                      <InlineError message={editErrors.username} />
                      <p className="text-[11px] text-muted-foreground">
                        3–30 karakter (huruf kecil, angka, titik, garis bawah, strip). Dapat dipakai login selain email.
                        {editForm.legacyLoginIdentifier && (
                          <span className="block mt-0.5 text-amber-600 dark:text-amber-400">
                            Sebelumnya login memakai: <code className="font-mono">{editForm.legacyLoginIdentifier}</code>. Simpan untuk beralih ke username di atas.
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="teacher-email" className="text-xs">Email (untuk login)</Label>
                      <Input
                        id="teacher-email"
                        type="email"
                        required
                        autoComplete="off"
                        className="h-9 text-xs"
                        value={editForm.email}
                        onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                      />
                      <InlineError message={editErrors.email} />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <Label htmlFor="teacher-password" className="text-xs">Password baru (opsional)</Label>
                        {editForm.password.length > 0 && (
                          <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                            {editForm.password.length}/72 karakter
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1 min-w-0">
                          <Input
                            id="teacher-password"
                            name="teacher-new-password"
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
                          Guru diminta membuat password baru saat login berikutnya.
                        </span>
                      </span>
                    </label>
                  </TabsContent>
                </form>

                {/* TAB 4: JABATAN */}
                <TabsContent value="jabatan" className="space-y-3">
                  <p className="text-[11px] text-muted-foreground">
                    Perubahan jabatan langsung tersimpan. Jabatan Wali Kelas disinkronkan dengan wali kelas di halaman Rombel.
                  </p>
                  <TeacherPositionsEditor
                    teacher={editingTeacher}
                    positions={positions}
                    classrooms={classrooms}
                    academicYears={academicYears}
                    isPending={isPending}
                    run={run}
                  />
                </TabsContent>
              </div>
            )}
          </Tabs>

          <DialogFooter className="shrink-0 border-t border-border px-5 py-3 sm:justify-between gap-2">
            <p className="text-[11px] text-muted-foreground self-center text-left">
              {editTab === 'jabatan'
                ? 'Perubahan jabatan tersimpan otomatis.'
                : 'Klik Simpan Perubahan untuk menyimpan tab biodata, kepegawaian & akun.'}
            </p>
            <div className="flex items-center justify-end gap-2">
              <Button type="button" variant="outline" size="sm" className="text-xs" onClick={closeEdit}>
                Batal
              </Button>
              <Button type="submit" form="edit-teacher-form" size="sm" className="text-xs" disabled={isPending}>
                {isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Konfirmasi hapus permanen foto profil */}
      <ConfirmDialog
        open={confirmRemoveAvatar}
        onOpenChange={setConfirmRemoveAvatar}
        title="Hapus foto profil permanen?"
        description="Foto profil akan dihapus permanen dari penyimpanan Supabase Storage dan tidak dapat dikembalikan."
        confirmLabel={avatarPending ? 'Menghapus...' : 'Ya, Hapus Permanen'}
        variant="destructive"
        onConfirm={handleRemoveAvatar}
      />

      {/* Dialog tambah guru */}
      <Dialog open={createForm !== null} onOpenChange={(open) => !open && setCreateForm(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">Tambah Guru</DialogTitle>
            <DialogDescription className="text-xs">
              Akun dibuat dengan password sementara; guru wajib menggantinya saat login pertama.
            </DialogDescription>
          </DialogHeader>
          {createForm && (
            <form onSubmit={submitCreate} className="space-y-3.5 py-1">
              <div className="space-y-1">
                <Label htmlFor="new-teacher-name" className="text-xs">Nama Lengkap & Gelar</Label>
                <Input
                  id="new-teacher-name"
                  required
                  placeholder="Contoh: Ustadz Rahmat Hidayat M.Pd"
                  className="h-8 text-xs"
                  value={createForm.name}
                  onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="new-teacher-email" className="text-xs">Email</Label>
                <Input
                  id="new-teacher-email"
                  type="email"
                  required
                  placeholder="nama@sdit-fajar.sch.id"
                  className="h-8 text-xs"
                  value={createForm.email}
                  onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="new-teacher-phone" className="text-xs">No. WhatsApp / HP</Label>
                  <Input
                    id="new-teacher-phone"
                    placeholder="0812xxxxxxxx"
                    className="h-8 text-xs font-mono"
                    value={createForm.phone}
                    onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="new-teacher-nuptk" className="text-xs">NUPTK (16 digit)</Label>
                  <Input
                    id="new-teacher-nuptk"
                    required
                    inputMode="numeric"
                    pattern="\d{16}"
                    maxLength={16}
                    title="NUPTK terdiri dari 16 digit angka"
                    className="h-8 text-xs font-mono"
                    value={createForm.nuptk}
                    onChange={(e) => setCreateForm({ ...createForm, nuptk: e.target.value.replace(/\D/g, '') })}
                  />
                </div>
              </div>
              <DialogFooter className="pt-2">
                <Button type="button" variant="outline" size="sm" className="text-xs" onClick={() => setCreateForm(null)}>
                  Batal
                </Button>
                <Button type="submit" size="sm" className="text-xs" disabled={isPending}>
                  {isPending ? 'Menyimpan...' : 'Tambah Guru'}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog kelola jabatan khusus pengguna non-admin ber-izin jabatan.kelola */}
      <Dialog
        open={activeManagingPositionsTeacher !== null}
        onOpenChange={(open) => !open && setManagingPositionsFor(null)}
      >
        <DialogContent className="sm:max-w-xl max-h-[90vh] flex flex-col gap-0 p-0 overflow-hidden">
          <DialogHeader className="border-b border-border px-5 py-4">
            <DialogTitle className="text-base font-semibold">
              Kelola Jabatan — {activeManagingPositionsTeacher?.profiles?.name ?? 'Guru'}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Perubahan jabatan langsung tersimpan dan disinkronkan dengan data wali kelas di halaman Rombel.
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">
            {activeManagingPositionsTeacher && (
              <TeacherPositionsEditor
                teacher={activeManagingPositionsTeacher}
                positions={positions}
                classrooms={classrooms}
                academicYears={academicYears}
                isPending={isPending}
                run={run}
              />
            )}
          </div>
          <DialogFooter className="border-t border-border px-5 py-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-xs"
              onClick={() => setManagingPositionsFor(null)}
            >
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog hapus guru */}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Hapus ${deleting?.profiles?.name ?? 'guru'}?`}
        description="Akun dan data guru dihapus permanen beserta foto profilnya. Guru yang sudah punya riwayat (jabatan, penugasan, jadwal, presensi, nilai, dll.) tidak dapat dihapus; ubah statusnya menjadi nonaktif."
        confirmLabel={isPending ? 'Menghapus...' : 'Hapus'}
        variant="destructive"
        pending={isPending}
        onConfirm={() => deleting && run(() => deleteTeacherAction(deleting.id), () => setDeleting(null))}
      />

      {/* Dialog password sementara */}
      <Dialog open={credential !== null} onOpenChange={(open) => !open && setCredential(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-emerald-600 flex items-center gap-2">
              <CheckCircle2 className="size-5" />
              Password Sementara Dibuat
            </DialogTitle>
            <DialogDescription className="text-xs">
              Salin password berikut dan serahkan kepada guru terkait. Password ini tidak ditampilkan lagi.
            </DialogDescription>
          </DialogHeader>
          {credential && (
            <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-2 text-xs">
              <div>
                <span className="text-muted-foreground">Nama: </span>
                <span className="font-semibold text-foreground">{credential.name}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Password Sementara: </span>
                <span className="font-mono font-bold text-primary select-all text-sm block mt-0.5 bg-background p-1.5 rounded border border-border">
                  {credential.password}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground italic">* Guru wajib mengganti password ini saat login.</p>
            </div>
          )}
          <DialogFooter>
            <Button size="sm" className="text-xs" onClick={() => setCredential(null)}>
              Tutup & Selesai
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

type RunFn = <T>(action: () => Promise<ActionResult<T>>, onSuccess?: (data: T) => void) => void;

/** Daftar jabatan guru (aktif/nonaktif) + form tetapkan jabatan baru. Dipakai di dialog Edit Data. */
function TeacherPositionsEditor({
  teacher,
  positions,
  classrooms,
  academicYears,
  isPending,
  run,
}: {
  teacher: TeacherItem;
  positions: PositionOption[];
  classrooms: ClassroomOption[];
  academicYears: { id: string; name: string; is_active: boolean }[];
  isPending: boolean;
  run: RunFn;
}) {
  const defaultYearId = academicYears.find((y) => y.is_active)?.id ?? academicYears[0]?.id ?? NONE;
  const [positionId, setPositionId] = React.useState('');
  const [yearId, setYearId] = React.useState(defaultYearId);
  const [classroomId, setClassroomId] = React.useState('');
  // Rombel yang sudah diwali guru lain menunggu konfirmasi penggantian.
  const [pendingClassroom, setPendingClassroom] = React.useState<ClassroomOption | null>(null);

  const selectedPosition = positions.find((p) => p.id === positionId);
  const isHomeroom = selectedPosition?.code === HOMEROOM_POSITION_CODE;
  const canAssign = Boolean(positionId) && (!isHomeroom || Boolean(classroomId));
  const myHomeroomByYear = new Map(
    classrooms.filter((c) => c.homeroom_teacher_id === teacher.id).map((c) => [c.academic_year_id, c.name])
  );

  const selectClassroom = (id: string) => {
    const classroom = classrooms.find((c) => c.id === id);
    if (classroom?.homeroom_teacher_id && classroom.homeroom_teacher_id !== teacher.id) {
      setPendingClassroom(classroom);
      return;
    }
    setClassroomId(id);
  };

  const pendingWaliName = pendingClassroom?.teachers?.profiles?.name ?? 'guru lain';
  const teacherName = teacher.profiles?.name ?? 'guru ini';

  const selectPosition = (value: string) => {
    setPositionId(value);
    setClassroomId('');
  };

  const assign = () => {
    if (!canAssign) {
      toast.error(isHomeroom ? 'Pilih rombel untuk jabatan Wali Kelas.' : 'Pilih jabatan yang akan ditetapkan.');
      return;
    }
    run(
      () =>
        assignTeacherPositionAction({
          teacher_id: teacher.id,
          position_id: positionId,
          academic_year_id: isHomeroom || yearId === NONE ? null : yearId,
          classroom_id: isHomeroom ? classroomId : null,
        }),
      () => {
        setPositionId('');
        setClassroomId('');
      }
    );
  };

  // Hanya jabatan aktif yang ditampilkan; riwayat nonaktif tetap tersimpan dan
  // aktif kembali bila jabatan yang sama ditetapkan lagi.
  const assignments = (teacher.teacher_positions ?? []).filter((tp) => tp.is_active && tp.positions?.is_active);

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        {assignments.length === 0 ? (
          <p className="rounded-md border border-dashed border-border p-3 text-center text-xs text-muted-foreground italic">
            Belum memegang jabatan aktif.
          </p>
        ) : (
          assignments.map((tp) => (
            <div key={tp.id} className="flex items-center justify-between gap-3 rounded-md border border-border p-2.5">
              <div className="min-w-0">
                <span className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-foreground">
                  {tp.positions?.name}
                  {tp.classrooms?.name && (
                    <Badge variant="secondary" className="text-[10px]">
                      Rombel {tp.classrooms.name}
                    </Badge>
                  )}
                </span>
                <span className="block text-[11px] text-muted-foreground">
                  {tp.academic_years?.name ? `Tahun ajaran ${tp.academic_years.name}` : 'Tanpa tahun ajaran'}
                </span>
                <span className="mt-1.5 flex flex-wrap items-center gap-1">
                  <span className="text-[11px] text-muted-foreground">Hak akses:</span>
                  {positionAccessLabels(tp.positions).map((label) => (
                    <Badge key={label} variant="outline" className="text-[10px] font-normal">
                      {label}
                    </Badge>
                  ))}
                  {positionAccessLabels(tp.positions).length === 0 && (
                    <span className="text-[11px] italic text-muted-foreground">Tidak ada hak akses khusus</span>
                  )}
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs shrink-0"
                disabled={isPending}
                onClick={() => run(() => toggleTeacherPositionAction(tp.id, false))}
              >
                Nonaktifkan
              </Button>
            </div>
          ))
        )}
      </div>

      <div className="space-y-3 rounded-md border border-border bg-muted/30 p-3">
        <p className="text-xs font-medium">Tetapkan jabatan baru</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label className="text-xs">Jabatan</Label>
            <Select value={positionId} onValueChange={selectPosition}>
              <SelectTrigger className="text-xs h-9 w-full bg-background">
                <SelectValue placeholder="-- Pilih Jabatan --" />
              </SelectTrigger>
              <SelectContent>
                {positions.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {isHomeroom ? (
            <div className="space-y-1">
              <Label className="text-xs">Nama Rombel</Label>
              <Select value={classroomId} onValueChange={selectClassroom}>
                <SelectTrigger className="text-xs h-9 w-full bg-background">
                  <SelectValue placeholder="-- Pilih Rombel --" />
                </SelectTrigger>
                <SelectContent>
                  {classrooms.map((c) => {
                    const currentName = c.teachers?.profiles?.name;
                    const isMine = c.homeroom_teacher_id === teacher.id;
                    // Maksimal 1 rombel per tahun ajaran untuk satu wali kelas.
                    const heldThisYear = myHomeroomByYear.get(c.academic_year_id);
                    const blocked = !isMine && Boolean(heldThisYear);
                    return (
                      <SelectItem key={c.id} value={c.id} disabled={isMine || blocked}>
                        {c.name}
                        {c.academic_years?.name ? ` · ${c.academic_years.name}` : ''}
                        {isMine
                          ? ' (wali kelas ini)'
                          : blocked
                            ? ` (sudah wali ${heldThisYear} tahun ini)`
                            : c.homeroom_teacher_id
                              ? ` — wali: ${currentName ?? 'guru lain'}`
                              : ' — belum ada wali'}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <div className="space-y-1">
              <Label className="text-xs">Tahun Ajaran</Label>
              <Select value={yearId} onValueChange={setYearId}>
                <SelectTrigger className="text-xs h-9 w-full bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>-- Tanpa Tahun Ajaran --</SelectItem>
                  {academicYears.map((y) => (
                    <SelectItem key={y.id} value={y.id}>
                      {y.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {isHomeroom && (
          <p className="text-[11px] text-muted-foreground">
            {classrooms.length === 0
              ? 'Belum ada rombel aktif. Buat rombel di halaman Rombongan Belajar.'
              : 'Satu guru hanya boleh menjadi wali 1 rombel per tahun ajaran. Tahun ajaran mengikuti rombel; bila rombel sudah punya wali kelas, wali lama digantikan.'}
          </p>
        )}

        <div className="flex justify-end">
          <Button type="button" size="sm" className="text-xs" disabled={isPending || !canAssign} onClick={assign}>
            {isPending ? 'Menyimpan...' : 'Tetapkan Jabatan'}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={pendingClassroom !== null}
        onOpenChange={(open) => !open && setPendingClassroom(null)}
        title={`Ganti wali kelas "${pendingWaliName}"?`}
        description={
          pendingClassroom && (
            <>
              Rombel {pendingClassroom.name}
              {pendingClassroom.academic_years?.name ? ` (${pendingClassroom.academic_years.name})` : ''} saat ini diwali
              oleh {pendingWaliName}. Apakah Anda yakin ingin mengganti wali kelas &quot;{pendingWaliName}&quot; dengan{' '}
              {teacherName}? Jabatan Wali Kelas {pendingWaliName} untuk rombel ini dinonaktifkan setelah Anda menekan
              Tetapkan Jabatan.
            </>
          )
        }
        confirmLabel="Ya, Ganti"
        variant="default"
        onConfirm={() => {
          if (pendingClassroom) setClassroomId(pendingClassroom.id);
          setPendingClassroom(null);
        }}
      />
    </div>
  );
}
