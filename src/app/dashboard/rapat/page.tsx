import { redirect } from 'next/navigation';
import { requireRole } from '@/lib/supabase/auth-helpers';

export const instant = false;

export default async function RapatIndexPage() {
  await requireRole(['super_admin', 'admin', 'guru']);
  redirect('/dashboard/rapat/jadwal');
}
