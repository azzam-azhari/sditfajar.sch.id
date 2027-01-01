'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Camera,
  CheckCircle2,
  Clock3,
  ExternalLink,
  HardDrive,
  ImageOff,
  Loader2,
  LocateFixed,
  MapPin,
  Save,
  Trash2,
  Users,
} from 'lucide-react';
import {
  purgeExpiredTeacherAttendancePhotosAction,
  updateAttendanceLocationSettingsAction,
} from '@/actions/teacher-attendance.actions';
import { SearchInput } from '@/components/common/search-input';
import { StatCard } from '@/components/common/stat-card';
import { StatusBadge } from '@/components/common/status-badge';
import { ZebraDataTable, type ZebraColumn } from '@/components/common/zebra-data-table';
import { SectionCard } from '@/components/lms/section-card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatDistanceMeters, googleMapsLink, parseCoordinatePair } from '@/lib/geolocation';
import type { PhotoRetentionStats } from '@/lib/storage/teacher-attendance-cleanup';
import { AttendancePhotoModal, type AttendancePhotoTarget } from './attendance-photo-modal';
import { CorrectionApprovals, type HeadmasterCorrectionItem } from './correction-approvals';

export interface TodayTeacherAttendanceEntry {
  id: string;
  time: string;
  status: string;
  distanceMeters: number | null;
  locationName: string | null;
  latitude: number | null;
  longitude: number | null;
  photoState: 'available' | 'purged' | 'none';
}

export interface TodayTeacherMonitorRow {
  teacherId: string;
  teacherName: string;
  checkIn: TodayTeacherAttendanceEntry | null;
  checkOut: TodayTeacherAttendanceEntry | null;
}

const RADIUS_PRESETS = [50, 100, 150, 200] as const;

export function AdminAttendancePanel({
  initialLocation,
  schoolName,
  todayRows,
  todayLabel,
  corrections,
  correctionMigrationMissing,
  initialRetention,
}: {
  initialLocation: {
    name: string;
    latitude: number | null;
    longitude: number | null;
    radiusMeters: number;
    retentionDays: number;
  };
  schoolName: string;
  todayRows: TodayTeacherMonitorRow[];
  todayLabel: string;
  corrections: HeadmasterCorrectionItem[];
  correctionMigrationMissing: boolean;
  initialRetention: PhotoRetentionStats;
}) {
  const router = useRouter();
  const [isSaving, startSave] = React.useTransition();
  const [isPurging, startPurge] = React.useTransition();

  // State 1 lokasi sekolah
  const [locName, setLocName] = React.useState(initialLocation.name || schoolName || 'SDIT Fajar');
  const [latStr, setLatStr] = React.useState(
    initialLocation.latitude !== null ? String(initialLocation.latitude) : ''
  );
  const [lngStr, setLngStr] = React.useState(
    initialLocation.longitude !== null ? String(initialLocation.longitude) : ''
  );
  const [pasteInput, setPasteInput] = React.useState('');
  const [radiusStr, setRadiusStr] = React.useState(String(initialLocation.radiusMeters || 100));
  const [retentionStr, setRetentionStr] = React.useState(
    String(initialLocation.retentionDays || 60)
  );
  const [isLocating, setIsLocating] = React.useState(false);

  // Monitoring & retensi
  const [search, setSearch] = React.useState('');
  const [retention, setRetention] = React.useState<PhotoRetentionStats>(initialRetention);
  const [photoTarget, setPhotoTarget] = React.useState<AttendancePhotoTarget | null>(null);

  const parsedLat = latStr.trim() === '' ? null : Number(latStr);
  const parsedLng = lngStr.trim() === '' ? null : Number(lngStr);
  const hasValidPreviewCoords =
    parsedLat !== null &&
    parsedLng !== null &&
    Number.isFinite(parsedLat) &&
    Number.isFinite(parsedLng) &&
    parsedLat >= -90 &&
    parsedLat <= 90 &&
    parsedLng >= -180 &&
    parsedLng <= 180;

  const stats = React.useMemo(() => {
    const total = todayRows.length;
    const onTime = todayRows.filter((r) => r.checkIn?.status === 'present').length;
    const late = todayRows.filter((r) => r.checkIn?.status === 'late').length;
    const checkedOut = todayRows.filter((r) => Boolean(r.checkOut)).length;
    const notYet = total - onTime - late;
    return { total, onTime, late, checkedOut, notYet };
  }, [todayRows]);

  const filteredRows = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return todayRows;
    return todayRows.filter((r) => r.teacherName.toLowerCase().includes(q));
  }, [todayRows, search]);

  const handleUseCurrentLocation = () => {
    if (!('geolocation' in navigator)) {
      toast.error('Browser Anda tidak mendukung fitur lokasi GPS.');
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        setLatStr(pos.coords.latitude.toFixed(7));
        setLngStr(pos.coords.longitude.toFixed(7));
        toast.success(`Koordinat GPS terambil (±${Math.round(pos.coords.accuracy)} m).`);
      },
      (err) => {
        setIsLocating(false);
        toast.error(
          err.code === err.PERMISSION_DENIED
            ? 'Izin lokasi ditolak di browser. Aktifkan izin lokasi lalu coba lagi.'
            : 'Gagal mendapatkan lokasi GPS. Pastikan GPS perangkat aktif.'
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  const handleApplyPaste = () => {
    const parsed = parseCoordinatePair(pasteInput);
    if (!parsed) {
      toast.error('Format koordinat atau tautan Google Maps tidak dikenali.');
      return;
    }
    setLatStr(String(parsed.latitude));
    setLngStr(String(parsed.longitude));
    setPasteInput('');
    toast.success('Koordinat berhasil diekstrak.');
  };

  const handleSaveLocation = (e: React.FormEvent) => {
    e.preventDefault();
    startSave(async () => {
      const res = await updateAttendanceLocationSettingsAction({
        attendance_location_name: locName,
        attendance_latitude: Number(latStr),
        attendance_longitude: Number(lngStr),
        attendance_radius_meters: Number(radiusStr),
        attendance_photo_retention_days: Number(retentionStr),
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message ?? 'Lokasi absensi sekolah disimpan.');
      setRetention((prev) => ({ ...prev, retentionDays: res.data.retentionDays }));
      router.refresh();
    });
  };

  const handleManualPurge = () => {
    startPurge(async () => {
      const res = await purgeExpiredTeacherAttendancePhotosAction();
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      setRetention((prev) => ({
        ...prev,
        activePhotoCount: Math.max(0, prev.activePhotoCount - res.data.deletedCount),
        expiredPhotoCount: Math.max(0, prev.expiredPhotoCount - res.data.deletedCount),
        purgedPhotoCount: prev.purgedPhotoCount + res.data.deletedCount,
      }));
      router.refresh();
    });
  };

  const openPhoto = (
    row: TodayTeacherMonitorRow,
    entry: TodayTeacherAttendanceEntry,
    sessionLabel: 'Check-in' | 'Check-out'
  ) => {
    setPhotoTarget({
      attendanceId: entry.id,
      teacherName: row.teacherName,
      dateLabel: todayLabel,
      sessionLabel,
      timeLabel: entry.time,
      distanceMeters: entry.distanceMeters,
      locationName: entry.locationName,
      latitude: entry.latitude,
      longitude: entry.longitude,
      purged: entry.photoState === 'purged',
    });
  };

  const renderSessionCell = (
    row: TodayTeacherMonitorRow,
    entry: TodayTeacherAttendanceEntry | null,
    sessionLabel: 'Check-in' | 'Check-out'
  ) => {
    if (!entry) return <span className="text-xs text-muted-foreground">-</span>;
    return (
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-xs font-medium tabular-nums">{entry.time}</span>
          {sessionLabel === 'Check-in' && (
            <StatusBadge
              status={entry.status === 'late' ? 'Terlambat' : 'Tepat waktu'}
              variant={entry.status === 'late' ? 'warning' : 'success'}
              size="sm"
            />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
          {entry.distanceMeters !== null && (
            <span className="inline-flex items-center gap-0.5 font-mono">
              <MapPin className="size-3" />
              {formatDistanceMeters(entry.distanceMeters)}
            </span>
          )}
          {entry.photoState === 'available' ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 gap-1 px-1.5 text-[11px] text-primary"
              onClick={() => openPhoto(row, entry, sessionLabel)}
            >
              <Camera className="size-3" />
              Foto
            </Button>
          ) : entry.photoState === 'purged' ? (
            <span className="inline-flex items-center gap-0.5 text-[10px] text-muted-foreground">
              <ImageOff className="size-3" />
              Dihapus &gt; 2 bln
            </span>
          ) : null}
        </div>
      </div>
    );
  };

  const columns: ZebraColumn<TodayTeacherMonitorRow>[] = [
    {
      header: 'Guru',
      cardSlot: 'title',
      cell: (row) => <span className="font-medium text-foreground">{row.teacherName}</span>,
    },
    {
      header: 'Check-in',
      cell: (row) => renderSessionCell(row, row.checkIn, 'Check-in'),
    },
    {
      header: 'Check-out',
      cell: (row) => renderSessionCell(row, row.checkOut, 'Check-out'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Pengaturan 1 Lokasi Absensi Guru */}
      <SectionCard
        title="Pengaturan Lokasi Absensi Guru (1 Titik Sekolah)"
        description="Hanya berlaku 1 lokasi sekolah. Guru wajib berada dalam radius ini dan mengambil foto selfie langsung untuk Check-in / Check-out."
      >
        <form onSubmit={handleSaveLocation} className="space-y-4">
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="loc-name" className="text-xs">
                Nama Lokasi Sekolah <span className="text-destructive">*</span>
              </Label>
              <Input
                id="loc-name"
                value={locName}
                onChange={(e) => setLocName(e.target.value)}
                placeholder="Contoh: SDIT Fajar Depok"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="loc-paste" className="text-xs">
                Tempel Koordinat / Link Google Maps (Opsional)
              </Label>
              <div className="flex gap-2">
                <Input
                  id="loc-paste"
                  value={pasteInput}
                  onChange={(e) => setPasteInput(e.target.value)}
                  placeholder="Contoh: -6.41234, 106.87654 atau URL Maps"
                />
                <Button type="button" variant="outline" size="sm" className="h-9 shrink-0" onClick={handleApplyPaste}>
                  Terapkan
                </Button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="loc-lat" className="text-xs">
                Latitude <span className="text-destructive">*</span>
              </Label>
              <Input
                id="loc-lat"
                value={latStr}
                onChange={(e) => setLatStr(e.target.value)}
                placeholder="-6.4123456"
                required
                className="font-mono text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="loc-lng" className="text-xs">
                Longitude <span className="text-destructive">*</span>
              </Label>
              <Input
                id="loc-lng"
                value={lngStr}
                onChange={(e) => setLngStr(e.target.value)}
                placeholder="106.8765432"
                required
                className="font-mono text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="loc-radius" className="text-xs">
                Radius Maksimal (meter) <span className="text-destructive">*</span>
              </Label>
              <Input
                id="loc-radius"
                type="number"
                min={15}
                max={2000}
                value={radiusStr}
                onChange={(e) => setRadiusStr(e.target.value)}
                required
                className="font-mono text-xs"
              />
              <div className="flex flex-wrap gap-1">
                {RADIUS_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRadiusStr(String(preset))}
                    className="rounded border border-border px-1.5 py-0.5 text-[10px] text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    {preset}m
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="loc-retention" className="text-xs">
                Retensi Foto (hari)
              </Label>
              <Input
                id="loc-retention"
                type="number"
                min={30}
                max={365}
                value={retentionStr}
                onChange={(e) => setRetentionStr(e.target.value)}
                required
                className="font-mono text-xs"
              />
              <p className="text-[10px] text-muted-foreground">
                Default <strong>60 hari</strong> (2 bulan)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 gap-1.5 text-xs"
                onClick={handleUseCurrentLocation}
                disabled={isLocating}
              >
                {isLocating ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <LocateFixed className="size-3.5" />
                )}
                Ambil Lokasi Saya Saat Ini
              </Button>
              {hasValidPreviewCoords && (
                <Button asChild type="button" variant="ghost" size="sm" className="h-9 gap-1.5 text-xs">
                  <a
                    href={googleMapsLink(parsedLat!, parsedLng!)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ExternalLink className="size-3.5" />
                    Cek di Google Maps
                  </a>
                </Button>
              )}
            </div>
            <Button type="submit" size="sm" className="h-9 gap-1.5 text-xs" disabled={isSaving}>
              <Save className="size-3.5" />
              {isSaving ? 'Menyimpan...' : 'Simpan Lokasi Sekolah'}
            </Button>
          </div>
        </form>
      </SectionCard>

      {/* 2. Monitoring Presensi Guru Hari Ini */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard title="Guru Aktif" value={stats.total} icon={<Users className="size-4" />} />
        <StatCard
          title="Tepat Waktu"
          value={stats.onTime}
          icon={<CheckCircle2 className="size-4 text-emerald-600" />}
        />
        <StatCard
          title="Terlambat"
          value={stats.late}
          icon={<Clock3 className="size-4 text-amber-600" />}
        />
        <StatCard title="Belum Check-in" value={stats.notYet} icon={<Clock3 className="size-4" />} />
        <StatCard
          title="Sudah Pulang"
          value={stats.checkedOut}
          icon={<CheckCircle2 className="size-4 text-sky-600" />}
        />
      </div>

      <SectionCard
        title={`Monitoring Presensi Guru · ${todayLabel}`}
        description="Klik tombol Foto untuk melihat bukti selfie dan jarak GPS guru saat absen."
      >
        <div className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <SearchInput
              value={search}
              onValueChange={setSearch}
              placeholder="Cari nama guru..."
              className="w-full sm:max-w-xs"
            />
            <Button asChild variant="outline" size="sm" className="h-9 text-xs">
              <Link href="/dashboard/guru/rekap-presensi">Buka Rekap Bulanan &amp; Export Excel</Link>
            </Button>
          </div>
          <ZebraDataTable<TodayTeacherMonitorRow>
            data={filteredRows}
            columns={columns}
            keyExtractor={(row) => row.teacherId}
            emptyText="Belum ada data guru aktif."
            mobileCards
          />
        </div>
      </SectionCard>

      {/* 3. Persetujuan Koreksi Absen Guru */}
      <SectionCard
        title="Pengajuan Koreksi Absen Guru"
        description="Tinjau pengajuan koreksi jam masuk/pulang guru lalu terima atau tolak."
      >
        <CorrectionApprovals items={corrections} migrationMissing={correctionMigrationMissing} />
      </SectionCard>

      {/* 4. Otomatisasi Retensi Storage Foto */}
      <SectionCard
        title="Retensi Otomatis Storage Foto (2 Bulan)"
        description={`File foto selfie yang berusia lebih dari ${retention.retentionDays} hari akan dihapus otomatis dari storage setiap pukul 02.00 WIB untuk menghemat biaya. Data jam, status, dan lokasi tetap tersimpan permanen.`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
            <div className="rounded-lg border border-border/80 px-3 py-2 text-center">
              <div className="font-mono text-base font-semibold">{retention.activePhotoCount}</div>
              <div className="text-[10px] text-muted-foreground">Foto Aktif</div>
            </div>
            <div className="rounded-lg border border-border/80 px-3 py-2 text-center">
              <div className="font-mono text-base font-semibold text-amber-600 dark:text-amber-400">
                {retention.expiredPhotoCount}
              </div>
              <div className="text-[10px] text-muted-foreground">Siap Dihapus</div>
            </div>
            <div className="rounded-lg border border-border/80 px-3 py-2 text-center">
              <div className="font-mono text-base font-semibold text-muted-foreground">
                {retention.purgedPhotoCount}
              </div>
              <div className="text-[10px] text-muted-foreground">Sudah Dibersihkan</div>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 gap-1.5 text-xs"
            disabled={isPurging}
            onClick={handleManualPurge}
          >
            {isPurging ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Trash2 className="size-3.5" />
            )}
            <HardDrive className="size-3.5 hidden sm:inline" />
            Bersihkan Foto &gt; {retention.retentionDays} Hari
          </Button>
        </div>
      </SectionCard>

      <AttendancePhotoModal target={photoTarget} onClose={() => setPhotoTarget(null)} />
    </div>
  );
}
