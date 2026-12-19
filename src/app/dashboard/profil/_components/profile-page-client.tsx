'use client';

import * as React from 'react';
import {
  Award,
  Briefcase,
  CalendarDays,
  Clock,
  GraduationCap,
  IdCard,
  Mail,
  Phone,
  School,
  UserRound,
  Users,
} from 'lucide-react';
import { ChangePasswordDialog } from '@/components/change-password-dialog';
import { Badge } from '@/components/ui/badge';
import { STUDENT_STATUS_META, calculateAge, resolveStudentStatus } from '@/constants/student';
import { TEACHER_STATUS_META, resolveTeacherStatus } from '@/constants/teacher';
import type { UserProfileBundle } from '@/lib/data/profile';
import { formatDate } from '@/lib/date';
import { cn } from '@/lib/utils';
import { ProfileAdminView } from './profile-admin-view';
import { ProfileParentView } from './profile-parent-view';
import {
  ProfileSidebarCard,
  isSyntheticEmail,
  type ProfileQuickMetaItem,
} from './profile-shared';
import { ProfileStudentView } from './profile-student-view';
import { ProfileTeacherView } from './profile-teacher-view';

function getPageDescription(role: UserProfileBundle['role']): string {
  switch (role) {
    case 'guru':
      return 'Kelola foto profil, biodata pribadi, kontak darurat, pendidikan, dan lihat relasi jabatan serta penugasan mengajar Anda.';
    case 'wali_murid':
      return 'Kelola foto profil, biodata, kontak, pekerjaan, dan pantau daftar anak yang terhubung dengan akun Anda.';
    case 'murid':
      return 'Lihat detail biodata, informasi kelas, pembimbing, dan wali murid Anda. Perbarui foto profil dan data tambahan di sini.';
    case 'super_admin':
    case 'admin':
    default:
      return 'Kelola foto profil, informasi akun, keamanan login, serta lihat ringkasan identitas sekolah dan hak akses.';
  }
}

function buildSidebarMeta(bundle: UserProfileBundle): {
  subtitle: string;
  canEdit: boolean;
  statusBadge: React.ReactNode;
  extraBadges: React.ReactNode;
  quickMeta: ProfileQuickMetaItem[];
} {
  const { profile } = bundle;
  const loginId = profile.login_identifier;
  const realEmail = isSyntheticEmail(profile.email) ? null : profile.email;

  const accountStatusBadge = (
    <Badge
      variant="outline"
      className={cn(
        'text-[11px] font-medium gap-1.5',
        profile.is_active
          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
          : 'border-border bg-muted/40 text-muted-foreground'
      )}
    >
      <span
        className={cn(
          'size-1.5 rounded-full',
          profile.is_active ? 'bg-emerald-500' : 'bg-muted-foreground'
        )}
      />
      {profile.is_active ? 'Aktif' : 'Nonaktif'}
    </Badge>
  );

  if (bundle.role === 'guru') {
    const teacher = bundle.teacher;
    const statusMeta = teacher
      ? TEACHER_STATUS_META[resolveTeacherStatus(teacher.status, teacher.is_active)]
      : null;
    const age = bundle.personal?.birth_date ? calculateAge(bundle.personal.birth_date) : null;
    const subtitle = [
      loginId && !loginId.includes('@') ? `@${loginId}` : null,
      realEmail,
    ]
      .filter(Boolean)
      .join(' · ');

    const primaryRoleSummary =
      bundle.positions.length > 0
        ? bundle.positions[0].positionName +
          (bundle.positions.length > 1 ? ` (+${bundle.positions.length - 1})` : '')
        : bundle.homerooms.length > 0
          ? `Wali Kelas ${bundle.homerooms[0].name}`
          : 'Tenaga Pendidik';

    const quickMeta: ProfileQuickMetaItem[] = teacher
      ? [
          { icon: IdCard, label: 'NUPTK', value: teacher.nuptk, mono: true },
          { icon: Phone, label: 'No. WhatsApp / HP', value: profile.phone || '-', mono: true },
          { icon: Briefcase, label: 'Jabatan Utama', value: primaryRoleSummary },
          { icon: GraduationCap, label: 'Pendidikan Terakhir', value: teacher.last_education || '-' },
        ]
      : [
          { icon: Mail, label: 'Email', value: realEmail || '-' , mono: true },
          { icon: Phone, label: 'No. WhatsApp / HP', value: profile.phone || '-', mono: true },
        ];

    return {
      subtitle: subtitle || loginId,
      canEdit: Boolean(teacher),
      statusBadge: statusMeta ? (
        <Badge
          variant="outline"
          className={cn('text-[11px] font-medium gap-1.5', statusMeta.badgeClass)}
        >
          <span className={cn('size-1.5 rounded-full', statusMeta.dotClass)} />
          {statusMeta.label}
        </Badge>
      ) : (
        accountStatusBadge
      ),
      extraBadges: (
        <>
          {teacher?.is_certified && (
            <Badge
              variant="outline"
              className="text-[11px] gap-1 border-primary/40 text-primary bg-primary/5"
            >
              <Award className="size-3" />
              Tersertifikasi
            </Badge>
          )}
          {age && (
            <Badge variant="outline" className="text-[11px] font-normal">
              {age.label}
            </Badge>
          )}
        </>
      ),
      quickMeta,
    };
  }

  if (bundle.role === 'murid') {
    const student = bundle.student;
    const statusMeta = student
      ? STUDENT_STATUS_META[resolveStudentStatus(student.status, student.is_active)]
      : null;
    const age = student?.birth_date ? calculateAge(student.birth_date) : null;
    const subtitle = [
      loginId && loginId !== student?.nis ? `@${loginId}` : null,
      student?.nis ? `NIS ${student.nis}` : null,
    ]
      .filter(Boolean)
      .join(' · ');

    const quickMeta: ProfileQuickMetaItem[] = student
      ? [
          { icon: IdCard, label: 'NIS', value: student.nis, mono: true },
          {
            icon: School,
            label: 'Kelas Aktif',
            value: bundle.classroom?.name ?? 'Belum ditempatkan',
          },
          {
            icon: UserRound,
            label: 'Wali Kelas',
            value: bundle.classroom?.homeroomTeacher?.name ?? '-',
          },
          { icon: Users, label: 'Wali Terhubung', value: `${bundle.parents.length} Wali Murid` },
        ]
      : [{ icon: IdCard, label: 'Identitas Login', value: loginId, mono: true }];

    return {
      subtitle: subtitle || loginId,
      canEdit: Boolean(student),
      statusBadge: statusMeta ? (
        <Badge
          variant="outline"
          className={cn('text-[11px] font-medium gap-1.5', statusMeta.badgeClass)}
        >
          <span className={cn('size-1.5 rounded-full', statusMeta.dotClass)} />
          {statusMeta.label}
        </Badge>
      ) : (
        accountStatusBadge
      ),
      extraBadges: (
        <>
          {bundle.classroom && (
            <Badge
              variant="outline"
              className="border-primary/40 text-primary font-mono text-[11px]"
            >
              {bundle.classroom.name}
            </Badge>
          )}
          {age && (
            <Badge variant="outline" className="text-[11px] font-normal">
              {age.label}
            </Badge>
          )}
        </>
      ),
      quickMeta,
    };
  }

  if (bundle.role === 'wali_murid') {
    const age = bundle.personal?.birth_date ? calculateAge(bundle.personal.birth_date) : null;
    const subtitle = [
      loginId && loginId !== profile.phone ? `@${loginId}` : null,
      profile.phone,
    ]
      .filter(Boolean)
      .join(' · ');

    const quickMeta: ProfileQuickMetaItem[] = [
      { icon: Phone, label: 'No. WhatsApp / HP', value: profile.phone || '-', mono: true },
      { icon: Briefcase, label: 'Pekerjaan', value: bundle.parent?.occupation || '-' },
      { icon: Users, label: 'Anak Terhubung', value: `${bundle.children.length} Anak` },
      { icon: Clock, label: 'Terdaftar Sejak', value: formatDate(profile.created_at), mono: true },
    ];

    return {
      subtitle: subtitle || loginId,
      canEdit: Boolean(bundle.parent),
      statusBadge: accountStatusBadge,
      extraBadges: (
        <>
          <Badge variant="outline" className="text-[11px] font-normal">
            {bundle.children.length} Anak Terhubung
          </Badge>
          {age && (
            <Badge variant="outline" className="text-[11px] font-normal">
              {age.label}
            </Badge>
          )}
        </>
      ),
      quickMeta,
    };
  }

  // Admin & Super Admin
  const subtitle = [
    loginId && !loginId.includes('@') ? `@${loginId}` : null,
    realEmail,
  ]
    .filter(Boolean)
    .join(' · ');

  const quickMeta: ProfileQuickMetaItem[] = [
    { icon: Mail, label: 'Email Akun', value: realEmail || '-', mono: true },
    { icon: Phone, label: 'No. WhatsApp / HP', value: profile.phone || '-', mono: true },
    {
      icon: CalendarDays,
      label: 'Periode Aktif',
      value: bundle.activePeriod
        ? `${bundle.activePeriod.academicYearName}${
            bundle.activePeriod.semesterName ? ` · ${bundle.activePeriod.semesterName}` : ''
          }`
        : '-',
    },
    { icon: Clock, label: 'Terdaftar Sejak', value: formatDate(profile.created_at), mono: true },
  ];

  return {
    subtitle: subtitle || loginId,
    canEdit: true,
    statusBadge: accountStatusBadge,
    extraBadges: bundle.activePeriod ? (
      <Badge variant="outline" className="text-[11px] font-normal">
        TA {bundle.activePeriod.academicYearName}
      </Badge>
    ) : null,
    quickMeta,
  };
}

export function ProfilePageClient({ bundle }: { bundle: UserProfileBundle }) {
  const [editMode, setEditMode] = React.useState(false);
  const [editSession, setEditSession] = React.useState(0);
  const [passwordOpen, setPasswordOpen] = React.useState(false);
  const [avatarOverride, setAvatarOverride] = React.useState<{
    serverUrl: string | null;
    url: string | null;
  } | null>(null);

  const avatarUrl =
    avatarOverride && avatarOverride.serverUrl === bundle.profile.avatar_url
      ? avatarOverride.url
      : bundle.profile.avatar_url;

  const handleToggleEdit = () => {
    setEditMode((prev) => {
      const next = !prev;
      if (next) setEditSession((s) => s + 1);
      return next;
    });
  };

  const sidebarMeta = buildSidebarMeta(bundle);

  return (
    <div className="w-full space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground">Profil Saya</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          {getPageDescription(bundle.role)}
        </p>
      </div>

      {/* Layout 2 kolom full-width: kolom kiri sticky di laptop/desktop, stack vertikal di mobile/tablet */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[330px_minmax(0,1fr)] lg:gap-6 items-start">
        <aside className="min-w-0 lg:sticky lg:top-6 lg:self-start lg:max-h-[calc(100svh-3rem)] lg:overflow-y-auto">
          <ProfileSidebarCard
            name={bundle.profile.name}
            subtitle={sidebarMeta.subtitle}
            role={bundle.profile.role}
            avatarUrl={avatarUrl}
            onAvatarChange={(url) =>
              setAvatarOverride({ serverUrl: bundle.profile.avatar_url, url })
            }
            statusBadge={sidebarMeta.statusBadge}
            extraBadges={sidebarMeta.extraBadges}
            quickMeta={sidebarMeta.quickMeta}
            canEdit={sidebarMeta.canEdit}
            editMode={editMode}
            onToggleEdit={handleToggleEdit}
            onOpenPassword={() => setPasswordOpen(true)}
          />
        </aside>

        <div className="min-w-0 space-y-4">
          {bundle.role === 'guru' ? (
            <ProfileTeacherView
              bundle={bundle}
              editMode={editMode}
              editSession={editSession}
              onExitEdit={() => setEditMode(false)}
              onOpenPassword={() => setPasswordOpen(true)}
            />
          ) : bundle.role === 'wali_murid' ? (
            <ProfileParentView
              bundle={bundle}
              editMode={editMode}
              editSession={editSession}
              onExitEdit={() => setEditMode(false)}
              onOpenPassword={() => setPasswordOpen(true)}
            />
          ) : bundle.role === 'murid' ? (
            <ProfileStudentView
              bundle={bundle}
              editMode={editMode}
              editSession={editSession}
              onExitEdit={() => setEditMode(false)}
              onOpenPassword={() => setPasswordOpen(true)}
            />
          ) : (
            <ProfileAdminView
              bundle={bundle}
              editMode={editMode}
              editSession={editSession}
              onExitEdit={() => setEditMode(false)}
              onOpenPassword={() => setPasswordOpen(true)}
            />
          )}
        </div>
      </div>

      <ChangePasswordDialog open={passwordOpen} onOpenChange={setPasswordOpen} />
    </div>
  );
}
