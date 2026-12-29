'use client';

import * as React from 'react';
import { DataTablePagination } from '@/components/common/data-table-pagination';
import { ZebraDataTable, ZebraColumn } from '@/components/common/zebra-data-table';
import { useTablePagination } from '@/hooks/use-table-pagination';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { toast } from 'sonner';
import { createTeachingAssignmentAction, deleteTeachingAssignmentAction } from '@/actions/academic.actions';
import { ShieldCheck, Plus, Trash2, MoreHorizontal } from 'lucide-react';

export interface AssignmentItem {
  id: string;
  created_at: string;
  teachers?: {
    id: string;
    nuptk: string;
    profiles?: {
      name: string;
    };
  };
  subjects?: {
    id: string;
    name: string;
    code: string | null;
  };
  classrooms?: {
    id: string;
    name: string;
  };
  semesters?: {
    id: string;
    name: string;
    academic_years?: {
      name: string;
    };
  };
}

interface PenugasanClientProps {
  initialAssignments: AssignmentItem[];
  teachers: { id: string; nuptk: string; profiles?: { name: string } }[];
  subjects: { id: string; name: string; code: string | null }[];
  classrooms: { id: string; name: string }[];
  semesters: { id: string; name: string; academic_years?: { name: string } }[];
}

export function PenugasanClient({
  initialAssignments,
  teachers,
  subjects,
  classrooms,
  semesters,
}: PenugasanClientProps) {
  const [assignments, setAssignments] = React.useState<AssignmentItem[]>(initialAssignments);
  const pagination = useTablePagination(assignments);
  const [isPending, startTransition] = React.useTransition();
  const [isAddOpen, setIsAddOpen] = React.useState(false);

  // Form State: sengaja kosong agar admin memilih sendiri, bukan menyimpan pilihan pertama tanpa sadar.
  const [teacherId, setTeacherId] = React.useState('');
  const [subjectId, setSubjectId] = React.useState('');
  const [classroomId, setClassroomId] = React.useState('');
  const [semesterId, setSemesterId] = React.useState('');

  const openAdd = () => {
    setTeacherId('');
    setSubjectId('');
    setClassroomId('');
    setSemesterId('');
    setIsAddOpen(true);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacherId || !subjectId || !classroomId || !semesterId) {
      toast.error('Pilih guru, mata pelajaran, rombel, dan semester terlebih dahulu.');
      return;
    }

    startTransition(async () => {
      const res = await createTeachingAssignmentAction({
        teacher_id: teacherId,
        subject_id: subjectId,
        classroom_id: classroomId,
        semester_id: semesterId,
      });

      if (res.success) {
        toast.success(res.message);
        setIsAddOpen(false);
        window.location.reload();
      } else {
        toast.error(res.error);
      }
    });
  };

  const [toDelete, setToDelete] = React.useState<AssignmentItem | null>(null);

  const confirmDelete = () => {
    if (!toDelete) return;
    const id = toDelete.id;
    startTransition(async () => {
      const res = await deleteTeachingAssignmentAction(id);
      if (res.success) {
        toast.success(res.message);
        setAssignments((prev) => prev.filter((a) => a.id !== id));
      } else {
        toast.error(res.error);
      }
      setToDelete(null);
    });
  };

  const deleteDescription = toDelete
    ? `Penugasan ${[toDelete.teachers?.profiles?.name, toDelete.subjects?.name, toDelete.classrooms?.name]
        .filter(Boolean)
        .join(' · ')} akan dihapus. Tindakan ini tidak dapat dibatalkan.`
    : undefined;

  const columns: ZebraColumn<AssignmentItem>[] = [
    {
      header: 'Guru Pengampu',
      cardSlot: 'title',
      cell: (item) => (
        <div>
          <span className="font-semibold text-xs text-foreground block">
            {item.teachers?.profiles?.name || 'Tanpa Nama'}
          </span>
          <span className="text-[10px] text-muted-foreground font-mono">
            NUPTK: {item.teachers?.nuptk || '-'}
          </span>
        </div>
      ),
    },
    {
      header: 'Mata Pelajaran',
      cardSlot: 'full',
      cell: (item) => (
        <span className="font-medium text-xs text-primary">
          {item.subjects?.name} {item.subjects?.code ? `(${item.subjects.code})` : ''}
        </span>
      ),
    },
    {
      header: 'Rombongan Belajar',
      cell: (item) => (
        <Badge variant="outline" className="border-border text-foreground font-mono text-[11px]">
          {item.classrooms?.name || '-'}
        </Badge>
      ),
    },
    {
      header: 'Semester & Tahun',
      cell: (item) => (
        <span className="text-xs text-muted-foreground font-mono">
          {item.semesters?.name} ({item.semesters?.academic_years?.name || '2026/2027'})
        </span>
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
              className="size-7 p-0 text-muted-foreground hover:text-foreground"
              aria-label={`Aksi penugasan ${item.teachers?.profiles?.name ?? ''} ${item.subjects?.name ?? ''}`.trim()}
            >
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuLabel>Aksi Penugasan</DropdownMenuLabel>
            <DropdownMenuItem
              variant="destructive"
              disabled={isPending}
              onClick={() => setToDelete(item)}
              className="cursor-pointer"
            >
              <Trash2 className="size-3.5 mr-2" />
              Hapus Penugasan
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
          Total penugasan aktif: <span className="font-semibold text-foreground">{assignments.length}</span> penugasan.
        </p>
        <Button size="sm" className="text-xs h-9" onClick={openAdd}>
          <Plus className="size-3.5 mr-1.5" />
          Tambah Penugasan Mengajar
        </Button>
      </div>

      <div className="space-y-3">
        <ZebraDataTable
          data={pagination.paginatedItems}
          columns={columns}
          keyExtractor={(a) => a.id}
          emptyText="Belum ada penugasan mengajar."
          mobileCards
        />
        <DataTablePagination {...pagination.paginationProps} />
      </div>

      {/* Modal Tambah Penugasan */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold flex items-center gap-2">
              <ShieldCheck className="size-4 text-primary" />
              Tetapkan Penugasan Mengajar Guru
            </DialogTitle>
            <DialogDescription className="text-xs">
              Hubungkan guru dengan mata pelajaran dan kelas yang diampu.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreate} className="space-y-4 py-1">
            <div className="space-y-1.5">
              <Label htmlFor="assign-teacher" className="text-xs">Guru Pengampu</Label>
              <Select value={teacherId} onValueChange={setTeacherId}>
                <SelectTrigger id="assign-teacher" className="h-9 w-full text-xs">
                  <SelectValue placeholder="Pilih guru" />
                </SelectTrigger>
                <SelectContent>
                  {teachers.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.profiles?.name || `Guru (${t.nuptk})`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="assign-subject" className="text-xs">Mata Pelajaran</Label>
              <Select value={subjectId} onValueChange={setSubjectId}>
                <SelectTrigger id="assign-subject" className="h-9 w-full text-xs">
                  <SelectValue placeholder="Pilih mata pelajaran" />
                </SelectTrigger>
                <SelectContent>
                  {subjects.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                      {s.code ? ` (${s.code})` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="assign-classroom" className="text-xs">Rombel Kelas</Label>
                <Select value={classroomId} onValueChange={setClassroomId}>
                  <SelectTrigger id="assign-classroom" className="h-9 w-full text-xs">
                    <SelectValue placeholder="Pilih rombel" />
                  </SelectTrigger>
                  <SelectContent>
                    {classrooms.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="assign-semester" className="text-xs">Semester</Label>
                <Select value={semesterId} onValueChange={setSemesterId}>
                  <SelectTrigger id="assign-semester" className="h-9 w-full text-xs">
                    <SelectValue placeholder="Pilih semester" />
                  </SelectTrigger>
                  <SelectContent>
                    {semesters.map((sem) => (
                      <SelectItem key={sem.id} value={sem.id}>
                        {sem.name}
                        {sem.academic_years?.name ? ` · ${sem.academic_years.name}` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter className="gap-2 border-t pt-4">
              <Button type="button" variant="outline" className="h-9 text-xs" onClick={() => setIsAddOpen(false)}>
                Batal
              </Button>
              <Button type="submit" className="h-9 text-xs" disabled={isPending}>
                {isPending ? 'Menyimpan...' : 'Simpan Penugasan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(open) => !open && setToDelete(null)}
        title="Hapus penugasan mengajar?"
        description={deleteDescription}
        pending={isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
