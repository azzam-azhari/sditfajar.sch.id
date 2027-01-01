import { redirect } from 'next/navigation';

export const instant = false;

export default function LegacyGuruTahfidzRedirect() {
  redirect('/dashboard/guru/tahsin');
}
