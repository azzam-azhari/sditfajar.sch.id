import { redirect } from 'next/navigation';

/** Pengelolaan jabatan guru dipindah ke halaman Data Tenaga Pendidik. */
export default function SuperAdminRolesPage() {
  redirect('/dashboard/admin/guru');
}
