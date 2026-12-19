'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Award,
  BookOpen,
  Briefcase,
  GraduationCap,
  KeyRound,
  Lock,
  MapPin,
  PhoneCall,
  School,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { updateTeacherProfileAction } from '@/actions/profile.actions';
import { DatePicker } from '@/components/common/date-picker';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
import { Textarea } from '@/components/ui/textarea';
import { PERMISSION_LABELS, isPermission } from '@/constants/permissions';
import {
  BLOOD_TYPE_OPTIONS,
  GENDER_OPTIONS,
  MARITAL_STATUS_OPTIONS,
  RELIGION_VALUES,
  TEACHER_EDUCATION_VALUES,
  TEACHER_EMPLOYMENT_OPTIONS,
  TEACHER_STATUS_META,
  calculateAge,
  calculateTenure,
  composeTeacherFullName,
  resolveTeacherStatus,
  splitFullName,
} from '@/constants/teacher';
import type { TeacherProfileBundle } from '@/lib/data/profile';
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
  optionLabel,
} from './profile-shared';

interface Props {
  bundle: TeacherProfileBundle;
  editMode: boolean;
  editSession: number;
  onExitEdit: () => void;
  onOpenPassword: () => void;
}

type TeacherTab = 'biodata' | 'kepegawaian' | 'relasi' | 'akun';

const TEACHER_EDU_ERROR_KEYS = new Set([
  'last_education',
  'education_major',
  'university',
  'specialization',
]);

function getTeacherErrorTab(fieldKeys: string[]): TeacherTab {
  for (const key of fieldKeys) {
    if (TEACHER_EDU_ERROR_KEYS.has(key)) return 'kepegawaian';
  }
  return 'biodata';
}

type TeacherFormState = {
  title_prefix: string;
  title_suffix: string;
  gender: string;
  phone: string;
  bio: string;
  nik: string;
  birth_place: string;
  birth_date: string;
  religion: string;
  marital_status: string;
  blood_type: string;
  ktp_address: string;
  domicile_address: string;
  sameAsKtp: boolean;
  emergency_contact_name: string;
  emergency_contact_relation: string;
  emergency_contact_phone: string;
  last_education: string;
  education_major: string;
  university: string;
  specialization: string;
};

function buildInitialForm(bundle: TeacherProfileBundle): TeacherFormState {
  const { profile, teacher, personal } = bundle;
  const ktpAddr = personal?.ktp_address ?? '';
  const domAddr = personal?.domicile_address ?? '';
  return {
    title_prefix: teacher?.title_prefix ?? '',
    title_suffix: teacher?.title_suffix ?? '',
    gender: teacher?.gender ?? '',
    phone: profile.phone ?? '',
    bio: teacher?.bio ?? '',
    nik: personal?.nik ?? '',
    birth_place: personal?.birth_place ?? '',
    birth_date: personal?.birth_date ?? '',
    religion: personal?.religion ?? '',
    marital_status: personal?.marital_status ?? '',
    blood_type: personal?.blood_type ?? '',
    ktp_address: ktpAddr,
    domicile_address: domAddr,
    sameAsKtp: Boolean(ktpAddr) && ktpAddr === domAddr,
    emergency_contact_name: personal?.emergency_contact_name ?? '',
    emergency_contact_relation: personal?.emergency_contact_relation ?? '',
    emergency_contact_phone: personal?.emergency_contact_phone ?? '',
    last_education: teacher?.last_education ?? '',
    education_major: teacher?.education_major ?? '',
    university: teacher?.university ?? '',
    specialization: teacher?.specialization ?? '',
  };
}

function todayLocalYMD(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function ProfileTeacherView({
  bundle,
  editMode,
  editSession,
  onExitEdit,
  onOpenPassword,
}: Props) {
  const router = useRouter();
  const {
    profile,
    teacher,
    personal,
    positions,
    permissions,
    homerooms,
    teachingAssignments,
    activeSemesterName,
    tahsinStudentCount,
  } = bundle;

  const [isPending, startTransition] = React.useTransition();
  const [tabState, setTabState] = React.useState<{ editSession: number; tab: TeacherTab }>({
    editSession: 0,
    tab: 'biodata',
  });
  const activeTab: TeacherTab =
    editMode &&
    tabState.editSession !== editSession &&
    (tabState.tab === 'relasi' || tabState.tab === 'akun')
      ? 'biodata'
      : tabState.tab;
  const [draftState, setDraftState] = React.useState<{
    session: number;
    value: TeacherFormState;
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
  const errorKeys = Object.keys(errors).filter((k) => Boolean(errors[k]));
  const hasEduErrors = errorKeys.some((k) => TEACHER_EDU_ERROR_KEYS.has(k));
  const hasBiodataErrors = errorKeys.some((k) => !TEACHER_EDU_ERROR_KEYS.has(k));

  const setForm = (updater: (prev: TeacherFormState) => TeacherFormState) => {
    setDraftState((prev) => ({
      session: editSession,
      value: updater(prev?.session === editSession ? prev.value : buildInitialForm(bundle)),
    }));
  };
  const setErrors = (value: Record<string, string>) =>
    setErrorState({ session: editSession, value });

  const fallbackName = splitFullName(profile.name);
  const firstName = teacher?.first_name?.trim() || fallbackName.firstName;
  const lastName =
    teacher?.last_name !== null && teacher?.last_name !== undefined
      ? teacher.last_name
      : fallbackName.lastName;

  const previewFullName = composeTeacherFullName({
    firstName,
    lastName,
    titlePrefix: form.title_prefix,
    titleSuffix: form.title_suffix,
  });

  const age = personal?.birth_date ? calculateAge(personal.birth_date) : null;
  const formattedBirth = formatIndonesianDate(personal?.birth_date);
  const birthInfo = [personal?.birth_place, formattedBirth].filter(Boolean).join(', ');
  const sameAsKtpView =
    Boolean(personal?.ktp_address) && personal?.ktp_address === personal?.domicile_address;

  const tenure = teacher?.join_date ? calculateTenure(teacher.join_date) : null;
  const status = teacher ? resolveTeacherStatus(teacher.status, teacher.is_active) : null;
  const statusMeta = status ? TEACHER_STATUS_META[status] : null;
  const todayYMD = React.useMemo(() => todayLocalYMD(), []);
  const currentYear = React.useMemo(() => new Date().getFullYear(), []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    const finalDomicile = form.sameAsKtp ? form.ktp_address : form.domicile_address;

    startTransition(async () => {
      const res = await updateTeacherProfileAction({
        title_prefix: form.title_prefix || null,
        title_suffix: form.title_suffix || null,
        gender: (form.gender || null) as 'L' | 'P' | null,
        phone: form.phone || null,
        bio: form.bio || null,
        nik: form.nik || null,
        birth_place: form.birth_place || null,
        birth_date: form.birth_date || null,
        religion: (form.religion || null) as (typeof RELIGION_VALUES)[number] | null,
        marital_status: (form.marital_status || null) as
          | 'belum_menikah'
          | 'menikah'
          | 'cerai_hidup'
          | 'cerai_mati'
          | null,
        blood_type: (form.blood_type || null) as
          | 'A'
          | 'B'
          | 'AB'
          | 'O'
          | 'tidak_tahu'
          | null,
        ktp_address: form.ktp_address || null,
        domicile_address: finalDomicile || null,
        emergency_contact_name: form.emergency_contact_name || null,
        emergency_contact_relation: form.emergency_contact_relation || null,
        emergency_contact_phone: form.emergency_contact_phone || null,
        last_education: (form.last_education || null) as
          | (typeof TEACHER_EDUCATION_VALUES)[number]
          | null,
        education_major: form.education_major || null,
        university: form.university || null,
        specialization: form.specialization || null,
      });

      if (res.success) {
        toast.success(res.message ?? 'Profil guru berhasil diperbarui.');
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
        const errKeys = Object.keys(nextErrors);
        if (errKeys.length > 0) {
          setTabState({ editSession, tab: getTeacherErrorTab(errKeys) });
        }
        toast.error(res.error);
      }
    });
  };

  if (!teacher) {
    return (
      <ProfileSectionCard
        icon={UserRound}
        title="Data Guru Belum Terhubung"
        description="Akun Anda belum memiliki baris data guru aktif. Silakan hubungi Administrator Sekolah."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <DetailField label="Nama" value={profile.name} />
          <DetailField label="Email" value={profile.email} mono />
        </div>
      </ProfileSectionCard>
    );
  }

  const educationCard = (
    <ProfileSectionCard
      icon={GraduationCap}
      title="Pendidikan & Keahlian"
      description="Anda dapat memperbarui riwayat pendidikan terakhir dan bidang keahlian Anda."
      action={<EditableHint label={editMode ? 'Sedang Diedit' : 'Dapat Diedit'} />}
    >
      {editMode ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="t-edu" className="text-xs">
              Pendidikan Terakhir
            </Label>
            <Select
              value={form.last_education || EMPTY_SELECT}
              onValueChange={(v) =>
                setForm((f) => ({
                  ...f,
                  last_education: v === EMPTY_SELECT ? '' : v,
                }))
              }
              disabled={isPending}
            >
              <SelectTrigger id="t-edu" className="h-9 text-xs w-full">
                <SelectValue placeholder="Pilih pendidikan" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={EMPTY_SELECT}>Belum dipilih</SelectItem>
                {TEACHER_EDUCATION_VALUES.map((edu) => (
                  <SelectItem key={edu} value={edu}>
                    {edu}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError message={errors.last_education} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="t-major" className="text-xs">
              Jurusan / Program Studi
            </Label>
            <Input
              id="t-major"
              value={form.education_major}
              onChange={(e) =>
                setForm((f) => ({ ...f, education_major: e.target.value }))
              }
              disabled={isPending}
              className="h-9 text-xs"
            />
            <FieldError message={errors.education_major} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="t-uni" className="text-xs">
              Perguruan Tinggi
            </Label>
            <Input
              id="t-uni"
              value={form.university}
              onChange={(e) => setForm((f) => ({ ...f, university: e.target.value }))}
              disabled={isPending}
              className="h-9 text-xs"
            />
            <FieldError message={errors.university} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="t-spec" className="text-xs">
              Bidang Keahlian
            </Label>
            <Input
              id="t-spec"
              value={form.specialization}
              onChange={(e) =>
                setForm((f) => ({ ...f, specialization: e.target.value }))
              }
              disabled={isPending}
              className="h-9 text-xs"
            />
            <FieldError message={errors.specialization} />
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <DetailField label="Pendidikan Terakhir" value={teacher.last_education} />
          <DetailField label="Jurusan / Prodi" value={teacher.education_major} />
          <DetailField label="Perguruan Tinggi" value={teacher.university} />
          <DetailField label="Bidang Keahlian" value={teacher.specialization} />
        </div>
      )}
    </ProfileSectionCard>
  );

  const employmentCard = (
    <ProfileSectionCard
      icon={Briefcase}
      title="Data Kepegawaian"
      description="Data resmi kepegawaian dikelola oleh bagian Tata Usaha / Admin."
      action={<ReadOnlyHint />}
      className={editMode ? 'border-dashed bg-muted/20' : undefined}
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <DetailField label="NUPTK" value={teacher.nuptk} mono locked />
        <DetailField label="NIY / NIGY" value={teacher.niy} mono locked />
        <DetailField
          label="Status Guru"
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
          label="Jenis Kepegawaian"
          value={optionLabel(TEACHER_EMPLOYMENT_OPTIONS, teacher.employment_type)}
          locked
        />
        <DetailField
          label="Tanggal Mulai Tugas (TMT)"
          value={formatIndonesianDate(teacher.join_date)}
          locked
        />
        <DetailField label="Masa Kerja (Otomatis)" value={tenure?.label ?? null} locked />
        <DetailField
          label="Sertifikasi Pendidik"
          value={
            teacher.is_certified ? (
              <Badge
                variant="outline"
                className="text-[11px] gap-1 border-primary/40 text-primary bg-primary/5"
              >
                <Award className="size-3" />
                Tersertifikasi
              </Badge>
            ) : (
              'Belum tersertifikasi'
            )
          }
          locked
        />
        <DetailField label="NRG" value={teacher.is_certified ? teacher.nrg : null} mono locked />
      </div>
    </ProfileSectionCard>
  );

  return (
    <form noValidate onSubmit={handleSubmit}>
      <Tabs
        value={activeTab}
        onValueChange={(v) => setTabState({ editSession, tab: v as TeacherTab })}
        className="w-full space-y-4"
      >
        <div className={PROFILE_TABS_WRAPPER_CLASS}>
          <TabsList className={PROFILE_TABS_LIST_CLASS}>
            <TabsTrigger value="biodata" className="px-3 text-xs gap-1.5">
              Biodata & Kontak
              {editMode && (
                <span
                  className={cn(
                    'size-1.5 rounded-full shrink-0',
                    hasBiodataErrors ? 'bg-destructive' : 'bg-emerald-500'
                  )}
                  aria-hidden="true"
                />
              )}
            </TabsTrigger>
            <TabsTrigger value="kepegawaian" className="px-3 text-xs gap-1.5">
              Kepegawaian & Pendidikan
              {editMode && (
                <span
                  className={cn(
                    'size-1.5 rounded-full shrink-0',
                    hasEduErrors ? 'bg-destructive' : 'bg-emerald-500'
                  )}
                  aria-hidden="true"
                />
              )}
            </TabsTrigger>
            <TabsTrigger value="relasi" className="px-3 text-xs gap-1.5">
              Jabatan & Mengajar
              <Lock className="size-3 opacity-60 shrink-0" aria-hidden="true" />
            </TabsTrigger>
            <TabsTrigger value="akun" className="px-3 text-xs gap-1.5">
              Akun
              <Lock className="size-3 opacity-60 shrink-0" aria-hidden="true" />
            </TabsTrigger>
          </TabsList>
        </div>

        {editMode && (
          <EditModeBar
            description="Mode edit aktif — ubah data pribadi, kontak, alamat, kontak darurat, atau pendidikan. Data bertanda gembok dikelola Admin."
            isPending={isPending}
            onCancel={onExitEdit}
            saveLabel="Simpan Profil"
          />
        )}

        {/* TAB 1: BIODATA & KONTAK */}
        <TabsContent value="biodata" className="space-y-4 mt-0">
          <ProfileSectionCard
            icon={UserRound}
            title="Identitas & Data Pribadi"
            action={<EditableHint label={editMode ? 'Sedang Diedit' : 'Sebagian Dapat Diedit'} />}
          >
            {editMode ? (
              <div className="space-y-4">
                <LockedFieldsGroup
                  title="Nama Resmi (Dikelola Admin)"
                  description="Hubungi Admin / Tata Usaha bila ada kesalahan ejaan nama resmi."
                >
                  <div className="grid gap-3 sm:grid-cols-3">
                    <DetailField label="Nama Depan (SK)" value={firstName} locked />
                    <DetailField label="Nama Belakang (SK)" value={lastName || '-'} locked />
                    <div className="space-y-1 min-w-0">
                      <p className="text-[11px] font-medium text-muted-foreground">
                        Pratinjau Nama Lengkap
                      </p>
                      <p className="text-xs sm:text-[13px] font-semibold text-foreground break-words">
                        {previewFullName}
                      </p>
                    </div>
                  </div>
                </LockedFieldsGroup>

                <div className="grid gap-4 sm:grid-cols-2">

                  <div className="space-y-1.5">
                    <Label htmlFor="t-gender" className="text-xs">
                      Jenis Kelamin
                    </Label>
                    <Select
                      value={form.gender || EMPTY_SELECT}
                      onValueChange={(v) =>
                        setForm((f) => ({ ...f, gender: v === EMPTY_SELECT ? '' : v }))
                      }
                      disabled={isPending}
                    >
                      <SelectTrigger id="t-gender" className="h-9 text-xs w-full">
                        <SelectValue placeholder="Pilih jenis kelamin" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={EMPTY_SELECT}>Belum dipilih</SelectItem>
                        {GENDER_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FieldError message={errors.gender} />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="t-prefix" className="text-xs">
                      Gelar / Sapaan Depan
                    </Label>
                    <Input
                      id="t-prefix"
                      placeholder="Mis: Ust. / Drs."
                      value={form.title_prefix}
                      onChange={(e) => setForm((f) => ({ ...f, title_prefix: e.target.value }))}
                      disabled={isPending}
                      className="h-9 text-xs"
                    />
                    <FieldError message={errors.title_prefix} />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="t-suffix" className="text-xs">
                      Gelar Belakang
                    </Label>
                    <Input
                      id="t-suffix"
                      placeholder="Mis: S.Pd., M.Pd."
                      value={form.title_suffix}
                      onChange={(e) => setForm((f) => ({ ...f, title_suffix: e.target.value }))}
                      disabled={isPending}
                      className="h-9 text-xs"
                    />
                    <FieldError message={errors.title_suffix} />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="t-nik" className="text-xs">
                      NIK / No. KTP
                    </Label>
                    <Input
                      id="t-nik"
                      inputMode="numeric"
                      maxLength={16}
                      placeholder="16 digit angka"
                      value={form.nik}
                      onChange={(e) => setForm((f) => ({ ...f, nik: e.target.value }))}
                      disabled={isPending}
                      className="h-9 text-xs font-mono"
                    />
                    <FieldError message={errors.nik} />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="t-birth-place" className="text-xs">
                      Tempat Lahir
                    </Label>
                    <Input
                      id="t-birth-place"
                      value={form.birth_place}
                      onChange={(e) => setForm((f) => ({ ...f, birth_place: e.target.value }))}
                      disabled={isPending}
                      className="h-9 text-xs"
                    />
                    <FieldError message={errors.birth_place} />
                  </div>

                  <div className="space-y-1.5">
                    <DatePicker
                      id="t-birth-date"
                      label="Tanggal Lahir"
                      value={form.birth_date}
                      onChange={(v) => setForm((f) => ({ ...f, birth_date: v }))}
                      startYear={1945}
                      endYear={currentYear}
                      max={todayYMD}
                      disabled={isPending}
                      error={errors.birth_date}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="t-religion" className="text-xs">
                      Agama
                    </Label>
                    <Select
                      value={form.religion || EMPTY_SELECT}
                      onValueChange={(v) =>
                        setForm((f) => ({ ...f, religion: v === EMPTY_SELECT ? '' : v }))
                      }
                      disabled={isPending}
                    >
                      <SelectTrigger id="t-religion" className="h-9 text-xs w-full">
                        <SelectValue placeholder="Pilih agama" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={EMPTY_SELECT}>Belum dipilih</SelectItem>
                        {RELIGION_VALUES.map((r) => (
                          <SelectItem key={r} value={r}>
                            {r}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FieldError message={errors.religion} />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="t-marital" className="text-xs">
                      Status Pernikahan
                    </Label>
                    <Select
                      value={form.marital_status || EMPTY_SELECT}
                      onValueChange={(v) =>
                        setForm((f) => ({
                          ...f,
                          marital_status: v === EMPTY_SELECT ? '' : v,
                        }))
                      }
                      disabled={isPending}
                    >
                      <SelectTrigger id="t-marital" className="h-9 text-xs w-full">
                        <SelectValue placeholder="Pilih status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={EMPTY_SELECT}>Belum dipilih</SelectItem>
                        {MARITAL_STATUS_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FieldError message={errors.marital_status} />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="t-blood" className="text-xs">
                      Golongan Darah
                    </Label>
                    <Select
                      value={form.blood_type || EMPTY_SELECT}
                      onValueChange={(v) =>
                        setForm((f) => ({ ...f, blood_type: v === EMPTY_SELECT ? '' : v }))
                      }
                      disabled={isPending}
                    >
                      <SelectTrigger id="t-blood" className="h-9 text-xs w-full">
                        <SelectValue placeholder="Pilih gol. darah" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={EMPTY_SELECT}>Belum dipilih</SelectItem>
                        {BLOOD_TYPE_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FieldError message={errors.blood_type} />
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="t-bio" className="text-xs">
                      Bio / Keterangan Singkat
                    </Label>
                    <Textarea
                      id="t-bio"
                      rows={3}
                      value={form.bio}
                      onChange={(e) => setForm((f) => ({ ...f, bio: e.target.value }))}
                      disabled={isPending}
                      className="text-xs"
                    />
                    <FieldError message={errors.bio} />
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <LockedFieldsGroup title="Nama Resmi (Dikelola Admin)">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <DetailField label="Nama Depan" value={firstName} locked />
                    <DetailField label="Nama Belakang" value={lastName} locked />
                  </div>
                </LockedFieldsGroup>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <DetailField
                    label="Jenis Kelamin"
                    value={optionLabel(GENDER_OPTIONS, teacher.gender)}
                  />
                  <DetailField label="Gelar Depan" value={teacher.title_prefix} />
                  <DetailField label="Gelar Belakang" value={teacher.title_suffix} />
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
                  <DetailField
                    label="Bio / Keterangan"
                    value={
                      teacher.bio ? <span className="whitespace-pre-line">{teacher.bio}</span> : null
                    }
                    className="sm:col-span-2 xl:col-span-3"
                  />
                </div>
              </div>
            )}
          </ProfileSectionCard>

          <ProfileSectionCard
            icon={MapPin}
            title="Kontak & Alamat"
            action={<EditableHint label={editMode ? 'Sedang Diedit' : 'Sebagian Dapat Diedit'} />}
          >
            {editMode ? (
              <div className="space-y-4">
                <LockedFieldsGroup title="Akun Login (Dikelola Admin)">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <DetailField label="Username Login" value={profile.login_identifier} mono locked />
                    <DetailField label="Email Akun" value={profile.email} mono locked />
                  </div>
                </LockedFieldsGroup>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="t-phone" className="text-xs">
                      No. WhatsApp / HP
                    </Label>
                    <Input
                      id="t-phone"
                      value={form.phone}
                      onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                      disabled={isPending}
                      className="h-9 text-xs font-mono"
                    />
                    <FieldError message={errors.phone} />
                  </div>
                </div>

                <Separator />

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="t-ktp" className="text-xs">
                      Alamat Sesuai KTP
                    </Label>
                    <Textarea
                      id="t-ktp"
                      rows={3}
                      value={form.ktp_address}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          ktp_address: e.target.value,
                          domicile_address: f.sameAsKtp ? e.target.value : f.domicile_address,
                        }))
                      }
                      disabled={isPending}
                      className="text-xs"
                    />
                    <FieldError message={errors.ktp_address} />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="t-domicile" className="text-xs">
                        Alamat Domisili
                      </Label>
                      <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground cursor-pointer">
                        <Checkbox
                          checked={form.sameAsKtp}
                          onCheckedChange={(checked) =>
                            setForm((f) => ({
                              ...f,
                              sameAsKtp: checked === true,
                              domicile_address: checked === true ? f.ktp_address : f.domicile_address,
                            }))
                          }
                          disabled={isPending}
                        />
                        Sama dengan KTP
                      </label>
                    </div>
                    <Textarea
                      id="t-domicile"
                      rows={3}
                      value={form.sameAsKtp ? form.ktp_address : form.domicile_address}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, domicile_address: e.target.value }))
                      }
                      disabled={isPending || form.sameAsKtp}
                      className="text-xs"
                    />
                    <FieldError message={errors.domicile_address} />
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <LockedFieldsGroup title="Akun Login (Dikelola Admin)">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <DetailField
                      label="Username Login"
                      value={profile.login_identifier}
                      mono
                      locked
                    />
                    <DetailField label="Email Akun" value={profile.email} mono locked />
                  </div>
                </LockedFieldsGroup>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <DetailField label="No. WhatsApp / HP" value={profile.phone} mono />
                </div>
                <Separator />
                <div className="grid gap-4 sm:grid-cols-2">
                  <DetailField
                    label="Alamat Sesuai KTP"
                    value={
                      personal?.ktp_address ? (
                        <span className="whitespace-pre-line">{personal.ktp_address}</span>
                      ) : null
                    }
                  />
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-[11px] font-medium text-muted-foreground">
                        Alamat Domisili
                      </p>
                      {sameAsKtpView && (
                        <Badge variant="secondary" className="text-[9px] px-1.5 py-0 font-normal">
                          Sama dengan KTP
                        </Badge>
                      )}
                    </div>
                    <div
                      className={cn(
                        'text-xs sm:text-sm text-foreground break-words',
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
              </div>
            )}
          </ProfileSectionCard>

          <ProfileSectionCard
            icon={PhoneCall}
            title="Kontak Darurat"
            action={<EditableHint label={editMode ? 'Sedang Diedit' : 'Dapat Diedit'} />}
          >
            {editMode ? (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="t-ec-name" className="text-xs">
                    Nama Kontak Darurat
                  </Label>
                  <Input
                    id="t-ec-name"
                    value={form.emergency_contact_name}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, emergency_contact_name: e.target.value }))
                    }
                    disabled={isPending}
                    className="h-9 text-xs"
                  />
                  <FieldError message={errors.emergency_contact_name} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="t-ec-rel" className="text-xs">
                    Hubungan
                  </Label>
                  <Input
                    id="t-ec-rel"
                    placeholder="Mis: Pasangan / Orang Tua"
                    value={form.emergency_contact_relation}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, emergency_contact_relation: e.target.value }))
                    }
                    disabled={isPending}
                    className="h-9 text-xs"
                  />
                  <FieldError message={errors.emergency_contact_relation} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="t-ec-phone" className="text-xs">
                    No. HP Darurat
                  </Label>
                  <Input
                    id="t-ec-phone"
                    value={form.emergency_contact_phone}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, emergency_contact_phone: e.target.value }))
                    }
                    disabled={isPending}
                    className="h-9 text-xs font-mono"
                  />
                  <FieldError message={errors.emergency_contact_phone} />
                </div>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <DetailField
                  label="Nama Kontak Darurat"
                  value={personal?.emergency_contact_name}
                />
                <DetailField label="Hubungan" value={personal?.emergency_contact_relation} />
                <DetailField
                  label="No. HP Darurat"
                  value={personal?.emergency_contact_phone}
                  mono
                />
              </div>
            )}
          </ProfileSectionCard>
        </TabsContent>

        {/* TAB 2: KEPEGAWAIAN & PENDIDIKAN */}
        <TabsContent value="kepegawaian" className="space-y-4 mt-0">
          {editMode ? (
            <>
              {educationCard}
              {employmentCard}
            </>
          ) : (
            <>
              {employmentCard}
              {educationCard}
            </>
          )}
        </TabsContent>

        {/* TAB 3: JABATAN & MENGAJAR */}
        <TabsContent value="relasi" className="space-y-4 mt-0">
          <ProfileSectionCard
            icon={ShieldCheck}
            title="Jabatan Aktif & Hak Akses"
            action={<ReadOnlyHint />}
          >
            {positions.length === 0 ? (
              <p className="text-xs text-muted-foreground italic">
                Belum ada jabatan struktural aktif yang ditugaskan.
              </p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                {positions.map((pos) => (
                  <div
                    key={pos.id}
                    className="rounded-lg border border-border/80 bg-muted/20 p-3.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground break-words">
                          {pos.positionName}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {[pos.classroomName, pos.academicYearName].filter(Boolean).join(' · ') ||
                            'Lintas Sekolah'}
                        </p>
                      </div>
                      <Badge variant="outline" className="text-[10px] capitalize shrink-0">
                        {pos.category.replace(/_/g, ' ')}
                      </Badge>
                    </div>
                    {pos.permissions.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {pos.permissions.map((code) => (
                          <Badge key={code} variant="secondary" className="text-[10px] font-normal">
                            {isPermission(code) ? PERMISSION_LABELS[code] : code}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {permissions.length > 0 && (
              <>
                <Separator />
                <div className="space-y-2">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Gabungan Hak Akses Efektif
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {permissions.map((perm) => (
                      <Badge key={perm} variant="outline" className="text-[10px] font-normal">
                        {PERMISSION_LABELS[perm]}
                      </Badge>
                    ))}
                  </div>
                </div>
              </>
            )}
          </ProfileSectionCard>

          <div className="grid gap-4 xl:grid-cols-2">
            <ProfileSectionCard
              icon={School}
              title="Rombel Binaan (Wali Kelas)"
              action={<ReadOnlyHint />}
            >
              {homerooms.length === 0 ? (
                <p className="text-xs text-muted-foreground italic">
                  Tidak sedang menjadi wali kelas pada rombel aktif.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {homerooms.map((room) => (
                    <div
                      key={room.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border/80 bg-muted/20 p-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground">{room.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {room.academicYearName ?? 'Tahun ajaran aktif'}
                        </p>
                      </div>
                      <Badge variant="secondary" className="font-mono text-[11px] shrink-0">
                        {room.studentCount} murid
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
              {tahsinStudentCount > 0 && (
                <div className="rounded-lg border border-primary/25 bg-primary/5 px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-xs text-foreground">Murid Binaan Tahsin Aktif</span>
                  <Badge variant="default" className="font-mono text-[11px]">
                    {tahsinStudentCount} murid
                  </Badge>
                </div>
              )}
            </ProfileSectionCard>

            <ProfileSectionCard
              icon={BookOpen}
              title="Penugasan Mengajar"
              description={
                activeSemesterName
                  ? `Semester aktif: ${activeSemesterName}`
                  : 'Daftar penugasan mata pelajaran & kelas.'
              }
              action={<ReadOnlyHint />}
            >
              {teachingAssignments.length === 0 ? (
                <p className="text-xs text-muted-foreground italic">
                  Belum ada penugasan mengajar pada semester aktif.
                </p>
              ) : (
                <div className="space-y-2">
                  {teachingAssignments.map((ta) => (
                    <div
                      key={ta.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border/80 bg-muted/20 p-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {ta.subjectName}
                        </p>
                        {ta.subjectCode && (
                          <p className="text-[11px] text-muted-foreground font-mono">
                            {ta.subjectCode}
                          </p>
                        )}
                      </div>
                      <Badge variant="outline" className="font-mono text-[11px] shrink-0">
                        {ta.classroomName}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </ProfileSectionCard>
          </div>
        </TabsContent>

        {/* TAB 4: AKUN */}
        <TabsContent value="akun" className="space-y-4 mt-0">
          <ProfileSectionCard
            icon={KeyRound}
            title="Informasi & Keamanan Akun"
            description="Username dan email login dikelola oleh Admin. Gunakan tombol Ganti Password untuk mengamankan akun Anda."
            action={
              <div className="flex flex-wrap items-center gap-2">
                <ReadOnlyHint />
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
              <DetailField label="Email Login" value={profile.email} mono locked />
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

        {editMode && (
          <EditModeBar
            variant="bottom"
            isPending={isPending}
            onCancel={onExitEdit}
            saveLabel="Simpan Profil"
          />
        )}
      </Tabs>
    </form>
  );
}
