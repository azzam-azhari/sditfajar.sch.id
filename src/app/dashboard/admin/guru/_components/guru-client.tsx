'use client';

import { ExcelImportDialog } from '@/components/common/excel-import-dialog';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  CheckCircle2,
  KeyRound,
  MoreHorizontal,
  Pencil,
  Search,
  Trash2,
  Upload,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { assignTeacherPositionAction, toggleTeacherPositionAction } from '@/actions/position.actions';
import {
  createTeacherAction,
  deleteTeacherAction,
  resetTeacherPasswordAction,
  updateTeacherAction,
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

export interface TeacherItem {
  id: string;
  profile_id: string;
  nuptk: string;
  bio: string | null;
  is_active: boolean;
  profiles: {
    name: string;
    email: string | null;
    phone: string | null;
    avatar_url: string | null;
    must_change_password: boolean;
  } | null;
  teacher_positions: TeacherAssignment[] | null;
}

/** Hak akses dari jabatan (tabel position_permissions); wali kelas juga mengelola tabungan rombel yang diampu. */
function positionAccessLabels(position: TeacherAssignment['positions']): string[] {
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
  /** Admin & super admin: boleh tambah, edit akun, reset password, dan hapus guru. */
  canManageAccounts: boolean;
}

const NONE = 'none';

const STATUS_FILTERS = [
  { value: 'all', label: 'Semua' },
  { value: 'active', label: 'Aktif' },
  { value: 'inactive', label: 'Nonaktif' },
] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number]['value'];

type EditForm = {
  id: string;
  name: string;
  email: string;
  password: string;
  must_change_password: boolean;
  nuptk: string;
  phone: string;
  bio: string;
  is_active: boolean;
};

const EMPTY_CREATE = { name: '', email: '', phone: '', nuptk: '' };

function initials(name: string) {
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

export function GuruClient({ teachers, positions, classrooms, academicYears, canManageAccounts }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>('all');

  const [editForm, setEditForm] = React.useState<EditForm | null>(null);
  const [deleting, setDeleting] = React.useState<TeacherItem | null>(null);
  const [createForm, setCreateForm] = React.useState<typeof EMPTY_CREATE | null>(null);
  const [importOpen, setImportOpen] = React.useState(false);
  const [credential, setCredential] = React.useState<{ name: string; password: string } | null>(null);

  const editingTeacher = editForm ? teachers.find((t) => t.id === editForm.id) ?? null : null;

  const filteredTeachers = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return teachers.filter((t) => {
      const matchStatus =
        statusFilter === 'all' || (statusFilter === 'active' ? t.is_active : !t.is_active);
      const matchSearch =
        !q ||
        (t.profiles?.name ?? '').toLowerCase().includes(q) ||
        (t.profiles?.email ?? '').toLowerCase().includes(q) ||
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

  const openEdit = (teacher: TeacherItem) =>
    setEditForm({
      id: teacher.id,
      name: teacher.profiles?.name ?? '',
      email: teacher.profiles?.email ?? '',
      password: '',
      must_change_password: teacher.profiles?.must_change_password ?? false,
      nuptk: teacher.nuptk,
      phone: teacher.profiles?.phone ?? '',
      bio: teacher.bio ?? '',
      is_active: teacher.is_active,
    });

  const submitEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editForm) return;
    run(
      () =>
        updateTeacherAction({
          ...editForm,
          password: editForm.password || null,
          phone: editForm.phone || null,
          bio: editForm.bio || null,
        }),
      () => setEditForm(null)
    );
  };

  const resetPassword = (teacher: TeacherItem) =>
    run(
      () => resetTeacherPasswordAction(teacher.id),
      (data) => {
        setCredential({ name: teacher.profiles?.name ?? 'Guru', password: data.temporaryPassword });
        setEditForm((prev) => (prev ? { ...prev, password: '', must_change_password: true } : prev));
      }
    );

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
      cell: (item) => (
        <div className="flex items-center gap-2.5">
          <Avatar size="sm">
            {item.profiles?.avatar_url && <AvatarImage src={item.profiles.avatar_url} alt="" />}
            <AvatarFallback className="text-[10px]">{initials(item.profiles?.name ?? '')}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <span className="font-semibold text-xs text-foreground block">{item.profiles?.name || 'Tanpa Nama'}</span>
            <span className="text-[11px] text-muted-foreground font-mono">{item.profiles?.email || '-'}</span>
          </div>
        </div>
      ),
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
      cell: (item) => (
        <div className="flex items-center gap-1.5">
          {item.is_active ? (
            <>
              <CheckCircle2 className="size-3.5 text-emerald-600" />
              <span className="text-xs text-emerald-600 font-medium">Aktif Mengajar</span>
            </>
          ) : (
            <>
              <XCircle className="size-3.5 text-muted-foreground" />
              <span className="text-xs text-muted-foreground font-medium">Cuti / Nonaktif</span>
            </>
          )}
        </div>
      ),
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
              <DropdownMenuItem className="cursor-pointer" onClick={() => openEdit(item)}>
                <Pencil className="size-3.5 mr-2" />
                Edit Data
              </DropdownMenuItem>
              <DropdownMenuItem className="cursor-pointer" disabled={isPending} onClick={() => resetPassword(item)}>
                <KeyRound className="size-3.5 mr-2" />
                Reset Password
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="cursor-pointer text-rose-600" onClick={() => setDeleting(item)}>
                <Trash2 className="size-3.5 mr-2" />
                Hapus
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <span className="text-xs text-muted-foreground">-</span>
        ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Pencarian, filter status, tambah guru */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex flex-1 flex-col lg:flex-row lg:items-center gap-2 min-w-0">
          <div className="relative w-full lg:max-w-xs">
            <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              placeholder="Cari nama, email, atau NUPTK..."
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

      {/* Dialog edit data guru */}
      <Dialog open={editForm !== null} onOpenChange={(open) => !open && setEditForm(null)}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col gap-0 p-0 overflow-hidden">
          <DialogHeader className="border-b border-border px-5 py-4">
            <DialogTitle className="sr-only">Edit Data Guru</DialogTitle>
            <DialogDescription className="sr-only">Perbarui data diri, akun, dan jabatan guru.</DialogDescription>
            {editForm && editingTeacher && (
              <div className="flex items-center gap-3 pr-6">
                <Avatar className="size-14">
                  {editingTeacher.profiles?.avatar_url && (
                    <AvatarImage src={editingTeacher.profiles.avatar_url} alt={`Foto ${editForm.name}`} />
                  )}
                  <AvatarFallback className="text-base">{initials(editForm.name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 text-left">
                  <p className="text-base font-semibold text-foreground truncate">{editForm.name || 'Tanpa Nama'}</p>
                  <p className="text-xs text-muted-foreground font-mono truncate">{editForm.email || '-'}</p>
                  <Badge
                    variant="outline"
                    className={cn(
                      'mt-1 text-[10px]',
                      editingTeacher.is_active
                        ? 'border-emerald-500/40 text-emerald-600'
                        : 'border-border text-muted-foreground'
                    )}
                  >
                    {editingTeacher.is_active ? 'Aktif Mengajar' : 'Cuti / Nonaktif'}
                  </Badge>
                </div>
              </div>
            )}
          </DialogHeader>

          {editForm && editingTeacher && (
            <Tabs defaultValue="data" className="flex-1 min-h-0 gap-0">
              <div className="px-5 pt-3">
                <TabsList className="w-full">
                  <TabsTrigger value="data" className="text-xs">Data Diri</TabsTrigger>
                  <TabsTrigger value="akun" className="text-xs">Akun & Password</TabsTrigger>
                  <TabsTrigger value="jabatan" className="text-xs">Jabatan</TabsTrigger>
                </TabsList>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">
                <form id="edit-teacher-form" onSubmit={submitEdit}>
                  <TabsContent value="data" className="grid gap-3.5 sm:grid-cols-2">
                    <div className="space-y-1 sm:col-span-2">
                      <Label htmlFor="teacher-name" className="text-xs">Nama Lengkap & Gelar</Label>
                      <Input
                        id="teacher-name"
                        required
                        className="h-9 text-xs"
                        value={editForm.name}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="teacher-nuptk" className="text-xs">NUPTK (16 digit)</Label>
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
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="teacher-phone" className="text-xs">No. WhatsApp / HP</Label>
                      <Input
                        id="teacher-phone"
                        className="h-9 text-xs font-mono"
                        placeholder="0812xxxxxxxx"
                        value={editForm.phone}
                        onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Status</Label>
                      <Select
                        value={editForm.is_active ? 'active' : 'inactive'}
                        onValueChange={(v) => setEditForm({ ...editForm, is_active: v === 'active' })}
                      >
                        <SelectTrigger className="text-xs h-9 w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="active">Aktif Mengajar</SelectItem>
                          <SelectItem value="inactive">Cuti / Nonaktif</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <Label htmlFor="teacher-bio" className="text-xs">Bio / Keterangan (opsional)</Label>
                      <Textarea
                        id="teacher-bio"
                        className="text-xs min-h-20"
                        value={editForm.bio}
                        onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
                      />
                    </div>
                  </TabsContent>

                  <TabsContent value="akun" className="space-y-4">
                    <div className="space-y-1">
                      <Label htmlFor="teacher-email" className="text-xs">Email (untuk login)</Label>
                      <Input
                        id="teacher-email"
                        type="email"
                        required
                        className="h-9 text-xs"
                        value={editForm.email}
                        onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="teacher-password" className="text-xs">Password baru (opsional)</Label>
                      <Input
                        id="teacher-password"
                        type="password"
                        autoComplete="new-password"
                        minLength={8}
                        placeholder="Kosongkan bila tidak diubah"
                        className="h-9 text-xs"
                        value={editForm.password}
                        onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                      />
                      <p className="text-[11px] text-muted-foreground">Minimal 8 karakter. Tersimpan saat menekan Simpan Perubahan.</p>
                    </div>
                    <label className="flex items-start gap-2.5 rounded-md border border-border p-3 text-xs cursor-pointer">
                      <Checkbox
                        className="mt-0.5"
                        checked={editForm.must_change_password}
                        onCheckedChange={(checked) => setEditForm({ ...editForm, must_change_password: checked === true })}
                      />
                      <span>
                        <span className="block font-medium text-foreground">Wajib ganti password</span>
                        <span className="block text-[11px] text-muted-foreground">
                          Guru diminta membuat password baru saat login berikutnya.
                        </span>
                      </span>
                    </label>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-md bg-muted/40 p-3">
                      <div>
                        <p className="text-xs font-medium text-foreground">Lupa password?</p>
                        <p className="text-[11px] text-muted-foreground">
                          Buat password sementara sekarang; guru wajib menggantinya saat login.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 text-xs shrink-0"
                        disabled={isPending}
                        onClick={() => resetPassword(editingTeacher)}
                      >
                        <KeyRound className="size-3.5 mr-1.5" />
                        Reset Password
                      </Button>
                    </div>
                  </TabsContent>
                </form>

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
            </Tabs>
          )}

          <DialogFooter className="border-t border-border px-5 py-3">
            <Button type="button" variant="outline" size="sm" className="text-xs" onClick={() => setEditForm(null)}>
              Batal
            </Button>
            <Button type="submit" form="edit-teacher-form" size="sm" className="text-xs" disabled={isPending}>
              {isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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

      {/* Dialog hapus guru */}
      <Dialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">Hapus {deleting?.profiles?.name ?? 'guru'}?</DialogTitle>
            <DialogDescription className="text-xs">
              Akun dan data guru dihapus permanen. Guru yang sudah punya riwayat (jabatan, penugasan, jadwal, presensi,
              nilai, dll.) tidak dapat dihapus; ubah statusnya menjadi nonaktif.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="sm" className="text-xs" onClick={() => setDeleting(null)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              size="sm"
              className="text-xs"
              disabled={isPending}
              onClick={() => deleting && run(() => deleteTeacherAction(deleting.id), () => setDeleting(null))}
            >
              {isPending ? 'Menghapus...' : 'Hapus'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
