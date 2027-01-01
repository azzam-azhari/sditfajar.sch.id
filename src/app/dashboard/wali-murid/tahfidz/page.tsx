import { redirect } from 'next/navigation';

export const instant = false;

export default function LegacyWaliTahfidzRedirect() {
  redirect('/dashboard/wali-murid/tahsin');
}
