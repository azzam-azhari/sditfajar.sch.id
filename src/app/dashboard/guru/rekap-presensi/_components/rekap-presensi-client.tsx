'use client';

import * as React from 'react';
import Link from 'next/link';
import { parseAsString, useQueryStates } from 'nuqs';
import {
  Camera,
  CheckCircle2,
  Clock3,
  Download,
  ExternalLink,
  ImageOff,
  MapPin,
  Percent,
  Printer,
  Settings2,
  UserX,
  Users,
} from 'lucide-react';
import { SearchInput } from '@/components/common/search-input';
import { StatCard } from '@/components/common/stat-card';
import { StatusBadge } from '@/components/common/status-badge';
import { ZebraDataTable, type ZebraColumn } from '@/components/common/zebra-data-table';
import { SectionCard } from '@/components/lms/section-card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  type DailyRow,
  type PhotoProofState,
  type TeacherAttendanceRecap,
  type TeacherRecapRow,
} from '@/lib/data/teacher-attendance-recap';
import { formatDate, formatMonth } from '@/lib/date';
import { formatDistanceMeters, googleMapsLink } from '@/lib/geolocation';
import {
  AttendancePhotoModal,
  type AttendancePhotoTarget,
} from '@/app/dashboard/guru/presensi/_components/attendance-photo-modal';
import { RekapPresensiPrint, type RecapSchoolIdentity } from './rekap-presensi-print';

export function RekapPresensiClient({
  recap,
  initialTeacherId,
  school,
  todayIso,
  isAdminOrSuper,
  locationSummary,
}: {
  recap: TeacherAttendanceRecap;
  initialTeacherId: string | null;
  school: RecapSchoolIdentity | null;
  todayIso: string;
  isAdminOrSuper: boolean;
  locationSummary: string | null;
}) {
  const [, setParams] = useQueryStates(
    { bulan: parseAsString, guru: parseAsString },
    { shallow: false }
  );

  const [search, setSearch] = React.useState('');
  const [selectedTeacherId, setSelectedTeacherId] = React.useState<string | null>(
    initialTeacherId
  );
  const [photoTarget, setPhotoTarget] = React.useState<AttendancePhotoTarget | null>(null);

  const filteredTeachers = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return recap.teachers;
    return recap.teachers.filter((t) => t.name.toLowerCase().includes(q));
  }, [recap.teachers, search]);

  const selectedTeacher = selectedTeacherId
    ? recap.teachers.find((t) => t.id === selectedTeacherId) ?? null
    : null;

  const selectedDays = React.useMemo(
    () => (selectedTeacher ? recap.days.filter((d) => d.teacherId === selectedTeacher.id) : []),
    [recap.days, selectedTeacher]
  );

  const totals = React.useMemo(() => {
    const present = recap.teachers.reduce((sum, t) => sum + t.daysPresent, 0);
    const onTime = recap.teachers.reduce((sum, t) => sum + t.onTime, 0);
    const late = recap.teachers.reduce((sum, t) => sum + t.late, 0);
    const missingOut = recap.teachers.reduce((sum, t) => sum + t.missingCheckOut, 0);
    const leaveDays = recap.teachers.reduce((sum, t) => sum + t.leaveDays, 0);
    const absent = recap.teachers.reduce((sum, t) => sum + t.absent, 0);
    const denominator = present + absent;
    const rate = denominator > 0 ? Math.round((present / denominator) * 100) : 0;
    return { present, onTime, late, missingOut, leaveDays, absent, rate };
  }, [recap.teachers]);

  const openPhoto = (
    day: DailyRow,
    sessionLabel: 'Check-in' | 'Check-out',
    id: string,
    time: string,
    distance: number | null,
    lat: number | null,
    lng: number | null,
    locationName: string | null,
    state: PhotoProofState
  ) => {
    setPhotoTarget({
      attendanceId: id,
      teacherName: day.teacherName,
      dateLabel: formatDate(day.date),
      sessionLabel,
      timeLabel: time,
      distanceMeters: distance,
      locationName,
      latitude: lat,
      longitude: lng,
      purged: state === 'purged',
    });
  };

  const teacherColumns: ZebraColumn<TeacherRecapRow>[] = [
    {
      header: 'Guru',
      cardSlot: 'title',
      cell: (row) => (
        <button
          type="button"
          onClick={() => setSelectedTeacherId(row.id)}
          className="text-left font-medium text-primary hover:underline"
        >
          {row.name}
        </button>
      ),
    },
    { header: 'Hadir', accessorKey: 'daysPresent', isMono: true, align: 'right' },
    { header: 'Tepat Waktu', accessorKey: 'onTime', isMono: true, align: 'right' },
    { header: 'Terlambat', accessorKey: 'late', isMono: true, align: 'right' },
    { header: 'Tanpa Out', accessorKey: 'missingCheckOut', isMono: true, align: 'right' },
    { header: 'Izin/Sakit/Cuti', accessorKey: 'leaveDays', isMono: true, align: 'right' },
    { header: 'Alpa', accessorKey: 'absent', isMono: true, align: 'right' },
    {
      header: 'Rata-rata In',
      isMono: true,
      align: 'right',
      cell: (row) => row.averageCheckIn ?? '-',
    },
  ];

  const dayColumns: ZebraColumn<DailyRow>[] = [
    {
      header: 'Tanggal',
      cardSlot: 'title',
      isMono: true,
      cell: (d) => formatDate(d.date),
    },
    {
      header: 'Check-in',
      cell: (d) =>
        d.checkIn ? (
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-xs font-medium">{d.checkIn}</span>
              <StatusBadge
                status={d.statusLabel}
                variant={d.status === 'late' ? 'warning' : 'success'}
                size="sm"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
              {d.checkInDistance !== null && (
                <span className="inline-flex items-center gap-0.5 font-mono">
                  <MapPin className="size-3" />
                  {formatDistanceMeters(d.checkInDistance)}
                </span>
              )}
              {d.checkInPhoto === 'available' && d.checkInId ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 gap-1 px-1.5 text-[11px] text-primary"
                  onClick={() =>
                    openPhoto(
                      d,
                      'Check-in',
                      d.checkInId!,
                      d.checkIn!,
                      d.checkInDistance,
                      d.checkInLat,
                      d.checkInLng,
                      d.checkInLocationName,
                      d.checkInPhoto
                    )
                  }
                >
                  <Camera className="size-3" />
                  Foto
                </Button>
              ) : d.checkInPhoto === 'purged' ? (
                <span className="inline-flex items-center gap-0.5 text-[10px] text-muted-foreground">
                  <ImageOff className="size-3" />
                  Dihapus &gt; 2 bln
                </span>
              ) : null}
            </div>
          </div>
        ) : (
          '-'
        ),
    },
    {
      header: 'Check-out',
      cell: (d) =>
        d.checkOut ? (
          <div className="space-y-1">
            <span className="font-mono text-xs font-medium">{d.checkOut}</span>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
              {d.checkOutDistance !== null && (
                <span className="inline-flex items-center gap-0.5 font-mono">
                  <MapPin className="size-3" />
                  {formatDistanceMeters(d.checkOutDistance)}
                </span>
              )}
              {d.checkOutPhoto === 'available' && d.checkOutId ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 gap-1 px-1.5 text-[11px] text-primary"
                  onClick={() =>
                    openPhoto(
                      d,
                      'Check-out',
                      d.checkOutId!,
                      d.checkOut!,
                      d.checkOutDistance,
                      d.checkOutLat,
                      d.checkOutLng,
                      d.checkOutLocationName,
                      d.checkOutPhoto
                    )
                  }
                >
                  <Camera className="size-3" />
                  Foto
                </Button>
              ) : d.checkOutPhoto === 'purged' ? (
                <span className="inline-flex items-center gap-0.5 text-[10px] text-muted-foreground">
                  <ImageOff className="size-3" />
                  Dihapus &gt; 2 bln
                </span>
              ) : null}
            </div>
          </div>
        ) : (
          '-'
        ),
    },
    {
      header: 'Lokasi',
      cell: (d) => {
        const lat = d.checkInLat ?? d.checkOutLat;
        const lng = d.checkInLng ?? d.checkOutLng;
        const name = d.checkInLocationName ?? d.checkOutLocationName;
        if (lat === null || lng === null) return <span className="text-xs text-muted-foreground">-</span>;
        return (
          <a
            href={googleMapsLink(lat, lng)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
          >
            <ExternalLink className="size-3 shrink-0" />
            <span>{name || 'Lihat Peta'}</span>
          </a>
        );
      },
    },
    {
      header: 'Keterangan',
      cardSlot: 'full',
      cell: (d) => d.note ?? '-',
    },
  ];

  return (
    <>
      <div className="space-y-6 print:hidden">
        {/* Toolbar Bulan, Pencarian & Aksi */}
        <div className="flex flex-col gap-3 rounded-xl border border-border/80 bg-card p-3.5 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="space-y-1.5">
              <Label htmlFor="recap-month" className="text-xs">
                Bulan
              </Label>
              <Input
                id="recap-month"
                type="month"
                className="h-9 w-full text-xs sm:w-44"
                value={recap.month}
                onChange={(e) => {
                  if (e.target.value) {
                    setSelectedTeacherId(null);
                    setParams({ bulan: e.target.value, guru: null });
                  }
                }}
              />
            </div>
            <div className="space-y-1.5 sm:w-64">
              <Label htmlFor="recap-search" className="text-xs">
                Cari Guru
              </Label>
              <SearchInput
                value={search}
                onValueChange={setSearch}
                placeholder="Nama guru..."
                className="w-full"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdminOrSuper && (
              <Button asChild variant="outline" size="sm" className="h-9 gap-1.5 text-xs">
                <Link href="/dashboard/guru/presensi">
                  <Settings2 className="size-3.5" />
                  Atur Lokasi &amp; Hari Ini
                </Link>
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 gap-1.5 text-xs"
              onClick={() => window.print()}
            >
              <Printer className="size-3.5" />
              Cetak PDF
            </Button>
            <Button asChild size="sm" className="h-9 gap-1.5 text-xs">
              <a href={`/api/rekap-presensi-guru?bulan=${recap.month}`} download>
                <Download className="size-3.5" />
                Export Excel
              </a>
            </Button>
          </div>
        </div>

        {locationSummary && (
          <div className="flex items-center gap-2 rounded-lg border border-border/80 bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
            <MapPin className="size-3.5 shrink-0 text-primary" />
            <span>
              Lokasi absensi aktif: <strong className="text-foreground">{locationSummary}</strong> ·
              Foto selfie tersimpan privat dan otomatis dihapus setelah 2 bulan.
            </span>
          </div>
        )}

        {/* Kartu Ringkasan */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard
            title="Guru Aktif"
            value={recap.teachers.length}
            icon={<Users className="size-4" />}
          />
          <StatCard
            title="Total Hari Hadir"
            value={totals.present}
            icon={<CheckCircle2 className="size-4 text-emerald-600" />}
          />
          <StatCard
            title="Total Terlambat"
            value={totals.late}
            icon={<Clock3 className="size-4 text-amber-600" />}
          />
          <StatCard
            title="Tingkat Kehadiran"
            value={`${totals.rate}%`}
            icon={<Percent className="size-4 text-primary" />}
          />
          <StatCard
            title="Tepat Waktu"
            value={totals.onTime}
            icon={<CheckCircle2 className="size-4" />}
          />
          <StatCard
            title="Tanpa Check-out"
            value={totals.missingOut}
            icon={<Clock3 className="size-4" />}
          />
          <StatCard
            title="Izin / Sakit / Cuti"
            value={totals.leaveDays}
            icon={<Users className="size-4 text-sky-600" />}
          />
          <StatCard
            title="Total Alpa"
            value={totals.absent}
            icon={<UserX className="size-4 text-rose-600" />}
          />
        </div>

        {/* Ringkasan per Guru */}
        <SectionCard
          title={`Ringkasan per Guru · ${formatMonth(recap.month)}`}
          description="Klik nama guru untuk melihat detail harian lengkap dengan foto selfie dan koordinat lokasi."
        >
          <ZebraDataTable<TeacherRecapRow>
            data={filteredTeachers}
            keyExtractor={(row) => row.id}
            emptyText="Tidak ada guru yang cocok dengan pencarian."
            columns={teacherColumns}
            mobileCards
          />
        </SectionCard>

        {/* Detail Harian Guru Terpilih */}
        {selectedTeacher && (
          <SectionCard
            title={`Detail Harian · ${selectedTeacher.name}`}
            description={`${selectedTeacher.daysPresent} hari hadir · ${selectedTeacher.late} terlambat · ${selectedTeacher.absent} alpa · bulan ${formatMonth(recap.month)}`}
          >
            <div className="space-y-3">
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => setSelectedTeacherId(null)}
                >
                  Tutup Detail
                </Button>
              </div>
              <ZebraDataTable<DailyRow>
                data={selectedDays}
                keyExtractor={(d) => d.date}
                emptyText="Belum ada presensi pada bulan ini."
                columns={dayColumns}
                mobileCards
              />
            </div>
          </SectionCard>
        )}
      </div>

      <RekapPresensiPrint
        recap={recap}
        school={school}
        todayIso={todayIso}
        locationSummary={locationSummary}
      />

      <AttendancePhotoModal target={photoTarget} onClose={() => setPhotoTarget(null)} />
    </>
  );
}
