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
import { CalendarDays, Plus, CheckCircle2, Info, ArrowRightLeft } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatDate } from '@/lib/date';
import { academicStartYear, SEMESTER_TERMS, semesterSchedule, type SemesterTerm } from '@/lib/academic-calendar';
import { semesterTermLabel } from '@/lib/utils';
import {
  PeriodTransitionPanel,
  type TransitionClassroomOption,
  type TransitionStudentMember,
} from './period-transition-panel';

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
    is_active?: boolean;
  };
}

export function TahunAjaranClient({
  initialYears,
  initialSemesters,
  canActivate,
  transitionClassrooms = [],
  transitionMemberships = [],
}: {
  initialYears: AcademicYearItem[];
  initialSemesters: SemesterItem[];
  canActivate: boolean;
  transitionClassrooms?: TransitionClassroomOption[];
  transitionMemberships?: TransitionStudentMember[];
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
  const [autoCreateSemesters, setAutoCreateSemesters] = React.useState(true);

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
        is_active: canActivate ? yearIsActive : false,
        auto_create_semesters: autoCreateSemesters,
      });

      if (res.success) {
        toast.success(res.message);
        setIsAddYearOpen(false);
        setYearName('');
        setYearIsActive(false);
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  const handleSaveSemester = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await createSemesterAction({
        academic_year_id: semYearId,
        term: semTerm,
        is_active: canActivate ? semIsActive : false,
      });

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

  const activateButton = (
    kind: 'year' | 'semester',
    id: string,
    disabledReason?: string
  ) => (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="h-7 text-xs"
      disabled={isPending || Boolean(disabledReason)}
      title={disabledReason}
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
      cell: (item) => (canActivate && !item.is_active ? activateButton('year', item.id) : null),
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
      cell: (item) => {
        const parentActive = Boolean(item.academic_years?.is_active);
        if (item.is_active && parentActive) {
          return (
            <Badge variant="outline" className="text-emerald-600 border-emerald-400 font-mono text-[11px] gap-1">
              <CheckCircle2 className="size-3" />
              Aktif Berjalan
            </Badge>
          );
        }
        if (item.is_active && !parentActive) {
          return (
            <Badge variant="outline" className="text-muted-foreground border-border font-mono text-[11px]">
              Arsip (Terakhir Aktif)
            </Badge>
          );
        }
        return <span className="text-xs text-muted-foreground">Nonaktif</span>;
      },
    },
    {
      header: 'Aksi',
      cell: (item) => {
        if (!canActivate || item.is_active) return null;
        const parentActive = Boolean(item.academic_years?.is_active);
        return activateButton(
          'semester',
          item.id,
          parentActive ? undefined : 'Aktifkan tahun ajaran induk terlebih dahulu'
        );
      },
    },
  ];

  const calendarContent = (
    <div className="space-y-6">
      {!canActivate && (
        <div className="flex items-start gap-2 rounded-lg border border-border/80 bg-muted/40 px-3 py-2.5 text-xs text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0 text-primary" />
          <span>
            Perubahan status aktif Tahun Ajaran dan Semester hanya dapat dilakukan oleh role{' '}
            <strong className="text-foreground">Admin</strong> dan{' '}
            <strong className="text-foreground">Super Admin</strong>.
          </span>
        </div>
      )}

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
    </div>
  );

  return (
    <div className="space-y-6">
      {canActivate ? (
        <Tabs defaultValue="kalender" className="space-y-4">
          <TabsList>
            <TabsTrigger value="kalender" className="text-xs gap-1.5">
              <CalendarDays className="size-3.5" />
              Kalender Akademik
            </TabsTrigger>
            <TabsTrigger value="transisi" className="text-xs gap-1.5">
              <ArrowRightLeft className="size-3.5" />
              Transisi & Kenaikan Kelas
            </TabsTrigger>
          </TabsList>
          <TabsContent value="kalender">{calendarContent}</TabsContent>
          <TabsContent value="transisi">
            <PeriodTransitionPanel
              years={years.map((y) => ({ id: y.id, name: y.name, is_active: y.is_active }))}
              semesters={semesters.map((s) => ({
                id: s.id,
                academic_year_id: s.academic_year_id,
                name: s.name,
                is_active: s.is_active,
                year_name: s.academic_years?.name ?? '-',
              }))}
              classrooms={transitionClassrooms}
              memberships={transitionMemberships}
            />
          </TabsContent>
        </Tabs>
      ) : (
        calendarContent
      )}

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
                id="autoSemesters"
                checked={autoCreateSemesters}
                onCheckedChange={(checked) => setAutoCreateSemesters(Boolean(checked))}
              />
              <label htmlFor="autoSemesters" className="cursor-pointer select-none text-xs text-muted-foreground">
                Otomatis buat Semester Ganjil &amp; Genap sesuai kalender akademik
              </label>
            </div>

            {canActivate && (
              <div className="flex items-center space-x-2 pt-1">
                <Checkbox
                  id="yearActive"
                  checked={yearIsActive}
                  onCheckedChange={(checked) => setYearIsActive(!!checked)}
                />
                <label htmlFor="yearActive" className="cursor-pointer select-none text-xs text-muted-foreground">
                  Jadikan sebagai Tahun Ajaran Aktif Saat Ini
                </label>
              </div>
            )}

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

            {canActivate && (
              <div className="flex items-center space-x-2 pt-1">
                <Checkbox
                  id="semActive"
                  checked={semIsActive}
                  disabled={!semYear?.is_active}
                  onCheckedChange={(checked) => setSemIsActive(!!checked)}
                />
                <label htmlFor="semActive" className="cursor-pointer select-none text-xs text-muted-foreground peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                  Jadikan sebagai Semester Aktif
                  {!semYear?.is_active && ' (aktifkan tahun ajaran induk terlebih dahulu)'}
                </label>
              </div>
            )}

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
