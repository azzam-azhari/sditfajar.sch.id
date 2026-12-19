'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Building2,
  GraduationCap,
  History,
  KeyRound,
  Lock,
  School,
  ShieldCheck,
  UserRound,
  Users,
} from 'lucide-react';
import { updateAdminProfileAction } from '@/actions/profile.actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ROLE_LABELS } from '@/constants/auth';
import { PERMISSION_LABELS } from '@/constants/permissions';
import type { AdminProfileBundle } from '@/lib/data/profile';
import { formatDateTime } from '@/lib/date';
import {
  DetailField,
  EditableHint,
  EditModeBar,
  FieldError,
  LockedFieldsGroup,
  PROFILE_TABS_LIST_CLASS,
  PROFILE_TABS_WRAPPER_CLASS,
  ProfileSectionCard,
  ReadOnlyHint,
} from './profile-shared';

interface Props {
  bundle: AdminProfileBundle;
  editMode: boolean;
  editSession: number;
  onExitEdit: () => void;
  onOpenPassword: () => void;
}

type AdminTab = 'akun' | 'sekolah';
type FieldErrors = Partial<Record<'name' | 'username' | 'email' | 'phone', string>>;
type AdminFormState = { name: string; username: string; email: string; phone: string };

function buildInitialAdminForm(bundle: AdminProfileBundle): AdminFormState {
  return {
    name: bundle.profile.name,
    username: bundle.profile.login_identifier,
    email: bundle.profile.email ?? '',
    phone: bundle.profile.phone ?? '',
  };
}

export function ProfileAdminView({
  bundle,
  editMode,
  editSession,
  onExitEdit,
  onOpenPassword,
}: Props) {
  const router = useRouter();
  const { profile, school, activePeriod, stats, permissions, recentAudits } = bundle;
  const [isPending, startTransition] = React.useTransition();
  const [errorState, setErrorState] = React.useState<{
    session: number;
    value: FieldErrors;
  } | null>(null);
  const [draftState, setDraftState] = React.useState<{
    session: number;
    value: AdminFormState;
  } | null>(null);

  const [tabState, setTabState] = React.useState<{ editSession: number; tab: AdminTab }>({
    editSession: 0,
    tab: 'akun',
  });
  const activeTab: AdminTab =
    editMode && tabState.editSession !== editSession && tabState.tab === 'sekolah'
      ? 'akun'
      : tabState.tab;

  const form =
    editMode && draftState?.session === editSession
      ? draftState.value
      : buildInitialAdminForm(bundle);
  const errors = errorState?.session === editSession ? errorState.value : {};
  const hasAkunErrors = Object.values(errors).some(Boolean);

  const setForm = (updater: (prev: AdminFormState) => AdminFormState) => {
    setDraftState((prev) => ({
      session: editSession,
      value: updater(
        prev?.session === editSession ? prev.value : buildInitialAdminForm(bundle)
      ),
    }));
  };
  const setErrors = (value: FieldErrors) => setErrorState({ session: editSession, value });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    startTransition(async () => {
      const res = await updateAdminProfileAction({
        name: form.name,
        username: form.username,
        email: form.email,
        phone: form.phone || null,
      });
      if (res.success) {
        toast.success(res.message ?? 'Profil berhasil diperbarui.');
        onExitEdit();
        router.refresh();
      } else {
        const fe = res.fieldErrors as Partial<Record<keyof FieldErrors, string[]>> | undefined;
        if (fe) {
          const nextErrors: FieldErrors = {
            name: fe.name?.[0],
            username: fe.username?.[0],
            email: fe.email?.[0],
            phone: fe.phone?.[0],
          };
          setErrors(nextErrors);
          if (Object.values(nextErrors).some(Boolean)) {
            setTabState({ editSession, tab: 'akun' });
          }
        }
        toast.error(res.error);
      }
    });
  };

  return (
    <Tabs
      value={activeTab}
      onValueChange={(v) => setTabState({ editSession, tab: v as AdminTab })}
      className="w-full space-y-4"
    >
      <div className={PROFILE_TABS_WRAPPER_CLASS}>
        <TabsList className={PROFILE_TABS_LIST_CLASS}>
          <TabsTrigger value="akun" className="px-3 text-xs gap-1.5">
            Profil & Akun
            {editMode && (
              <span
                className={
                  hasAkunErrors
                    ? 'size-1.5 rounded-full bg-destructive shrink-0'
                    : 'size-1.5 rounded-full bg-emerald-500 shrink-0'
                }
                aria-hidden="true"
              />
            )}
          </TabsTrigger>
          <TabsTrigger value="sekolah" className="px-3 text-xs gap-1.5">
            Sekolah & Hak Akses
            <Lock className="size-3 opacity-60 shrink-0" aria-hidden="true" />
          </TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="akun" className="space-y-4 mt-0">
        {editMode ? (
          <form noValidate onSubmit={handleSubmit} className="space-y-4">
            <EditModeBar
              description="Mode edit aktif — perubahan username atau email berlaku pada login berikutnya."
              isPending={isPending}
              onCancel={onExitEdit}
            />
            <ProfileSectionCard
              icon={UserRound}
              title="Identitas & Akun"
              description="Perbarui data akun Anda yang terdaftar di sistem SDIT Fajar."
              action={<EditableHint label="Sedang Diedit" />}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="admin-name" className="text-xs">
                    Nama Lengkap <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="admin-name"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    disabled={isPending}
                    className="h-9 text-sm"
                  />
                  <FieldError message={errors.name} />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="admin-username" className="text-xs">
                    Username Login <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="admin-username"
                    value={form.username}
                    onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
                    disabled={isPending}
                    className="h-9 text-sm font-mono"
                  />
                  <FieldError message={errors.username} />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="admin-email" className="text-xs">
                    Email <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="admin-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    disabled={isPending}
                    className="h-9 text-sm font-mono"
                  />
                  <FieldError message={errors.email} />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="admin-phone" className="text-xs">
                    No. WhatsApp / HP
                  </Label>
                  <Input
                    id="admin-phone"
                    placeholder="Contoh: 081234567890"
                    value={form.phone}
                    onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                    disabled={isPending}
                    className="h-9 text-sm font-mono"
                  />
                  <FieldError message={errors.phone} />
                </div>
              </div>

              <LockedFieldsGroup
                title="Metadata Sistem (Read-Only)"
                description="Peran, status akun, dan waktu pencatatan dikelola otomatis oleh sistem."
              >
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <DetailField label="Peran Akun" value={ROLE_LABELS[profile.role]} locked />
                  <DetailField
                    label="Status Akun"
                    value={profile.is_active ? 'Aktif' : 'Nonaktif'}
                    locked
                  />
                  <DetailField
                    label="Terdaftar Sejak"
                    value={formatDateTime(profile.created_at)}
                    mono
                    locked
                  />
                  <DetailField
                    label="Pembaruan Terakhir"
                    value={formatDateTime(profile.updated_at)}
                    mono
                    locked
                  />
                </div>
              </LockedFieldsGroup>
            </ProfileSectionCard>
            <EditModeBar
              variant="bottom"
              isPending={isPending}
              onCancel={onExitEdit}
            />
          </form>
        ) : (
          <>
            <ProfileSectionCard
              icon={UserRound}
              title="Identitas & Akun"
              description="Ringkasan data akun yang terdaftar di sistem SDIT Fajar."
              action={<EditableHint />}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <DetailField label="Nama Lengkap" value={profile.name} />
                <DetailField label="Username Login" value={profile.login_identifier} mono />
                <DetailField label="Email" value={profile.email} mono />
                <DetailField label="No. WhatsApp / HP" value={profile.phone} mono />
              </div>

              <Separator />

              <LockedFieldsGroup title="Metadata Sistem (Read-Only)">
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <DetailField label="Peran Akun" value={ROLE_LABELS[profile.role]} locked />
                  <DetailField
                    label="Status Akun"
                    value={profile.is_active ? 'Aktif' : 'Nonaktif'}
                    locked
                  />
                  <DetailField
                    label="Terdaftar Sejak"
                    value={formatDateTime(profile.created_at)}
                    mono
                    locked
                  />
                  <DetailField
                    label="Pembaruan Terakhir"
                    value={formatDateTime(profile.updated_at)}
                    mono
                    locked
                  />
                </div>
              </LockedFieldsGroup>
            </ProfileSectionCard>

            <ProfileSectionCard
              icon={KeyRound}
              title="Keamanan Akun"
              description="Perbarui kata sandi secara berkala untuk menjaga keamanan akses portal sekolah."
              action={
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
              }
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <DetailField
                  label="Status Kata Sandi"
                  value={
                    profile.must_change_password
                      ? 'Wajib ganti saat login berikutnya'
                      : 'Aktif & aman'
                  }
                />
                <DetailField
                  label="Keterangan"
                  value="Perubahan password langsung berlaku di seluruh perangkat."
                />
              </div>
            </ProfileSectionCard>
          </>
        )}
      </TabsContent>

      <TabsContent value="sekolah" className="space-y-4 mt-0">
        {/* Ringkasan Statistik Sekolah */}
        <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
          {[
            { label: 'Guru Aktif', value: stats.teachers, icon: Users },
            { label: 'Murid Aktif', value: stats.students, icon: GraduationCap },
            { label: 'Wali Murid', value: stats.parents, icon: UserRound },
            { label: 'Rombel Aktif', value: stats.classrooms, icon: School },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-border/80 bg-card p-3.5 sm:p-4 flex items-center gap-3 min-w-0"
            >
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <item.icon className="size-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-muted-foreground truncate">{item.label}</p>
                <p className="text-lg font-bold font-mono text-foreground leading-tight">
                  {item.value}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Identitas Sekolah */}
        <ProfileSectionCard
          icon={Building2}
          title="Identitas Sekolah & Periode Aktif"
          action={<ReadOnlyHint label="Pengaturan Sekolah" />}
        >
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <DetailField label="Nama Sekolah" value={school?.school_name} />
            <DetailField label="NPSN" value={school?.npsn} mono />
            <DetailField
              label="Periode Aktif"
              value={
                activePeriod
                  ? `${activePeriod.academicYearName}${
                      activePeriod.semesterName ? ` · ${activePeriod.semesterName}` : ''
                    }`
                  : null
              }
            />
            <DetailField label="Telepon Sekolah" value={school?.phone} mono />
            <DetailField label="WhatsApp Resmi" value={school?.whatsapp} mono />
            <DetailField label="Email Sekolah" value={school?.email} mono />
            <DetailField
              label="Alamat Sekolah"
              value={school?.address}
              className="sm:col-span-2 xl:col-span-3"
            />
          </div>
        </ProfileSectionCard>

        {/* Hak Akses */}
        <ProfileSectionCard
          icon={ShieldCheck}
          title="Hak Akses Efektif"
          description={`${ROLE_LABELS[profile.role]} memiliki akses penuh ke seluruh modul sesuai perannya.`}
          action={<ReadOnlyHint label="Dikelola Sistem" />}
        >
          <div className="flex flex-wrap gap-1.5">
            {permissions.map((perm) => (
              <Badge key={perm} variant="secondary" className="text-[11px] font-normal">
                {PERMISSION_LABELS[perm]}
              </Badge>
            ))}
          </div>
        </ProfileSectionCard>

        {/* Audit Logs khusus Super Admin */}
        {profile.role === 'super_admin' && (
          <ProfileSectionCard
            icon={History}
            title="Aktivitas Terakhir Anda"
            description="5 catatan audit terbaru yang dilakukan oleh akun Super Admin ini."
            action={<ReadOnlyHint label="Dikelola Sistem" />}
          >
            {recentAudits.length === 0 ? (
              <p className="text-xs text-muted-foreground italic">
                Belum ada catatan aktivitas terbaru.
              </p>
            ) : (
              <div className="divide-y divide-border/70">
                {recentAudits.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:justify-between first:pt-0 last:pb-0"
                  >
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {log.action}
                      </Badge>
                      <span className="text-xs text-muted-foreground font-mono">
                        {log.entity_type}
                      </span>
                    </div>
                    <span className="text-[11px] text-muted-foreground font-mono shrink-0">
                      {formatDateTime(log.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </ProfileSectionCard>
        )}
      </TabsContent>
    </Tabs>
  );
}
