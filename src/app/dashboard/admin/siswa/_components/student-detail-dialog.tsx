'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  GraduationCap,
  HeartPulse,
  MapPin,
  Pencil,
  Star,
  UserRound,
  ZoomIn,
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import {
  BLOOD_TYPE_OPTIONS,
  GENDER_OPTIONS,
  LIVING_WITH_OPTIONS,
  STUDENT_STATUS_META,
  TRANSPORTATION_OPTIONS,
  calculateAge,
  parseStrictYMD,
  resolveStudentStatus,
} from '@/constants/student';
import { cn } from '@/lib/utils';
import {
  getStudentPersonalData,
  studentInitials,
  type StudentItem,
} from './siswa-client';

interface Props {
  student: StudentItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit?: (student: StudentItem) => void;
}

function formatIndonesianDate(dateStr: string | null | undefined): string | null {
  const parsed = parseStrictYMD(dateStr);
  if (!parsed) return null;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(parsed.year, parsed.month - 1, parsed.day));
}

function optionLabel(
  options: readonly { value: string; label: string }[],
  value: string | null | undefined
): string | null {
  if (!value) return null;
  return options.find((opt) => opt.value === value)?.label ?? value;
}

function DetailField({
  label,
  value,
  mono,
  className,
}: {
  label: string;
  value?: React.ReactNode;
  mono?: boolean;
  className?: string;
}) {
  const hasValue = value !== null && value !== undefined && value !== '';
  return (
    <div className={cn('space-y-0.5 min-w-0', className)}>
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <div
        className={cn(
          'text-xs text-foreground break-words',
          mono && 'font-mono',
          !hasValue && 'text-muted-foreground italic'
        )}
      >
        {hasValue ? value : '-'}
      </div>
    </div>
  );
}

function SectionHeading({
  icon: Icon,
  title,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
}) {
  return (
    <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
      <Icon className="size-3.5 text-primary shrink-0" />
      <span>{title}</span>
    </div>
  );
}

export function StudentDetailDialog({ student, open, onOpenChange, onEdit }: Props) {
  const [previewOpen, setPreviewOpen] = React.useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) setPreviewOpen(false);
    onOpenChange(nextOpen);
  };

  if (!student) return null;

  const fullName = student.profiles?.name || 'Tanpa Nama';
  const avatarUrl = student.profiles?.avatar_url ?? null;
  const loginId = student.profiles?.login_identifier ?? student.nis;
  const hasCustomUsername = Boolean(loginId && loginId !== student.nis && !loginId.includes('@'));
  const status = resolveStudentStatus(student.status, student.is_active);
  const statusMeta = STUDENT_STATUS_META[status];
  const activeRoom = student.class_students?.[0]?.classrooms?.name ?? null;
  const personal = getStudentPersonalData(student);

  const age = student.birth_date ? calculateAge(student.birth_date) : null;
  const formattedBirthDate = formatIndonesianDate(student.birth_date);
  const birthInfo = [student.birth_place, formattedBirthDate].filter(Boolean).join(', ');
  const formattedEnrollmentDate = formatIndonesianDate(student.enrollment_date);

  const domicileAddress = personal?.domicile_address || student.address || null;
  const sameAsKk = Boolean(personal?.kk_address) && personal?.kk_address === domicileAddress;

  const parents = (student.parent_students ?? []).filter((ps) => ps.parents?.profiles?.name);

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col gap-0 p-0 overflow-hidden">
          <DialogHeader className="border-b border-border px-4 sm:px-5 py-3.5 sm:py-4">
            <DialogTitle className="sr-only">Detail Data Murid {fullName}</DialogTitle>
            <DialogDescription className="sr-only">
              Informasi lengkap biodata pribadi, alamat, wali murid, akademik, dan kesehatan murid.
            </DialogDescription>

            <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 pr-7 text-left">
              {avatarUrl ? (
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className="group relative shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label="Perbesar foto profil"
                >
                  <Avatar className="size-16 sm:size-20 border border-border/80">
                    <AvatarImage src={avatarUrl} alt={`Foto ${fullName}`} className="object-cover" />
                    <AvatarFallback className="text-lg sm:text-xl">{studentInitials(fullName)}</AvatarFallback>
                  </Avatar>
                  <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                    <ZoomIn className="size-5 text-white" />
                  </span>
                </button>
              ) : (
                <Avatar className="size-16 sm:size-20 shrink-0 border border-border/80">
                  <AvatarFallback className="text-lg sm:text-xl">{studentInitials(fullName)}</AvatarFallback>
                </Avatar>
              )}

              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-sm sm:text-base font-bold text-foreground leading-snug break-words">
                  {fullName}
                  {student.nickname ? (
                    <span className="text-xs font-normal text-muted-foreground ml-1.5">
                      ({student.nickname})
                    </span>
                  ) : null}
                </p>
                <p className="text-[11px] sm:text-xs text-muted-foreground font-mono truncate">
                  {hasCustomUsername ? `@${loginId} · ` : ''}NIS {student.nis}
                  {student.nisn ? ` · NISN ${student.nisn}` : ''}
                </p>
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <Badge variant="outline" className={cn('text-[10px] font-medium gap-1.5', statusMeta.badgeClass)}>
                    <span className={cn('size-1.5 rounded-full', statusMeta.dotClass)} />
                    {statusMeta.label}
                  </Badge>
                  {activeRoom && (
                    <Badge variant="outline" className="border-primary/40 text-primary font-mono text-[10px]">
                      {activeRoom}
                    </Badge>
                  )}
                  {age && (
                    <Badge variant="secondary" className="text-[10px] font-normal">
                      {age.label}
                    </Badge>
                  )}
                  {student.has_kip && (
                    <Badge variant="outline" className="text-[10px] border-sky-500/40 text-sky-700 dark:text-sky-400">
                      Penerima KIP/PIP
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          </DialogHeader>

          <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-5">
            {/* Seksi 1: Identitas & Data Pribadi */}
            <section className="space-y-3">
              <SectionHeading icon={UserRound} title="Identitas & Data Pribadi" />
              <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 rounded-lg border border-border/80 bg-muted/15 p-3.5">
                <DetailField label="Nama Lengkap" value={fullName} className="sm:col-span-2" />
                <DetailField label="Nama Panggilan" value={student.nickname} />
                <DetailField label="Jenis Kelamin" value={optionLabel(GENDER_OPTIONS, student.gender)} />
                <DetailField label="NIK Anak" value={personal?.nik} mono />
                <DetailField label="No. Kartu Keluarga (KK)" value={personal?.kk_number} mono />
                <DetailField label="No. Registrasi Akta Lahir" value={personal?.birth_certificate_number} mono />
                <DetailField
                  label="Tempat & Tanggal Lahir"
                  value={birthInfo || null}
                  className="sm:col-span-2"
                />
                <DetailField label="Umur (Otomatis)" value={age?.label ?? null} />
                <DetailField label="Agama" value={personal?.religion} />
                <DetailField label="Kewarganegaraan" value={personal?.citizenship} />
                <DetailField
                  label="Urutan Anak"
                  value={
                    personal?.child_number
                      ? `Anak ke-${personal.child_number}${
                          personal.total_siblings !== null && personal.total_siblings !== undefined
                            ? ` (${personal.total_siblings} saudara)`
                            : ''
                        }`
                      : null
                  }
                />
                <DetailField label="Jenis Tinggal" value={optionLabel(LIVING_WITH_OPTIONS, personal?.living_with)} />
                <DetailField
                  label="Moda Transportasi"
                  value={optionLabel(TRANSPORTATION_OPTIONS, personal?.transportation)}
                />
              </div>
            </section>

            {/* Seksi 2: Alamat & Wali Murid */}
            <section className="space-y-3">
              <SectionHeading icon={MapPin} title="Alamat & Wali Murid" />
              <div className="space-y-3 rounded-lg border border-border/80 bg-muted/15 p-3.5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <DetailField
                    label="Alamat Sesuai KK"
                    value={
                      personal?.kk_address ? (
                        <span className="whitespace-pre-line">{personal.kk_address}</span>
                      ) : null
                    }
                  />
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-[11px] text-muted-foreground">Alamat Domisili</p>
                      {sameAsKk && (
                        <Badge variant="secondary" className="text-[9px] px-1.5 py-0 font-normal">
                          Sama dengan KK
                        </Badge>
                      )}
                    </div>
                    <div
                      className={cn(
                        'text-xs text-foreground break-words',
                        !domicileAddress && 'text-muted-foreground italic'
                      )}
                    >
                      {domicileAddress ? (
                        <span className="whitespace-pre-line">{domicileAddress}</span>
                      ) : (
                        '-'
                      )}
                    </div>
                  </div>
                </div>

                <Separator />
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-medium text-foreground">Wali Murid Tertaut</p>
                    <Link
                      href="/dashboard/admin/wali-murid"
                      className="text-[11px] font-medium text-primary hover:underline"
                    >
                      Kelola di Wali Murid →
                    </Link>
                  </div>
                  {parents.length === 0 ? (
                    <p className="text-xs text-muted-foreground italic">Belum ada wali murid yang ditautkan.</p>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {parents.map((ps, idx) => (
                        <div
                          key={ps.parents?.id ?? idx}
                          className="rounded-md border border-border bg-background px-3 py-2 text-xs"
                        >
                          <div className="flex flex-wrap items-center gap-1.5 font-medium text-foreground">
                            <span>{ps.parents?.profiles?.name}</span>
                            <Badge variant="outline" className="text-[10px] capitalize font-normal">
                              {ps.relationship}
                            </Badge>
                            {ps.is_primary && (
                              <Badge variant="secondary" className="text-[10px] gap-1 font-normal">
                                <Star className="size-2.5 fill-amber-500 text-amber-500" />
                                Utama
                              </Badge>
                            )}
                          </div>
                          <p className="text-[11px] text-muted-foreground font-mono mt-0.5">
                            {ps.parents?.profiles?.phone || '-'}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Seksi 3: Akademik & Akun */}
            <section className="space-y-3">
              <SectionHeading icon={GraduationCap} title="Akademik, Kesiswaan & Akun" />
              <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 rounded-lg border border-border/80 bg-muted/15 p-3.5">
                <DetailField label="Status Murid" value={statusMeta.label} />
                <DetailField label="Rombongan Belajar" value={activeRoom || 'Belum Ada Rombel'} />
                <DetailField label="Username Login" value={hasCustomUsername ? `@${loginId}` : loginId} mono />
                <DetailField label="NIS" value={student.nis} mono />
                <DetailField label="NISN" value={student.nisn} mono />
                <DetailField label="Tanggal Masuk" value={formattedEnrollmentDate} />
                <DetailField label="Asal Sekolah (TK/RA/SD)" value={student.previous_school} className="sm:col-span-2" />
                <DetailField
                  label="Program KIP / PIP"
                  value={
                    student.has_kip
                      ? student.kip_number
                        ? `Ya (${student.kip_number})`
                        : 'Ya (Penerima KIP/PIP)'
                      : 'Tidak'
                  }
                />
              </div>
            </section>

            {/* Seksi 4: Kesehatan & Minat */}
            <section className="space-y-3">
              <SectionHeading icon={HeartPulse} title="Kesehatan, Bakat & Minat" />
              <div className="grid gap-3 sm:grid-cols-3 rounded-lg border border-border/80 bg-muted/15 p-3.5">
                <DetailField
                  label="Golongan Darah"
                  value={optionLabel(BLOOD_TYPE_OPTIONS, personal?.blood_type)}
                />
                <DetailField
                  label="Tinggi Badan"
                  value={personal?.height_cm ? `${personal.height_cm} cm` : null}
                />
                <DetailField
                  label="Berat Badan"
                  value={personal?.weight_kg ? `${personal.weight_kg} kg` : null}
                />
                <DetailField
                  label="Riwayat Kesehatan / Alergi"
                  value={
                    personal?.medical_history ? (
                      <span className="whitespace-pre-line">{personal.medical_history}</span>
                    ) : null
                  }
                  className="sm:col-span-3"
                />
                <DetailField label="Kebutuhan Khusus" value={personal?.special_needs} className="sm:col-span-3" />
                <DetailField label="Hobi / Minat" value={student.hobby} className="sm:col-span-3" />
                <DetailField
                  label="Catatan Khusus / Bakat"
                  value={
                    student.special_notes ? (
                      <span className="whitespace-pre-line">{student.special_notes}</span>
                    ) : null
                  }
                  className="sm:col-span-3"
                />
              </div>
            </section>
          </div>

          <DialogFooter className="border-t border-border px-5 py-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-xs"
              onClick={() => handleOpenChange(false)}
            >
              Tutup
            </Button>
            {onEdit && (
              <Button
                type="button"
                size="sm"
                className="text-xs"
                onClick={() => {
                  handleOpenChange(false);
                  onEdit(student);
                }}
              >
                <Pencil className="size-3.5 mr-1.5" />
                Edit Murid
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {avatarUrl && (
        <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
          <DialogContent className="sm:max-w-md p-3">
            <DialogTitle className="sr-only">Foto Profil {fullName}</DialogTitle>
            <DialogDescription className="sr-only">
              Pratinjau foto profil berukuran besar milik {fullName}.
            </DialogDescription>
            <div className="flex flex-col items-center gap-2 pt-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={avatarUrl}
                alt={`Foto ${fullName}`}
                className="max-h-[70vh] w-full rounded-lg object-contain bg-muted/30"
              />
              <p className="text-xs font-medium text-foreground">{fullName}</p>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
