'use client';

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
  UserCog,
  UserPlus,
  XCircle,
} from 'lucide-react';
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
  positions: { id: string; name: string; is_active: boolean } | null;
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

export interface PositionOption {
  id: string;
  name: string;
}

interface Props {
  teachers: TeacherItem[];
  positions: PositionOption[];
  classrooms: { id: string; name: string }[];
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
  const [managingTeacherId, setManagingTeacherId] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState<TeacherItem | null>(null);
  const [createForm, setCreateForm] = React.useState<typeof EMPTY_CREATE | null>(null);
  const [credential, setCredential] = React.useState<{ name: string; password: string } | null>(null);

  const editingTeacher = editForm ? teachers.find((t) => t.id === editForm.id) ?? null : null;
  const managingTeacher = teachers.find((t) => t.id === managingTeacherId) ?? null;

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
      cell: (item) => (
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
            {canManageAccounts && (
              <DropdownMenuItem className="cursor-pointer" onClick={() => openEdit(item)}>
                <Pencil className="size-3.5 mr-2" />
                Edit Data
              </DropdownMenuItem>
            )}
            <DropdownMenuItem className="cursor-pointer" onClick={() => setManagingTeacherId(item.id)}>
              <UserCog className="size-3.5 mr-2" />
              Atur Jabatan
            </DropdownMenuItem>
            {canManageAccounts && (
              <>
                <DropdownMenuItem className="cursor-pointer" disabled={isPending} onClick={() => resetPassword(item)}>
                  <KeyRound className="size-3.5 mr-2" />
                  Reset Password
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="cursor-pointer text-rose-600" onClick={() => setDeleting(item)}>
                  <Trash2 className="size-3.5 mr-2" />
                  Hapus
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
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
          <Button size="sm" className="text-xs h-9" onClick={() => setCreateForm({ ...EMPTY_CREATE })}>
            <UserPlus className="size-3.5 mr-1.5" />
            Tambah Guru
          </Button>
        )}
      </div>

      <ZebraDataTable
        data={filteredTeachers}
        columns={columns}
        keyExtractor={(item) => item.id}
        emptyText={teachers.length === 0 ? 'Belum ada data tenaga pendidik.' : 'Tidak ada guru yang sesuai pencarian.'}
        mobileCards
      />

      {/* Dialog edit data guru */}
      <Dialog open={editForm !== null} onOpenChange={(open) => !open && setEditForm(null)}>
        <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">Edit Data Guru</DialogTitle>
            <DialogDescription className="text-xs">Perbarui akun, biodata, status, dan jabatan guru.</DialogDescription>
          </DialogHeader>
          {editForm && editingTeacher && (
            <>
              <form id="edit-teacher-form" onSubmit={submitEdit} className="space-y-3.5 py-1">
                <div className="flex items-center gap-3">
                  <Avatar className="size-16">
                    {editingTeacher.profiles?.avatar_url && (
                      <AvatarImage src={editingTeacher.profiles.avatar_url} alt={`Foto ${editForm.name}`} />
                    )}
                    <AvatarFallback className="text-lg">{initials(editForm.name)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{editForm.name || 'Tanpa Nama'}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {editingTeacher.profiles?.avatar_url ? 'Foto profil guru' : 'Guru belum mengunggah foto profil'}
                    </p>
                  </div>
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="teacher-name" className="text-xs">Nama Lengkap & Gelar</Label>
                    <Input
                      id="teacher-name"
                      required
                      className="h-8 text-xs"
                      value={editForm.name}
                      onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="teacher-email" className="text-xs">Email (untuk login)</Label>
                    <Input
                      id="teacher-email"
                      type="email"
                      required
                      className="h-8 text-xs"
                      value={editForm.email}
                      onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="teacher-phone" className="text-xs">No. WhatsApp / HP</Label>
                    <Input
                      id="teacher-phone"
                      className="h-8 text-xs font-mono"
                      placeholder="0812xxxxxxxx"
                      value={editForm.phone}
                      onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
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
                      className="h-8 text-xs font-mono"
                      value={editForm.nuptk}
                      onChange={(e) => setEditForm({ ...editForm, nuptk: e.target.value.replace(/\D/g, '') })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Status</Label>
                    <Select
                      value={editForm.is_active ? 'active' : 'inactive'}
                      onValueChange={(v) => setEditForm({ ...editForm, is_active: v === 'active' })}
                    >
                      <SelectTrigger className="text-xs h-8">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active">Aktif Mengajar</SelectItem>
                        <SelectItem value="inactive">Cuti / Nonaktif</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <fieldset className="space-y-2.5 rounded-md border border-border p-3">
                  <legend className="px-1 text-xs font-medium">Password</legend>
                  <div className="flex flex-col sm:flex-row sm:items-end gap-2">
                    <div className="space-y-1 flex-1">
                      <Label htmlFor="teacher-password" className="text-xs">Password baru (opsional)</Label>
                      <Input
                        id="teacher-password"
                        type="password"
                        autoComplete="new-password"
                        minLength={8}
                        placeholder="Kosongkan bila tidak diubah"
                        className="h-8 text-xs"
                        value={editForm.password}
                        onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 text-xs"
                      disabled={isPending}
                      onClick={() => resetPassword(editingTeacher)}
                    >
                      <KeyRound className="size-3.5 mr-1.5" />
                      Reset (lupa password)
                    </Button>
                  </div>
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <Checkbox
                      checked={editForm.must_change_password}
                      onCheckedChange={(checked) => setEditForm({ ...editForm, must_change_password: checked === true })}
                    />
                    Wajib ganti password saat login berikutnya
                  </label>
                </fieldset>

                <div className="space-y-1">
                  <Label htmlFor="teacher-bio" className="text-xs">Bio / Keterangan (opsional)</Label>
                  <Textarea
                    id="teacher-bio"
                    className="text-xs min-h-16"
                    value={editForm.bio}
                    onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
                  />
                </div>
              </form>

              <div className="space-y-2 border-t border-border pt-3">
                <p className="text-xs font-medium">Jabatan</p>
                <TeacherPositionsEditor
                  teacher={editingTeacher}
                  positions={positions}
                  classrooms={classrooms}
                  academicYears={academicYears}
                  isPending={isPending}
                  run={run}
                />
              </div>

              <DialogFooter className="pt-2">
                <Button type="button" variant="outline" size="sm" className="text-xs" onClick={() => setEditForm(null)}>
                  Batal
                </Button>
                <Button type="submit" form="edit-teacher-form" size="sm" className="text-xs" disabled={isPending}>
                  {isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog atur jabatan saja */}
      <Dialog open={managingTeacher !== null} onOpenChange={(open) => !open && setManagingTeacherId(null)}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">Atur Jabatan — {managingTeacher?.profiles?.name ?? 'Guru'}</DialogTitle>
            <DialogDescription className="text-xs">Tetapkan atau nonaktifkan jabatan yang diemban guru ini.</DialogDescription>
          </DialogHeader>
          {managingTeacher && (
            <TeacherPositionsEditor
              teacher={managingTeacher}
              positions={positions}
              classrooms={classrooms}
              academicYears={academicYears}
              isPending={isPending}
              run={run}
            />
          )}
          <DialogFooter className="pt-1">
            <Button type="button" variant="outline" size="sm" className="text-xs" onClick={() => setManagingTeacherId(null)}>
              Tutup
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

/** Daftar jabatan guru (aktif/nonaktif) + form tetapkan jabatan baru. Dipakai di dialog Edit dan Atur Jabatan. */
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
  classrooms: { id: string; name: string }[];
  academicYears: { id: string; name: string; is_active: boolean }[];
  isPending: boolean;
  run: RunFn;
}) {
  const defaultYearId = academicYears.find((y) => y.is_active)?.id ?? academicYears[0]?.id ?? NONE;
  const [positionId, setPositionId] = React.useState('');
  const [yearId, setYearId] = React.useState(defaultYearId);
  const [classroomId, setClassroomId] = React.useState(NONE);

  const assign = () => {
    if (!positionId) {
      toast.error('Pilih jabatan yang akan ditetapkan.');
      return;
    }
    run(
      () =>
        assignTeacherPositionAction({
          teacher_id: teacher.id,
          position_id: positionId,
          academic_year_id: yearId === NONE ? null : yearId,
          classroom_id: classroomId === NONE ? null : classroomId,
        }),
      () => setPositionId('')
    );
  };

  const assignments = teacher.teacher_positions ?? [];

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        {assignments.length === 0 ? (
          <p className="text-xs text-muted-foreground italic">Belum memegang jabatan.</p>
        ) : (
          assignments.map((tp) => (
            <div key={tp.id} className="flex items-center justify-between gap-3 rounded-md border border-border p-2.5">
              <div>
                <span className="block text-xs font-medium text-foreground">
                  {tp.positions?.name ?? 'Jabatan dihapus'}
                  {!tp.positions?.is_active && tp.positions ? ' (jabatan nonaktif)' : ''}
                  {!tp.is_active ? ' — nonaktif' : ''}
                </span>
                <span className="block text-[11px] text-muted-foreground">
                  {[tp.academic_years?.name, tp.classrooms?.name && `Rombel ${tp.classrooms.name}`].filter(Boolean).join(' • ') ||
                    'Tanpa tahun ajaran / rombel'}
                </span>
              </div>
              <Button
                type="button"
                variant={tp.is_active ? 'outline' : 'secondary'}
                size="sm"
                className="h-7 text-xs shrink-0"
                disabled={isPending}
                onClick={() => run(() => toggleTeacherPositionAction(tp.id, !tp.is_active))}
              >
                {tp.is_active ? 'Nonaktifkan' : 'Aktifkan'}
              </Button>
            </div>
          ))
        )}
      </div>

      <div className="space-y-3 rounded-md bg-muted/40 p-3">
        <p className="text-xs font-medium">Tetapkan jabatan baru</p>
        <div className="space-y-1">
          <Label className="text-xs">Jabatan</Label>
          <Select value={positionId} onValueChange={setPositionId}>
            <SelectTrigger className="text-xs h-8 bg-background">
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
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label className="text-xs">Tahun Ajaran</Label>
            <Select value={yearId} onValueChange={setYearId}>
              <SelectTrigger className="text-xs h-8 bg-background">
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
          <div className="space-y-1">
            <Label className="text-xs">Rombel (khusus Wali Kelas)</Label>
            <Select value={classroomId} onValueChange={setClassroomId}>
              <SelectTrigger className="text-xs h-8 bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>-- Tanpa Rombel --</SelectItem>
                {classrooms.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex justify-end">
          <Button type="button" size="sm" className="text-xs" disabled={isPending || !positionId} onClick={assign}>
            {isPending ? 'Menyimpan...' : 'Tetapkan Jabatan'}
          </Button>
        </div>
      </div>
    </div>
  );
}
