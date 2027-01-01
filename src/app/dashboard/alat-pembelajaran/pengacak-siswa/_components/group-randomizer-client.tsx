'use client';

import * as React from 'react';
import {
  Check,
  Copy,
  Crown,
  Minus,
  Plus,
  Printer,
  RefreshCw,
  Shuffle,
  UserCheck,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { SearchInput } from '@/components/common/search-input';
import { cn } from '@/lib/utils';
import {
  splitIntoRandomGroups,
  type LearningToolClassroom,
  type RandomGroup,
} from '@/lib/learning-tools';
import type { SchoolPrintIdentity } from '@/app/dashboard/admin/sarana-prasarana/_components/facility-print-report';
import { GroupPrintReport } from './group-print-report';

const GROUP_HEADER_GRADIENTS = [
  'from-blue-600 to-indigo-600',
  'from-violet-600 to-purple-600',
  'from-emerald-600 to-teal-600',
  'from-rose-500 to-pink-600',
  'from-amber-500 to-orange-500',
  'from-cyan-600 to-sky-600',
];

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function GroupRandomizerClient({
  classrooms,
  academicYearName,
  school,
}: {
  classrooms: LearningToolClassroom[];
  academicYearName: string;
  school: SchoolPrintIdentity | null;
}) {
  const [selectedClassId, setSelectedClassId] = React.useState<string>('');
  const [groupCountInput, setGroupCountInput] = React.useState<string>('');
  const [balanceGender, setBalanceGender] = React.useState(true);
  const [pickLeader, setPickLeader] = React.useState(true);
  const [excludedIds, setExcludedIds] = React.useState<Set<string>>(() => new Set());
  const [groups, setGroups] = React.useState<RandomGroup[]>([]);
  const [lastResultClassName, setLastResultClassName] = React.useState<string>('');
  const [attendanceDialogOpen, setAttendanceDialogOpen] = React.useState(false);
  const [attendanceSearch, setAttendanceSearch] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const [isShuffling, setIsShuffling] = React.useState(false);
  const [shuffleRunId, setShuffleRunId] = React.useState(0);

  const copyTimerRef = React.useRef<number | null>(null);
  const shuffleIntervalRef = React.useRef<number | null>(null);
  const shuffleTimeoutRef = React.useRef<number | null>(null);

  const clearShuffleTimers = React.useCallback(() => {
    if (shuffleIntervalRef.current !== null) {
      window.clearInterval(shuffleIntervalRef.current);
      shuffleIntervalRef.current = null;
    }
    if (shuffleTimeoutRef.current !== null) {
      window.clearTimeout(shuffleTimeoutRef.current);
      shuffleTimeoutRef.current = null;
    }
  }, []);

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      clearShuffleTimers();
    };
  }, [clearShuffleTimers]);

  const selectedClassroom = React.useMemo(
    () => classrooms.find((c) => c.id === selectedClassId) ?? null,
    [classrooms, selectedClassId]
  );

  const presentStudents = React.useMemo(() => {
    if (!selectedClassroom) return [];
    return selectedClassroom.students.filter((s) => !excludedIds.has(s.id));
  }, [selectedClassroom, excludedIds]);

  const filteredModalStudents = React.useMemo(() => {
    if (!selectedClassroom) return [];
    const q = attendanceSearch.trim().toLowerCase();
    if (!q) return selectedClassroom.students;
    return selectedClassroom.students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.nickname?.toLowerCase().includes(q) ?? false) ||
        s.nis.toLowerCase().includes(q)
    );
  }, [selectedClassroom, attendanceSearch]);

  const maxGroupCount = selectedClassroom
    ? Math.max(2, presentStudents.length)
    : 50;
  const parsedGroupCount = Number.parseInt(groupCountInput, 10);
  const currentGroupCount = Number.isFinite(parsedGroupCount)
    ? parsedGroupCount
    : null;

  const handleStepGroupCount = (delta: -1 | 1) => {
    if (isShuffling) return;
    if (currentGroupCount === null) {
      setGroupCountInput('2');
      return;
    }
    const next = Math.min(maxGroupCount, Math.max(2, currentGroupCount + delta));
    setGroupCountInput(String(next));
  };

  const handleClassChange = (nextId: string) => {
    clearShuffleTimers();
    setIsShuffling(false);
    setSelectedClassId(nextId);
    setExcludedIds(new Set());
    setAttendanceSearch('');
    setGroups([]);
    setLastResultClassName('');
    const nextRoom = classrooms.find((c) => c.id === nextId);
    if (nextRoom && currentGroupCount !== null && nextRoom.students.length >= 2) {
      if (currentGroupCount > nextRoom.students.length) {
        setGroupCountInput(String(nextRoom.students.length));
      }
    }
  };

  const handleGenerate = () => {
    if (isShuffling) return;

    if (!selectedClassroom) {
      toast.error('Pilih kelas terlebih dahulu.');
      return;
    }

    const parsedCount = Number.parseInt(groupCountInput, 10);
    if (!Number.isFinite(parsedCount) || parsedCount < 2) {
      toast.error('Jumlah kelompok minimal 2.');
      return;
    }

    if (presentStudents.length < 2) {
      toast.error('Minimal diperlukan 2 siswa hadir untuk membuat kelompok.');
      return;
    }

    if (parsedCount > presentStudents.length) {
      toast.error(
        `Jumlah kelompok (${parsedCount}) melebihi jumlah siswa hadir (${presentStudents.length}).`
      );
      return;
    }

    clearShuffleTimers();

    const pool = presentStudents;
    const classroomName = selectedClassroom.name;
    const opts = {
      groupCount: parsedCount,
      balanceGender,
      pickLeader,
    };

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) {
      const finalGroups = splitIntoRandomGroups(pool, opts);
      setGroups(finalGroups);
      setLastResultClassName(classroomName);
      setShuffleRunId((prev) => prev + 1);
      toast.success(`${finalGroups.length} kelompok berhasil dibuat.`);
      return;
    }

    setIsShuffling(true);
    setLastResultClassName(classroomName);
    setGroups(splitIntoRandomGroups(pool, opts));

    shuffleIntervalRef.current = window.setInterval(() => {
      setGroups(splitIntoRandomGroups(pool, opts));
    }, 100);

    shuffleTimeoutRef.current = window.setTimeout(() => {
      clearShuffleTimers();
      const finalGroups = splitIntoRandomGroups(pool, opts);
      setGroups(finalGroups);
      setShuffleRunId((prev) => prev + 1);
      setIsShuffling(false);
      toast.success(`${finalGroups.length} kelompok berhasil dibuat.`);
    }, 700);
  };

  const handleCopyText = async () => {
    if (groups.length === 0) return;
    const lines: string[] = [
      `Pembagian Kelompok — ${lastResultClassName} (${academicYearName})`,
      '',
    ];
    for (const group of groups) {
      lines.push(`Kelompok ${group.index} (${group.members.length} siswa):`);
      group.members.forEach((member, idx) => {
        const leaderTag = member.id === group.leaderId ? ' [Ketua]' : '';
        const genderTag = member.gender ? ` (${member.gender})` : '';
        lines.push(`${idx + 1}. ${member.name}${genderTag}${leaderTag}`);
      });
      lines.push('');
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n').trim());
      setCopied(true);
      toast.success('Daftar kelompok disalin ke clipboard.');
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Gagal menyalin teks. Silakan salin manual.');
    }
  };

  const togglePresent = (studentId: string) => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  };

  const totalMale = presentStudents.filter((s) => s.gender === 'L').length;
  const totalFemale = presentStudents.filter((s) => s.gender === 'P').length;

  return (
    <>
      <div className="space-y-5 print:hidden">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-fuchsia-500 via-violet-500 to-indigo-500 text-white shadow-sm">
              <Shuffle className="size-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Pengacak Siswa</h1>
              <p className="text-sm text-muted-foreground">
                Buat kelompok siswa secara acak · Tahun Ajaran {academicYearName}
              </p>
            </div>
          </div>

          {groups.length > 0 && (
            <ButtonGroup className="flex-wrap" aria-label="Aksi hasil kelompok">
              <ButtonGroup>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isShuffling}
                  onClick={handleCopyText}
                  className="gap-1.5"
                >
                  {copied ? (
                    <Check className="size-4 text-emerald-600" />
                  ) : (
                    <Copy className="size-4" />
                  )}
                  <span>{copied ? 'Tersalin' : 'Salin Teks'}</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isShuffling}
                  onClick={() => window.print()}
                  className="gap-1.5"
                >
                  <Printer className="size-4" />
                  <span>Cetak PDF</span>
                </Button>
              </ButtonGroup>
              <ButtonGroup>
                <Button
                  type="button"
                  size="sm"
                  disabled={isShuffling}
                  onClick={handleGenerate}
                  className="gap-1.5 bg-gradient-to-r from-violet-600 to-indigo-600 text-white hover:from-violet-700 hover:to-indigo-700 disabled:opacity-70"
                >
                  <RefreshCw className={cn('size-4', isShuffling && 'animate-spin')} />
                  <span>{isShuffling ? 'Mengacak...' : 'Acak Ulang'}</span>
                </Button>
              </ButtonGroup>
            </ButtonGroup>
          )}
        </div>

        {/* Settings Card */}
        <Card className="border-border/80 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold">Pengaturan</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_220px_220px] md:items-end">
              <div className="space-y-1.5">
                <Label htmlFor="randomizer-classroom-select">Pilih Kelas</Label>
                <Select
                  value={selectedClassId}
                  onValueChange={handleClassChange}
                  disabled={isShuffling}
                >
                  <SelectTrigger id="randomizer-classroom-select" className="w-full">
                    <SelectValue placeholder="Pilih kelas..." />
                  </SelectTrigger>
                  <SelectContent>
                    {classrooms.map((room) => (
                      <SelectItem key={room.id} value={room.id}>
                        {room.name}
                        {room.isMyClass ? ' (Kelas Saya)' : ''} — {room.students.length} siswa
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="randomizer-group-count">Jumlah Kelompok</Label>
                <ButtonGroup className="w-full" aria-label="Pengatur jumlah kelompok">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-lg"
                    className="shrink-0"
                    aria-label="Kurangi jumlah kelompok"
                    disabled={
                      isShuffling ||
                      (currentGroupCount !== null && currentGroupCount <= 2)
                    }
                    onClick={() => handleStepGroupCount(-1)}
                  >
                    <Minus className="size-4" />
                  </Button>
                  <Input
                    id="randomizer-group-count"
                    type="number"
                    inputMode="numeric"
                    min={2}
                    max={maxGroupCount}
                    step={1}
                    disabled={isShuffling}
                    value={groupCountInput}
                    onChange={(e) => setGroupCountInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleGenerate();
                    }}
                    placeholder="Min. 2"
                    className="h-9 text-center [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-lg"
                    className="shrink-0"
                    aria-label="Tambah jumlah kelompok"
                    disabled={
                      isShuffling ||
                      (currentGroupCount !== null && currentGroupCount >= maxGroupCount)
                    }
                    onClick={() => handleStepGroupCount(1)}
                  >
                    <Plus className="size-4" />
                  </Button>
                </ButtonGroup>
              </div>

              <Button
                type="button"
                onClick={handleGenerate}
                disabled={!selectedClassroom || presentStudents.length < 2 || isShuffling}
                className="h-9 w-full bg-gradient-to-r from-fuchsia-500 via-violet-500 to-indigo-500 font-semibold text-white shadow-sm hover:from-fuchsia-600 hover:via-violet-600 hover:to-indigo-600 disabled:opacity-60"
              >
                <Shuffle className={cn('mr-2 size-4', isShuffling && 'animate-spin')} />
                {isShuffling ? 'Mengacak...' : 'Acak Kelompok'}
              </Button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/20 px-3.5 py-2.5">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <label className="flex cursor-pointer items-center gap-2 text-sm select-none">
                  <Checkbox
                    checked={balanceGender}
                    onCheckedChange={(checked) => setBalanceGender(Boolean(checked))}
                  />
                  <span>Seimbangkan Laki-laki &amp; Perempuan</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm select-none">
                  <Checkbox
                    checked={pickLeader}
                    onCheckedChange={(checked) => setPickLeader(Boolean(checked))}
                  />
                  <span>Pilih Ketua Kelompok Otomatis</span>
                </label>
              </div>

              {selectedClassroom && (
                <div className="flex flex-wrap items-center gap-2">
                  {(totalMale > 0 || totalFemale > 0) && (
                    <Badge variant="outline" className="text-xs font-normal">
                      {totalMale} L · {totalFemale} P
                    </Badge>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isShuffling}
                    onClick={() => setAttendanceDialogOpen(true)}
                    className="h-8 gap-1.5 text-xs"
                  >
                    <UserCheck className="size-3.5 text-primary" />
                    <span>
                      Atur Siswa Hadir ({presentStudents.length}/
                      {selectedClassroom.students.length})
                    </span>
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Result Area */}
        {groups.length === 0 ? (
          <Card className="border-border/80 shadow-sm">
            <CardContent className="flex min-h-[260px] flex-col items-center justify-center p-8 text-center">
              <div className="mb-4 flex size-16 items-center justify-center rounded-2xl bg-muted/60 text-muted-foreground/70">
                <Shuffle className="size-8" />
              </div>
              <p className="text-base font-medium text-muted-foreground">
                Pilih kelas dan klik &ldquo;Acak Kelompok&rdquo; untuk membuat kelompok
              </p>
              {selectedClassroom && (
                <p className="mt-1.5 text-xs text-muted-foreground/80">
                  {selectedClassroom.name}: {presentStudents.length} siswa siap dibagi.
                </p>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Users className="size-4 text-primary" />
                <span>
                  Hasil pembagian <strong className="text-foreground">{lastResultClassName}</strong>:{' '}
                  <strong className="text-foreground">{groups.length} kelompok</strong> ·{' '}
                  {groups.reduce((sum, g) => sum + g.members.length, 0)} siswa
                </span>
              </div>
              {isShuffling ? (
                <Badge
                  variant="secondary"
                  className="gap-1.5 bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300"
                >
                  <Shuffle className="size-3 animate-spin" />
                  Sedang mengacak siswa...
                </Badge>
              ) : (
                balanceGender && (
                  <Badge variant="secondary" className="text-xs">
                    Komposisi L/P Seimbang
                  </Badge>
                )
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {groups.map((group, idx) => {
                const gradient =
                  GROUP_HEADER_GRADIENTS[idx % GROUP_HEADER_GRADIENTS.length];
                const maleCount = group.members.filter((m) => m.gender === 'L').length;
                const femaleCount = group.members.filter((m) => m.gender === 'P').length;
                const cardDelayMs = Math.min(idx, 10) * 85;
                return (
                  <Card
                    key={
                      isShuffling
                        ? `shuffling-${group.index}`
                        : `final-${shuffleRunId}-${group.index}`
                    }
                    style={
                      !isShuffling
                        ? { animationDelay: `${cardDelayMs}ms` }
                        : undefined
                    }
                    className={cn(
                      'overflow-hidden border-border/80 shadow-sm transition-shadow hover:shadow-md',
                      isShuffling
                        ? 'animate-group-shuffle ring-2 ring-primary/30'
                        : 'animate-group-card-in'
                    )}
                  >
                    <div
                      className={cn(
                        'relative flex items-center justify-between bg-gradient-to-r px-4 py-3 text-white',
                        gradient
                      )}
                    >
                      <div>
                        <h2 className="text-base font-bold tracking-tight">
                          Kelompok {group.index}
                        </h2>
                        <p className="text-[11px] text-white/85">
                          {group.members.length} anggota
                          {maleCount > 0 || femaleCount > 0
                            ? ` · ${maleCount}L / ${femaleCount}P`
                            : ''}
                        </p>
                      </div>
                      <span className="flex size-8 items-center justify-center rounded-full bg-white/20 text-sm font-bold backdrop-blur-xs">
                        {group.index}
                      </span>
                    </div>

                    <CardContent className="p-3">
                      <ul className="space-y-1.5">
                        {group.members.map((member, memberIdx) => {
                          const isLeader = member.id === group.leaderId;
                          const memberDelayMs =
                            cardDelayMs + Math.min(memberIdx, 12) * 40 + 110;
                          return (
                            <li
                              key={member.id}
                              style={
                                !isShuffling
                                  ? { animationDelay: `${memberDelayMs}ms` }
                                  : undefined
                              }
                              className={cn(
                                'flex items-center gap-2.5 rounded-lg border px-2.5 py-2 transition-colors',
                                !isShuffling && 'animate-group-member-in',
                                isLeader
                                  ? 'border-amber-300/80 bg-amber-50/70 dark:border-amber-500/40 dark:bg-amber-950/25'
                                  : 'border-border/60 bg-muted/20'
                              )}
                            >
                              <div
                                className={cn(
                                  'flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                                  isLeader
                                    ? 'bg-amber-500 text-white shadow-xs'
                                    : 'bg-primary/10 text-primary'
                                )}
                              >
                                {isLeader ? (
                                  <Crown className="size-4" />
                                ) : (
                                  getInitials(member.name)
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium text-foreground">
                                  {member.name}
                                </p>
                                <p className="text-[11px] text-muted-foreground">
                                  NIS: {member.nis}
                                  {member.gender ? ` · ${member.gender}` : ''}
                                </p>
                              </div>
                              {isLeader && (
                                <Badge className="shrink-0 bg-amber-500 text-[10px] font-semibold text-white hover:bg-amber-600">
                                  Ketua
                                </Badge>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        {/* Attendance Exclusion Dialog */}
        <Dialog open={attendanceDialogOpen} onOpenChange={setAttendanceDialogOpen}>
          <DialogContent className="p-0 gap-0 overflow-hidden sm:max-w-lg">
            <DialogHeader className="border-b px-5 py-4">
              <DialogTitle>Atur Siswa Hadir</DialogTitle>
              <DialogDescription>
                Hilangkan centang bagi siswa yang tidak hadir agar tidak ikut terbagi ke kelompok.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 px-5 py-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="flex-1">
                  <SearchInput
                    value={attendanceSearch}
                    onValueChange={setAttendanceSearch}
                    placeholder="Cari nama atau NIS siswa..."
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setExcludedIds(new Set())}
                  >
                    Pilih Semua
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (!selectedClassroom) return;
                      setExcludedIds(
                        new Set(selectedClassroom.students.map((s) => s.id))
                      );
                    }}
                  >
                    Kosongkan
                  </Button>
                </div>
              </div>

              <div className="max-h-[55vh] overflow-y-auto rounded-lg border bg-muted/10 p-2">
                {filteredModalStudents.length === 0 ? (
                  <p className="py-8 text-center text-xs text-muted-foreground">
                    Tidak ada siswa yang sesuai pencarian.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {filteredModalStudents.map((student) => {
                      const isPresent = !excludedIds.has(student.id);
                      return (
                        <li
                          key={student.id}
                          className={cn(
                            'flex items-center gap-3 rounded-lg border px-3 py-2 transition-colors',
                            isPresent ? 'bg-background' : 'bg-muted/40 opacity-75'
                          )}
                        >
                          <Checkbox
                            id={`hadir-${student.id}`}
                            checked={isPresent}
                            onCheckedChange={() => togglePresent(student.id)}
                          />
                          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                            {getInitials(student.name)}
                          </div>
                          <label
                            htmlFor={`hadir-${student.id}`}
                            className="min-w-0 flex-1 cursor-pointer"
                          >
                            <p
                              className={cn(
                                'truncate text-sm font-medium',
                                !isPresent && 'line-through text-muted-foreground'
                              )}
                            >
                              {student.name}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              NIS: {student.nis}
                            </p>
                          </label>
                          {student.gender && (
                            <Badge variant="outline" className="text-[10px]">
                              {student.gender}
                            </Badge>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>

            <DialogFooter className="items-center justify-between border-t bg-muted/20 px-5 py-3.5 sm:justify-between">
              <p className="text-xs text-muted-foreground">
                <strong className="text-foreground">{presentStudents.length}</strong> dari{' '}
                {selectedClassroom?.students.length ?? 0} siswa dipilih
              </p>
              <Button type="button" onClick={() => setAttendanceDialogOpen(false)}>
                Selesai
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Print Report */}
      {!isShuffling && groups.length > 0 && selectedClassroom && (
        <GroupPrintReport
          school={school}
          classroomName={lastResultClassName || selectedClassroom.name}
          academicYearName={academicYearName}
          groups={groups}
          totalPresent={groups.reduce((sum, g) => sum + g.members.length, 0)}
          totalStudents={selectedClassroom.students.length}
        />
      )}
    </>
  );
}
