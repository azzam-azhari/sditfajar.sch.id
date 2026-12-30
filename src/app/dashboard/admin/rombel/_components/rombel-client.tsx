'use client';

import * as React from 'react';
import Link from 'next/link';
import { DataTablePagination } from '@/components/common/data-table-pagination';
import { ZebraDataTable, ZebraColumn } from '@/components/common/zebra-data-table';
import { useTablePagination } from '@/hooks/use-table-pagination';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { SearchableSelect } from '@/components/common/searchable-select';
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
import { School, Plus, CheckCircle2, XCircle, MoreHorizontal, Pencil, Trash2, AlertTriangle } from 'lucide-react';
import {
  NONE_TEACHER,
  buildTeacherSelectOptions,
  findSameYearHomeroomClassroom,
  type TeacherOption,
} from './rombel-helpers';

export interface FacilityOption {
  id: string;
  name: string;
  location: string | null;
  capacity: string | null;
  condition: string;
}

const NONE_FACILITY = '__none__';

export interface ClassroomItem {
  id: string;
  name: string;
  is_active: boolean;
  class_id: string;
  academic_year_id: string;
  homeroom_teacher_id: string | null;
  facility_id: string | null;
  classes?: {
    name: string;
    grade_level: number;
  };
  academic_years?: {
    name: string;
  };
  school_facilities?: {
    id: string;
    name: string;
    location: string | null;
    capacity: string | null;
  } | null;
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
  academicYears: { id: string; name: string; is_active?: boolean }[];
  teachers: TeacherOption[];
  facilities: FacilityOption[];
}

interface PendingHomeroomTransfer {
  teacher: TeacherOption;
  conflictClassroom: ClassroomItem;
  revertOnCancel?: () => void;
}

export function RombelClient({
  initialClassrooms,
  classes,
  academicYears,
  teachers,
  facilities,
}: RombelClientProps) {
  const router = useRouter();
  const [classrooms, setClassrooms] = React.useState<ClassroomItem[]>(initialClassrooms);
  const activeAcademicYearId = academicYears.find((y) => y.is_active)?.id ?? 'all';
  const [filterYearId, setFilterYearId] = React.useState<string>(activeAcademicYearId);
  const filteredClassrooms = React.useMemo(
    () =>
      filterYearId === 'all'
        ? classrooms
        : classrooms.filter((c) => c.academic_year_id === filterYearId),
    [classrooms, filterYearId]
  );
  const pagination = useTablePagination(filteredClassrooms);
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
  const [yearId, setYearId] = React.useState(
    academicYears.find((y) => y.is_active)?.id || academicYears[0]?.id || ''
  );
  const [homeroomTeacherId, setHomeroomTeacherId] = React.useState(NONE_TEACHER);
  const [facilityId, setFacilityId] = React.useState(NONE_FACILITY);
  const [transferHomeroom, setTransferHomeroom] = React.useState(false);
  const [pendingTransfer, setPendingTransfer] = React.useState<PendingHomeroomTransfer | null>(null);

  const sharedFacilityClassroom = React.useMemo(() => {
    if (facilityId === NONE_FACILITY) return null;
    return (
      classrooms.find(
        (c) =>
          c.is_active &&
          c.academic_year_id === yearId &&
          c.facility_id === facilityId &&
          c.id !== editing?.id
      ) ?? null
    );
  }, [classrooms, facilityId, yearId, editing?.id]);

  const teacherOptions = React.useMemo(
    () => buildTeacherSelectOptions(teachers, classrooms, yearId, editing?.id),
    [teachers, classrooms, yearId, editing?.id]
  );

  const activeConflict = React.useMemo(
    () =>
      homeroomTeacherId !== NONE_TEACHER
        ? findSameYearHomeroomClassroom(classrooms, homeroomTeacherId, yearId, editing?.id)
        : null,
    [classrooms, homeroomTeacherId, yearId, editing?.id]
  );

  const selectedTeacher = React.useMemo(
    () =>
      homeroomTeacherId !== NONE_TEACHER
        ? teachers.find((t) => t.id === homeroomTeacherId) ?? null
        : null,
    [teachers, homeroomTeacherId]
  );

  const openCreate = () => {
    const defaultYear = academicYears.find((y) => y.is_active)?.id || academicYears[0]?.id || '';
    setEditing(null);
    setName('');
    setClassId(classes[0]?.id || '');
    setYearId(defaultYear);
    setHomeroomTeacherId(NONE_TEACHER);
    setFacilityId(NONE_FACILITY);
    setTransferHomeroom(false);
    setPendingTransfer(null);
    setIsFormOpen(true);
  };

  const openEdit = (item: ClassroomItem) => {
    setEditing(item);
    setName(item.name);
    setClassId(item.class_id);
    setYearId(item.academic_year_id);
    setHomeroomTeacherId(item.homeroom_teacher_id ?? NONE_TEACHER);
    setFacilityId(item.facility_id ?? NONE_FACILITY);
    setTransferHomeroom(false);
    setPendingTransfer(null);
    setIsFormOpen(true);
  };

  const handleSelectTeacher = (nextValue: string) => {
    if (nextValue === NONE_TEACHER) {
      setHomeroomTeacherId(NONE_TEACHER);
      setTransferHomeroom(false);
      return;
    }
    const conflict = findSameYearHomeroomClassroom(classrooms, nextValue, yearId, editing?.id);
    if (conflict) {
      const teacher = teachers.find((t) => t.id === nextValue);
      if (teacher) {
        setPendingTransfer({ teacher, conflictClassroom: conflict });
        return;
      }
    }
    setHomeroomTeacherId(nextValue);
    setTransferHomeroom(false);
  };

  const handleYearChange = (nextYearId: string) => {
    setYearId(nextYearId);
    setTransferHomeroom(false);
    if (homeroomTeacherId !== NONE_TEACHER) {
      const conflict = findSameYearHomeroomClassroom(
        classrooms,
        homeroomTeacherId,
        nextYearId,
        editing?.id
      );
      if (conflict) {
        const teacher = teachers.find((t) => t.id === homeroomTeacherId);
        if (teacher) {
          setPendingTransfer({
            teacher,
            conflictClassroom: conflict,
            revertOnCancel: () => setHomeroomTeacherId(NONE_TEACHER),
          });
        }
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (homeroomTeacherId !== NONE_TEACHER && activeConflict && !transferHomeroom) {
      if (selectedTeacher) {
        setPendingTransfer({
          teacher: selectedTeacher,
          conflictClassroom: activeConflict,
        });
      }
      return;
    }

    const payload = {
      name,
      class_id: classId,
      academic_year_id: yearId,
      homeroom_teacher_id: homeroomTeacherId === NONE_TEACHER ? null : homeroomTeacherId,
      facility_id: facilityId === NONE_FACILITY ? null : facilityId,
      transfer_homeroom: Boolean(activeConflict && transferHomeroom),
    };
    startTransition(async () => {
      const res = editing
        ? await updateClassroomAction(editing.id, payload)
        : await createClassroomAction({ ...payload, is_active: true });

      if (res.success) {
        toast.success(res.message);
        setTransferHomeroom(false);
        setPendingTransfer(null);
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
      header: 'Ruang Kelas',
      cell: (item) => {
        const room = item.school_facilities;
        if (!room) {
          return <span className="text-xs text-muted-foreground italic">Belum ditetapkan</span>;
        }
        const meta = [room.location, room.capacity].filter(Boolean).join(' · ');
        return (
          <div>
            <span className="text-xs font-medium text-foreground block">{room.name}</span>
            {meta && <span className="text-[10px] text-muted-foreground">{meta}</span>}
          </div>
        );
      },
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
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Label htmlFor="rombel-filter-year" className="text-xs text-muted-foreground whitespace-nowrap">
              Tahun Ajaran
            </Label>
            <Select value={filterYearId} onValueChange={setFilterYearId}>
              <SelectTrigger id="rombel-filter-year" className="h-8 w-auto min-w-[160px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">Semua Tahun Ajaran</SelectItem>
                {academicYears.map((y) => (
                  <SelectItem key={y.id} value={y.id} className="text-xs">
                    {y.name} {y.is_active ? '(Aktif)' : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <p className="text-xs text-muted-foreground">
            Total rombel: <span className="font-semibold text-foreground">{filteredClassrooms.length}</span> kelas.
          </p>
        </div>
        <Button size="sm" className="text-xs h-9" onClick={openCreate}>
          <Plus className="size-3.5 mr-1.5" />
          Tambah Rombel Baru
        </Button>
      </div>

      <div className="space-y-3">
        <ZebraDataTable data={pagination.paginatedItems} columns={columns} emptyText="Belum ada data rombel." />
        <DataTablePagination {...pagination.paginationProps} />
      </div>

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
                <Select value={yearId} onValueChange={handleYearChange}>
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

            <div className="space-y-1.5">
              <Label htmlFor="rombel-homeroom-teacher" className="text-xs">
                Wali Kelas (Guru Pembina)
              </Label>
              <SearchableSelect
                id="rombel-homeroom-teacher"
                options={teacherOptions}
                value={homeroomTeacherId}
                onChange={handleSelectTeacher}
                placeholder="Pilih wali kelas atau cari nama guru"
                searchPlaceholder="Cari nama guru, NUPTK, atau rombel..."
                emptyText="Guru tidak ditemukan."
                triggerClassName="h-8"
              />

              {activeConflict && transferHomeroom ? (
                <div className="flex items-start gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-2 text-[11px] text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="size-3.5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  <span>
                    Saat disimpan,{' '}
                    <span className="font-semibold">{selectedTeacher?.name ?? 'guru terpilih'}</span>{' '}
                    akan dipindahkan dari rombel{' '}
                    <span className="font-semibold">{activeConflict.name}</span>
                    {activeConflict.academic_years?.name ? ` (${activeConflict.academic_years.name})` : ''}{' '}
                    ke rombel ini. Rombel lama akan menjadi belum memiliki wali kelas.
                  </span>
                </div>
              ) : editing?.homeroom_teacher_id &&
                homeroomTeacherId !== editing.homeroom_teacher_id ? (
                <p className="text-[11px] text-muted-foreground">
                  Jabatan Wali Kelas{' '}
                  <span className="font-medium text-foreground">
                    {editing.teachers?.profiles?.name || 'wali kelas sebelumnya'}
                  </span>{' '}
                  untuk rombel ini akan otomatis dinonaktifkan saat perubahan disimpan.
                </p>
              ) : null}

              <p className="text-[11px] text-muted-foreground">
                Satu guru maksimal menjadi wali 1 rombel per tahun ajaran. Perubahan otomatis disinkronkan dengan jabatan Wali Kelas di Data Tenaga Pendidik.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rombel-facility" className="text-xs">
                Ruang Kelas (Sarana Prasarana)
              </Label>
              <Select value={facilityId} onValueChange={setFacilityId}>
                <SelectTrigger id="rombel-facility" className="text-xs h-8 w-full">
                  <SelectValue placeholder="Pilih ruang kelas" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE_FACILITY} className="text-xs">Belum ditetapkan</SelectItem>
                  {facilities.map((f) => {
                    const meta = [f.location, f.capacity].filter(Boolean).join(' · ');
                    return (
                      <SelectItem key={f.id} value={f.id} className="text-xs">
                        {f.name}{meta ? ` — ${meta}` : ''}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
              {facilities.length === 0 && (
                <p className="text-[11px] text-muted-foreground">
                  Belum ada data Ruang Kelas.{' '}
                  <Link href="/dashboard/admin/sarana-prasarana" className="text-primary underline underline-offset-2">
                    Tambah di Sarana Prasarana
                  </Link>
                  .
                </p>
              )}
              {sharedFacilityClassroom && (
                <p className="text-[11px] text-amber-700 dark:text-amber-400">
                  Catatan: Ruang ini juga dipakai oleh rombel{' '}
                  <span className="font-semibold">{sharedFacilityClassroom.name}</span> pada tahun ajaran yang sama (mis. beda shift). Bentrok jam tetap dijaga di Jadwal Pelajaran.
                </p>
              )}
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
        open={pendingTransfer !== null}
        onOpenChange={(open) => {
          if (!open) {
            pendingTransfer?.revertOnCancel?.();
            setPendingTransfer(null);
          }
        }}
        title={
          <span className="flex items-center gap-2">
            <AlertTriangle className="size-4 text-amber-500 shrink-0" />
            Peringatan: Guru Sudah Memiliki Rombel
          </span>
        }
        description={
          pendingTransfer && (
            <>
              <span className="font-semibold text-foreground">{pendingTransfer.teacher.name}</span>{' '}
              saat ini sudah menjadi wali kelas{' '}
              <span className="font-semibold text-foreground">
                {pendingTransfer.conflictClassroom.name}
              </span>
              {pendingTransfer.conflictClassroom.academic_years?.name
                ? ` (${pendingTransfer.conflictClassroom.academic_years.name})`
                : ''}
              . Satu guru hanya boleh menjadi wali 1 rombel per tahun ajaran. Jika Anda melanjutkan,
              wali kelas pada rombel{' '}
              <span className="font-semibold text-foreground">
                {pendingTransfer.conflictClassroom.name}
              </span>{' '}
              akan dikosongkan dan dipindahkan ke rombel ini setelah Anda menekan tombol Simpan.
            </>
          )
        }
        confirmLabel="Ya, Pindahkan"
        cancelLabel="Batal"
        variant="default"
        onConfirm={() => {
          if (pendingTransfer) {
            setHomeroomTeacherId(pendingTransfer.teacher.id);
            setTransferHomeroom(true);
          }
          setPendingTransfer(null);
        }}
      />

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
