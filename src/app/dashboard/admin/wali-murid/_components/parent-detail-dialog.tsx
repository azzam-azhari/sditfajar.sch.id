'use client';

import * as React from 'react';
import { Briefcase, MapPin, Pencil, Star, UserRound, Users, ZoomIn } from 'lucide-react';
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
  GENDER_OPTIONS,
  MONTHLY_INCOME_OPTIONS,
  calculateAge,
  parseStrictYMD,
} from '@/constants/parent';
import { cn } from '@/lib/utils';
import {
  getActiveChildClassroom,
  getParentPersonalData,
  parentInitials,
  type ParentItem,
} from './wali-murid-client';

interface Props {
  parent: ParentItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit?: (parent: ParentItem) => void;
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

export function ParentDetailDialog({ parent, open, onOpenChange, onEdit }: Props) {
  const [previewOpen, setPreviewOpen] = React.useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) setPreviewOpen(false);
    onOpenChange(nextOpen);
  };

  if (!parent) return null;

  const fullName = parent.profiles?.name || 'Tanpa Nama';
  const avatarUrl = parent.profiles?.avatar_url ?? null;
  const phone = parent.profiles?.phone || parent.profiles?.login_identifier || '-';
  const loginId = parent.profiles?.login_identifier ?? '';
  const hasCustomUsername = Boolean(loginId && loginId !== phone && !loginId.includes('@'));
  const rawEmail = parent.profiles?.email ?? '';
  const displayEmail = rawEmail && !rawEmail.endsWith('@wali.sdit-fajar.sch.id') ? rawEmail : null;
  const isActive = parent.profiles?.is_active ?? true;
  const personal = getParentPersonalData(parent);
  const relations = parent.parent_students ?? [];

  const age = personal?.birth_date ? calculateAge(personal.birth_date) : null;
  const formattedBirthDate = formatIndonesianDate(personal?.birth_date);
  const birthInfo = [personal?.birth_place, formattedBirthDate].filter(Boolean).join(', ');
  const domicileAddress = personal?.domicile_address || parent.address || null;
  const sameAsKtp = Boolean(personal?.ktp_address) && personal?.ktp_address === domicileAddress;

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col gap-0 p-0 overflow-hidden">
          <DialogHeader className="border-b border-border px-4 sm:px-5 py-3.5 sm:py-4">
            <DialogTitle className="sr-only">Detail Data Wali Murid {fullName}</DialogTitle>
            <DialogDescription className="sr-only">
              Informasi lengkap biodata pribadi, kontak, alamat, pekerjaan, dan relasi anak wali murid.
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
                    <AvatarFallback className="text-lg sm:text-xl">{parentInitials(fullName)}</AvatarFallback>
                  </Avatar>
                  <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                    <ZoomIn className="size-5 text-white" />
                  </span>
                </button>
              ) : (
                <Avatar className="size-16 sm:size-20 shrink-0 border border-border/80">
                  <AvatarFallback className="text-lg sm:text-xl">{parentInitials(fullName)}</AvatarFallback>
                </Avatar>
              )}

              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-sm sm:text-base font-bold text-foreground leading-snug break-words">{fullName}</p>
                <p className="text-[11px] sm:text-xs text-muted-foreground font-mono truncate">
                  {hasCustomUsername ? `@${loginId} · ` : ''}
                  {phone}
                  {displayEmail ? ` · ${displayEmail}` : ''}
                </p>
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <Badge
                    variant="outline"
                    className={cn(
                      'text-[10px] font-medium gap-1.5',
                      isActive
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                        : 'border-border bg-muted/40 text-muted-foreground'
                    )}
                  >
                    <span className={cn('size-1.5 rounded-full', isActive ? 'bg-emerald-500' : 'bg-muted-foreground')} />
                    {isActive ? 'Aktif' : 'Nonaktif'}
                  </Badge>
                  <Badge variant="outline" className="border-primary/40 text-primary text-[10px] font-normal">
                    {relations.length} Anak Terhubung
                  </Badge>
                  {age && (
                    <Badge variant="secondary" className="text-[10px] font-normal">
                      {age.label}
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
                <DetailField label="Jenis Kelamin" value={optionLabel(GENDER_OPTIONS, parent.gender)} />
                <DetailField label="NIK / No. KTP" value={personal?.nik} mono />
                <DetailField label="Tempat & Tanggal Lahir" value={birthInfo || null} className="sm:col-span-2" />
                <DetailField label="Umur (Otomatis)" value={age?.label ?? null} />
                <DetailField label="Agama" value={personal?.religion} />
                <DetailField label="Pendidikan Terakhir" value={personal?.last_education} />
              </div>
            </section>

            {/* Seksi 2: Kontak & Alamat */}
            <section className="space-y-3">
              <SectionHeading icon={MapPin} title="Kontak & Alamat" />
              <div className="space-y-3 rounded-lg border border-border/80 bg-muted/15 p-3.5">
                <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
                  <DetailField label="Username" value={hasCustomUsername ? `@${loginId}` : loginId || null} mono />
                  <DetailField label="No. WhatsApp / HP" value={phone} mono />
                  <DetailField label="No. HP Alternatif" value={personal?.alternate_phone} mono />
                  <DetailField label="Email" value={displayEmail || 'Email internal otomatis'} mono={Boolean(displayEmail)} />
                </div>
                <Separator />
                <div className="grid gap-3 sm:grid-cols-2">
                  <DetailField
                    label="Alamat Sesuai KTP"
                    value={personal?.ktp_address ? <span className="whitespace-pre-line">{personal.ktp_address}</span> : null}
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
                    <div className={cn('text-xs text-foreground break-words', !domicileAddress && 'text-muted-foreground italic')}>
                      {domicileAddress ? <span className="whitespace-pre-line">{domicileAddress}</span> : '-'}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Seksi 3: Pekerjaan & Ekonomi */}
            <section className="space-y-3">
              <SectionHeading icon={Briefcase} title="Pekerjaan & Ekonomi" />
              <div className="grid gap-3 sm:grid-cols-3 rounded-lg border border-border/80 bg-muted/15 p-3.5">
                <DetailField label="Pekerjaan" value={parent.occupation} />
                <DetailField label="Instansi / Tempat Kerja" value={parent.workplace} />
                <DetailField
                  label="Penghasilan Bulanan"
                  value={optionLabel(MONTHLY_INCOME_OPTIONS, personal?.monthly_income)}
                />
                <DetailField
                  label="Catatan Admin"
                  value={parent.notes ? <span className="whitespace-pre-line">{parent.notes}</span> : null}
                  className="sm:col-span-3"
                />
              </div>
            </section>

            {/* Seksi 4: Anak / Murid Terhubung */}
            <section className="space-y-3">
              <SectionHeading icon={Users} title="Anak / Murid Terhubung" />
              <div className="rounded-lg border border-border/80 bg-muted/15 p-3.5">
                {relations.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic">
                    Belum ada anak/murid yang terhubung dengan akun wali ini.
                  </p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {relations.map((rel) => {
                      const studentName = rel.students?.profiles?.name || 'Tanpa Nama';
                      const classroomName = getActiveChildClassroom(rel);
                      return (
                        <div key={rel.id} className="rounded-md border border-border bg-background px-3 py-2 text-xs space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-foreground">{studentName}</span>
                            <Badge variant="outline" className="border-primary/40 text-primary text-[10px] font-normal">
                              {rel.relationship}
                            </Badge>
                            {rel.is_primary && (
                              <Badge variant="secondary" className="text-[10px] gap-1 font-normal">
                                <Star className="size-2.5 fill-amber-500 text-amber-500" />
                                Wali Utama
                              </Badge>
                            )}
                          </div>
                          <p className="text-[11px] font-mono text-muted-foreground">
                            NIS {rel.students?.nis || '-'}
                            {classroomName ? ` · ${classroomName}` : ' · Belum Ada Rombel'}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          </div>

          <DialogFooter className="border-t border-border px-5 py-3">
            <Button type="button" variant="outline" size="sm" className="text-xs" onClick={() => handleOpenChange(false)}>
              Tutup
            </Button>
            {onEdit && (
              <Button
                type="button"
                size="sm"
                className="text-xs"
                onClick={() => {
                  handleOpenChange(false);
                  onEdit(parent);
                }}
              >
                <Pencil className="size-3.5 mr-1.5" />
                Edit Wali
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
