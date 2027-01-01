import { connection } from 'next/server';
import { getCurrentProfile } from '@/lib/supabase/auth-helpers';
import { KahootPlayerClient } from './_components/kahoot-player-client';

export const instant = false;

export const metadata = {
  title: 'Gabung Kahoot! — Kuis Interaktif Kelas',
  description: 'Masukkan PIN game dan nama untuk ikut bermain kuis interaktif seru di kelas.',
};

export default async function KahootPlayPage(props: {
  searchParams: Promise<{ pin?: string }>;
}) {
  await connection();
  const { pin } = await props.searchParams;
  const cleanPin = (pin ?? '').replace(/\D/g, '').slice(0, 6);

  let defaultStudentName = '';
  try {
    const profile = await getCurrentProfile();
    if (profile?.role === 'murid' && profile.name) {
      defaultStudentName = profile.name;
    }
  } catch {
    // Halaman publik tetap bisa dibuka tanpa login.
  }

  return (
    <KahootPlayerClient
      initialPin={cleanPin}
      defaultStudentName={defaultStudentName}
    />
  );
}
