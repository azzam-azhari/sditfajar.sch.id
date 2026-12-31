import { redirect } from 'next/navigation';
import { getCooperativeAccessContext } from '@/lib/data/cooperative';
import { ROLE_DASHBOARD_PATH } from '@/constants/auth';

export const instant = false;

export default async function KoperasiIndexPage() {
  const ctx = await getCooperativeAccessContext();
  if (ctx.canManage) {
    redirect('/dashboard/koperasi/stok');
  }
  if (ctx.canViewReport) {
    redirect('/dashboard/koperasi/laporan');
  }
  redirect(ROLE_DASHBOARD_PATH[ctx.profile.role]);
}
