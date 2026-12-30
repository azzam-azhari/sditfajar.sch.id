import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { getPermissionsForProfile } from '@/lib/supabase/auth-helpers';
import type { UserRole } from '@/constants/auth';
import type { Permission } from '@/constants/permissions';
import type { SchoolPrintIdentity } from '@/app/dashboard/admin/sarana-prasarana/_components/facility-print-report';
import type {
  MeetingCategory,
  MeetingStatus,
  MeetingVisibility,
} from '@/validations/meeting.schema';

export interface MeetingTeacherOption {
  id: string;
  name: string;
  nuptk: string | null;
  positionLabel: string;
}

export interface MeetingFacilityOption {
  id: string;
  name: string;
  location: string | null;
}

export interface MeetingSummaryOption {
  id: string;
  title: string;
  category: MeetingCategory;
  visibility: MeetingVisibility;
  meeting_date: string;
  start_time: string;
  end_time: string;
  location: string | null;
  leader_name: string | null;
  status: MeetingStatus;
}

export interface MeetingAccessContext {
  isAdmin: boolean;
  canManage: boolean;
  currentTeacherId: string | null;
  permissions: Permission[];
}

export async function getMeetingAccessContext(
  userId: string,
  role: UserRole
): Promise<MeetingAccessContext> {
  const isAdmin = role === 'admin' || role === 'super_admin';
  const supabase = await createClient();
  const [permissions, teacherRes] = await Promise.all([
    getPermissionsForProfile(userId, role),
    role === 'guru'
      ? supabase
          .from('teachers')
          .select('id')
          .eq('profile_id', userId)
          .eq('is_active', true)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  return {
    isAdmin,
    canManage: isAdmin || permissions.includes('rapat.kelola'),
    currentTeacherId: teacherRes.data?.id ?? null,
    permissions,
  };
}

/**
 * Mengambil daftar guru aktif beserta label jabatan aktifnya (dipanggil HANYA setelah
 * otorisasi super_admin/admin/guru). Mengembalikan hanya data tampilan: id, nama, NUPTK, jabatan.
 */
export async function getActiveTeachersWithPositions(): Promise<MeetingTeacherOption[]> {
  const admin = createAdminClient();
  const [{ data: teacherRows }, { data: posRows }] = await Promise.all([
    admin.from('teachers').select('id, nuptk, profiles(name)').eq('is_active', true),
    admin
      .from('teacher_positions')
      .select('teacher_id, academic_year_id, academic_years(is_active), positions(name, is_active)')
      .eq('is_active', true),
  ]);

  const posMap = new Map<string, Set<string>>();
  for (const row of posRows ?? []) {
    if (row.academic_year_id !== null) {
      const year = Array.isArray(row.academic_years) ? row.academic_years[0] : row.academic_years;
      if (!year?.is_active) continue;
    }
    const pos = Array.isArray(row.positions) ? row.positions[0] : row.positions;
    if (!pos?.is_active || !pos.name) continue;
    const set = posMap.get(row.teacher_id) ?? new Set<string>();
    set.add(pos.name);
    posMap.set(row.teacher_id, set);
  }

  return (
    (teacherRows ?? []) as unknown as {
      id: string;
      nuptk: string | null;
      profiles: { name: string } | { name: string }[] | null;
    }[]
  )
    .map((t) => {
      const profile = Array.isArray(t.profiles) ? t.profiles[0] : t.profiles;
      const positions = [...(posMap.get(t.id) ?? [])];
      return {
        id: t.id,
        name: profile?.name ?? 'Guru',
        nuptk: t.nuptk,
        positionLabel: positions.length > 0 ? positions.join(', ') : 'Guru',
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));
}

/** Daftar fasilitas sekolah untuk dropdown lokasi rapat (dipanggil hanya untuk pengelola rapat). */
export async function getMeetingFacilityOptions(): Promise<MeetingFacilityOption[]> {
  const { data } = await createAdminClient()
    .from('school_facilities')
    .select('id, name, location')
    .order('name');
  return (data ?? []) as MeetingFacilityOption[];
}

export async function getSchoolPrintIdentity(): Promise<SchoolPrintIdentity | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('school_settings')
    .select('school_name, npsn, address, phone, email, logo_url')
    .limit(1)
    .maybeSingle();
  return data;
}

export async function getMeetingOptionsForUser(): Promise<MeetingSummaryOption[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('school_meetings')
    .select('id, title, category, visibility, meeting_date, start_time, end_time, location, leader_name, status')
    .order('meeting_date', { ascending: false })
    .order('start_time', { ascending: false });

  return ((data ?? []) as {
    id: string;
    title: string;
    category: string;
    visibility: string;
    meeting_date: string;
    start_time: string;
    end_time: string;
    location: string | null;
    leader_name: string | null;
    status: string;
  }[]).map((row) => ({
    ...row,
    category: row.category as MeetingCategory,
    visibility: row.visibility as MeetingVisibility,
    status: row.status as MeetingStatus,
  }));
}
