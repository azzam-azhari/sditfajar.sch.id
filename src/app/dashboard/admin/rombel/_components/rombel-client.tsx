'use client';

import * as React from 'react';
import { ZebraDataTable, ZebraColumn } from '@/components/common/zebra-data-table';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
import { Label } from '@/components/ui/label';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  createClassroomAction,
  updateClassroomAction,
  deleteClassroomAction,
} from '@/actions/academic.actions';
import { School, Plus, CheckCircle2, XCircle, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';

export interface ClassroomItem {
  id: string;
  name: string;
  is_active: boolean;
  class_id: string;
  academic_year_id: string;
  homeroom_teacher_id: string | null;
  classes?: {
    name: string;
    grade_level: number;
  };
  academic_years?: {
    name: string;
  };
  teachers?: {
    nuptk: string;
    profiles?: {
      name: string;
    };
  } | null;
}

interface RombelClientProps {
  initialClassrooms: ClassroomItem[];
  classes: { id: string; name: string; grade_level: number }[];
  academicYears: { id: string; name: string }[];
}

export function RombelClient({
  initialClassrooms,
  classes,
  academicYears,
}: RombelClientProps) {
  const router = useRouter();
  const [classrooms, setClassrooms] = React.useState<ClassroomItem[]>(initialClassrooms);
  const [isPending, startTransition] = React.useTransition();
  const [isFormOpen, setIsFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<ClassroomItem | null>(null);

  // Sinkronkan dengan data server terbaru setelah router.refresh()
  const [prevInitial, setPrevInitial] = React.useState(initialClassrooms);
  if (prevInitial !== initialClassrooms) {
    setPrevInitial(initialClassrooms);
    setClassrooms(initialClassrooms);
  }

  // Form State
  const [name, setName] = React.useState('');
  const [classId, setClassId] = React.useState(classes[0]?.id || '');
  const [yearId, setYearId] = React.useState(academicYears[0]?.id || '');

  const openCreate = () => {
    setEditing(null);
    setName('');
    setClassId(classes[0]?.id || '');
    setYearId(academicYears[0]?.id || '');
    setIsFormOpen(true);
  };

  const openEdit = (item: ClassroomItem) => {
    setEditing(item);
    setName(item.name);
    setClassId(item.class_id);
    setYearId(item.academic_year_id);
    setIsFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name,
      class_id: classId,
      academic_year_id: yearId,
    };
    startTransition(async () => {
      const res = editing
        ? await updateClassroomAction(editing.id, payload)
        : await createClassroomAction({ ...payload, is_active: true });

      if (res.success) {
        toast.success(res.message);
        setIsFormOpen(false);
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  const [toDelete, setToDelete] = React.useState<ClassroomItem | null>(null);

  const confirmDelete = () => {
    if (!toDelete) return;
    const item = toDelete;
    startTransition(async () => {
      const res = await deleteClassroomAction(item.id);
      if (res.success) {
        toast.success(res.message);
        setClassrooms((prev) => prev.filter((c) => c.id !== item.id));
        router.refresh();
      } else {
        toast.error(res.error);
      }
      setToDelete(null);
    });
  };

  const handleToggleActive = (item: ClassroomItem) => {
    startTransition(async () => {
      const res = await updateClassroomAction(item.id, {
        is_active: !item.is_active,
      });

      if (res.success) {
        toast.success(res.message);
        setClassrooms((prev) =>
          prev.map((c) => (c.id === item.id ? { ...c, is_active: !item.is_active } : c))
        );
      } else {
        toast.error(res.error);
      }
    });
  };

  const columns: ZebraColumn<ClassroomItem>[] = [
    {
      header: 'Nama Rombel',
      cell: (item) => (
        <span className="font-semibold text-xs text-foreground font-mono">
          {item.name}
        </span>
      ),
    },
    {
      header: 'Tingkat Kelas',
      cell: (item) => (
        <Badge variant="outline" className="border-primary/30 text-primary font-mono text-[11px]">
          {item.classes?.name || `Kelas ${item.classes?.grade_level || '-'}`}
        </Badge>
      ),
    },
    {
      header: 'Wali Kelas (Pembina)',
      cell: (item) => (
        <div>
          <span className="text-xs font-medium text-foreground block">
            {item.teachers?.profiles?.name || (
              <span className="text-muted-foreground italic">Belum Ditetapkan</span>
            )}
          </span>
          {item.teachers?.nuptk && (
            <span className="text-[10px] text-muted-foreground font-mono">
              NUPTK: {item.teachers.nuptk}
            </span>
          )}
        </div>
      ),
    },
    {
      header: 'Tahun Ajaran',
      cell: (item) => (
        <span className="text-xs text-muted-foreground font-mono">
          {item.academic_years?.name || '2026/2027'}
        </span>
      ),
    },
    {
      header: 'Status',
      cell: (item) => (
        <div className="flex items-center gap-1.5">
          {item.is_active ? (
            <>
              <CheckCircle2 className="size-3.5 text-emerald-600" />
              <span className="text-xs text-emerald-600 font-medium">Aktif</span>
            </>
          ) : (
            <>
              <XCircle className="size-3.5 text-muted-foreground" />
              <span className="text-xs text-muted-foreground font-medium">Nonaktif</span>
            </>
          )}
        </div>
      ),
    },
    {
      header: 'Aksi',
      align: 'right',
      cell: (item) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-7 p-0 text-muted-foreground hover:text-foreground"
              aria-label="Buka menu aksi"
            >
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuLabel>Aksi Rombel</DropdownMenuLabel>
            <DropdownMenuItem
              disabled={isPending}
              onClick={() => openEdit(item)}
              className="cursor-pointer"
            >
              <Pencil className="size-3.5 mr-2" />
              Edit Rombel
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={isPending}
              onClick={() => handleToggleActive(item)}
              className="cursor-pointer"
            >
              {item.is_active ? (
                <>
                  <XCircle className="size-3.5 mr-2 text-rose-600" />
                  Nonaktifkan Kelas
                </>
              ) : (
                <>
                  <CheckCircle2 className="size-3.5 mr-2 text-emerald-600" />
                  Aktifkan Kelas
                </>
              )}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              disabled={isPending}
              onClick={() => setToDelete(item)}
              className="cursor-pointer text-rose-600 focus:text-rose-600"
            >
              <Trash2 className="size-3.5 mr-2" />
              Hapus Rombel
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-xs text-muted-foreground">
          Total rombel terdaftar: <span className="font-semibold text-foreground">{classrooms.length}</span> kelas.
        </p>
        <Button size="sm" className="text-xs h-9" onClick={openCreate}>
          <Plus className="size-3.5 mr-1.5" />
          Tambah Rombel Baru
        </Button>
      </div>

      <ZebraDataTable data={classrooms} columns={columns} emptyText="Belum ada data rombel." />

      {/* Modal Tambah / Edit Rombel */}
      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold flex items-center gap-2">
              <School className="size-4 text-primary" />
              {editing ? 'Edit Rombongan Belajar' : 'Tambah Rombongan Belajar'}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {editing
                ? 'Perbarui data rombel dan guru pembina wali kelas.'
                : 'Buat rombel baru dan tetapkan guru pembina wali kelas.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-3.5 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Nama Rombel</Label>
              <Input
                required
                placeholder="Contoh: 1-A Abu Bakar Ash-Shiddiq"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="text-xs h-8"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Tingkat Kelas</Label>
                <Select value={classId} onValueChange={setClassId}>
                  <SelectTrigger className="text-xs h-8 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {classes.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Tahun Ajaran</Label>
                <Select value={yearId} onValueChange={setYearId}>
                  <SelectTrigger className="text-xs h-8 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {academicYears.map((y) => (
                      <SelectItem key={y.id} value={y.id}>
                        {y.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Wali Kelas (Guru Pembina)</Label>
              <div className="flex min-h-8 items-center justify-between gap-2 rounded-lg border border-input bg-muted/40 px-2.5 py-1.5">
                {editing?.teachers?.profiles?.name ? (
                  <span className="text-xs font-medium text-foreground">{editing.teachers.profiles.name}</span>
                ) : (
                  <span className="text-xs text-muted-foreground italic">Belum ditetapkan</span>
                )}
                {editing?.teachers?.nuptk && (
                  <span className="text-[10px] text-muted-foreground font-mono">NUPTK: {editing.teachers.nuptk}</span>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Wali kelas diatur di Data Tenaga Pendidik → Edit Data → Jabatan (Wali Kelas).
              </p>
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" className="text-xs" onClick={() => setIsFormOpen(false)}>
                Batal
              </Button>
              <Button type="submit" size="sm" className="text-xs" disabled={isPending}>
                {isPending ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Rombel'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(open) => !open && setToDelete(null)}
        title="Hapus rombel?"
        description={`Rombel "${toDelete?.name ?? ''}" akan dihapus. Tindakan ini tidak dapat dibatalkan.`}
        pending={isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
