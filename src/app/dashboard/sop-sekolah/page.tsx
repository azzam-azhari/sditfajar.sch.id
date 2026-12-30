import { redirect } from 'next/navigation';
import { ROLE_DASHBOARD_PATH } from '@/constants/auth';
import type { SopRow } from '@/actions/sop.actions';
import { jakartaToday } from '@/lib/date';
import { getPermissionsForProfile, requireUser } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import type { SopCategory, SopStatus } from '@/validations/sop.schema';
import { SopClient } from './_components/sop-client';

export const instant = false;

export default async function SopSekolahPage() {
  const { profile } = await requireUser();
  const permissions = await getPermissionsForProfile(profile.id, profile.role);
  const canManage = permissions.includes('sop.kelola');
  const canView = canManage || permissions.includes('laporan.lihat_semua');

  if (!canView) {
    redirect(ROLE_DASHBOARD_PATH[profile.role] || '/login');
  }

  const supabase = await createClient();
  const [{ data: sopRows }, { data: school }] = await Promise.all([
    supabase
      .from('school_sops')
      .select(
        'id, code, title, category, summary, legal_basis, responsible_party, content, version, effective_date, review_date, status, attachment_path, created_at, updated_at'
      )
      .order('code', { ascending: true }),
    supabase
      .from('school_settings')
      .select('school_name, npsn, address, phone, email, logo_url')
      .limit(1)
      .maybeSingle(),
  ]);

  const sops: SopRow[] = (sopRows ?? []).map((row) => ({
    ...row,
    category: row.category as SopCategory,
    status: row.status as SopStatus,
  }));

  return (
    <SopClient
      initialSops={sops}
      school={school}
      canManage={canManage}
      todayIso={jakartaToday()}
    />
  );
}
