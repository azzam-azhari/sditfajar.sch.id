'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { ZebraDataTable, ZebraColumn } from '@/components/common/zebra-data-table';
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
import { toast } from 'sonner';
import {
  createAcademicYearAction,
  createSemesterAction,
  setActiveAcademicYearAction,
  setActiveSemesterAction,
} from '@/actions/academic.actions';
import { DatePicker } from "@/components/common/date-picker";
import { CalendarDays, Plus, CheckCircle2 } from 'lucide-react';
import { formatDate } from '@/lib/date';
import { academicStartYear, SEMESTER_TERMS, semesterSchedule, type SemesterTerm } from '@/lib/academic-calendar';
import { semesterTermLabel } from '@/lib/utils';

interface AcademicYearItem {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
}

export interface SemesterItem {
  id: string;
  academic_year_id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
  academic_years?: {
    name: string;
  };
}

export function TahunAjaranClient({
  initialYears,
  initialSemesters,
}: {
  initialYears: AcademicYearItem[];
  initialSemesters: SemesterItem[];
}) {
  const router = useRouter();
  const years = initialYears;
  const semesters = initialSemesters;
  const [isPending, startTransition] = React.useTransition();

  // Dialog Tahun Ajaran
  const [isAddYearOpen, setIsAddYearOpen] = React.useState(false);
  const [yearName, setYearName] = React.useState('');
  const [yearStartDate, setYearStartDate] = React.useState('2026-07-15');
  const [yearEndDate, setYearEndDate] = React.useState('2027-06-20');
  const [yearIsActive, setYearIsActive] = React.useState(false);

  // Dialog Semester
  const [isSemOpen, setIsSemOpen] = React.useState(false);
  const [semYearId, setSemYearId] = React.useState(initialYears[0]?.id || '');
  const [semTerm, setSemTerm] = React.useState<SemesterTerm>('Ganjil');
  const [semIsActive, setSemIsActive] = React.useState(false);

  // Semester yang sudah ada pada tahun ajaran terpilih tidak bisa dipilih lagi.
  const takenTerms = (yearId: string) =>
    semesters
      .filter((s) => s.academic_year_id === yearId)
      .map((s) => semesterTermLabel(s.name));
  const semYear = years.find((y) => y.id === semYearId);
  const semDates = semYear
    ? semesterSchedule(semTerm, academicStartYear(semYear.name, semYear.start_date))
    : null;

  const openAddSemester = () => {
    const yearId = years.find((y) => y.is_active)?.id || years[0]?.id || '';
    const taken = semesters.filter((s) => s.academic_year_id === yearId).map((s) => semesterTermLabel(s.name));
    setSemYearId(yearId);
    setSemTerm(SEMESTER_TERMS.find((t) => !taken.includes(t)) ?? 'Ganjil');
    setSemIsActive(false);
    setIsSemOpen(true);
  };

  const changeSemYear = (yearId: string) => {
    setSemYearId(yearId);
    const taken = semesters.filter((s) => s.academic_year_id === yearId).map((s) => semesterTermLabel(s.name));
    if (taken.includes(semTerm)) setSemTerm(SEMESTER_TERMS.find((t) => !taken.includes(t)) ?? semTerm);
  };

  const handleCreateYear = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await createAcademicYearAction({
        name: yearName,
        start_date: yearStartDate,
        end_date: yearEndDate,
        is_active: yearIsActive,
      });

      if (res.success) {
        toast.success(res.message);
        setIsAddYearOpen(false);
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  const handleSaveSemester = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await createSemesterAction({ academic_year_id: semYearId, term: semTerm, is_active: semIsActive });

      if (res.success) {
        toast.success(res.message);
        setIsSemOpen(false);
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  const activate = (kind: 'year' | 'semester', id: string) => {
    startTransition(async () => {
      const res = kind === 'year' ? await setActiveAcademicYearAction(id) : await setActiveSemesterAction(id);
      if (res.success) {
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  const activateButton = (kind: 'year' | 'semester', id: string) => (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="h-7 text-xs"
      disabled={isPending}
      onClick={() => activate(kind, id)}
    >
      Aktifkan
    </Button>
  );

  const yearColumns: ZebraColumn<AcademicYearItem>[] = [
    {
      header: 'Tahun Ajaran',
      isMono: true,
      cell: (item) => (
        <span className="font-semibold text-xs text-foreground font-mono">
          {item.name}
        </span>
      ),
    },
    {
      header: 'Periode Mulai - Selesai',
      cell: (item) => (
        <span className="text-xs text-muted-foreground font-mono">
          {formatDate(item.start_date)} s.d. {formatDate(item.end_date)}
        </span>
      ),
    },
    {
      header: 'Status Aktif',
      cell: (item) =>
        item.is_active ? (
          <Badge variant="outline" className="text-emerald-600 border-emerald-400 font-mono text-[11px] gap-1">
            <CheckCircle2 className="size-3" />
            Aktif Berjalan
          </Badge>
        ) : (
          <span className="text-xs text-muted-foreground">Arsip</span>
        ),
    },
    {
      header: 'Aksi',
      cell: (item) => (item.is_active ? null : activateButton('year', item.id)),
    },
  ];

  const semesterColumns: ZebraColumn<SemesterItem>[] = [
    {
      header: 'Tahun Ajaran',
      cell: (item) => (
        <span className="text-xs font-medium text-foreground">
          {item.academic_years?.name || '-'}
        </span>
      ),
    },
    {
      header: 'Nama Semester',
      cell: (item) => (
        <span className="font-semibold text-xs text-primary font-mono">
          {item.name}
        </span>
      ),
    },
    {
      header: 'Rentang Waktu',
      cell: (item) => (
        <span className="text-xs text-muted-foreground font-mono">
          {formatDate(item.start_date)} s.d. {formatDate(item.end_date)}
        </span>
      ),
    },
    {
      header: 'Status',
      cell: (item) =>
        item.is_active ? (
          <Badge variant="outline" className="text-emerald-600 border-emerald-400 font-mono text-[11px]">
            Aktif
          </Badge>
        ) : (
          <span className="text-xs text-muted-foreground">Nonaktif</span>
        ),
    },
    {
      header: 'Aksi',
      cell: (item) => (item.is_active ? null : activateButton('semester', item.id)),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Tabel Tahun Ajaran */}
      <div className="space-y-3">
        <div className="flex justify-between items-center">
          <h2 className="text-sm font-semibold tracking-tight text-foreground flex items-center gap-2">
            <CalendarDays className="size-4 text-primary" />
            Daftar Tahun Ajaran
          </h2>
          <Button size="sm" variant="outline" className="text-xs h-8" onClick={() => setIsAddYearOpen(true)}>
            <Plus className="size-3.5 mr-1" />
            Tambah Tahun Ajaran
          </Button>
        </div>
        <ZebraDataTable data={years} columns={yearColumns} />
      </div>

      {/* Tabel Semester */}
      <div className="space-y-3 pt-4 border-t border-border">
        <div className="flex justify-between items-center">
          <h2 className="text-sm font-semibold tracking-tight text-foreground flex items-center gap-2">
            <CalendarDays className="size-4 text-primary" />
            Daftar Semester
          </h2>
          <Button size="sm" variant="outline" className="text-xs h-8" onClick={openAddSemester}>
            <Plus className="size-3.5 mr-1" />
            Tambah Semester
          </Button>
        </div>
        <ZebraDataTable data={semesters} columns={semesterColumns} />
      </div>

      {/* Modal Tambah Tahun Ajaran */}
      <Dialog open={isAddYearOpen} onOpenChange={setIsAddYearOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">Tambah Tahun Ajaran Baru</DialogTitle>
            <DialogDescription className="text-xs">
              Masukkan nama tahun ajaran (contoh: 2027/2028) dan tanggal mulai operasional.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateYear} className="space-y-3.5 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Nama Tahun Ajaran</Label>
              <Input
                required
                placeholder="2027/2028"
                value={yearName}
                onChange={(e) => setYearName(e.target.value)}
                className="text-xs h-8 font-mono"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Tanggal Mulai</Label>
                <DatePicker
                  required
                  value={yearStartDate}
                  onChange={setYearStartDate}
                  className="h-8"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Tanggal Selesai</Label>
                <DatePicker
                  required
                  value={yearEndDate}
                  onChange={setYearEndDate}
                  min={yearStartDate || undefined}
                  className="h-8"
                />
              </div>
            </div>

            <div className="flex items-center space-x-2 pt-1">
              <Checkbox
                id="yearActive"
                checked={yearIsActive}
                onCheckedChange={(checked) => setYearIsActive(!!checked)}
              />
              <label htmlFor="yearActive" className="text-xs text-muted-foreground">
                Jadikan sebagai Tahun Ajaran Aktif Saat Ini
              </label>
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" className="text-xs" onClick={() => setIsAddYearOpen(false)}>
                Batal
              </Button>
              <Button type="submit" size="sm" className="text-xs" disabled={isPending}>
                {isPending ? 'Menyimpan...' : 'Simpan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Tambah Semester */}
      <Dialog open={isSemOpen} onOpenChange={setIsSemOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">Tambah Semester Baru</DialogTitle>
            <DialogDescription className="text-xs">
              Pilih Ganjil atau Genap; tanggal mulai dan selesai terisi otomatis sesuai kalender akademik.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveSemester} className="space-y-3.5 py-2">
            <div className="grid grid-cols-2 gap-3">
            <div className="min-w-0 space-y-1">
              <Label className="text-xs">Tahun Ajaran</Label>
              <Select value={semYearId} onValueChange={changeSemYear}>
                <SelectTrigger className="text-xs h-8 w-full min-w-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {years.map((y) => (
                    <SelectItem key={y.id} value={y.id}>
                      {y.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="min-w-0 space-y-1">
              <Label className="text-xs">Nama Semester</Label>
              <Select value={semTerm} onValueChange={(v) => setSemTerm(v as SemesterTerm)}>
                <SelectTrigger className="text-xs h-8 w-full min-w-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SEMESTER_TERMS.map((t) => (
                    <SelectItem key={t} value={t} disabled={takenTerms(semYearId).includes(t)}>
                      Semester {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Tanggal Mulai</Label>
                <Input readOnly value={semDates ? formatDate(semDates.start_date) : '-'} className="text-xs h-8" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Tanggal Selesai</Label>
                <Input readOnly value={semDates ? formatDate(semDates.end_date) : '-'} className="text-xs h-8" />
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Otomatis sesuai kalender akademik (Ganjil: 13 Juli–23 Desember, Genap: 11 Januari–25 Juni) dan tidak dapat diubah.
            </p>

            <div className="flex items-center space-x-2 pt-1">
              <Checkbox
                id="semActive"
                checked={semIsActive}
                onCheckedChange={(checked) => setSemIsActive(!!checked)}
              />
              <label htmlFor="semActive" className="text-xs text-muted-foreground">
                Jadikan sebagai Semester Aktif
              </label>
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" className="text-xs" onClick={() => setIsSemOpen(false)}>
                Batal
              </Button>
              <Button type="submit" size="sm" className="text-xs" disabled={isPending || !semYear}>
                {isPending ? 'Menyimpan...' : 'Simpan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
