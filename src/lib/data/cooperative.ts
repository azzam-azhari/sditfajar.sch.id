import 'server-only';
import { redirect } from 'next/navigation';
import { createAdminClient } from '@/lib/supabase/admin';
import { getPermissionsForProfile, requireRole } from '@/lib/supabase/auth-helpers';
import { ROLE_DASHBOARD_PATH } from '@/constants/auth';
import type { SchoolPrintIdentity } from '@/app/dashboard/admin/sarana-prasarana/_components/facility-print-report';

export async function getCooperativeAccessContext() {
  const { user, profile } = await requireRole(['super_admin', 'admin', 'guru']);
  const isAdmin = profile.role === 'super_admin' || profile.role === 'admin';
  const permissions = await getPermissionsForProfile(user.id, profile.role);
  const canManage = isAdmin || permissions.includes('keuangan.verifikasi');
  const canViewReport = canManage || permissions.includes('laporan.lihat_semua');

  return { user, profile, isAdmin, canManage, canViewReport, permissions };
}

export async function requireCooperativeManager() {
  const ctx = await getCooperativeAccessContext();
  if (!ctx.canManage) {
    redirect(ctx.canViewReport ? '/dashboard/koperasi/laporan' : ROLE_DASHBOARD_PATH[ctx.profile.role]);
  }
  return ctx;
}

export async function requireCooperativeReportViewer() {
  const ctx = await getCooperativeAccessContext();
  if (!ctx.canViewReport) {
    redirect(ROLE_DASHBOARD_PATH[ctx.profile.role]);
  }
  return ctx;
}

export async function getSchoolPrintIdentity(): Promise<SchoolPrintIdentity | null> {
  const { data } = await createAdminClient()
    .from('school_settings')
    .select('school_name, npsn, address, phone, email, logo_url')
    .limit(1)
    .maybeSingle();
  return data ?? null;
}
