'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowRightLeft, Copy, GraduationCap, Layers } from 'lucide-react';
import { SectionCard } from '@/components/lms/section-card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  cloneClassroomsAction,
  copyTeachingAssignmentsAction,
  promoteStudentsAction,
} from '@/actions/academic.actions';

export interface TransitionYearOption {
  id: string;
  name: string;
  is_active: boolean;
}

export interface TransitionSemesterOption {
  id: string;
  academic_year_id: string;
  name: string;
  is_active: boolean;
  year_name: string;
}

export interface TransitionClassroomOption {
  id: string;
  academic_year_id: string;
  name: string;
  grade_level: number;
  is_active: boolean;
}

export interface TransitionStudentMember {
  classroom_id: string;
  student_id: string;
  nis: string;
  name: string;
}

interface PeriodTransitionPanelProps {
  years: TransitionYearOption[];
  semesters: TransitionSemesterOption[];
  classrooms: TransitionClassroomOption[];
  memberships: TransitionStudentMember[];
}

export function PeriodTransitionPanel({
  years,
  semesters,
  classrooms,
  memberships,
}: PeriodTransitionPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  // 1. Salin Struktur Rombel
  const activeYearId = years.find((y) => y.is_active)?.id ?? years[0]?.id ?? '';
  const [cloneSourceYear, setCloneSourceYear] = React.useState(activeYearId);
  const [cloneTargetYear, setCloneTargetYear] = React.useState(
    years.find((y) => y.id !== activeYearId)?.id ?? ''
  );
  const [copyHomeroom, setCopyHomeroom] = React.useState(false);

  // 2. Kenaikan Kelas & Kelulusan Murid
  const [promoteSourceYear, setPromoteSourceYear] = React.useState(activeYearId);
  const sourceClassrooms = React.useMemo(
    () => classrooms.filter((c) => c.academic_year_id === promoteSourceYear),
    [classrooms, promoteSourceYear]
  );
  const [sourceClassroomId, setSourceClassroomId] = React.useState(sourceClassrooms[0]?.id ?? '');
  const effectiveSourceClassroomId = sourceClassrooms.some((c) => c.id === sourceClassroomId)
    ? sourceClassroomId
    : (sourceClassrooms[0]?.id ?? '');
  const [promoteMode, setPromoteMode] = React.useState<'promote' | 'graduate'>('promote');
  const [promoteTargetYear, setPromoteTargetYear] = React.useState(
    years.find((y) => y.id !== promoteSourceYear)?.id ?? promoteSourceYear
  );
  const targetClassrooms = React.useMemo(
    () =>
      classrooms.filter(
        (c) =>
          c.academic_year_id === promoteTargetYear &&
          c.is_active &&
          c.id !== effectiveSourceClassroomId
      ),
    [classrooms, promoteTargetYear, effectiveSourceClassroomId]
  );
  const [targetClassroomId, setTargetClassroomId] = React.useState(targetClassrooms[0]?.id ?? '');
  const effectiveTargetClassroomId = targetClassrooms.some((c) => c.id === targetClassroomId)
    ? targetClassroomId
    : (targetClassrooms[0]?.id ?? '');

  const studentsInSource = React.useMemo(
    () =>
      memberships
        .filter((m) => m.classroom_id === effectiveSourceClassroomId)
        .sort((a, b) => a.name.localeCompare(b.name, 'id')),
    [memberships, effectiveSourceClassroomId]
  );
  const [excludedStudentIds, setExcludedStudentIds] = React.useState<string[]>([]);
  const selectedStudentIds = React.useMemo(
    () =>
      studentsInSource
        .filter((s) => !excludedStudentIds.includes(s.student_id))
        .map((s) => s.student_id),
    [studentsInSource, excludedStudentIds]
  );
  const [confirmPromoteOpen, setConfirmPromoteOpen] = React.useState(false);

  // 3. Salin Penugasan Mengajar
  const [copySourceSem, setCopySourceSem] = React.useState(semesters[0]?.id ?? '');
  const [copyTargetSem, setCopyTargetSem] = React.useState(
    semesters.find((s) => s.id !== semesters[0]?.id)?.id ?? ''
  );

  const toggleStudent = (studentId: string) => {
    setExcludedStudentIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    );
  };

  const toggleAllStudents = () => {
    if (selectedStudentIds.length === studentsInSource.length) {
      setExcludedStudentIds(studentsInSource.map((s) => s.student_id));
    } else {
      setExcludedStudentIds([]);
    }
  };

  const handleCloneClassrooms = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloneSourceYear || !cloneTargetYear) {
      toast.error('Pilih tahun ajaran asal dan tujuan.');
      return;
    }
    startTransition(async () => {
      const res = await cloneClassroomsAction({
        source_academic_year_id: cloneSourceYear,
        target_academic_year_id: cloneTargetYear,
        copy_homeroom_teachers: copyHomeroom,
      });
      if (res.success) {
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  const handleConfirmPromote = () => {
    if (!effectiveSourceClassroomId || selectedStudentIds.length === 0) {
      toast.error('Pilih rombel asal dan minimal satu murid.');
      return;
    }
    if (promoteMode === 'promote' && !effectiveTargetClassroomId) {
      toast.error('Pilih rombel tujuan.');
      return;
    }
    startTransition(async () => {
      const res = await promoteStudentsAction({
        source_classroom_id: effectiveSourceClassroomId,
        student_ids: selectedStudentIds,
        mode: promoteMode,
        target_classroom_id: promoteMode === 'promote' ? effectiveTargetClassroomId : null,
      });
      if (res.success) {
        toast.success(res.message);
        setExcludedStudentIds([]);
        setConfirmPromoteOpen(false);
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  const handleCopyAssignments = (e: React.FormEvent) => {
    e.preventDefault();
    if (!copySourceSem || !copyTargetSem) {
      toast.error('Pilih semester asal dan tujuan.');
      return;
    }
    startTransition(async () => {
      const res = await copyTeachingAssignmentsAction({
        source_semester_id: copySourceSem,
        target_semester_id: copyTargetSem,
      });
      if (res.success) {
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  const sourceRoomName = classrooms.find((c) => c.id === effectiveSourceClassroomId)?.name ?? '-';
  const targetRoomName = classrooms.find((c) => c.id === effectiveTargetClassroomId)?.name ?? '-';

  return (
    <div className="space-y-6">
      {/* 1. Salin Struktur Rombel */}
      <SectionCard
        title="Salin Struktur Rombel ke Tahun Ajaran Baru"
        description="Membuat salinan rombel aktif dari tahun ajaran asal ke tahun ajaran tujuan. Rombel yang namanya sudah ada di tahun tujuan akan dilewati otomatis."
      >
        <form onSubmit={handleCloneClassrooms} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs">Tahun Ajaran Asal</Label>
              <Select value={cloneSourceYear} onValueChange={setCloneSourceYear}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Pilih tahun ajaran asal" />
                </SelectTrigger>
                <SelectContent>
                  {years.map((y) => (
                    <SelectItem key={y.id} value={y.id} className="text-xs">
                      {y.name} {y.is_active ? '(Aktif)' : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Tahun Ajaran Tujuan</Label>
              <Select value={cloneTargetYear} onValueChange={setCloneTargetYear}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Pilih tahun ajaran tujuan" />
                </SelectTrigger>
                <SelectContent>
                  {years.map((y) => (
                    <SelectItem key={y.id} value={y.id} className="text-xs">
                      {y.name} {y.is_active ? '(Aktif)' : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox
              id="copyHomeroom"
              checked={copyHomeroom}
              onCheckedChange={(checked) => setCopyHomeroom(Boolean(checked))}
            />
            <label htmlFor="copyHomeroom" className="cursor-pointer select-none text-xs text-muted-foreground">
              Salin wali kelas sekaligus (hanya guru yang masih aktif)
            </label>
          </div>

          <Button type="submit" size="sm" className="h-8 text-xs gap-1.5" disabled={isPending || years.length < 2}>
            <Copy className="size-3.5" />
            Salin Rombel
          </Button>
        </form>
      </SectionCard>

      {/* 2. Kenaikan Kelas & Kelulusan Murid */}
      <SectionCard
        title="Kenaikan Kelas & Kelulusan Murid"
        description="Pindahkan murid aktif secara massal ke rombel baru (riwayat rombel lama tetap tersimpan) atau luluskan murid tingkat akhir."
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label className="text-xs">Tahun Ajaran Asal</Label>
              <Select
                value={promoteSourceYear}
                onValueChange={(v) => {
                  setPromoteSourceYear(v);
                  setExcludedStudentIds([]);
                }}
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Pilih tahun asal" />
                </SelectTrigger>
                <SelectContent>
                  {years.map((y) => (
                    <SelectItem key={y.id} value={y.id} className="text-xs">
                      {y.name} {y.is_active ? '(Aktif)' : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Rombel Asal</Label>
              <Select
                value={effectiveSourceClassroomId}
                onValueChange={(v) => {
                  setSourceClassroomId(v);
                  setExcludedStudentIds([]);
                }}
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Pilih rombel asal" />
                </SelectTrigger>
                <SelectContent>
                  {sourceClassrooms.map((c) => (
                    <SelectItem key={c.id} value={c.id} className="text-xs">
                      {c.name} (Kls {c.grade_level})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Tindakan</Label>
              <Select value={promoteMode} onValueChange={(v) => setPromoteMode(v as 'promote' | 'graduate')}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="promote" className="text-xs">Naik / Pindah Rombel</SelectItem>
                  <SelectItem value="graduate" className="text-xs">Luluskan Murid</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {promoteMode === 'promote' && (
            <div className="grid gap-3 sm:grid-cols-2 rounded-lg border border-border/80 bg-muted/20 p-3">
              <div className="space-y-1">
                <Label className="text-xs">Tahun Ajaran Tujuan</Label>
                <Select value={promoteTargetYear} onValueChange={setPromoteTargetYear}>
                  <SelectTrigger className="h-8 text-xs bg-background">
                    <SelectValue placeholder="Pilih tahun tujuan" />
                  </SelectTrigger>
                  <SelectContent>
                    {years.map((y) => (
                      <SelectItem key={y.id} value={y.id} className="text-xs">
                        {y.name} {y.is_active ? '(Aktif)' : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Rombel Tujuan</Label>
                <Select value={effectiveTargetClassroomId} onValueChange={setTargetClassroomId}>
                  <SelectTrigger className="h-8 text-xs bg-background">
                    <SelectValue placeholder="Pilih rombel tujuan" />
                  </SelectTrigger>
                  <SelectContent>
                    {targetClassrooms.map((c) => (
                      <SelectItem key={c.id} value={c.id} className="text-xs">
                        {c.name} (Kls {c.grade_level})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {/* Daftar Murid Rombel Asal */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Label className="text-xs font-medium">
                  Daftar Murid Aktif di {sourceRoomName}
                </Label>
                <Badge variant="outline" className="text-[10px] font-mono">
                  {selectedStudentIds.length}/{studentsInSource.length} dipilih
                </Badge>
              </div>
              {studentsInSource.length > 0 && (
                <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={toggleAllStudents}>
                  {selectedStudentIds.length === studentsInSource.length ? 'Batal Pilih Semua' : 'Pilih Semua'}
                </Button>
              )}
            </div>

            {studentsInSource.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                Tidak ada murid aktif pada rombel asal yang dipilih.
              </p>
            ) : (
              <div className="max-h-60 overflow-y-auto rounded-lg border border-border/80 divide-y divide-border/60">
                {studentsInSource.map((stu) => {
                  const checked = selectedStudentIds.includes(stu.student_id);
                  return (
                    <label
                      key={stu.student_id}
                      className="flex cursor-pointer items-center justify-between gap-3 px-3 py-2 text-xs hover:bg-muted/40"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Checkbox checked={checked} onCheckedChange={() => toggleStudent(stu.student_id)} />
                        <span className="truncate font-medium text-foreground">{stu.name}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                        {stu.nis}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <Button
            type="button"
            size="sm"
            variant={promoteMode === 'graduate' ? 'destructive' : 'default'}
            className="h-8 text-xs gap-1.5"
            disabled={
              isPending ||
              selectedStudentIds.length === 0 ||
              (promoteMode === 'promote' && !effectiveTargetClassroomId)
            }
            onClick={() => setConfirmPromoteOpen(true)}
          >
            {promoteMode === 'graduate' ? (
              <GraduationCap className="size-3.5" />
            ) : (
              <ArrowRightLeft className="size-3.5" />
            )}
            {promoteMode === 'graduate'
              ? `Luluskan ${selectedStudentIds.length} Murid`
              : `Pindahkan ${selectedStudentIds.length} Murid`}
          </Button>
        </div>
      </SectionCard>

      {/* 3. Salin Penugasan Mengajar */}
      <SectionCard
        title="Salin Penugasan Mengajar antar Semester"
        description="Menyalin kombinasi guru, mata pelajaran, dan rombel dari semester asal ke semester tujuan tanpa menggandakan data yang sudah ada."
      >
        <form onSubmit={handleCopyAssignments} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs">Semester Asal</Label>
              <Select value={copySourceSem} onValueChange={setCopySourceSem}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Pilih semester asal" />
                </SelectTrigger>
                <SelectContent>
                  {semesters.map((s) => (
                    <SelectItem key={s.id} value={s.id} className="text-xs">
                      {s.year_name} · {s.name} {s.is_active ? '(Aktif)' : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Semester Tujuan</Label>
              <Select value={copyTargetSem} onValueChange={setCopyTargetSem}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Pilih semester tujuan" />
                </SelectTrigger>
                <SelectContent>
                  {semesters.map((s) => (
                    <SelectItem key={s.id} value={s.id} className="text-xs">
                      {s.year_name} · {s.name} {s.is_active ? '(Aktif)' : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <Button type="submit" size="sm" className="h-8 text-xs gap-1.5" disabled={isPending || semesters.length < 2}>
            <Layers className="size-3.5" />
            Salin Penugasan
          </Button>
        </form>
      </SectionCard>

      {/* Dialog Konfirmasi Kenaikan / Kelulusan */}
      <Dialog open={confirmPromoteOpen} onOpenChange={setConfirmPromoteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">
              {promoteMode === 'graduate' ? 'Konfirmasi Kelulusan Murid' : 'Konfirmasi Kenaikan / Pindah Kelas'}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {promoteMode === 'graduate'
                ? `${selectedStudentIds.length} murid dari rombel ${sourceRoomName} akan ditandai lulus dan akun loginnya dinonaktifkan. Riwayat nilai & presensi tetap tersimpan.`
                : `${selectedStudentIds.length} murid dari rombel ${sourceRoomName} akan dipindahkan ke rombel ${targetRoomName}. Keanggotaan rombel lama akan ditutup dengan status pindah (riwayat tetap tersimpan).`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" size="sm" className="text-xs" onClick={() => setConfirmPromoteOpen(false)}>
              Batal
            </Button>
            <Button
              type="button"
              size="sm"
              variant={promoteMode === 'graduate' ? 'destructive' : 'default'}
              className="text-xs"
              disabled={isPending}
              onClick={handleConfirmPromote}
            >
              {isPending ? 'Memproses...' : 'Ya, Lanjutkan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
