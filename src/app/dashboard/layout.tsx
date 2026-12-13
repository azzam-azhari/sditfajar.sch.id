import { Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { connection } from 'next/server';
import { getCurrentProfile, getPermissionsForProfile, hasActiveHomeroomPosition } from '@/lib/supabase/auth-helpers';
import { getAcademicYearOptions, getActiveSemester } from '@/lib/data/reference';
import { semesterTermLabel } from '@/lib/utils';
import { SidebarProvider, SidebarInset } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/app-sidebar';
import { SiteHeader } from '@/components/site-header';
import { SidebarAutoClose } from '@/components/sidebar-auto-close';
import { ServiceWorkerRegister } from '@/components/common/service-worker-register';

export const instant = false;

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  const profile = await getCurrentProfile();
  const isAdmin = profile?.role === 'admin' || profile?.role === 'super_admin';

  const [permissions, isHomeroom, academicYears, activeSemester] = await Promise.all([
    // Permission (dari role + jabatan guru) menentukan menu tambahan, mis. Keuangan untuk bendahara.
    profile ? getPermissionsForProfile(profile.id, profile.role) : Promise.resolve([]),
    profile ? hasActiveHomeroomPosition(profile.id, profile.role) : Promise.resolve(false),
    // Pemilih tahun ajaran di header hanya untuk admin & super admin.
    isAdmin ? getAcademicYearOptions() : Promise.resolve(undefined),
    isAdmin ? getActiveSemester() : Promise.resolve(null),
  ]);

  const user = profile
    ? {
        name: profile.name,
        email: profile.email || profile.login_identifier,
        role: profile.role,
        avatar: profile.avatar_url,
      }
    : {
        name: 'Pengguna',
        email: '',
        role: 'murid' as const,
        avatar: null,
      };

  return (
    <SidebarProvider>
      <SidebarAutoClose />
      <ServiceWorkerRegister />
      <AppSidebar variant="inset" user={user} permissions={permissions} isHomeroom={isHomeroom} />
      {/* min-w-0: tabel lebar tidak boleh mendorong lebar halaman melebihi viewport */}
      <SidebarInset className="min-w-0">
        <SiteHeader academicYears={academicYears} semesterLabel={semesterTermLabel(activeSemester?.name)} />
        <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6 overflow-y-auto">
          <Suspense
            fallback={
              <div className="flex flex-1 items-center justify-center min-h-[300px]">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            }
          >
            {children}
          </Suspense>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
