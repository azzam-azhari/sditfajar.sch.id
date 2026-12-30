import { redirect } from 'next/navigation';
import { requireRole } from '@/lib/supabase/auth-helpers';

export const instant = false;

export default async function EkstrakurikulerIndexPage() {
  const { profile } = await requireRole(['super_admin', 'admin', 'guru']);
  if (profile.role === 'admin' || profile.role === 'super_admin') {
    redirect('/dashboard/admin/ekstrakurikuler');
  }
  redirect('/dashboard/ekstrakurikuler/kehadiran');
}
