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
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { toast } from 'sonner';
import { updateStudentBiodataAction } from '@/actions/academic.actions';
import { DatePicker } from "@/components/common/date-picker";
import { Search, Edit, CheckCircle2, XCircle, MoreHorizontal } from 'lucide-react';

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

  // Edit Modal State
  const [editStudent, setEditStudent] = React.useState<StudentItem | null>(null);
  const [nis, setNis] = React.useState('');
  const [nisn, setNisn] = React.useState('');
  const [gender, setGender] = React.useState<'L' | 'P'>('L');
  const [birthPlace, setBirthPlace] = React.useState('');
  const [birthDate, setBirthDate] = React.useState('');
  const [address, setAddress] = React.useState('');
  const [isActive, setIsActive] = React.useState(true);

  const openEditModal = (student: StudentItem) => {
    setEditStudent(student);
    setNis(student.nis);
    setNisn(student.nisn || '');
    setGender(student.gender === 'P' ? 'P' : 'L');
    setBirthPlace(student.birth_place || '');
    setBirthDate(student.birth_date || '2019-01-01');
    setAddress(student.address || '');
    setIsActive(student.is_active);
  };

  const handleUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editStudent) return;

    startTransition(async () => {
      const res = await updateStudentBiodataAction(editStudent.id, {
        nis,
        nisn: nisn || null,
        gender,
        birth_place: birthPlace,
        birth_date: birthDate,
        address: address || null,
        is_active: isActive,
      });

      if (res.success) {
        toast.success(res.message);
        setEditStudent(null);
        router.refresh();
      } else {
        toast.error(res.error);
      }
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
          <DropdownMenuContent align="end" className="w-40">
            <DropdownMenuLabel>Aksi Murid</DropdownMenuLabel>
            <DropdownMenuItem onClick={() => openEditModal(item)} className="cursor-pointer">
              <Edit className="size-3.5 mr-2" />
              Edit Biodata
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

      {/* Modal Edit Biodata Murid */}
      <Dialog open={!!editStudent} onOpenChange={() => setEditStudent(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">
              Edit Biodata Pokok Murid
            </DialogTitle>
            <DialogDescription className="text-xs">
              Nama murid: <span className="font-semibold text-foreground">{editStudent?.profiles?.name}</span>
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleUpdate} className="space-y-3.5 py-2">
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

            <div className="flex items-center space-x-2 pt-1">
              <Checkbox
                id="studentActive"
                checked={isActive}
                onCheckedChange={(checked) => setIsActive(!!checked)}
              />
              <label htmlFor="studentActive" className="text-xs text-muted-foreground">
                Murid berstatus aktif belajar
              </label>
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" className="text-xs" onClick={() => setEditStudent(null)}>
                Batal
              </Button>
              <Button type="submit" size="sm" className="text-xs" disabled={isPending}>
                {isPending ? 'Menyimpan...' : 'Simpan Biodata'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
