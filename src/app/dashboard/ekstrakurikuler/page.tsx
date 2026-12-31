import { redirect } from 'next/navigation';
import {
  getPermissionsForProfile,
  hasActiveExtracurricularCoach,
  requireRole,
} from '@/lib/supabase/auth-helpers';

export const instant = false;

export default async function EkstrakurikulerIndexPage() {
  const { profile } = await requireRole(['super_admin', 'admin', 'guru']);
  if (profile.role === 'admin' || profile.role === 'super_admin') {
    redirect('/dashboard/admin/ekstrakurikuler');
  }
  const [isCoach, permissions] = await Promise.all([
    hasActiveExtracurricularCoach(profile.id, profile.role),
    getPermissionsForProfile(profile.id, profile.role),
  ]);
  if (!isCoach && !permissions.includes('laporan.lihat_semua')) {
    redirect('/dashboard/guru');
  }
  redirect('/dashboard/ekstrakurikuler/kehadiran');
}
