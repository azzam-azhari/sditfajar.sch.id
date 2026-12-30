import { redirect } from 'next/navigation';
import { requireRole } from '@/lib/supabase/auth-helpers';

export const instant = false;

export default async function AlatPembelajaranIndexPage() {
  await requireRole(['super_admin', 'admin', 'guru']);
  redirect('/dashboard/alat-pembelajaran/spin-wheel');
}
