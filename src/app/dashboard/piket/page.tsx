import { redirect } from 'next/navigation';
import { requireRole } from '@/lib/supabase/auth-helpers';

export const instant = false;

export default async function PiketIndexPage() {
  const { profile } = await requireRole([
    'super_admin',
    'admin',
    'guru',
    'murid',
    'wali_murid',
  ]);
  if (profile.role === 'murid' || profile.role === 'wali_murid') {
    redirect('/dashboard/piket/siswa');
  }
  redirect('/dashboard/piket/guru');
}
