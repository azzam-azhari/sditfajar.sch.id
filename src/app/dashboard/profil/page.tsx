import { requireUser } from '@/lib/supabase/auth-helpers';
import { getMyProfileBundle } from '@/lib/data/profile';
import { ProfilePageClient } from './_components/profile-page-client';

export const instant = false;

export default async function DashboardProfilePage() {
  const { profile } = await requireUser();
  const bundle = await getMyProfileBundle(profile);

  return <ProfilePageClient bundle={bundle} />;
}
