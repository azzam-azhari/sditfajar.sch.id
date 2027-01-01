import { redirect } from 'next/navigation';
import { ROLE_DASHBOARD_PATH } from '@/constants/auth';
import type { GuestBookRow } from '@/actions/guest-book.actions';
import { SCHOOL_TIME_ZONE, jakartaMonth, jakartaToday } from '@/lib/date';
import { createAdminClient } from '@/lib/supabase/admin';
import { getPermissionsForProfile, requireUser } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import type {
  GuestCategory,
  GuestIdentityType,
  GuestStatus,
} from '@/validations/guest-book.schema';
import { GuestBookClient, type GuestBookTeacherOption } from './_components/guest-book-client';

export const instant = false;

type NamedProfile = { name: string } | { name: string }[] | null;

export default async function BukuTamuPage() {
  const { profile } = await requireUser();
  const permissions = await getPermissionsForProfile(profile.id, profile.role);
  const canManage = permissions.includes('buku_tamu.kelola');
  const canView = canManage || permissions.includes('laporan.lihat_semua');

  if (!canView) {
    redirect(ROLE_DASHBOARD_PATH[profile.role] || '/login');
  }

  const supabase = await createClient();
  const [{ data: rows }, { data: school }, teacherRes] = await Promise.all([
    supabase
      .from('school_guest_books')
      .select(
        'id, visit_date, check_in_time, check_out_time, visitor_name, visitor_category, institution, phone, visitor_count, purpose, host_teacher_id, host_name, identity_type, identity_note, status, notes, created_at, updated_at'
      )
      .order('visit_date', { ascending: false })
      .order('check_in_time', { ascending: false })
      .limit(500),
    supabase
      .from('school_settings')
      .select('school_name, npsn, address, phone, email, logo_url')
      .limit(1)
      .maybeSingle(),
    canManage
      ? createAdminClient()
          .from('teachers')
          .select('id, profiles(name)')
          .eq('is_active', true)
      : Promise.resolve({ data: [] }),
  ]);

  const initialEntries: GuestBookRow[] = (rows ?? []).map((row) => ({
    ...row,
    check_in_time: row.check_in_time.slice(0, 5),
    check_out_time: row.check_out_time ? row.check_out_time.slice(0, 5) : null,
    visitor_category: row.visitor_category as GuestCategory,
    identity_type: (row.identity_type as GuestIdentityType | null) ?? null,
    status: row.status as GuestStatus,
  }));

  const teachers: GuestBookTeacherOption[] = (
    (teacherRes.data ?? []) as unknown as { id: string; profiles: NamedProfile }[]
  )
    .map((t) => {
      const p = Array.isArray(t.profiles) ? t.profiles[0] : t.profiles;
      return { id: t.id, name: p?.name ?? '' };
    })
    .filter((t) => t.name.length > 0)
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));

  const initialTimeIso = new Intl.DateTimeFormat('en-GB', {
    timeZone: SCHOOL_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date());

  return (
    <GuestBookClient
      initialEntries={initialEntries}
      teachers={teachers}
      school={school}
      canManage={canManage}
      todayIso={jakartaToday()}
      currentMonth={jakartaMonth()}
      initialTimeIso={initialTimeIso}
    />
  );
}
