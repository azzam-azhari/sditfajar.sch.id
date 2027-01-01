'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Clock,
  ClockAlert,
  Info,
  QrCode,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DatePicker } from '@/components/common/date-picker';

export interface ReadonlyQrRow {
  id: string;
  studentId: string;
  studentName: string;
  nis: string;
  avatarUrl: string | null;
  classroomId: string | null;
  classroomName: string | null;
  checkInTime: string | null;
  checkInStatus: 'on_time' | 'late' | null;
  checkOutTime: string | null;
  notes: string | null;
}

interface ReadonlyQrAttendanceViewProps {
  selectedDate: string;
  todayDate: string;
  deadline: string;
  classrooms: Array<{ id: string; name: string }>;
  rows: ReadonlyQrRow[];
}

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || 'S'
  );
}

export function ReadonlyQrAttendanceView({
  selectedDate,
  todayDate,
  deadline,
  classrooms,
  rows,
}: ReadonlyQrAttendanceViewProps) {
  const router = useRouter();
  const [search, setSearch] = React.useState('');
  const [classroomFilter, setClassroomFilter] = React.useState('all');
  const [statusFilter, setStatusFilter] = React.useState('all');

  const stats = React.useMemo(() => {
    const total = rows.length;
    const onTime = rows.filter((r) => r.checkInStatus === 'on_time').length;
    const late = rows.filter((r) => r.checkInStatus === 'late').length;
    const checkedOut = rows.filter((r) => Boolean(r.checkOutTime)).length;
    return { total, onTime, late, checkedOut };
  }, [rows]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (classroomFilter !== 'all' && r.classroomId !== classroomFilter) return false;
      if (statusFilter === 'on_time' && r.checkInStatus !== 'on_time') return false;
      if (statusFilter === 'late' && r.checkInStatus !== 'late') return false;
      if (statusFilter === 'checked_out' && !r.checkOutTime) return false;
      if (statusFilter === 'not_checked_out' && !(r.checkInTime && !r.checkOutTime)) return false;
      if (!q) return true;
      return (
        r.studentName.toLowerCase().includes(q) ||
        r.nis.toLowerCase().includes(q) ||
        (r.classroomName ?? '').toLowerCase().includes(q)
      );
    });
  }, [rows, search, classroomFilter, statusFilter]);

  const handleDateChange = (newDate: string) => {
    if (!newDate) return;
    router.push(`/dashboard/guru/presensi-siswa?tanggal=${encodeURIComponent(newDate)}`);
  };

  return (
    <div className="space-y-6">
      {/* Info pemusatan absensi (read-only) */}
      <div className="flex flex-col gap-3 rounded-xl border border-primary/20 bg-primary/[0.04] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5 text-xs">
          <Info className="mt-0.5 size-4 shrink-0 text-primary" />
          <div className="space-y-0.5">
            <p className="font-semibold text-foreground">
              Tampilan Hanya-Baca (Terpusat di Absensi QR)
            </p>
            <p className="text-muted-foreground">
              Halaman ini hanya menampilkan rekap kehadiran QR murid (batas masuk {deadline} WIB). Untuk melakukan scan atau mengubah jam datang/pulang, gunakan halaman Absensi QR Murid.
            </p>
          </div>
        </div>
        <Button asChild size="sm" className="h-9 text-xs shrink-0">
          <Link href="/dashboard/absensi-qr">
            <QrCode className="mr-1.5 size-3.5" />
            Buka Absensi QR
          </Link>
        </Button>
      </div>

      {/* Ringkasan Statistik */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] text-muted-foreground">Total Hadir</p>
              <p className="text-2xl font-bold">{stats.total}</p>
            </div>
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Users className="size-4" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-emerald-500/20">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] text-muted-foreground">Tepat Waktu</p>
              <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{stats.onTime}</p>
            </div>
            <div className="flex size-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="size-4" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-amber-500/20">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] text-muted-foreground">Terlambat</p>
              <p className="text-2xl font-bold text-amber-600 dark:text-amber-400">{stats.late}</p>
            </div>
            <div className="flex size-9 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <ClockAlert className="size-4" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-blue-500/20">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] text-muted-foreground">Sudah Pulang</p>
              <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">{stats.checkedOut}</p>
            </div>
            <div className="flex size-9 items-center justify-center rounded-lg bg-blue-500/15 text-blue-600 dark:text-blue-400">
              <UserCheck className="size-4" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabel Rekap Read-Only */}
      <Card>
        <CardHeader className="pb-3 space-y-3">
          <div>
            <CardTitle className="text-base">Daftar Kehadiran Murid (Kelas Anda)</CardTitle>
            <CardDescription className="text-xs flex items-center gap-1.5">
              <Clock className="size-3.5" />
              Tanggal: <span className="font-mono font-medium text-foreground">{selectedDate}</span>
              {selectedDate === todayDate && ' (Hari Ini)'}
            </CardDescription>
          </div>

          <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama siswa, NIS, atau kelas…"
                className="h-9 pl-8 text-xs"
              />
            </div>
            <DatePicker
              value={selectedDate}
              onChange={handleDateChange}
              clearable={false}
              placeholder="Pilih tanggal"
              className="w-full lg:w-52 [&_button]:h-9 [&_button]:text-xs"
            />
            <div className="grid grid-cols-2 gap-2 lg:contents">
              <Select value={classroomFilter} onValueChange={setClassroomFilter}>
                <SelectTrigger className="h-9 w-full text-xs lg:w-44">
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
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-9 w-full text-xs lg:w-44">
                  <SelectValue placeholder="Semua Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Status</SelectItem>
                  <SelectItem value="on_time">Tepat Waktu</SelectItem>
                  <SelectItem value="late">Terlambat</SelectItem>
                  <SelectItem value="checked_out">Sudah Pulang</SelectItem>
                  <SelectItem value="not_checked_out">Belum Pulang</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">No</TableHead>
                  <TableHead>Siswa</TableHead>
                  <TableHead>Kelas</TableHead>
                  <TableHead>Jam Datang</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Jam Pulang</TableHead>
                  <TableHead>Catatan</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-10 text-center text-xs text-muted-foreground">
                      Belum ada catatan kehadiran QR pada tanggal ini untuk kelas Anda.
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((row, index) => (
                    <TableRow key={row.id}>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {index + 1}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <Avatar className="size-8">
                            <AvatarImage src={row.avatarUrl ?? undefined} alt={row.studentName} />
                            <AvatarFallback className="text-[11px] font-semibold">
                              {getInitials(row.studentName)}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="text-xs font-semibold">{row.studentName}</p>
                            <p className="font-mono text-[10px] text-muted-foreground">{row.nis}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-[11px]">
                          {row.classroomName || '-'}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs font-semibold">
                        {row.checkInTime ? `${row.checkInTime} WIB` : '-'}
                      </TableCell>
                      <TableCell>
                        {row.checkInStatus === 'on_time' ? (
                          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-[10px]">
                            Tepat Waktu
                          </Badge>
                        ) : row.checkInStatus === 'late' ? (
                          <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 text-[10px]">
                            Terlambat
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[10px]">
                            Hanya Pulang
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-semibold">
                        {row.checkOutTime ? `${row.checkOutTime} WIB` : '-'}
                      </TableCell>
                      <TableCell className="max-w-[200px] truncate text-xs text-muted-foreground">
                        {row.notes || '-'}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
