'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { CheckCircle2, MoreHorizontal, Pencil, Plus, Trash2, UserCog, XCircle } from 'lucide-react';
import { ZebraDataTable, type ZebraColumn } from '@/components/common/zebra-data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { PERMISSION_LABELS, isPermission, type Permission } from '@/constants/permissions';
import {
  POSITION_CATEGORIES,
  POSITION_CATEGORY_LABELS,
} from '@/validations/position.schema';
import {
  assignTeacherPositionAction,
  createPositionAction,
  deletePositionAction,
  togglePositionStatusAction,
  toggleTeacherPositionAction,
  updatePositionAction,
} from '@/actions/position.actions';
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
  nuptk: string;
  bio: string | null;
  is_active: boolean;
  profiles: { name: string; email: string | null; phone: string | null } | null;
  teacher_positions: TeacherAssignment[] | null;
}

export interface PositionItem {
  id: string;
  code: string;
  name: string;
  category: string;
  description: string | null;
  is_active: boolean;
  position_permissions: { permission_code: string }[] | null;
}

export interface PermissionOption {
  code: string;
  name: string;
  description: string | null;
}

interface Props {
  teachers: TeacherItem[];
  positions: PositionItem[];
  permissions: PermissionOption[];
  classrooms: { id: string; name: string }[];
  academicYears: { id: string; name: string; is_active: boolean }[];
}

const NONE = 'none';

type PositionForm = {
  id: string | null;
  code: string;
  name: string;
  category: string;
  description: string;
  is_active: boolean;
  permissions: Permission[];
};

const EMPTY_FORM: PositionForm = {
  id: null,
  code: '',
  name: '',
  category: 'lainnya',
  description: '',
  is_active: true,
  permissions: [],
};

function categoryLabel(category: string) {
  return POSITION_CATEGORY_LABELS[category as keyof typeof POSITION_CATEGORY_LABELS] ?? category;
}

function positionPermissions(position: PositionItem): Permission[] {
  return (position.position_permissions ?? []).map((pp) => pp.permission_code).filter(isPermission);
}

export function GuruJabatanClient({ teachers, positions, permissions, classrooms, academicYears }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  // Dialog jabatan (buat/edit)
  const [form, setForm] = React.useState<PositionForm | null>(null);
  // Dialog hapus jabatan
  const [deleting, setDeleting] = React.useState<PositionItem | null>(null);
  // Dialog atur jabatan guru
  const [managingTeacherId, setManagingTeacherId] = React.useState<string | null>(null);
  const defaultYearId = academicYears.find((y) => y.is_active)?.id ?? academicYears[0]?.id ?? NONE;
  const [assignPositionId, setAssignPositionId] = React.useState('');
  const [assignYearId, setAssignYearId] = React.useState(defaultYearId);
  const [assignClassroomId, setAssignClassroomId] = React.useState(NONE);

  const managingTeacher = teachers.find((t) => t.id === managingTeacherId) ?? null;
  const activePositions = positions.filter((p) => p.is_active);

  const holderCount = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const teacher of teachers) {
      for (const tp of teacher.teacher_positions ?? []) {
        if (tp.is_active && tp.positions) counts.set(tp.positions.id, (counts.get(tp.positions.id) ?? 0) + 1);
      }
    }
    return counts;
  }, [teachers]);

  const run = (action: () => Promise<ActionResult<unknown>>, onSuccess?: () => void) => {
    startTransition(async () => {
      const res = await action();
      if (res.success) {
        toast.success(res.message ?? 'Berhasil disimpan.');
        onSuccess?.();
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  const openCreate = () => setForm({ ...EMPTY_FORM });
  const openEdit = (position: PositionItem) =>
    setForm({
      id: position.id,
      code: position.code,
      name: position.name,
      category: position.category,
      description: position.description ?? '',
      is_active: position.is_active,
      permissions: positionPermissions(position),
    });

  const submitPosition = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const payload = {
      name: form.name,
      category: form.category as (typeof POSITION_CATEGORIES)[number],
      description: form.description || null,
      is_active: form.is_active,
      permissions: form.permissions,
    };
    run(
      () => (form.id ? updatePositionAction({ id: form.id, ...payload }) : createPositionAction({ code: form.code, ...payload })),
      () => setForm(null)
    );
  };

  const togglePermission = (code: Permission, checked: boolean) =>
    setForm((prev) =>
      prev
        ? {
            ...prev,
            permissions: checked ? [...new Set([...prev.permissions, code])] : prev.permissions.filter((p) => p !== code),
          }
        : prev
    );

  const openManageTeacher = (teacherId: string) => {
    setManagingTeacherId(teacherId);
    setAssignPositionId('');
    setAssignYearId(defaultYearId);
    setAssignClassroomId(NONE);
  };

  const submitAssign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!managingTeacher || !assignPositionId) {
      toast.error('Pilih jabatan yang akan ditetapkan.');
      return;
    }
    run(
      () =>
        assignTeacherPositionAction({
          teacher_id: managingTeacher.id,
          position_id: assignPositionId,
          academic_year_id: assignYearId === NONE ? null : assignYearId,
          classroom_id: assignClassroomId === NONE ? null : assignClassroomId,
        }),
      () => setAssignPositionId('')
    );
  };

  const teacherColumns: ZebraColumn<TeacherItem>[] = [
    {
      header: 'Nama Pendidik (Guru)',
      cardSlot: 'title',
      cell: (item) => (
        <div>
          <span className="font-semibold text-xs text-foreground block">{item.profiles?.name || 'Tanpa Nama'}</span>
          <span className="text-[11px] text-muted-foreground font-mono">{item.profiles?.email || '-'}</span>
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
        const names = (item.teacher_positions ?? [])
          .filter((tp) => tp.is_active && tp.positions?.is_active)
          .map((tp) => tp.positions!.name);
        return names.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {[...new Set(names)].map((name) => (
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
        <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => openManageTeacher(item.id)}>
          <UserCog className="size-3.5 mr-1.5" />
          Atur Jabatan
        </Button>
      ),
    },
  ];

  const positionColumns: ZebraColumn<PositionItem>[] = [
    {
      header: 'Jabatan',
      cardSlot: 'title',
      cell: (item) => (
        <div>
          <span className="font-semibold text-xs text-foreground block">{item.name}</span>
          <span className="text-[11px] text-muted-foreground font-mono">{item.code}</span>
        </div>
      ),
    },
    {
      header: 'Kategori',
      cell: (item) => <span className="text-xs text-muted-foreground">{categoryLabel(item.category)}</span>,
    },
    {
      header: 'Hak Akses',
      cardSlot: 'full',
      cell: (item) => {
        const codes = positionPermissions(item);
        return codes.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {codes.map((code) => (
              <Badge key={code} variant="secondary" className="text-[10px]">
                {PERMISSION_LABELS[code]}
              </Badge>
            ))}
          </div>
        ) : (
          <span className="text-xs text-muted-foreground italic">Tanpa hak akses khusus</span>
        );
      },
    },
    {
      header: 'Guru',
      isMono: true,
      align: 'center',
      cell: (item) => <span className="font-mono text-xs">{holderCount.get(item.id) ?? 0}</span>,
    },
    {
      header: 'Status',
      cell: (item) =>
        item.is_active ? (
          <span className="text-xs text-emerald-600 font-medium">Aktif</span>
        ) : (
          <span className="text-xs text-muted-foreground font-medium">Nonaktif</span>
        ),
    },
    {
      header: 'Aksi',
      align: 'right',
      cardSlot: 'footer',
      cell: (item) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="size-7 p-0 text-muted-foreground" aria-label={`Aksi jabatan ${item.name}`}>
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuLabel>Aksi Jabatan</DropdownMenuLabel>
            <DropdownMenuItem className="cursor-pointer" onClick={() => openEdit(item)}>
              <Pencil className="size-3.5 mr-2" />
              Edit & Hak Akses
            </DropdownMenuItem>
            <DropdownMenuItem
              className="cursor-pointer"
              disabled={isPending}
              onClick={() => run(() => togglePositionStatusAction(item.id, !item.is_active))}
            >
              {item.is_active ? (
                <>
                  <XCircle className="size-3.5 mr-2 text-rose-600" />
                  Nonaktifkan
                </>
              ) : (
                <>
                  <CheckCircle2 className="size-3.5 mr-2 text-emerald-600" />
                  Aktifkan
                </>
              )}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="cursor-pointer text-rose-600" onClick={() => setDeleting(item)}>
              <Trash2 className="size-3.5 mr-2" />
              Hapus
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <div className="space-y-8">
      <ZebraDataTable
        data={teachers}
        columns={teacherColumns}
        keyExtractor={(item) => item.id}
        emptyText="Belum ada data tenaga pendidik."
        mobileCards
      />

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-foreground">Jabatan</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Jabatan tambahan untuk guru beserta hak aksesnya. Satu guru boleh memegang lebih dari satu jabatan.
            </p>
          </div>
          <Button size="sm" className="text-xs h-9" onClick={openCreate}>
            <Plus className="size-3.5 mr-1.5" />
            Buat Jabatan Baru
          </Button>
        </div>
        <ZebraDataTable
          data={positions}
          columns={positionColumns}
          keyExtractor={(item) => item.id}
          emptyText="Belum ada jabatan."
          mobileCards
        />
      </section>

      {/* Dialog buat/edit jabatan */}
      <Dialog open={form !== null} onOpenChange={(open) => !open && setForm(null)}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">{form?.id ? 'Edit Jabatan' : 'Buat Jabatan Baru'}</DialogTitle>
            <DialogDescription className="text-xs">
              Hak akses menentukan menu dan data yang bisa dibuka guru pemegang jabatan ini.
            </DialogDescription>
          </DialogHeader>
          {form && (
            <form onSubmit={submitPosition} className="space-y-3.5 py-1">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="position-name" className="text-xs">Nama Jabatan</Label>
                  <Input
                    id="position-name"
                    className="h-8 text-xs"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Operator Sekolah"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="position-code" className="text-xs">Kode</Label>
                  <Input
                    id="position-code"
                    className="h-8 text-xs font-mono"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value.toLowerCase() })}
                    placeholder="operator_sekolah"
                    disabled={Boolean(form.id)}
                    required
                  />
                  <p className="text-[11px] text-muted-foreground">
                    {form.id ? 'Kode tidak dapat diubah.' : 'Huruf kecil, angka, garis bawah.'}
                  </p>
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Kategori</Label>
                <Select value={form.category} onValueChange={(value) => setForm({ ...form, category: value })}>
                  <SelectTrigger className="text-xs h-8">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {POSITION_CATEGORIES.map((category) => (
                      <SelectItem key={category} value={category}>
                        {POSITION_CATEGORY_LABELS[category]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="position-description" className="text-xs">Deskripsi (opsional)</Label>
                <Textarea
                  id="position-description"
                  className="text-xs min-h-16"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              <fieldset className="space-y-2">
                <legend className="text-xs font-medium mb-1">Hak Akses</legend>
                {permissions.filter((p) => isPermission(p.code)).map((permission) => {
                  const code = permission.code as Permission;
                  return (
                    <label
                      key={code}
                      className="flex items-start gap-2.5 rounded-md border border-border p-2.5 cursor-pointer hover:bg-muted/50"
                    >
                      <Checkbox
                        className="mt-0.5"
                        checked={form.permissions.includes(code)}
                        onCheckedChange={(checked) => togglePermission(code, checked === true)}
                      />
                      <span>
                        <span className="block text-xs font-medium text-foreground">{permission.name}</span>
                        {permission.description && (
                          <span className="block text-[11px] text-muted-foreground">{permission.description}</span>
                        )}
                      </span>
                    </label>
                  );
                })}
              </fieldset>

              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <Checkbox checked={form.is_active} onCheckedChange={(checked) => setForm({ ...form, is_active: checked === true })} />
                Jabatan aktif
              </label>

              <DialogFooter className="pt-2">
                <Button type="button" variant="outline" size="sm" className="text-xs" onClick={() => setForm(null)}>
                  Batal
                </Button>
                <Button type="submit" size="sm" className="text-xs" disabled={isPending}>
                  {isPending ? 'Menyimpan...' : form.id ? 'Simpan Perubahan' : 'Buat Jabatan'}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog hapus jabatan */}
      <Dialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">Hapus jabatan {deleting?.name}?</DialogTitle>
            <DialogDescription className="text-xs">
              Jabatan yang sudah pernah ditugaskan ke guru tidak dapat dihapus; nonaktifkan saja agar riwayatnya tetap ada.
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
              onClick={() => deleting && run(() => deletePositionAction(deleting.id), () => setDeleting(null))}
            >
              {isPending ? 'Menghapus...' : 'Hapus'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog atur jabatan guru */}
      <Dialog open={managingTeacher !== null} onOpenChange={(open) => !open && setManagingTeacherId(null)}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">Atur Jabatan — {managingTeacher?.profiles?.name ?? 'Guru'}</DialogTitle>
            <DialogDescription className="text-xs">Tetapkan atau nonaktifkan jabatan yang diemban guru ini.</DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            {(managingTeacher?.teacher_positions ?? []).length === 0 ? (
              <p className="text-xs text-muted-foreground italic">Belum memegang jabatan.</p>
            ) : (
              (managingTeacher?.teacher_positions ?? []).map((tp) => (
                <div key={tp.id} className="flex items-center justify-between gap-3 rounded-md border border-border p-2.5">
                  <div>
                    <span className="block text-xs font-medium text-foreground">
                      {tp.positions?.name ?? 'Jabatan dihapus'}
                      {!tp.positions?.is_active && tp.positions ? ' (jabatan nonaktif)' : ''}
                    </span>
                    <span className="block text-[11px] text-muted-foreground">
                      {[tp.academic_years?.name, tp.classrooms?.name && `Rombel ${tp.classrooms.name}`].filter(Boolean).join(' • ') || 'Tanpa tahun ajaran / rombel'}
                    </span>
                  </div>
                  <Button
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

          <form onSubmit={submitAssign} className="space-y-3 border-t border-border pt-4">
            <p className="text-xs font-medium">Tetapkan jabatan baru</p>
            <div className="space-y-1">
              <Label className="text-xs">Jabatan</Label>
              <Select value={assignPositionId} onValueChange={setAssignPositionId}>
                <SelectTrigger className="text-xs h-8">
                  <SelectValue placeholder="-- Pilih Jabatan --" />
                </SelectTrigger>
                <SelectContent>
                  {activePositions.map((p) => (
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
                <Select value={assignYearId} onValueChange={setAssignYearId}>
                  <SelectTrigger className="text-xs h-8">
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
                <Select value={assignClassroomId} onValueChange={setAssignClassroomId}>
                  <SelectTrigger className="text-xs h-8">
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
            <DialogFooter className="pt-1">
              <Button type="button" variant="outline" size="sm" className="text-xs" onClick={() => setManagingTeacherId(null)}>
                Tutup
              </Button>
              <Button type="submit" size="sm" className="text-xs" disabled={isPending || !assignPositionId}>
                {isPending ? 'Menyimpan...' : 'Tetapkan Jabatan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
