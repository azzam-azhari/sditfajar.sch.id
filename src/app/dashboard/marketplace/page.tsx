import { redirect } from 'next/navigation';
import { requireCooperativeManager } from '@/lib/data/cooperative';

export const instant = false;

export default async function MarketplaceAdminRedirectPage() {
  await requireCooperativeManager();
  redirect('/dashboard/koperasi/stok');
}
