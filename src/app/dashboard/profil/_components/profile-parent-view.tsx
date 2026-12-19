'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Briefcase,
  ExternalLink,
  KeyRound,
  Lock,
  MapPin,
  Star,
  UserRound,
  Users,
} from 'lucide-react';
import { updateParentProfileAction } from '@/actions/profile.actions';
import { DatePicker } from '@/components/common/date-picker';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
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
import {
  GENDER_OPTIONS,
  MONTHLY_INCOME_OPTIONS,
  PARENT_EDUCATION_VALUES,
  RELIGION_VALUES,
  calculateAge,
} from '@/constants/parent';
import { STUDENT_STATUS_META, resolveStudentStatus } from '@/constants/student';
import type { ParentProfileBundle } from '@/lib/data/profile';
import { formatDateTime } from '@/lib/date';
import { cn } from '@/lib/utils';
import {
  DetailField,
  EditableHint,
  EMPTY_SELECT,
  EditModeBar,
  FieldError,
  PROFILE_TABS_LIST_CLASS,
  PROFILE_TABS_WRAPPER_CLASS,
  ProfileSectionCard,
  ReadOnlyHint,
  formatIndonesianDate,
  getInitials,
  isSyntheticEmail,
  optionLabel,
} from './profile-shared';

interface Props {
  bundle: ParentProfileBundle;
  editMode: boolean;
  editSession: number;
  onExitEdit: () => void;
  onOpenPassword: () => void;
}

type ParentTab = 'biodata' | 'pekerjaan' | 'anak' | 'akun';

const PARENT_JOB_ERROR_KEYS = new Set(['occupation', 'workplace', 'monthly_income']);

function getParentErrorTab(fieldKeys: string[]): ParentTab {
  for (const key of fieldKeys) {
    if (PARENT_JOB_ERROR_KEYS.has(key)) return 'pekerjaan';
  }
  return 'biodata';
}

type ParentFormState = {
  name: string;
  gender: string;
  nik: string;
  birth_place: string;
  birth_date: string;
  religion: string;
  last_education: string;
  phone: string;
  alternate_phone: string;
  email: string;
  ktp_address: string;
  domicile_address: string;
  sameAsKtp: boolean;
  occupation: string;
  workplace: string;
  monthly_income: string;
};

function buildInitialForm(bundle: ParentProfileBundle): ParentFormState {
  const { profile, parent, personal } = bundle;
  const ktpAddr = personal?.ktp_address ?? '';
  const domAddr = personal?.domicile_address ?? parent?.address ?? '';
  const realEmail = isSyntheticEmail(profile.email) ? '' : (profile.email ?? '');
  return {
    name: profile.name,
    gender: parent?.gender ?? '',
    nik: personal?.nik ?? '',
    birth_place: personal?.birth_place ?? '',
    birth_date: personal?.birth_date ?? '',
    religion: personal?.religion ?? '',
    last_education: personal?.last_education ?? '',
    phone: profile.phone ?? '',
    alternate_phone: personal?.alternate_phone ?? '',
    email: realEmail,
    ktp_address: ktpAddr,
    domicile_address: domAddr,
    sameAsKtp: Boolean(ktpAddr) && ktpAddr === domAddr,
    occupation: parent?.occupation ?? '',
    workplace: parent?.workplace ?? '',
    monthly_income: personal?.monthly_income ?? '',
  };
}

function todayLocalYMD(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function ProfileParentView({
  bundle,
  editMode,
  editSession,
  onExitEdit,
  onOpenPassword,
}: Props) {
  const router = useRouter();
  const { profile, parent, personal, children } = bundle;
  const [isPending, startTransition] = React.useTransition();
  const [tabState, setTabState] = React.useState<{ editSession: number; tab: ParentTab }>({
    editSession: 0,
    tab: 'biodata',
  });
  const activeTab: ParentTab =
    editMode &&
    tabState.editSession !== editSession &&
    (tabState.tab === 'anak' || tabState.tab === 'akun')
      ? 'biodata'
      : tabState.tab;
  const [draftState, setDraftState] = React.useState<{
    session: number;
    value: ParentFormState;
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
  const hasJobErrors = errorKeys.some((k) => PARENT_JOB_ERROR_KEYS.has(k));
  const hasBiodataErrors = errorKeys.some((k) => !PARENT_JOB_ERROR_KEYS.has(k));

  const setForm = (updater: (prev: ParentFormState) => ParentFormState) => {
    setDraftState((prev) => ({
      session: editSession,
      value: updater(prev?.session === editSession ? prev.value : buildInitialForm(bundle)),
    }));
  };
  const setErrors = (value: Record<string, string>) =>
    setErrorState({ session: editSession, value });

  const age = personal?.birth_date ? calculateAge(personal.birth_date) : null;
  const formattedBirth = formatIndonesianDate(personal?.birth_date);
  const birthInfo = [personal?.birth_place, formattedBirth].filter(Boolean).join(', ');
  const domicileView = personal?.domicile_address || parent?.address || null;
  const sameAsKtpView = Boolean(personal?.ktp_address) && personal?.ktp_address === domicileView;
  const displayEmail = isSyntheticEmail(profile.email) ? null : profile.email;
  const usesPhoneAsLogin =
    Boolean(profile.phone) && profile.login_identifier?.trim() === profile.phone?.trim();
  const todayYMD = React.useMemo(() => todayLocalYMD(), []);
  const currentYear = React.useMemo(() => new Date().getFullYear(), []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    const finalDomicile = form.sameAsKtp ? form.ktp_address : form.domicile_address;

    startTransition(async () => {
      const res = await updateParentProfileAction({
        name: form.name,
        gender: (form.gender || null) as 'L' | 'P' | null,
        nik: form.nik || null,
        birth_place: form.birth_place || null,
        birth_date: form.birth_date || null,
        religion: (form.religion || null) as (typeof RELIGION_VALUES)[number] | null,
        last_education: (form.last_education || null) as
          | (typeof PARENT_EDUCATION_VALUES)[number]
          | null,
        phone: form.phone,
        alternate_phone: form.alternate_phone || null,
        email: form.email || null,
        ktp_address: form.ktp_address || null,
        domicile_address: finalDomicile || null,
        occupation: form.occupation || null,
        workplace: form.workplace || null,
        monthly_income: (form.monthly_income || null) as
          | (typeof MONTHLY_INCOME_OPTIONS)[number]['value']
          | null,
      });

      if (res.success) {
        toast.success(res.message ?? 'Profil wali murid berhasil diperbarui.');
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
          setTabState({ editSession, tab: getParentErrorTab(errKeys) });
        }
        toast.error(res.error);
      }
    });
  };

  if (!parent) {
    return (
      <ProfileSectionCard
        icon={UserRound}
        title="Data Wali Murid Belum Terhubung"
        description="Akun Anda belum memiliki data wali murid aktif. Silakan hubungi Administrator Sekolah."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <DetailField label="Nama" value={profile.name} />
          <DetailField label="No. HP" value={profile.phone} mono />
        </div>
      </ProfileSectionCard>
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit}>
      <Tabs
        value={activeTab}
        onValueChange={(v) => setTabState({ editSession, tab: v as ParentTab })}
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
            <TabsTrigger value="pekerjaan" className="px-3 text-xs gap-1.5">
              Pekerjaan & Ekonomi
              {editMode && (
                <span
                  className={cn(
                    'size-1.5 rounded-full shrink-0',
                    hasJobErrors ? 'bg-destructive' : 'bg-emerald-500'
                  )}
                  aria-hidden="true"
                />
              )}
            </TabsTrigger>
            <TabsTrigger value="anak" className="px-3 text-xs gap-1.5">
              Anak Terhubung ({children.length})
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
            description="Mode edit aktif — perbarui biodata, kontak, alamat, dan pekerjaan Anda. Relasi anak dikelola oleh Admin."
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
            action={<EditableHint label={editMode ? 'Sedang Diedit' : 'Dapat Diedit'} />}
          >
            {editMode ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="p-name" className="text-xs">
                    Nama Lengkap <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="p-name"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    disabled={isPending}
                    className="h-9 text-xs"
                  />
                  <FieldError message={errors.name} />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="p-gender" className="text-xs">
                    Jenis Kelamin
                  </Label>
                  <Select
                    value={form.gender || EMPTY_SELECT}
                    onValueChange={(v) =>
                      setForm((f) => ({ ...f, gender: v === EMPTY_SELECT ? '' : v }))
                    }
                    disabled={isPending}
                  >
                    <SelectTrigger id="p-gender" className="h-9 text-xs w-full">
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
                  <Label htmlFor="p-nik" className="text-xs">
                    NIK / No. KTP
                  </Label>
                  <Input
                    id="p-nik"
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
                  <Label htmlFor="p-birth-place" className="text-xs">
                    Tempat Lahir
                  </Label>
                  <Input
                    id="p-birth-place"
                    value={form.birth_place}
                    onChange={(e) => setForm((f) => ({ ...f, birth_place: e.target.value }))}
                    disabled={isPending}
                    className="h-9 text-xs"
                  />
                  <FieldError message={errors.birth_place} />
                </div>

                <div className="space-y-1.5">
                  <DatePicker
                    id="p-birth-date"
                    label="Tanggal Lahir"
                    value={form.birth_date}
                    onChange={(v) => setForm((f) => ({ ...f, birth_date: v }))}
                    startYear={1940}
                    endYear={currentYear}
                    max={todayYMD}
                    disabled={isPending}
                    error={errors.birth_date}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="p-religion" className="text-xs">
                    Agama
                  </Label>
                  <Select
                    value={form.religion || EMPTY_SELECT}
                    onValueChange={(v) =>
                      setForm((f) => ({ ...f, religion: v === EMPTY_SELECT ? '' : v }))
                    }
                    disabled={isPending}
                  >
                    <SelectTrigger id="p-religion" className="h-9 text-xs w-full">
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
                  <Label htmlFor="p-edu" className="text-xs">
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
                    <SelectTrigger id="p-edu" className="h-9 text-xs w-full">
                      <SelectValue placeholder="Pilih pendidikan" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={EMPTY_SELECT}>Belum dipilih</SelectItem>
                      {PARENT_EDUCATION_VALUES.map((edu) => (
                        <SelectItem key={edu} value={edu}>
                          {edu}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldError message={errors.last_education} />
                </div>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <DetailField label="Nama Lengkap" value={profile.name} className="sm:col-span-2" />
                <DetailField
                  label="Jenis Kelamin"
                  value={optionLabel(GENDER_OPTIONS, parent.gender)}
                />
                <DetailField label="NIK / No. KTP" value={personal?.nik} mono />
                <DetailField
                  label="Tempat & Tanggal Lahir"
                  value={birthInfo || null}
                  className="sm:col-span-2"
                />
                <DetailField label="Umur (Otomatis)" value={age?.label ?? null} />
                <DetailField label="Agama" value={personal?.religion} />
                <DetailField label="Pendidikan Terakhir" value={personal?.last_education} />
              </div>
            )}
          </ProfileSectionCard>

          <ProfileSectionCard
            icon={MapPin}
            title="Kontak & Alamat"
            action={<EditableHint label={editMode ? 'Sedang Diedit' : 'Dapat Diedit'} />}
          >
            {editMode ? (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="p-phone" className="text-xs">
                      No. WhatsApp / HP Utama <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="p-phone"
                      value={form.phone}
                      onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                      disabled={isPending}
                      className="h-9 text-xs font-mono"
                    />
                    {usesPhoneAsLogin && (
                      <p className="text-[10px] text-muted-foreground">
                        Nomor ini juga dipakai sebagai ID login Anda.
                      </p>
                    )}
                    <FieldError message={errors.phone} />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="p-alt-phone" className="text-xs">
                      No. HP Alternatif
                    </Label>
                    <Input
                      id="p-alt-phone"
                      value={form.alternate_phone}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, alternate_phone: e.target.value }))
                      }
                      disabled={isPending}
                      className="h-9 text-xs font-mono"
                    />
                    <FieldError message={errors.alternate_phone} />
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="p-email" className="text-xs">
                      Email Pribadi (Opsional)
                    </Label>
                    <Input
                      id="p-email"
                      type="email"
                      placeholder="Kosongkan jika tidak ada"
                      value={form.email}
                      onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                      disabled={isPending}
                      className="h-9 text-xs font-mono"
                    />
                    <p className="text-[10px] text-muted-foreground">
                      Jika kosong, sistem memakai email internal otomatis.
                    </p>
                    <FieldError message={errors.email} />
                  </div>
                </div>

                <Separator />

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="p-ktp" className="text-xs">
                      Alamat Sesuai KTP
                    </Label>
                    <Textarea
                      id="p-ktp"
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
                      <Label htmlFor="p-domicile" className="text-xs">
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
                      id="p-domicile"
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
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <DetailField label="No. WhatsApp / HP Utama" value={profile.phone} mono />
                  <DetailField label="No. HP Alternatif" value={personal?.alternate_phone} mono />
                  <DetailField
                    label="Email Pribadi"
                    value={displayEmail ?? 'Menggunakan email internal otomatis'}
                    mono={Boolean(displayEmail)}
                  />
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
                        !domicileView && 'text-muted-foreground italic'
                      )}
                    >
                      {domicileView ? (
                        <span className="whitespace-pre-line">{domicileView}</span>
                      ) : (
                        '-'
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </ProfileSectionCard>
        </TabsContent>

        {/* TAB 2: PEKERJAAN & EKONOMI */}
        <TabsContent value="pekerjaan" className="space-y-4 mt-0">
          <ProfileSectionCard
            icon={Briefcase}
            title="Pekerjaan & Ekonomi"
            action={<EditableHint label={editMode ? 'Sedang Diedit' : 'Dapat Diedit'} />}
          >
            {editMode ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="p-occ" className="text-xs">
                    Pekerjaan
                  </Label>
                  <Input
                    id="p-occ"
                    value={form.occupation}
                    onChange={(e) => setForm((f) => ({ ...f, occupation: e.target.value }))}
                    disabled={isPending}
                    className="h-9 text-xs"
                  />
                  <FieldError message={errors.occupation} />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="p-workplace" className="text-xs">
                    Instansi / Tempat Kerja
                  </Label>
                  <Input
                    id="p-workplace"
                    value={form.workplace}
                    onChange={(e) => setForm((f) => ({ ...f, workplace: e.target.value }))}
                    disabled={isPending}
                    className="h-9 text-xs"
                  />
                  <FieldError message={errors.workplace} />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="p-income" className="text-xs">
                    Penghasilan Bulanan
                  </Label>
                  <Select
                    value={form.monthly_income || EMPTY_SELECT}
                    onValueChange={(v) =>
                      setForm((f) => ({
                        ...f,
                        monthly_income: v === EMPTY_SELECT ? '' : v,
                      }))
                    }
                    disabled={isPending}
                  >
                    <SelectTrigger id="p-income" className="h-9 text-xs w-full">
                      <SelectValue placeholder="Pilih rentang penghasilan" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={EMPTY_SELECT}>Belum dipilih</SelectItem>
                      {MONTHLY_INCOME_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldError message={errors.monthly_income} />
                </div>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <DetailField label="Pekerjaan" value={parent.occupation} />
                <DetailField label="Instansi / Tempat Kerja" value={parent.workplace} />
                <DetailField
                  label="Penghasilan Bulanan"
                  value={optionLabel(MONTHLY_INCOME_OPTIONS, personal?.monthly_income)}
                />
              </div>
            )}
          </ProfileSectionCard>
        </TabsContent>

        {/* TAB 3: ANAK TERHUBUNG */}
        <TabsContent value="anak" className="space-y-4 mt-0">
          <ProfileSectionCard
            icon={Users}
            title="Relasi Anak Terhubung"
            description="Hubungan anak dikelola oleh Admin Sekolah. Hubungi Tata Usaha bila ada data yang perlu disesuaikan."
            action={<ReadOnlyHint />}
          >
            {children.length === 0 ? (
              <p className="text-xs text-muted-foreground italic">
                Belum ada anak yang terhubung ke akun ini.
              </p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                {children.map((child) => {
                  const sStatus = resolveStudentStatus(child.status, child.is_active);
                  const sMeta = STUDENT_STATUS_META[sStatus];
                  return (
                    <div
                      key={child.studentId}
                      className="rounded-xl border border-border/80 bg-muted/15 p-4 space-y-3 min-w-0"
                    >
                      <div className="flex items-start gap-3">
                        <Avatar className="size-12 shrink-0 border border-border/70">
                          <AvatarImage
                            src={child.avatar_url || undefined}
                            alt={child.name}
                            className="object-cover"
                          />
                          <AvatarFallback className="bg-primary/10 text-primary text-sm font-semibold">
                            {getInitials(child.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="text-sm font-semibold text-foreground break-words">
                            {child.name}
                            {child.nickname ? (
                              <span className="ml-1 text-xs font-normal text-muted-foreground">
                                ({child.nickname})
                              </span>
                            ) : null}
                          </p>
                          <p className="text-[11px] text-muted-foreground font-mono">
                            NIS {child.nis}
                            {child.nisn ? ` · NISN ${child.nisn}` : ''}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge
                              variant="outline"
                              className={cn('text-[10px] font-medium gap-1', sMeta.badgeClass)}
                            >
                              <span className={cn('size-1.5 rounded-full', sMeta.dotClass)} />
                              {sMeta.label}
                            </Badge>
                            <Badge variant="secondary" className="text-[10px] font-normal">
                              {child.relationship}
                            </Badge>
                            {child.is_primary && (
                              <Badge
                                variant="outline"
                                className="text-[10px] gap-1 border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                              >
                                <Star className="size-2.5 fill-current" />
                                Wali Utama
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>

                      <Separator />

                      <div className="grid gap-2.5 sm:grid-cols-2 text-xs">
                        <div>
                          <p className="text-[10px] text-muted-foreground">Kelas Aktif</p>
                          <p className="font-medium text-foreground">
                            {child.classroomName
                              ? `${child.classroomName}${
                                  child.academicYearName ? ` · ${child.academicYearName}` : ''
                                }`
                              : 'Belum ditempatkan'}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-muted-foreground">Wali Kelas</p>
                          {child.homeroomTeacher ? (
                            <div className="mt-0.5 flex items-center gap-1.5">
                              <Avatar className="size-5 border border-border/70">
                                <AvatarImage
                                  src={child.homeroomTeacher.avatar_url || undefined}
                                  alt={child.homeroomTeacher.name}
                                  className="object-cover"
                                />
                                <AvatarFallback className="text-[9px]">
                                  {getInitials(child.homeroomTeacher.name)}
                                </AvatarFallback>
                              </Avatar>
                              <span className="truncate font-medium text-foreground">
                                {child.homeroomTeacher.name}
                              </span>
                            </div>
                          ) : (
                            <p className="text-muted-foreground italic">-</p>
                          )}
                        </div>
                        {child.tahsinTeacher && (
                          <div className="sm:col-span-2">
                            <p className="text-[10px] text-muted-foreground">
                              Pembimbing Tahsin
                            </p>
                            <div className="mt-0.5 flex items-center gap-1.5">
                              <Avatar className="size-5 border border-border/70">
                                <AvatarImage
                                  src={child.tahsinTeacher.avatar_url || undefined}
                                  alt={child.tahsinTeacher.name}
                                  className="object-cover"
                                />
                                <AvatarFallback className="text-[9px]">
                                  {getInitials(child.tahsinTeacher.name)}
                                </AvatarFallback>
                              </Avatar>
                              <span className="truncate font-medium text-foreground">
                                {child.tahsinTeacher.name}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {[
                          { label: 'Data Anak', href: '/dashboard/wali-murid/anak' },
                          { label: 'Nilai', href: '/dashboard/wali-murid/nilai' },
                          { label: 'Tahfidz', href: '/dashboard/wali-murid/tahfidz' },
                          { label: 'Tagihan', href: '/dashboard/wali-murid/tagihan' },
                        ].map((lnk) => (
                          <Button
                            key={lnk.href}
                            asChild
                            variant="outline"
                            size="sm"
                            className="h-7 text-[11px] gap-1"
                          >
                            <Link href={lnk.href}>
                              {lnk.label}
                              <ExternalLink className="size-2.5" />
                            </Link>
                          </Button>
                        ))}
                      </div>
                    </div>
                  );
                })}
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
