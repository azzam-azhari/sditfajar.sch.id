'use client';

import * as React from 'react';
import { Award, Briefcase, MapPin, Pencil, ShieldCheck, UserRound, ZoomIn } from 'lucide-react';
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
  MARITAL_STATUS_OPTIONS,
  TEACHER_EMPLOYMENT_OPTIONS,
  TEACHER_STATUS_META,
  calculateAge,
  calculateTenure,
  parseStrictYMD,
  resolveTeacherStatus,
  splitFullName,
} from '@/constants/teacher';
import { cn } from '@/lib/utils';
import {
  getPersonalData,
  initials,
  positionAccessLabels,
  type TeacherItem,
} from './guru-client';

interface Props {
  teacher: TeacherItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canManageAccounts: boolean;
  onEdit?: (teacher: TeacherItem) => void;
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

function SectionHeading({ icon: Icon, title }: { icon: React.ComponentType<{ className?: string }>; title: string }) {
  return (
    <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
      <Icon className="size-3.5 text-primary shrink-0" />
      <span>{title}</span>
    </div>
  );
}

export function TeacherDetailDialog({
  teacher,
  open,
  onOpenChange,
  canManageAccounts,
  onEdit,
}: Props) {
  const [previewOpen, setPreviewOpen] = React.useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) setPreviewOpen(false);
    onOpenChange(nextOpen);
  };

  if (!teacher) return null;

  const fullName = teacher.profiles?.name || 'Tanpa Nama';
  const avatarUrl = teacher.profiles?.avatar_url ?? null;
  const loginId = teacher.profiles?.login_identifier ?? '';
  const hasUsername = Boolean(loginId && !loginId.includes('@'));
  const status = resolveTeacherStatus(teacher.status, teacher.is_active);
  const statusMeta = TEACHER_STATUS_META[status];
  const employmentLabel = optionLabel(TEACHER_EMPLOYMENT_OPTIONS, teacher.employment_type);
  const personal = getPersonalData(teacher);
  const showPersonal = canManageAccounts || Boolean(personal);

  const fallbackNames = splitFullName(fullName);
  const firstName = teacher.first_name?.trim() || fallbackNames.firstName;
  const lastName =
    teacher.last_name !== null && teacher.last_name !== undefined
      ? teacher.last_name
      : fallbackNames.lastName;

  const age = personal?.birth_date ? calculateAge(personal.birth_date) : null;
  const formattedBirthDate = formatIndonesianDate(personal?.birth_date);
  const birthInfo = [personal?.birth_place, formattedBirthDate].filter(Boolean).join(', ');

  const tenure = teacher.join_date ? calculateTenure(teacher.join_date) : null;
  const formattedJoinDate = formatIndonesianDate(teacher.join_date);

  const sameAsKtp =
    Boolean(personal?.ktp_address) && personal?.ktp_address === personal?.domicile_address;

  const activeAssignments = (teacher.teacher_positions ?? []).filter(
    (tp) => tp.is_active && tp.positions?.is_active
  );

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col gap-0 p-0 overflow-hidden">
          <DialogHeader className="border-b border-border px-4 sm:px-5 py-3.5 sm:py-4">
            <DialogTitle className="sr-only">Detail Data Guru {fullName}</DialogTitle>
            <DialogDescription className="sr-only">
              Informasi lengkap biodata pribadi, kontak, alamat, kepegawaian, dan jabatan guru.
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
                    <AvatarFallback className="text-lg sm:text-xl">{initials(fullName)}</AvatarFallback>
                  </Avatar>
                  <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                    <ZoomIn className="size-5 text-white" />
                  </span>
                </button>
              ) : (
                <Avatar className="size-16 sm:size-20 shrink-0 border border-border/80">
                  <AvatarFallback className="text-lg sm:text-xl">{initials(fullName)}</AvatarFallback>
                </Avatar>
              )}

              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-sm sm:text-base font-bold text-foreground leading-snug break-words">
                  {fullName}
                </p>
                <p className="text-[11px] sm:text-xs text-muted-foreground font-mono truncate">
                  {hasUsername ? `@${loginId} · ` : ''}
                  {teacher.profiles?.email || '-'}
                </p>
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <Badge variant="outline" className={cn('text-[10px] font-medium gap-1.5', statusMeta.badgeClass)}>
                    <span className={cn('size-1.5 rounded-full', statusMeta.dotClass)} />
                    {statusMeta.label}
                  </Badge>
                  {employmentLabel && (
                    <Badge variant="outline" className="border-primary/40 text-primary text-[10px] font-normal">
                      {employmentLabel}
                    </Badge>
                  )}
                  {age && (
                    <Badge variant="secondary" className="text-[10px] font-normal">
                      {age.label}
                    </Badge>
                  )}
                  {teacher.is_certified && (
                    <Badge
                      variant="outline"
                      className="text-[10px] gap-1 border-primary/40 text-primary bg-primary/5"
                    >
                      <Award className="size-3" />
                      Tersertifikasi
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
                <DetailField label="Nama Depan" value={firstName} />
                <DetailField label="Nama Belakang" value={lastName} />
                <DetailField label="Jenis Kelamin" value={optionLabel(GENDER_OPTIONS, teacher.gender)} />
                <DetailField label="Gelar / Sapaan Depan" value={teacher.title_prefix} />
                <DetailField label="Gelar Belakang" value={teacher.title_suffix} />
                {showPersonal && (
                  <>
                    <DetailField label="NIK / No. KTP" value={personal?.nik} mono />
                    <DetailField
                      label="Tempat & Tanggal Lahir"
                      value={birthInfo || null}
                      className="sm:col-span-2"
                    />
                    <DetailField label="Umur (Otomatis)" value={age?.label ?? null} />
                    <DetailField label="Agama" value={personal?.religion} />
                    <DetailField
                      label="Status Pernikahan"
                      value={optionLabel(MARITAL_STATUS_OPTIONS, personal?.marital_status)}
                    />
                    <DetailField
                      label="Golongan Darah"
                      value={optionLabel(BLOOD_TYPE_OPTIONS, personal?.blood_type)}
                    />
                  </>
                )}
              </div>
            </section>

            {/* Seksi 2: Kontak & Alamat */}
            <section className="space-y-3">
              <SectionHeading icon={MapPin} title="Kontak & Alamat" />
              <div className="space-y-3 rounded-lg border border-border/80 bg-muted/15 p-3.5">
                <div className="grid gap-3 sm:grid-cols-3">
                  <DetailField label="Username" value={hasUsername ? `@${loginId}` : loginId || null} mono />
                  <DetailField label="Email" value={teacher.profiles?.email} mono />
                  <DetailField label="No. WhatsApp / HP" value={teacher.profiles?.phone} mono />
                </div>

                {showPersonal && (
                  <>
                    <Separator />
                    <div className="grid gap-3 sm:grid-cols-2">
                      <DetailField
                        label="Alamat Sesuai KTP"
                        value={
                          personal?.ktp_address ? (
                            <span className="whitespace-pre-line">{personal.ktp_address}</span>
                          ) : null
                        }
                      />
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-[11px] text-muted-foreground">Alamat Domisili</p>
                          {sameAsKtp && (
                            <Badge variant="secondary" className="text-[9px] px-1.5 py-0 font-normal">
                              Sama dengan KTP
                            </Badge>
                          )}
                        </div>
                        <div
                          className={cn(
                            'text-xs text-foreground break-words',
                            !personal?.domicile_address && 'text-muted-foreground italic'
                          )}
                        >
                          {personal?.domicile_address ? (
                            <span className="whitespace-pre-line">{personal.domicile_address}</span>
                          ) : (
                            '-'
                          )}
                        </div>
                      </div>
                    </div>

                    <Separator />
                    <div className="space-y-2">
                      <p className="text-[11px] font-medium text-foreground">Kontak Darurat</p>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <DetailField label="Nama Kontak" value={personal?.emergency_contact_name} />
                        <DetailField label="Hubungan" value={personal?.emergency_contact_relation} />
                        <DetailField label="No. HP Darurat" value={personal?.emergency_contact_phone} mono />
                      </div>
                    </div>
                  </>
                )}
              </div>
            </section>

            {/* Seksi 3: Kepegawaian & Pendidikan */}
            <section className="space-y-3">
              <SectionHeading icon={Briefcase} title="Kepegawaian & Pendidikan" />
              <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 rounded-lg border border-border/80 bg-muted/15 p-3.5">
                <DetailField label="Status Guru" value={statusMeta.label} />
                <DetailField label="Status Kepegawaian" value={employmentLabel} />
                <DetailField label="NUPTK" value={teacher.nuptk} mono />
                <DetailField label="NIY / NIGY" value={teacher.niy} mono />
                <DetailField label="Tanggal Mulai Tugas (TMT)" value={formattedJoinDate} />
                <DetailField label="Masa Kerja (Otomatis)" value={tenure?.label ?? null} />
                <DetailField label="Pendidikan Terakhir" value={teacher.last_education} />
                <DetailField label="Jurusan / Prodi" value={teacher.education_major} />
                <DetailField label="Perguruan Tinggi" value={teacher.university} />
                <DetailField
                  label="Bidang Keahlian / Mapel"
                  value={teacher.specialization}
                  className="sm:col-span-2"
                />
                <DetailField
                  label="Sertifikasi Pendidik"
                  value={
                    teacher.is_certified
                      ? teacher.nrg
                        ? `Sudah (${teacher.nrg})`
                        : 'Sudah Tersertifikasi'
                      : 'Belum'
                  }
                />
              </div>
            </section>

            {/* Seksi 4: Jabatan Aktif & Bio */}
            <section className="space-y-3">
              <SectionHeading icon={ShieldCheck} title="Jabatan Aktif & Keterangan" />
              <div className="space-y-3 rounded-lg border border-border/80 bg-muted/15 p-3.5">
                {activeAssignments.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic">
                    Guru Pengampu (belum memegang jabatan struktural aktif).
                  </p>
                ) : (
                  <div className="space-y-2">
                    {activeAssignments.map((tp) => {
                      const accessLabels = positionAccessLabels(tp.positions);
                      return (
                        <div
                          key={tp.id}
                          className="rounded-md border border-border bg-background p-2.5 space-y-1"
                        >
                          <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-foreground">
                            <span>{tp.positions?.name}</span>
                            {tp.classrooms?.name && (
                              <Badge variant="secondary" className="text-[10px]">
                                Rombel {tp.classrooms.name}
                              </Badge>
                            )}
                            <span className="text-[11px] font-normal text-muted-foreground">
                              · {tp.academic_years?.name ? `TA ${tp.academic_years.name}` : 'Tanpa tahun ajaran'}
                            </span>
                          </div>
                          {accessLabels.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              {accessLabels.map((lbl) => (
                                <Badge key={lbl} variant="outline" className="text-[10px] font-normal">
                                  {lbl}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <Separator />
                <DetailField
                  label="Bio / Keterangan"
                  value={
                    teacher.bio ? (
                      <span className="whitespace-pre-line">{teacher.bio}</span>
                    ) : null
                  }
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
            {canManageAccounts && onEdit && (
              <Button
                type="button"
                size="sm"
                className="text-xs"
                onClick={() => {
                  handleOpenChange(false);
                  onEdit(teacher);
                }}
              >
                <Pencil className="size-3.5 mr-1.5" />
                Edit Data
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Pratinjau foto profil ukuran penuh */}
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
