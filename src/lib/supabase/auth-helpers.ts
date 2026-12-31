import { cache } from 'react';
import { connection } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { Profile } from '@/types/auth.types';
import { UserRole, ROLE_DASHBOARD_PATH } from '@/constants/auth';
import { HOMEROOM_POSITION_CODE, PERMISSIONS, Permission, isPermission, roleHasAllPermissions } from '@/constants/permissions';
import { redirect } from 'next/navigation';
import { User } from '@supabase/supabase-js';

/*
 * Semua helper di bawah dibungkus React cache(): dalam satu request (layout, page,
 * Server Action, writeAudit) panggilan Auth dan query profil hanya terjadi sekali.
 * Cache hidup per request, jadi request berikutnya selalu membaca data terbaru.
 */

const PROFILE_COLUMNS =
  'id, name, email, login_identifier, role, avatar_url, phone, is_active, must_change_password, created_at, updated_at';

export const getCurrentUser = cache(async (): Promise<User | null> => {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const user = await getCurrentUser();
  if (!user) return null;

  const supabase = await createClient();
  const { data: profile, error } = await supabase
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('id', user.id)
    .single();

  if (error || !profile) {
    return null;
  }

  return profile as Profile;
});

export async function requireUser(): Promise<{ user: User; profile: Profile }> {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const profile = await getCurrentProfile();
  if (!profile) {
    redirect('/login');
  }

  if (!profile.is_active) {
    redirect('/login?error=inactive');
  }

  if (profile.must_change_password) {
    redirect('/ganti-password');
  }

  return { user, profile };
}

export async function requireRole(
  allowedRoles: UserRole[]
): Promise<{ user: User; profile: Profile }> {
  const { user, profile } = await requireUser();

  if (!allowedRoles.includes(profile.role)) {
    redirect(ROLE_DASHBOARD_PATH[profile.role] || '/login');
  }

  return { user, profile };
}

/**
 * Permission efektif: admin/super admin = semua; guru = gabungan permission dari
 * semua jabatan aktif; role lain = tidak ada. Cermin dari fungsi SQL has_permission().
 */
export const getPermissionsForProfile = cache(async (
  profileId: string,
  role: UserRole
): Promise<Permission[]> => {
  if (roleHasAllPermissions(role)) return [...PERMISSIONS];
  if (role !== 'guru') return [];

  const supabase = await createClient();
  const { data } = await supabase
    .from('teacher_positions')
    .select(
      'academic_year_id, academic_years(is_active), teachers!inner(profile_id), positions!inner(is_active, position_permissions(permission_code))'
    )
    .eq('teachers.profile_id', profileId)
    .eq('is_active', true)
    .eq('positions.is_active', true);

  const granted = new Set<Permission>();
  for (const row of data ?? []) {
    if (row.academic_year_id !== null) {
      const year = Array.isArray(row.academic_years) ? row.academic_years[0] : row.academic_years;
      if (!year?.is_active) continue;
    }
    const positions = Array.isArray(row.positions) ? row.positions : [row.positions];
    for (const position of positions) {
      for (const pp of (position?.position_permissions ?? []) as { permission_code: string }[]) {
        if (isPermission(pp.permission_code)) granted.add(pp.permission_code);
      }
    }
  }
  return PERMISSIONS.filter((p) => granted.has(p));
});

/** Seperti requireUser, lalu redirect ke dashboard role bila permission tidak dimiliki. */
export async function requirePermission(
  permission: Permission
): Promise<{ user: User; profile: Profile; permissions: Permission[] }> {
  const { user, profile } = await requireUser();
  const permissions = await getPermissionsForProfile(profile.id, profile.role);
  if (!permissions.includes(permission)) {
    redirect(ROLE_DASHBOARD_PATH[profile.role] || '/login');
  }
  return { user, profile, permissions };
}

/** Guru dengan jabatan Wali Kelas aktif (untuk menu Tabungan Siswa). Cermin dari can_manage_savings() tanpa cek rombel. */
export const hasActiveHomeroomPosition = cache(async (profileId: string, role: UserRole): Promise<boolean> => {
  if (role !== 'guru') return false;
  const supabase = await createClient();
  const { data } = await supabase
    .from('teacher_positions')
    .select('id, academic_year_id, academic_years(is_active), teachers!inner(profile_id), positions!inner(code, is_active)')
    .eq('teachers.profile_id', profileId)
    .eq('is_active', true)
    .eq('positions.code', HOMEROOM_POSITION_CODE)
    .eq('positions.is_active', true);
  return (data ?? []).some((row) => {
    if (row.academic_year_id === null) return true;
    const year = Array.isArray(row.academic_years) ? row.academic_years[0] : row.academic_years;
    return Boolean(year?.is_active);
  });
});

/** Guru yang ditunjuk sebagai pembina pada minimal satu ekstrakurikuler aktif. */
export const hasActiveExtracurricularCoach = cache(
  async (profileId: string, role: UserRole): Promise<boolean> => {
    if (role !== 'guru') return false;
    const supabase = await createClient();
    const { data: teacher } = await supabase
      .from('teachers')
      .select('id')
      .eq('profile_id', profileId)
      .eq('is_active', true)
      .maybeSingle();
    if (!teacher) return false;
    const { count } = await supabase
      .from('extracurriculars')
      .select('id', { count: 'exact', head: true })
      .eq('coach_teacher_id', teacher.id)
      .eq('is_active', true);
    return (count ?? 0) > 0;
  }
);

/**
 * Murid yang terdaftar pada minimal satu ekstrakurikuler aktif pada Tahun Ajaran aktif,
 * atau wali murid yang memiliki minimal satu anak tertaut dengan keanggotaan aktif.
 * RLS pada `extracurricular_members` otomatis membatasi baris ke murid sendiri / anak tertaut.
 */
export const hasActiveStudentExtracurricular = cache(
  async (_profileId: string, role: UserRole): Promise<boolean> => {
    if (role !== 'murid' && role !== 'wali_murid') return false;
    const supabase = await createClient();
    const { data: activeYear } = await supabase
      .from('academic_years')
      .select('id')
      .eq('is_active', true)
      .limit(1)
      .maybeSingle();
    if (!activeYear) return false;
    const { count } = await supabase
      .from('extracurricular_members')
      .select('id, extracurriculars!inner(id)', { count: 'exact', head: true })
      .eq('academic_year_id', activeYear.id)
      .eq('is_active', true)
      .eq('extracurriculars.is_active', true);
    return (count ?? 0) > 0;
  }
);
