'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  GraduationCap,
  HeartPulse,
  Info,
  KeyRound,
  Lock,
  MapPin,
  Star,
  UserRound,
  Users,
} from 'lucide-react';
import { updateStudentProfileAction } from '@/actions/profile.actions';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  BLOOD_TYPE_OPTIONS,
  GENDER_OPTIONS,
  LIVING_WITH_OPTIONS,
  STUDENT_STATUS_META,
  TRANSPORTATION_OPTIONS,
  calculateAge,
  resolveStudentStatus,
} from '@/constants/student';
import type { StudentProfileBundle } from '@/lib/data/profile';
import { formatDateTime } from '@/lib/date';
import { cn } from '@/lib/utils';
import {
  DetailField,
  EditableHint,
  EMPTY_SELECT,
  EditModeBar,
  FieldError,
  LockedFieldsGroup,
  PROFILE_TABS_LIST_CLASS,
  PROFILE_TABS_WRAPPER_CLASS,
  ProfileSectionCard,
  ReadOnlyHint,
  formatIndonesianDate,
  getInitials,
  optionLabel,
} from './profile-shared';

interface Props {
  bundle: StudentProfileBundle;
  editMode: boolean;
  editSession: number;
  onExitEdit: () => void;
  onOpenPassword: () => void;
}

type StudentTab = 'biodata' | 'akademik' | 'wali' | 'akun';

type StudentFormState = {
  nickname: string;
  hobby: string;
  transportation: string;
  height_cm: string;
  weight_kg: string;
};

function buildInitialForm(bundle: StudentProfileBundle): StudentFormState {
  const { student, personal } = bundle;
  return {
    nickname: student?.nickname ?? '',
    hobby: student?.hobby ?? '',
    transportation: personal?.transportation ?? '',
    height_cm:
      personal?.height_cm !== null && personal?.height_cm !== undefined
        ? String(personal.height_cm)
        : '',
    weight_kg:
      personal?.weight_kg !== null && personal?.weight_kg !== undefined
        ? String(personal.weight_kg)
        : '',
  };
}

export function ProfileStudentView({
  bundle,
  editMode,
  editSession,
  onExitEdit,
  onOpenPassword,
}: Props) {
  const router = useRouter();
  const { profile, student, personal, classroom, tahsinTeacher, parents } = bundle;
  const [isPending, startTransition] = React.useTransition();
  const [activeTab, setActiveTab] = React.useState<StudentTab>('biodata');
  const [draftState, setDraftState] = React.useState<{
    session: number;
    value: StudentFormState;
  } | null>(null);
  const [errorState, setErrorState] = React.useState<{
    session: number;
    value: Record<string, string>;
  } | null>(null);

  const form =
    editMode && draftState?.session === editSession
      ? draftState.value
      : buildInitialForm(bundle);
  const errors = errorState?.session === editSession ? errorState.value : {};

  const setForm = (updater: (prev: StudentFormState) => StudentFormState) => {
    setDraftState((prev) => ({
      session: editSession,
      value: updater(prev?.session === editSession ? prev.value : buildInitialForm(bundle)),
    }));
  };
  const setErrors = (value: Record<string, string>) =>
    setErrorState({ session: editSession, value });

  const age = student?.birth_date ? calculateAge(student.birth_date) : null;
  const formattedBirth = formatIndonesianDate(student?.birth_date);
  const birthInfo = [student?.birth_place, formattedBirth].filter(Boolean).join(', ');
  const domicileAddress = personal?.domicile_address || student?.address || null;
  const sameAsKk = Boolean(personal?.kk_address) && personal?.kk_address === domicileAddress;
  const status = student ? resolveStudentStatus(student.status, student.is_active) : null;
  const statusMeta = status ? STUDENT_STATUS_META[status] : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    startTransition(async () => {
      const res = await updateStudentProfileAction({
        nickname: form.nickname || null,
        hobby: form.hobby || null,
        transportation: (form.transportation || null) as
          | (typeof TRANSPORTATION_OPTIONS)[number]['value']
          | null,
        height_cm: form.height_cm || null,
        weight_kg: form.weight_kg || null,
      });

      if (res.success) {
        toast.success(res.message ?? 'Profil berhasil diperbarui.');
        onExitEdit();
        router.refresh();
      } else {
        const nextErrors: Record<string, string> = {};
        if (res.fieldErrors) {
          for (const [key, list] of Object.entries(res.fieldErrors)) {
            if (list?.[0]) nextErrors[key] = list[0];
          }
        }
        setErrors(nextErrors);
        toast.error(res.error);
      }
    });
  };

  if (!student) {
    return (
      <ProfileSectionCard
        icon={UserRound}
        title="Data Murid Belum Terhubung"
        description="Akun Anda belum memiliki data murid aktif. Silakan hubungi Wali Kelas atau Tata Usaha."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <DetailField label="Nama" value={profile.name} />
          <DetailField label="Identitas Login" value={profile.login_identifier} mono />
        </div>
      </ProfileSectionCard>
    );
  }

  if (editMode) {
    return (
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <EditModeBar
          description="Mode edit aktif — kamu bisa memperbarui 5 data profil di bawah ini."
          isPending={isPending}
          onCancel={onExitEdit}
          saveLabel="Simpan Profil"
        />

        <ProfileSectionCard
          icon={UserRound}
          title="Edit Data Profil Saya"
          description="Perbarui nama panggilan, transportasi, tinggi/berat badan, dan hobi kamu. Data kependudukan & akademik lainnya dikelola oleh sekolah."
          action={<EditableHint label="5 Kolom Dapat Diedit" />}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="s-nickname" className="text-xs">
                Nama Panggilan
              </Label>
              <Input
                id="s-nickname"
                placeholder="Contoh: Fajar"
                value={form.nickname}
                onChange={(e) => setForm((f) => ({ ...f, nickname: e.target.value }))}
                disabled={isPending}
                className="h-9 text-xs"
              />
              <FieldError message={errors.nickname} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="s-transport" className="text-xs">
                Moda Transportasi ke Sekolah
              </Label>
              <Select
                value={form.transportation || EMPTY_SELECT}
                onValueChange={(v) =>
                  setForm((f) => ({
                    ...f,
                    transportation: v === EMPTY_SELECT ? '' : v,
                  }))
                }
                disabled={isPending}
              >
                <SelectTrigger id="s-transport" className="h-9 text-xs w-full">
                  <SelectValue placeholder="Pilih transportasi" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={EMPTY_SELECT}>Belum dipilih</SelectItem>
                  {TRANSPORTATION_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError message={errors.transportation} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="s-height" className="text-xs">
                Tinggi Badan (cm)
              </Label>
              <Input
                id="s-height"
                type="number"
                inputMode="numeric"
                min={50}
                max={220}
                placeholder="Contoh: 132"
                value={form.height_cm}
                onChange={(e) => setForm((f) => ({ ...f, height_cm: e.target.value }))}
                disabled={isPending}
                className="h-9 text-xs font-mono"
              />
              <FieldError message={errors.height_cm} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="s-weight" className="text-xs">
                Berat Badan (kg)
              </Label>
              <Input
                id="s-weight"
                type="number"
                step="0.1"
                inputMode="decimal"
                min={5}
                max={150}
                placeholder="Contoh: 28.5"
                value={form.weight_kg}
                onChange={(e) => setForm((f) => ({ ...f, weight_kg: e.target.value }))}
                disabled={isPending}
                className="h-9 text-xs font-mono"
              />
              <FieldError message={errors.weight_kg} />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="s-hobby" className="text-xs">
                Hobi / Minat
              </Label>
              <Input
                id="s-hobby"
                placeholder="Contoh: Membaca, Futsal, Menggambar"
                value={form.hobby}
                onChange={(e) => setForm((f) => ({ ...f, hobby: e.target.value }))}
                disabled={isPending}
                className="h-9 text-xs"
              />
              <FieldError message={errors.hobby} />
            </div>
          </div>
        </ProfileSectionCard>

        <div className="flex items-start gap-2.5 rounded-xl border border-dashed border-border/80 bg-muted/30 px-4 py-3 text-xs text-muted-foreground">
          <Info className="size-4 shrink-0 text-primary mt-0.5" />
          <p className="leading-relaxed">
            Data kependudukan, alamat, akademik, wali murid, dan catatan medis resmi dikelola oleh
            sekolah. Bila ada kesalahan data, silakan sampaikan ke Wali Kelas atau Tata Usaha.
          </p>
        </div>

        <EditModeBar
          variant="bottom"
          isPending={isPending}
          onCancel={onExitEdit}
          saveLabel="Simpan Profil"
        />
      </form>
    );
  }

  return (
    <Tabs
      value={activeTab}
      onValueChange={(v) => setActiveTab(v as StudentTab)}
      className="w-full space-y-4"
    >
      <div className={PROFILE_TABS_WRAPPER_CLASS}>
        <TabsList className={PROFILE_TABS_LIST_CLASS}>
          <TabsTrigger value="biodata" className="px-3 text-xs">
            Biodata & Alamat
          </TabsTrigger>
          <TabsTrigger value="akademik" className="px-3 text-xs">
            Akademik & Kesehatan
          </TabsTrigger>
          <TabsTrigger value="wali" className="px-3 text-xs gap-1.5">
            Wali Murid ({parents.length})
            <Lock className="size-3 opacity-60 shrink-0" aria-hidden="true" />
          </TabsTrigger>
          <TabsTrigger value="akun" className="px-3 text-xs gap-1.5">
            Akun
            <Lock className="size-3 opacity-60 shrink-0" aria-hidden="true" />
          </TabsTrigger>
        </TabsList>
      </div>

      {/* Info Banner Sopan */}
      <div className="flex items-start gap-2.5 rounded-xl border border-border/80 bg-muted/30 px-4 py-3 text-xs text-muted-foreground">
        <Info className="size-4 shrink-0 text-primary mt-0.5" />
        <p className="leading-relaxed">
          Demi ketertiban administrasi sekolah, data kependudukan dan akademik resmi (bertanda gembok)
          dikelola oleh sekolah. Jika ada data yang keliru, silakan sampaikan ke Wali Kelas atau Tata Usaha.
        </p>
      </div>

      {/* TAB 1: BIODATA & ALAMAT */}
      <TabsContent value="biodata" className="space-y-4 mt-0">
        <ProfileSectionCard
          icon={UserRound}
          title="Identitas & Kependudukan"
          action={<EditableHint label="Sebagian Dapat Diedit" />}
        >
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <DetailField label="Nama Panggilan" value={student.nickname} />
              <DetailField
                label="Moda Transportasi"
                value={optionLabel(TRANSPORTATION_OPTIONS, personal?.transportation)}
              />
            </div>

            <LockedFieldsGroup title="Data Kependudukan Resmi (Dikelola Sekolah)">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <DetailField
                  label="Nama Lengkap"
                  value={profile.name}
                  locked
                  className="sm:col-span-2"
                />
                <DetailField
                  label="Jenis Kelamin"
                  value={optionLabel(GENDER_OPTIONS, student.gender)}
                  locked
                />
                <DetailField label="NIS" value={student.nis} mono locked />
                <DetailField label="NISN" value={student.nisn} mono locked />
                <DetailField label="NIK" value={personal?.nik} mono locked />
                <DetailField label="No. Kartu Keluarga (KK)" value={personal?.kk_number} mono locked />
                <DetailField
                  label="No. Akta Lahir"
                  value={personal?.birth_certificate_number}
                  mono
                  locked
                />
                <DetailField
                  label="Tempat & Tanggal Lahir"
                  value={birthInfo || null}
                  locked
                  className="sm:col-span-2"
                />
                <DetailField label="Umur (Otomatis)" value={age?.label ?? null} locked />
                <DetailField label="Agama" value={personal?.religion} locked />
                <DetailField label="Kewarganegaraan" value={personal?.citizenship} locked />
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
                  locked
                />
                <DetailField
                  label="Jenis Tinggal"
                  value={optionLabel(LIVING_WITH_OPTIONS, personal?.living_with)}
                  locked
                />
              </div>
            </LockedFieldsGroup>
          </div>
        </ProfileSectionCard>

        <ProfileSectionCard
          icon={MapPin}
          title="Alamat"
          action={<ReadOnlyHint label="Dikelola Sekolah" />}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <DetailField
              label="Alamat Sesuai KK"
              value={
                personal?.kk_address ? (
                  <span className="whitespace-pre-line">{personal.kk_address}</span>
                ) : null
              }
              locked
            />
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <p className="text-[11px] font-medium text-muted-foreground truncate">
                  Alamat Domisili
                </p>
                <Lock
                  className="size-3 shrink-0 text-muted-foreground/70"
                  aria-label="Dikelola Sekolah"
                />
                {sameAsKk && (
                  <Badge variant="secondary" className="text-[9px] px-1.5 py-0 font-normal shrink-0">
                    Sama dengan KK
                  </Badge>
                )}
              </div>
              <div
                className={cn(
                  'text-xs sm:text-sm text-foreground break-words',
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
        </ProfileSectionCard>
      </TabsContent>

      {/* TAB 2: AKADEMIK & KESEHATAN */}
      <TabsContent value="akademik" className="space-y-4 mt-0">
        <ProfileSectionCard
          icon={GraduationCap}
          title="Informasi Akademik & Pembimbing"
          action={<ReadOnlyHint label="Dikelola Sekolah" />}
        >
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <DetailField
              label="Status Kesiswaan"
              value={
                statusMeta ? (
                  <Badge
                    variant="outline"
                    className={cn('text-[11px] font-medium gap-1.5', statusMeta.badgeClass)}
                  >
                    <span className={cn('size-1.5 rounded-full', statusMeta.dotClass)} />
                    {statusMeta.label}
                  </Badge>
                ) : (
                  '-'
                )
              }
              locked
            />
            <DetailField
              label="Kelas / Rombel Aktif"
              value={
                classroom
                  ? `${classroom.name}${
                      classroom.academicYearName ? ` · ${classroom.academicYearName}` : ''
                    }`
                  : 'Belum ditempatkan'
              }
              locked
            />
            <DetailField
              label="Tanggal Masuk"
              value={formatIndonesianDate(student.enrollment_date)}
              locked
            />
            <DetailField label="Sekolah Asal" value={student.previous_school} locked />
            <DetailField
              label="Penerima KIP / PIP"
              value={
                student.has_kip
                  ? `Ya${student.kip_number ? ` (${student.kip_number})` : ''}`
                  : 'Tidak'
              }
              locked
            />
          </div>

          <Separator />

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-border/80 bg-muted/20 p-3 flex items-center gap-3 min-w-0">
              <Avatar className="size-10 shrink-0 border border-border/70">
                <AvatarImage
                  src={classroom?.homeroomTeacher?.avatar_url || undefined}
                  alt={classroom?.homeroomTeacher?.name ?? 'Wali Kelas'}
                  className="object-cover"
                />
                <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                  {classroom?.homeroomTeacher ? getInitials(classroom.homeroomTeacher.name) : 'WK'}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="text-[11px] text-muted-foreground">Wali Kelas</p>
                <p className="text-sm font-semibold text-foreground truncate">
                  {classroom?.homeroomTeacher?.name ?? 'Belum ditentukan'}
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-border/80 bg-muted/20 p-3 flex items-center gap-3 min-w-0">
              <Avatar className="size-10 shrink-0 border border-border/70">
                <AvatarImage
                  src={tahsinTeacher?.avatar_url || undefined}
                  alt={tahsinTeacher?.name ?? 'Guru Tahsin'}
                  className="object-cover"
                />
                <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                  {tahsinTeacher ? getInitials(tahsinTeacher.name) : 'GT'}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="text-[11px] text-muted-foreground">Pembimbing Tahsin</p>
                <p className="text-sm font-semibold text-foreground truncate">
                  {tahsinTeacher?.name ?? 'Belum ditentukan'}
                </p>
              </div>
            </div>
          </div>
        </ProfileSectionCard>

        <ProfileSectionCard
          icon={HeartPulse}
          title="Kesehatan & Minat"
          action={<EditableHint label="Sebagian Dapat Diedit" />}
        >
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <DetailField
                label="Tinggi Badan"
                value={personal?.height_cm ? `${personal.height_cm} cm` : null}
                mono
              />
              <DetailField
                label="Berat Badan"
                value={personal?.weight_kg ? `${personal.weight_kg} kg` : null}
                mono
              />
              <DetailField label="Hobi / Minat" value={student.hobby} />
            </div>

            <LockedFieldsGroup title="Catatan Medis Resmi (Dikelola Sekolah)">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <DetailField
                  label="Golongan Darah"
                  value={optionLabel(BLOOD_TYPE_OPTIONS, personal?.blood_type)}
                  locked
                />
                <DetailField
                  label="Riwayat Kesehatan / Alergi"
                  value={personal?.medical_history}
                  locked
                  className="sm:col-span-2"
                />
                <DetailField
                  label="Kebutuhan Khusus"
                  value={personal?.special_needs}
                  locked
                  className="sm:col-span-2 xl:col-span-3"
                />
              </div>
            </LockedFieldsGroup>
          </div>
        </ProfileSectionCard>
      </TabsContent>

      {/* TAB 3: WALI MURID */}
      <TabsContent value="wali" className="space-y-4 mt-0">
        <ProfileSectionCard
          icon={Users}
          title="Wali Murid Terhubung"
          description="Orang tua atau wali yang terhubung dengan akun Anda."
          action={<ReadOnlyHint label="Dikelola Sekolah" />}
        >
          {parents.length === 0 ? (
            <p className="text-xs text-muted-foreground italic">
              Belum ada akun wali murid yang terhubung.
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {parents.map((p) => (
                <div
                  key={p.parentId}
                  className="rounded-xl border border-border/80 bg-muted/15 p-4 flex items-start gap-3 min-w-0"
                >
                  <Avatar className="size-11 shrink-0 border border-border/70">
                    <AvatarImage
                      src={p.avatarUrl || undefined}
                      alt={p.name}
                      className="object-cover"
                    />
                    <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                      {getInitials(p.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-sm font-semibold text-foreground break-words">
                      {p.name}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="secondary" className="text-[10px] font-normal">
                        {p.relationship}
                      </Badge>
                      {p.isPrimary && (
                        <Badge
                          variant="outline"
                          className="text-[10px] gap-1 border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                        >
                          <Star className="size-2.5 fill-current" />
                          Wali Utama
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground font-mono">
                      {p.phone ?? '-'}
                    </p>
                    {p.occupation && (
                      <p className="text-[11px] text-muted-foreground">{p.occupation}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </ProfileSectionCard>
      </TabsContent>

      {/* TAB 4: AKUN */}
      <TabsContent value="akun" className="space-y-4 mt-0">
        <ProfileSectionCard
          icon={KeyRound}
          title="Informasi & Keamanan Akun"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <ReadOnlyHint label="Dikelola Sekolah" />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-xs gap-1.5"
                onClick={onOpenPassword}
              >
                <KeyRound className="size-3.5" />
                Ganti Password
              </Button>
            </div>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <DetailField label="Username Login" value={profile.login_identifier} mono locked />
            <DetailField label="NIS (Juga bisa login)" value={student.nis} mono locked />
            <DetailField
              label="Status Akun"
              value={profile.is_active ? 'Aktif' : 'Nonaktif'}
              locked
            />
            <DetailField
              label="Terdaftar Sejak"
              value={formatDateTime(profile.created_at)}
              mono
            />
            <DetailField
              label="Pembaruan Terakhir"
              value={formatDateTime(profile.updated_at)}
              mono
            />
          </div>
        </ProfileSectionCard>
      </TabsContent>
    </Tabs>
  );
}
