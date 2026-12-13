'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { debounce, parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { ZebraDataTable, ZebraColumn } from '@/components/common/zebra-data-table';
import { TablePagination } from '@/components/common/table-pagination';
import { cn } from '@/lib/utils';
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
import { Checkbox } from '@/components/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { toast } from 'sonner';
import { ExcelImportDialog } from '@/components/common/excel-import-dialog';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { createStudentAction, deleteStudentAction, resetStudentPasswordAction, updateStudentAction } from '@/actions/student.actions';
import { DatePicker } from "@/components/common/date-picker";
import { Search, Edit, CheckCircle2, XCircle, MoreHorizontal, Plus, KeyRound, Trash2, Upload } from 'lucide-react';

const NO_CLASS = '__none__';

export interface StudentItem {
  id: string;
  nis: string;
  nisn: string | null;
  gender: string | null;
  birth_place: string | null;
  birth_date: string | null;
  address: string | null;
  is_active: boolean;
  profiles?: {
    name: string;
    email: string | null;
  };
  class_students?: {
    status: string;
    classrooms?: {
      id: string;
      name: string;
    };
  }[];
}

interface SiswaClientProps {
  /** Satu halaman murid yang sudah difilter di server. */
  students: StudentItem[];
  classrooms: { id: string; name: string }[];
  total: number;
  page: number;
  pageSize: number;
  filters: { q: string; kelas: string };
}

export function SiswaClient({ students, classrooms, total, page, pageSize, filters }: SiswaClientProps) {
  const router = useRouter();
  // Filter di URL (?q=&kelas=&page=); shallow:false membuat server memuat ulang halaman sesuai filter.
  const [isLoading, startLoading] = React.useTransition();
  const [, setQuery] = useQueryStates(
    { q: parseAsString, kelas: parseAsString, page: parseAsInteger },
    { history: 'replace', shallow: false, startTransition: startLoading }
  );
  const [search, setSearch] = React.useState(filters.q);
  const [isPending, startTransition] = React.useTransition();

  // Dialog tambah/ubah murid: satu form; editStudent null + formOpen = tambah.
  const [formOpen, setFormOpen] = React.useState(false);
  const [importOpen, setImportOpen] = React.useState(false);
  const [editStudent, setEditStudent] = React.useState<StudentItem | null>(null);
  const [name, setName] = React.useState('');
  const [nis, setNis] = React.useState('');
  const [nisn, setNisn] = React.useState('');
  const [gender, setGender] = React.useState<'L' | 'P'>('L');
  const [birthPlace, setBirthPlace] = React.useState('');
  const [birthDate, setBirthDate] = React.useState('');
  const [address, setAddress] = React.useState('');
  const [isActive, setIsActive] = React.useState(true);
  const [classroomId, setClassroomId] = React.useState(NO_CLASS);
  const [toDelete, setToDelete] = React.useState<StudentItem | null>(null);
  const [credential, setCredential] = React.useState<{ name: string; login: string; password: string } | null>(null);

  const activeClassroomId = (student: StudentItem) => student.class_students?.[0]?.classrooms?.id ?? NO_CLASS;

  const openCreateModal = () => {
    setEditStudent(null);
    setName('');
    setNis('');
    setNisn('');
    setGender('L');
    setBirthPlace('');
    setBirthDate('');
    setAddress('');
    setIsActive(true);
    setClassroomId(NO_CLASS);
    setFormOpen(true);
  };

  const openEditModal = (student: StudentItem) => {
    setEditStudent(student);
    setName(student.profiles?.name ?? '');
    setNis(student.nis);
    setNisn(student.nisn || '');
    setGender(student.gender === 'P' ? 'P' : 'L');
    setBirthPlace(student.birth_place || '');
    setBirthDate(student.birth_date || '2019-01-01');
    setAddress(student.address || '');
    setIsActive(student.is_active);
    setClassroomId(activeClassroomId(student));
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name,
      nis,
      nisn: nisn || null,
      gender,
      birth_place: birthPlace,
      birth_date: birthDate,
      address: address || null,
      classroom_id: classroomId === NO_CLASS ? null : classroomId,
    };

    startTransition(async () => {
      if (editStudent) {
        const res = await updateStudentAction({ id: editStudent.id, ...payload, is_active: isActive });
        if (res.success) {
          toast.success(res.message);
          setFormOpen(false);
          router.refresh();
        } else toast.error(res.error);
      } else {
        const res = await createStudentAction(payload);
        if (res.success) {
          toast.success(res.message);
          setFormOpen(false);
          setCredential({ name, login: res.data.login, password: res.data.initialPassword });
          router.refresh();
        } else toast.error(res.error);
      }
    });
  };

  const handleResetPassword = (student: StudentItem) => {
    startTransition(async () => {
      const res = await resetStudentPasswordAction(student.id);
      if (res.success) {
        toast.success(res.message);
        setCredential({ name: student.profiles?.name ?? 'Murid', login: student.nis, password: res.data.temporaryPassword });
      } else toast.error(res.error);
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
      header: 'NIS / NISN',
      isMono: true,
      cell: (item) => (
        <div>
          <span className="font-mono text-xs font-bold text-primary block">
            {item.nis}
          </span>
          <span className="font-mono text-[10px] text-muted-foreground">
            {item.nisn || 'NISN: -'}
          </span>
        </div>
      ),
    },
    {
      header: 'Nama Lengkap Murid',
      cardSlot: 'title',
      cell: (item) => (
        <div>
          <span className="font-medium text-xs text-foreground block">
            {item.profiles?.name || 'Tanpa Nama'}
          </span>
          <span className="text-[11px] text-muted-foreground">
            {item.gender === 'L' ? 'Laki-laki' : 'Perempuan'} • {item.birth_place},{' '}
            {item.birth_date}
          </span>
        </div>
      ),
    },
    {
      header: 'Rombongan Belajar',
      cell: (item) => {
        const activeRoom = item.class_students?.[0]?.classrooms?.name;
        return activeRoom ? (
          <Badge variant="outline" className="border-primary/40 text-primary font-mono text-[11px]">
            {activeRoom}
          </Badge>
        ) : (
          <span className="text-xs text-muted-foreground italic">Belum Ada Rombel</span>
        );
      },
    },
    {
      header: 'Status',
      cardSlot: 'title',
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
      cardSlot: 'footer',
      cell: (item) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-7 p-0 text-muted-foreground hover:text-foreground"
              aria-label={`Aksi murid ${item.profiles?.name ?? ''}`}
            >
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuLabel>Aksi Murid</DropdownMenuLabel>
            <DropdownMenuItem onClick={() => openEditModal(item)} className="cursor-pointer">
              <Edit className="size-3.5 mr-2" />
              Edit Murid
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleResetPassword(item)} className="cursor-pointer">
              <KeyRound className="size-3.5 mr-2" />
              Reset Password
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setToDelete(item)} className="cursor-pointer text-destructive focus:text-destructive">
              <Trash2 className="size-3.5 mr-2" />
              Hapus
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex flex-1 items-center gap-2 max-w-md">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              placeholder="Cari NIS, NISN, atau nama murid..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setQuery({ q: e.target.value || null, page: null }, { limitUrlUpdates: debounce(300) });
              }}
              className="pl-8 text-xs h-9"
            />
          </div>

          <Select value={filters.kelas} onValueChange={(v) => setQuery({ kelas: v === 'all' ? null : v, page: null })}>
            <SelectTrigger className="w-[150px] text-xs h-9">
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
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="h-9 gap-1 text-xs" onClick={() => setImportOpen(true)}>
            <Upload className="size-3.5" /> Import
          </Button>
          <Button size="sm" className="h-9 gap-1 text-xs" onClick={openCreateModal}>
            <Plus className="size-3.5" /> Tambah Murid
          </Button>
        </div>
      </div>

      <div aria-busy={isLoading} className={cn('space-y-3 transition-opacity', isLoading && 'opacity-60')}>
        <ZebraDataTable
          data={students}
          columns={columns}
          keyExtractor={(s) => s.id}
          emptyText="Tidak ada data murid yang sesuai."
          mobileCards
        />
        <TablePagination page={page} pageSize={pageSize} total={total} />
      </div>

      {/* Dialog tambah / ubah murid */}
      <Dialog open={formOpen} onOpenChange={(open) => !open && setFormOpen(false)}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">
              {editStudent ? 'Edit Data Murid' : 'Tambah Murid'}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {editStudent
                ? 'Ubah biodata, status, atau pindahkan murid ke rombel lain.'
                : 'Akun murid dibuat otomatis. Login memakai NIS; password awal ditampilkan sekali setelah disimpan.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-3.5 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Nama Lengkap</Label>
              <Input required value={name} onChange={(e) => setName(e.target.value)} className="text-xs h-8" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">NIS (Nomor Induk)</Label>
                <Input
                  required
                  value={nis}
                  onChange={(e) => setNis(e.target.value)}
                  className="text-xs h-8 font-mono"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs">NISN (Nasional)</Label>
                <Input
                  value={nisn}
                  onChange={(e) => setNisn(e.target.value)}
                  placeholder="0012345678"
                  className="text-xs h-8 font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Jenis Kelamin</Label>
                <Select value={gender} onValueChange={(v: 'L' | 'P') => setGender(v)}>
                  <SelectTrigger className="text-xs h-8">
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
                  value={birthPlace}
                  onChange={(e) => setBirthPlace(e.target.value)}
                  className="text-xs h-8"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Tanggal Lahir</Label>
              <DatePicker
                required
                value={birthDate}
                onChange={setBirthDate}
                className="h-8"
                startYear={new Date().getFullYear() - 20}
                endYear={new Date().getFullYear()}
                max={new Date().toISOString().slice(0, 10)}
                defaultMonth={`${new Date().getFullYear() - 8}-07-01`}
                placeholder="Pilih tanggal lahir"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Alamat Tinggal</Label>
              <Input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Jl. Margonda Raya..."
                className="text-xs h-8"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Rombongan Belajar</Label>
              <Select value={classroomId} onValueChange={setClassroomId}>
                <SelectTrigger className="text-xs h-8"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_CLASS}>Tanpa rombel</SelectItem>
                  {classrooms.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {editStudent && (
              <div className="flex items-center space-x-2 pt-1">
                <Checkbox id="studentActive" checked={isActive} onCheckedChange={(checked) => setIsActive(!!checked)} />
                <label htmlFor="studentActive" className="text-xs text-muted-foreground">
                  Murid berstatus aktif belajar
                </label>
              </div>
            )}

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" className="text-xs" onClick={() => setFormOpen(false)}>
                Batal
              </Button>
              <Button type="submit" size="sm" className="text-xs" disabled={isPending}>
                {isPending ? 'Menyimpan...' : editStudent ? 'Simpan Perubahan' : 'Tambah Murid'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ExcelImportDialog type="siswa" open={importOpen} onOpenChange={setImportOpen} />

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title="Hapus murid?"
        description={
          toDelete
            ? `${toDelete.profiles?.name ?? 'Murid'} (NIS ${toDelete.nis}) beserta akunnya akan dihapus permanen. Murid yang sudah punya riwayat (presensi, nilai, tabungan, tagihan, dll.) tidak dapat dihapus; nonaktifkan saja.`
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
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Nama</dt><dd className="font-medium">{credential.name}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Login (NIS)</dt><dd className="font-mono">{credential.login}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Password</dt><dd className="font-mono font-bold select-all">{credential.password}</dd></div>
            </dl>
          )}
          <DialogFooter>
            <Button size="sm" className="text-xs" onClick={() => setCredential(null)}>Tutup</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
