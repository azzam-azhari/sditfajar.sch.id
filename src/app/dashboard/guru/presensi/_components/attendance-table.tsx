'use client';

import * as React from 'react';
import Link from 'next/link';
import { Camera, ChevronRight, ImageOff, MapPin } from 'lucide-react';
import { formatDistanceMeters } from '@/lib/geolocation';
import { AttendancePhotoModal, type AttendancePhotoTarget } from './attendance-photo-modal';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Button } from '@/components/ui/button';
import { StatusBadge, type StatusBadgeVariant } from '@/components/common/status-badge';
import { cn } from '@/lib/utils';
import { formatDate } from '@/lib/date';
import type { LeaveCategory, LeaveStatus } from '@/validations/leave.schema';
import type { CorrectionStatus } from '@/validations/attendance-correction.schema';
import { CorrectionDialog } from './correction-dialog';

export interface AttendanceLeaveDetail {
  id: string;
  category: LeaveCategory;
  categoryLabel: string;
  status: LeaveStatus;
  statusLabel: string;
  startDate: string;
  endDate: string;
  reason: string;
  substituteName: string;
  reviewerName: string | null;
  reviewNote: string | null;
}

export interface AttendanceCorrectionDetail {
  id: string;
  status: CorrectionStatus;
  statusLabel: string;
  originalCheckIn: string | null;
  originalCheckOut: string | null;
  requestedCheckIn: string;
  requestedCheckOut: string | null;
  reason: string;
  reviewerName: string | null;
  reviewNote: string | null;
}

export interface AttendanceProofMeta {
  id: string;
  time: string;
  distanceMeters: number | null;
  locationName: string | null;
  latitude: number | null;
  longitude: number | null;
  photoState: 'available' | 'purged' | 'none';
}

export interface AttendanceTableRow {
  date: string;
  dayLabel: string;
  compactDate: string;
  fullDate: string;
  isWeekend: boolean;
  checkInTime: string | null;
  checkOutTime: string | null;
  checkInMeta?: AttendanceProofMeta | null;
  checkOutMeta?: AttendanceProofMeta | null;
  durationDisplay: string;
  actualDuration: string;
  status: string | null;
  statusLabel: string | null;
  notes: string | null;
  leave: AttendanceLeaveDetail | null;
  correction: AttendanceCorrectionDetail | null;
}

const ATTENDANCE_STATUS_VARIANT: Record<string, StatusBadgeVariant> = {
  present: 'success',
  late: 'warning',
  excused: 'info',
  sick: 'info',
  absent: 'danger',
};

const LEAVE_STATUS_VARIANT: Record<LeaveStatus, StatusBadgeVariant> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
  cancelled: 'neutral',
};

const CORRECTION_STATUS_VARIANT: Record<CorrectionStatus, StatusBadgeVariant> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
};

export function AttendanceTable({ rows }: { rows: AttendanceTableRow[] }) {
  const [openDate, setOpenDate] = React.useState<string | null>(null);
  const [correctionTarget, setCorrectionTarget] = React.useState<AttendanceTableRow | null>(null);
  const [photoTarget, setPhotoTarget] = React.useState<AttendancePhotoTarget | null>(null);

  const openPhoto = (
    row: AttendanceTableRow,
    meta: AttendanceProofMeta,
    sessionLabel: 'Check-in' | 'Check-out'
  ) => {
    setPhotoTarget({
      attendanceId: meta.id,
      teacherName: 'Presensi Saya',
      dateLabel: row.fullDate,
      sessionLabel,
      timeLabel: meta.time,
      distanceMeters: meta.distanceMeters,
      locationName: meta.locationName,
      latitude: meta.latitude,
      longitude: meta.longitude,
      purged: meta.photoState === 'purged',
    });
  };

  const toggle = (date: string) => {
    setOpenDate((prev) => (prev === date ? null : date));
  };

  return (
    <>
      <div className="w-full overflow-hidden rounded-md border border-border bg-card">
        <Table className="w-full table-fixed border-collapse">
          <colgroup>
            <col className="w-[39%] lg:w-[32%]" />
            <col className="w-[17%] lg:w-[18%]" />
            <col className="w-[17%] lg:w-[18%]" />
            <col className="w-[18%] lg:w-[22%]" />
            <col className="w-[9%] lg:w-[10%]" />
          </colgroup>
          <TableHeader>
            <TableRow className="bg-muted/60 hover:bg-muted/60">
              <TableHead className="h-8 border-r border-border/80 px-1.5 text-[10px] font-semibold whitespace-nowrap text-muted-foreground sm:px-2.5 sm:text-xs lg:h-10 lg:px-3.5">
                Hari, Tanggal
              </TableHead>
              <TableHead className="h-8 border-r border-border/80 px-1 text-center text-[10px] font-semibold whitespace-nowrap text-muted-foreground sm:px-2 sm:text-xs lg:h-10 lg:px-3.5">
                Masuk
              </TableHead>
              <TableHead className="h-8 border-r border-border/80 px-1 text-center text-[10px] font-semibold whitespace-nowrap text-muted-foreground sm:px-2 sm:text-xs lg:h-10 lg:px-3.5">
                Pulang
              </TableHead>
              <TableHead className="h-8 border-r border-border/80 px-1 text-center text-[10px] font-semibold whitespace-nowrap text-muted-foreground sm:px-2 sm:text-xs lg:h-10 lg:px-3.5">
                Durasi
              </TableHead>
              <TableHead
                className="h-8 px-0 text-center text-[10px] font-semibold whitespace-nowrap text-muted-foreground lg:h-10"
                aria-label="Detail"
              />
            </TableRow>
          </TableHeader>

          {rows.length === 0 ? (
            <TableBody>
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-xs whitespace-normal text-muted-foreground">
                  Belum ada data presensi tersedia.
                </TableCell>
              </TableRow>
            </TableBody>
          ) : (
            rows.map((row, idx) => {
              const isOpen = openDate === row.date;
              const isLate = !row.isWeekend && row.status === 'late';
              const canRequestCorrection = !row.leave && isLate && Boolean(row.checkInTime);
              const isCorrectionPending = row.correction?.status === 'pending';

              return (
                <Collapsible key={row.date} open={isOpen} onOpenChange={() => toggle(row.date)} asChild>
                  <TableBody className="border-b border-border/80 last:border-b-0 [&_tr:last-child]:border-0">
                    <TableRow
                      onClick={() => toggle(row.date)}
                      className={cn(
                        'cursor-pointer border-b-0 transition-colors hover:bg-muted/50',
                        idx % 2 === 0 ? 'bg-background' : 'bg-muted/20',
                        isOpen && 'bg-muted/40'
                      )}
                    >
                      <TableCell className="overflow-hidden border-r border-border/80 px-1.5 py-1.5 text-[10px] font-medium text-ellipsis whitespace-nowrap text-foreground sm:px-2.5 sm:py-2 sm:text-xs lg:px-3.5 lg:py-2.5">
                        <span className="lg:hidden">{row.compactDate}</span>
                        <span className="hidden lg:inline">{row.fullDate}</span>
                      </TableCell>
                      <TableCell
                        className={cn(
                          'border-r border-border/80 px-1 py-1.5 text-center font-mono text-[10px] tabular-nums whitespace-nowrap sm:px-2 sm:py-2 sm:text-xs lg:px-3.5 lg:py-2.5',
                          isLate ? 'font-semibold text-amber-600 dark:text-amber-400' : 'text-foreground/90'
                        )}
                      >
                        {row.checkInTime ?? '-'}
                      </TableCell>
                      <TableCell className="border-r border-border/80 px-1 py-1.5 text-center font-mono text-[10px] tabular-nums whitespace-nowrap text-foreground/90 sm:px-2 sm:py-2 sm:text-xs lg:px-3.5 lg:py-2.5">
                        {row.checkOutTime ?? '-'}
                      </TableCell>
                      <TableCell
                        className={cn(
                          'border-r border-border/80 px-1 py-1.5 text-center text-[10px] whitespace-nowrap sm:px-2 sm:py-2 sm:text-xs lg:px-3.5 lg:py-2.5',
                          row.durationDisplay === 'Izin'
                            ? 'font-medium text-sky-600 dark:text-sky-400'
                            : row.durationDisplay === 'Alpa'
                              ? 'font-medium text-rose-600 dark:text-rose-400'
                              : row.durationDisplay === 'Libur'
                                ? 'text-muted-foreground'
                                : 'font-mono tabular-nums text-foreground/90'
                        )}
                      >
                        {row.durationDisplay}
                      </TableCell>
                      <TableCell className="px-0 py-1 text-center whitespace-nowrap">
                        <CollapsibleTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-6 sm:size-7"
                            aria-label={`Detail presensi ${row.fullDate}`}
                            aria-expanded={isOpen}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <ChevronRight
                              className={cn(
                                'size-3.5 text-muted-foreground transition-transform duration-200 sm:size-4',
                                isOpen && 'rotate-90 text-foreground'
                              )}
                            />
                          </Button>
                        </CollapsibleTrigger>
                      </TableCell>
                    </TableRow>

                    <CollapsibleContent asChild forceMount>
                      <TableRow className={cn('bg-muted/25 hover:bg-muted/25', !isOpen && 'border-0')}>
                        <TableCell colSpan={5} className="p-0 whitespace-normal break-words">
                          <div
                            className={cn(
                              'grid transition-[grid-template-rows,opacity] duration-200 ease-out',
                              isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                            )}
                          >
                            <div className="overflow-hidden">
                              <div className="space-y-2 border-t border-border/70 px-2.5 py-2 text-xs sm:px-3.5 sm:py-3">
                                <div className="flex flex-wrap items-center justify-between gap-1.5">
                                  <span className="font-semibold text-foreground">{row.fullDate}</span>
                                  {row.leave ? (
                                    <StatusBadge
                                      status={`${row.leave.categoryLabel} · ${row.leave.statusLabel}`}
                                      variant={LEAVE_STATUS_VARIANT[row.leave.status]}
                                      size="sm"
                                    />
                                  ) : row.status && row.statusLabel ? (
                                    <StatusBadge
                                      status={row.statusLabel}
                                      variant={ATTENDANCE_STATUS_VARIANT[row.status] ?? 'info'}
                                      size="sm"
                                    />
                                  ) : row.isWeekend ? (
                                    <StatusBadge status="Libur" variant="neutral" size="sm" />
                                  ) : row.durationDisplay === 'Alpa' ? (
                                    <StatusBadge status="Alpa" variant="danger" size="sm" />
                                  ) : (
                                    <StatusBadge status="Belum ada data" variant="neutral" size="sm" />
                                  )}
                                </div>

                                <div className="grid grid-cols-3 divide-x divide-border/80 rounded-md border border-border/80 bg-background/80">
                                  <div className="px-2 py-1.5 text-center">
                                    <div className="text-[10px] text-muted-foreground">Masuk</div>
                                    <div className="font-mono text-xs font-medium tabular-nums text-foreground">
                                      {row.checkInTime ?? '-'}
                                    </div>
                                  </div>
                                  <div className="px-2 py-1.5 text-center">
                                    <div className="text-[10px] text-muted-foreground">Pulang</div>
                                    <div className="font-mono text-xs font-medium tabular-nums text-foreground">
                                      {row.checkOutTime ?? '-'}
                                    </div>
                                  </div>
                                  <div className="px-2 py-1.5 text-center">
                                    <div className="text-[10px] text-muted-foreground">Durasi</div>
                                    <div className="font-mono text-xs font-medium tabular-nums text-foreground">
                                      {row.actualDuration}
                                    </div>
                                  </div>
                                </div>

                                {(row.checkInMeta || row.checkOutMeta) && (
                                  <div className="flex flex-wrap items-center gap-2 rounded-md border border-border/70 bg-background/70 px-2.5 py-2 text-[11px]">
                                    {row.checkInMeta && (
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="font-medium text-foreground">Masuk:</span>
                                        {row.checkInMeta.distanceMeters !== null && (
                                          <span className="inline-flex items-center gap-0.5 font-mono text-muted-foreground">
                                            <MapPin className="size-3" />
                                            {formatDistanceMeters(row.checkInMeta.distanceMeters)}
                                          </span>
                                        )}
                                        {row.checkInMeta.photoState === 'available' ? (
                                          <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            className="h-6 gap-1 px-2 text-[10px]"
                                            onClick={() => openPhoto(row, row.checkInMeta!, 'Check-in')}
                                          >
                                            <Camera className="size-3" />
                                            Foto Masuk
                                          </Button>
                                        ) : row.checkInMeta.photoState === 'purged' ? (
                                          <span className="inline-flex items-center gap-0.5 text-[10px] text-muted-foreground">
                                            <ImageOff className="size-3" />
                                            Foto dihapus &gt; 2 bln
                                          </span>
                                        ) : null}
                                      </div>
                                    )}
                                    {row.checkOutMeta && (
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="font-medium text-foreground">Pulang:</span>
                                        {row.checkOutMeta.distanceMeters !== null && (
                                          <span className="inline-flex items-center gap-0.5 font-mono text-muted-foreground">
                                            <MapPin className="size-3" />
                                            {formatDistanceMeters(row.checkOutMeta.distanceMeters)}
                                          </span>
                                        )}
                                        {row.checkOutMeta.photoState === 'available' ? (
                                          <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            className="h-6 gap-1 px-2 text-[10px]"
                                            onClick={() => openPhoto(row, row.checkOutMeta!, 'Check-out')}
                                          >
                                            <Camera className="size-3" />
                                            Foto Pulang
                                          </Button>
                                        ) : row.checkOutMeta.photoState === 'purged' ? (
                                          <span className="inline-flex items-center gap-0.5 text-[10px] text-muted-foreground">
                                            <ImageOff className="size-3" />
                                            Foto dihapus &gt; 2 bln
                                          </span>
                                        ) : null}
                                      </div>
                                    )}
                                  </div>
                                )}

                                {row.notes && (
                                  <p className="rounded-md border border-border/70 bg-background/70 px-2.5 py-1.5 text-[11px] leading-relaxed text-muted-foreground">
                                    <span className="font-medium text-foreground">Keterangan: </span>
                                    {row.notes}
                                  </p>
                                )}

                                {row.leave && (
                                  <div className="space-y-1.5 rounded-md border border-sky-200/80 bg-sky-50/50 p-2.5 dark:border-sky-900/60 dark:bg-sky-950/25">
                                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                                      <span className="text-[11px] font-semibold text-foreground">
                                        Detail Perizinan
                                      </span>
                                      <StatusBadge
                                        status={row.leave.statusLabel}
                                        variant={LEAVE_STATUS_VARIANT[row.leave.status]}
                                        size="sm"
                                      />
                                    </div>
                                    <dl className="grid grid-cols-1 gap-1 text-[11px] sm:grid-cols-2">
                                      <div>
                                        <span className="text-muted-foreground">Kategori: </span>
                                        <span className="font-medium text-foreground">{row.leave.categoryLabel}</span>
                                      </div>
                                      <div>
                                        <span className="text-muted-foreground">Tanggal: </span>
                                        <span className="font-medium text-foreground">
                                          {row.leave.startDate === row.leave.endDate
                                            ? formatDate(row.leave.startDate)
                                            : `${formatDate(row.leave.startDate)} – ${formatDate(row.leave.endDate)}`}
                                        </span>
                                      </div>
                                      <div className="sm:col-span-2">
                                        <span className="text-muted-foreground">Guru pengganti: </span>
                                        <span className="font-medium text-foreground">{row.leave.substituteName}</span>
                                      </div>
                                      <div className="sm:col-span-2">
                                        <span className="text-muted-foreground">Alasan: </span>
                                        <span className="text-foreground">{row.leave.reason}</span>
                                      </div>
                                      {row.leave.reviewNote && (
                                        <div className="sm:col-span-2">
                                          <span className="text-muted-foreground">
                                            Catatan{row.leave.reviewerName ? ` (${row.leave.reviewerName})` : ''}:{' '}
                                          </span>
                                          <span className="text-foreground">{row.leave.reviewNote}</span>
                                        </div>
                                      )}
                                    </dl>
                                    <div className="pt-1">
                                      <Button asChild variant="outline" size="sm" className="h-8 text-xs">
                                        <Link href="/dashboard/guru/perizinan">Lihat detail Perizinan</Link>
                                      </Button>
                                    </div>
                                  </div>
                                )}

                                {row.correction && (
                                  <div className="space-y-1.5 rounded-md border border-border/80 bg-background/80 p-2.5">
                                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                                      <span className="text-[11px] font-semibold text-foreground">
                                        Pengajuan Koreksi Absen
                                      </span>
                                      <StatusBadge
                                        status={row.correction.statusLabel}
                                        variant={CORRECTION_STATUS_VARIANT[row.correction.status]}
                                        size="sm"
                                      />
                                    </div>
                                    <dl className="grid grid-cols-1 gap-1 text-[11px] sm:grid-cols-2">
                                      <div>
                                        <span className="text-muted-foreground">Usulan masuk: </span>
                                        <span className="font-mono font-medium text-foreground">
                                          {row.correction.requestedCheckIn}
                                        </span>
                                      </div>
                                      <div>
                                        <span className="text-muted-foreground">Usulan pulang: </span>
                                        <span className="font-mono font-medium text-foreground">
                                          {row.correction.requestedCheckOut ?? '-'}
                                        </span>
                                      </div>
                                      <div className="sm:col-span-2">
                                        <span className="text-muted-foreground">Alasan: </span>
                                        <span className="text-foreground">{row.correction.reason}</span>
                                      </div>
                                      {row.correction.reviewNote && (
                                        <div className="sm:col-span-2">
                                          <span className="text-muted-foreground">
                                            Catatan{row.correction.reviewerName ? ` (${row.correction.reviewerName})` : ''}:{' '}
                                          </span>
                                          <span className="text-foreground">{row.correction.reviewNote}</span>
                                        </div>
                                      )}
                                    </dl>
                                  </div>
                                )}

                                {canRequestCorrection && (
                                  <div className="pt-0.5">
                                    {isCorrectionPending ? (
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled
                                        className="h-8 text-xs"
                                      >
                                        Koreksi Menunggu Persetujuan
                                      </Button>
                                    ) : (
                                      <Button
                                        type="button"
                                        size="sm"
                                        className="h-8 text-xs"
                                        onClick={() => setCorrectionTarget(row)}
                                      >
                                        Ajukan Koreksi Absen
                                      </Button>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </TableCell>
                      </TableRow>
                    </CollapsibleContent>
                  </TableBody>
                </Collapsible>
              );
            })
          )}
        </Table>
      </div>

      {correctionTarget && correctionTarget.checkInTime && (
        <CorrectionDialog
          key={`${correctionTarget.date}-${correctionTarget.checkInTime}-${correctionTarget.checkOutTime ?? ''}`}
          open={correctionTarget !== null}
          onOpenChange={(open) => {
            if (!open) setCorrectionTarget(null);
          }}
          date={correctionTarget.date}
          displayDate={correctionTarget.fullDate}
          defaultCheckIn={correctionTarget.checkInTime}
          defaultCheckOut={correctionTarget.checkOutTime}
        />
      )}

      <AttendancePhotoModal target={photoTarget} onClose={() => setPhotoTarget(null)} />
    </>
  );
}
