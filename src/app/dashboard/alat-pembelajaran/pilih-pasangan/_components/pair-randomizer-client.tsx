'use client';

import * as React from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Printer,
  RefreshCw,
  Shuffle,
  UserCheck,
  Users,
  UsersRound,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
  createRandomPairs,
  type CreateRandomPairsResult,
  type LearningToolClassroom,
  type LearningToolStudent,
  type OddStudentHandling,
  type PairGenderMode,
  type RandomPairCategory,
} from '@/lib/learning-tools';
import type { SchoolPrintIdentity } from '@/app/dashboard/admin/sarana-prasarana/_components/facility-print-report';
import { PairPrintReport } from './pair-print-report';

const MODE_LABELS: Record<PairGenderMode, string> = {
  same_gender: 'Sesama Jenis (L–L & P–P)',
  mixed_gender: 'Campuran (L–P)',
  any: 'Bebas Acak',
};

const PAIR_THEME: Record<
  RandomPairCategory,
  { header: string; badgeText: string; trioBadgeText: string }
> = {
  'L-L': {
    header: 'from-sky-600 to-blue-600',
    badgeText: 'Laki-laki',
    trioBadgeText: 'Bertiga · L',
  },
  'P-P': {
    header: 'from-rose-500 to-pink-600',
    badgeText: 'Perempuan',
    trioBadgeText: 'Bertiga · P',
  },
  'L-P': {
    header: 'from-violet-600 to-indigo-600',
    badgeText: 'Campuran L–P',
    trioBadgeText: 'Bertiga',
  },
  mixed: {
    header: 'from-emerald-600 to-teal-600',
    badgeText: 'Campuran',
    trioBadgeText: 'Bertiga',
  },
  unknown: {
    header: 'from-slate-600 to-slate-700',
    badgeText: 'Bebas',
    trioBadgeText: 'Bertiga',
  },
};

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function getAvatarTone(gender: LearningToolStudent['gender']): string {
  if (gender === 'L') {
    return 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300';
  }
  if (gender === 'P') {
    return 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300';
  }
  return 'bg-primary/10 text-primary';
}

export function PairRandomizerClient({
  classrooms,
  academicYearName,
  school,
}: {
  classrooms: LearningToolClassroom[];
  academicYearName: string;
  school: SchoolPrintIdentity | null;
}) {
  const [selectedClassId, setSelectedClassId] = React.useState<string>('');
  const [mode, setMode] = React.useState<PairGenderMode>('same_gender');
  const [oddHandling, setOddHandling] =
    React.useState<OddStudentHandling>('trio');
  const [excludedIds, setExcludedIds] = React.useState<Set<string>>(
    () => new Set()
  );
  const [result, setResult] = React.useState<CreateRandomPairsResult>({
    pairs: [],
    unpaired: [],
  });
  const [lastResultClassName, setLastResultClassName] = React.useState('');
  const [lastResultMode, setLastResultMode] =
    React.useState<PairGenderMode>('same_gender');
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

  const totalMale = presentStudents.filter((s) => s.gender === 'L').length;
  const totalFemale = presentStudents.filter((s) => s.gender === 'P').length;
  const totalUnknown = presentStudents.filter(
    (s) => s.gender !== 'L' && s.gender !== 'P'
  ).length;

  const hasResults = result.pairs.length > 0 || result.unpaired.length > 0;

  const handleClassChange = (nextId: string) => {
    clearShuffleTimers();
    setIsShuffling(false);
    setSelectedClassId(nextId);
    setExcludedIds(new Set());
    setAttendanceSearch('');
    setResult({ pairs: [], unpaired: [] });
    setLastResultClassName('');
  };

  const handleGenerate = () => {
    if (isShuffling) return;

    if (!selectedClassroom) {
      toast.error('Pilih kelas terlebih dahulu.');
      return;
    }

    if (presentStudents.length < 2) {
      toast.error('Minimal diperlukan 2 siswa hadir untuk membuat pasangan.');
      return;
    }

    clearShuffleTimers();

    const pool = presentStudents;
    const classroomName = selectedClassroom.name;
    const activeMode = mode;
    const opts = { mode: activeMode, oddHandling };

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) {
      const finalResult = createRandomPairs(pool, opts);
      setResult(finalResult);
      setLastResultClassName(classroomName);
      setLastResultMode(activeMode);
      setShuffleRunId((prev) => prev + 1);
      toast.success(`${finalResult.pairs.length} pasangan berhasil dibuat.`);
      return;
    }

    setIsShuffling(true);
    setLastResultClassName(classroomName);
    setLastResultMode(activeMode);
    setResult(createRandomPairs(pool, opts));

    shuffleIntervalRef.current = window.setInterval(() => {
      setResult(createRandomPairs(pool, opts));
    }, 100);

    shuffleTimeoutRef.current = window.setTimeout(() => {
      clearShuffleTimers();
      const finalResult = createRandomPairs(pool, opts);
      setResult(finalResult);
      setShuffleRunId((prev) => prev + 1);
      setIsShuffling(false);
      toast.success(`${finalResult.pairs.length} pasangan berhasil dibuat.`);
    }, 700);
  };

  const handleCopyText = async () => {
    if (!hasResults) return;
    const lines: string[] = [
      `Pasangan Siswa Acak — ${lastResultClassName} (${academicYearName})`,
      `Mode: ${MODE_LABELS[lastResultMode]}`,
      '',
    ];
    for (const pair of result.pairs) {
      const theme = PAIR_THEME[pair.category];
      const tag = pair.isTrio ? theme.trioBadgeText : theme.badgeText;
      lines.push(`Pasangan ${pair.index} [${tag}]:`);
      pair.members.forEach((member, idx) => {
        const genderTag = member.gender ? ` (${member.gender})` : '';
        lines.push(`${idx + 1}. ${member.name}${genderTag}`);
      });
      lines.push('');
    }
    if (result.unpaired.length > 0) {
      lines.push(`Menunggu Pasangan (${result.unpaired.length} siswa):`);
      result.unpaired.forEach((student, idx) => {
        const genderTag = student.gender ? ` (${student.gender})` : '';
        lines.push(`${idx + 1}. ${student.name}${genderTag}`);
      });
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n').trim());
      setCopied(true);
      toast.success('Daftar pasangan disalin ke clipboard.');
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

  const malePairCount = result.pairs.filter((p) => p.category === 'L-L').length;
  const femalePairCount = result.pairs.filter((p) => p.category === 'P-P').length;
  const mixedPairCount = result.pairs.filter((p) => p.category === 'L-P').length;

  return (
    <>
      <div className="space-y-5 print:hidden">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 via-indigo-500 to-rose-500 text-white shadow-sm">
              <UsersRound className="size-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                Pilih Pasangan Random
              </h1>
              <p className="text-sm text-muted-foreground">
                Pasangkan siswa secara acak berdasarkan jenis kelamin · Tahun Ajaran{' '}
                {academicYearName}
              </p>
            </div>
          </div>

          {hasResults && (
            <div className="flex flex-wrap items-center gap-2">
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
              <Button
                type="button"
                size="sm"
                disabled={isShuffling}
                onClick={handleGenerate}
                className="gap-1.5 bg-gradient-to-r from-sky-600 to-indigo-600 text-white hover:from-sky-700 hover:to-indigo-700 disabled:opacity-70"
              >
                <RefreshCw className={cn('size-4', isShuffling && 'animate-spin')} />
                <span>{isShuffling ? 'Mengacak...' : 'Acak Ulang'}</span>
              </Button>
            </div>
          )}
        </div>

        {/* Settings Card */}
        <Card className="border-border/80 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold">Pengaturan</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_250px_210px] md:items-end">
              <div className="space-y-1.5">
                <Label htmlFor="pair-classroom-select">Pilih Kelas</Label>
                <Select
                  value={selectedClassId}
                  onValueChange={handleClassChange}
                  disabled={isShuffling}
                >
                  <SelectTrigger id="pair-classroom-select" className="w-full">
                    <SelectValue placeholder="Pilih kelas..." />
                  </SelectTrigger>
                  <SelectContent>
                    {classrooms.map((room) => (
                      <SelectItem key={room.id} value={room.id}>
                        {room.name}
                        {room.isMyClass ? ' (Kelas Saya)' : ''} —{' '}
                        {room.students.length} siswa
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pair-mode-select">Mode Pasangan</Label>
                <Select
                  value={mode}
                  onValueChange={(value) => setMode(value as PairGenderMode)}
                  disabled={isShuffling}
                >
                  <SelectTrigger id="pair-mode-select" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(MODE_LABELS) as PairGenderMode[]).map(
                      (key) => (
                        <SelectItem key={key} value={key}>
                          {MODE_LABELS[key]}
                        </SelectItem>
                      )
                    )}
                  </SelectContent>
                </Select>
              </div>

              <Button
                type="button"
                onClick={handleGenerate}
                disabled={
                  !selectedClassroom || presentStudents.length < 2 || isShuffling
                }
                className="h-9 w-full bg-gradient-to-r from-sky-500 via-indigo-500 to-rose-500 font-semibold text-white shadow-sm hover:from-sky-600 hover:via-indigo-600 hover:to-rose-600 disabled:opacity-60"
              >
                <Shuffle
                  className={cn('mr-2 size-4', isShuffling && 'animate-spin')}
                />
                {isShuffling ? 'Mengacak...' : 'Acak Pasangan'}
              </Button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/20 px-3.5 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Siswa ganjil:
                </span>
                <div
                  role="group"
                  aria-label="Penanganan siswa ganjil"
                  className="inline-flex rounded-lg border bg-background p-0.5"
                >
                  <button
                    type="button"
                    disabled={isShuffling}
                    onClick={() => setOddHandling('trio')}
                    className={cn(
                      'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                      oddHandling === 'trio'
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    Gabung Bertiga
                  </button>
                  <button
                    type="button"
                    disabled={isShuffling}
                    onClick={() => setOddHandling('solo')}
                    className={cn(
                      'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                      oddHandling === 'solo'
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    Pisahkan
                  </button>
                </div>
              </div>

              {selectedClassroom && (
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant="outline"
                    className="border-sky-300/70 bg-sky-50/70 text-xs font-medium text-sky-700 dark:border-sky-700/60 dark:bg-sky-950/30 dark:text-sky-300"
                  >
                    {totalMale} L
                  </Badge>
                  <Badge
                    variant="outline"
                    className="border-rose-300/70 bg-rose-50/70 text-xs font-medium text-rose-700 dark:border-rose-700/60 dark:bg-rose-950/30 dark:text-rose-300"
                  >
                    {totalFemale} P
                  </Badge>
                  {totalUnknown > 0 && (
                    <Badge
                      variant="outline"
                      className="border-amber-300/80 bg-amber-50/80 text-xs font-medium text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-300"
                    >
                      {totalUnknown} belum ada gender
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

        {/* Results */}
        {!hasResults ? (
          <Card className="border-border/80 shadow-sm">
            <CardContent className="flex min-h-[260px] flex-col items-center justify-center p-8 text-center">
              <div className="mb-4 flex size-16 items-center justify-center rounded-2xl bg-muted/60 text-muted-foreground/70">
                <UsersRound className="size-8" />
              </div>
              <p className="text-base font-medium text-muted-foreground">
                Pilih kelas dan klik &ldquo;Acak Pasangan&rdquo; untuk memasangkan
                siswa
              </p>
              {selectedClassroom && (
                <p className="mt-1.5 text-xs text-muted-foreground/80">
                  {selectedClassroom.name}: {presentStudents.length} siswa siap
                  dipasangkan ({totalMale} L · {totalFemale} P).
                </p>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <Users className="size-4 text-primary" />
                <span>
                  Hasil pasangan{' '}
                  <strong className="text-foreground">
                    {lastResultClassName}
                  </strong>
                  :{' '}
                  <strong className="text-foreground">
                    {result.pairs.length} pasangan
                  </strong>
                  {result.unpaired.length > 0
                    ? ` · ${result.unpaired.length} menunggu`
                    : ''}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {isShuffling ? (
                  <Badge
                    variant="secondary"
                    className="gap-1.5 bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                  >
                    <Shuffle className="size-3 animate-spin" />
                    Sedang mengacak pasangan...
                  </Badge>
                ) : (
                  <>
                    {malePairCount > 0 && (
                      <Badge
                        variant="outline"
                        className="border-sky-300/70 bg-sky-50/70 text-xs text-sky-700 dark:border-sky-700/60 dark:bg-sky-950/30 dark:text-sky-300"
                      >
                        {malePairCount} L–L
                      </Badge>
                    )}
                    {femalePairCount > 0 && (
                      <Badge
                        variant="outline"
                        className="border-rose-300/70 bg-rose-50/70 text-xs text-rose-700 dark:border-rose-700/60 dark:bg-rose-950/30 dark:text-rose-300"
                      >
                        {femalePairCount} P–P
                      </Badge>
                    )}
                    {mixedPairCount > 0 && (
                      <Badge
                        variant="outline"
                        className="border-violet-300/70 bg-violet-50/70 text-xs text-violet-700 dark:border-violet-700/60 dark:bg-violet-950/30 dark:text-violet-300"
                      >
                        {mixedPairCount} L–P
                      </Badge>
                    )}
                  </>
                )}
              </div>
            </div>

            {result.pairs.length > 0 && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {result.pairs.map((pair, idx) => {
                  const theme = PAIR_THEME[pair.category];
                  const cardDelayMs = Math.min(idx, 12) * 75;
                  return (
                    <Card
                      key={
                        isShuffling
                          ? `shuffling-pair-${pair.index}`
                          : `final-pair-${shuffleRunId}-${pair.index}`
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
                          'flex items-center justify-between bg-gradient-to-r px-4 py-3 text-white',
                          theme.header
                        )}
                      >
                        <div>
                          <h2 className="text-base font-bold tracking-tight">
                            Pasangan {pair.index}
                          </h2>
                          <p className="text-[11px] text-white/85">
                            {pair.members.length} siswa
                          </p>
                        </div>
                        <Badge className="border-white/25 bg-white/20 text-[11px] font-semibold text-white hover:bg-white/25">
                          {pair.isTrio ? theme.trioBadgeText : theme.badgeText}
                        </Badge>
                      </div>

                      <CardContent className="p-3">
                        <ul className="space-y-1.5">
                          {pair.members.map((member, memberIdx) => {
                            const memberDelayMs =
                              cardDelayMs + Math.min(memberIdx, 4) * 45 + 100;
                            return (
                              <li
                                key={member.id}
                                style={
                                  !isShuffling
                                    ? { animationDelay: `${memberDelayMs}ms` }
                                    : undefined
                                }
                                className={cn(
                                  'flex items-center gap-2.5 rounded-lg border border-border/60 bg-muted/20 px-2.5 py-2',
                                  !isShuffling && 'animate-group-member-in'
                                )}
                              >
                                <div
                                  className={cn(
                                    'flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                                    getAvatarTone(member.gender)
                                  )}
                                >
                                  {getInitials(member.name)}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm font-medium text-foreground">
                                    {member.name}
                                  </p>
                                  <p className="text-[11px] text-muted-foreground">
                                    NIS: {member.nis}
                                  </p>
                                </div>
                                {member.gender && (
                                  <Badge
                                    variant="outline"
                                    className={cn(
                                      'shrink-0 text-[10px] font-semibold',
                                      member.gender === 'L'
                                        ? 'border-sky-300/80 text-sky-700 dark:border-sky-700 dark:text-sky-300'
                                        : 'border-rose-300/80 text-rose-700 dark:border-rose-700 dark:text-rose-300'
                                    )}
                                  >
                                    {member.gender}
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
            )}

            {result.unpaired.length > 0 && (
              <Card
                className={cn(
                  'overflow-hidden border-amber-300/80 bg-amber-50/40 shadow-sm dark:border-amber-700/60 dark:bg-amber-950/20',
                  !isShuffling && 'animate-group-card-in'
                )}
              >
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-sm font-semibold text-amber-800 dark:text-amber-200">
                    <AlertCircle className="size-4 shrink-0" />
                    Menunggu Pasangan ({result.unpaired.length} siswa)
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {result.unpaired.map((student) => (
                      <li
                        key={student.id}
                        className="flex items-center gap-2.5 rounded-lg border border-amber-200/80 bg-background px-3 py-2 dark:border-amber-800/50"
                      >
                        <div
                          className={cn(
                            'flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                            getAvatarTone(student.gender)
                          )}
                        >
                          {getInitials(student.name)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-foreground">
                            {student.name}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            NIS: {student.nis}
                          </p>
                        </div>
                        {student.gender && (
                          <Badge variant="outline" className="text-[10px]">
                            {student.gender}
                          </Badge>
                        )}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* Attendance Exclusion Dialog */}
        <Dialog
          open={attendanceDialogOpen}
          onOpenChange={setAttendanceDialogOpen}
        >
          <DialogContent className="p-0 gap-0 overflow-hidden sm:max-w-lg">
            <DialogHeader className="border-b px-5 py-4">
              <DialogTitle>Atur Siswa Hadir</DialogTitle>
              <DialogDescription>
                Hilangkan centang bagi siswa yang tidak hadir agar tidak ikut
                dipasangkan.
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
                            isPresent
                              ? 'bg-background'
                              : 'bg-muted/40 opacity-75'
                          )}
                        >
                          <Checkbox
                            id={`pair-hadir-${student.id}`}
                            checked={isPresent}
                            onCheckedChange={() => togglePresent(student.id)}
                          />
                          <div
                            className={cn(
                              'flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                              getAvatarTone(student.gender)
                            )}
                          >
                            {getInitials(student.name)}
                          </div>
                          <label
                            htmlFor={`pair-hadir-${student.id}`}
                            className="min-w-0 flex-1 cursor-pointer"
                          >
                            <p
                              className={cn(
                                'truncate text-sm font-medium',
                                !isPresent &&
                                  'line-through text-muted-foreground'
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
                <strong className="text-foreground">
                  {presentStudents.length}
                </strong>{' '}
                dari {selectedClassroom?.students.length ?? 0} siswa dipilih
              </p>
              <Button
                type="button"
                onClick={() => setAttendanceDialogOpen(false)}
              >
                Selesai
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Print Report */}
      {!isShuffling && hasResults && selectedClassroom && (
        <PairPrintReport
          school={school}
          classroomName={lastResultClassName || selectedClassroom.name}
          academicYearName={academicYearName}
          mode={lastResultMode}
          pairs={result.pairs}
          unpaired={result.unpaired}
          totalPresent={presentStudents.length}
          totalStudents={selectedClassroom.students.length}
        />
      )}
    </>
  );
}
