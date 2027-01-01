import { type NextRequest, NextResponse } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';
import { ROLE_DASHBOARD_PATH, UserRole } from '@/constants/auth';
import type { Permission } from '@/constants/permissions';
import { createNonce, dashboardCsp } from '@/lib/security/csp';

/**
 * Halaman berbasis jabatan untuk role guru: path (persis atau sub-path) -> permission.
 * Admin/super admin tidak melewati pemeriksaan ini (mereka memegang semua permission).
 */
const GURU_PERMISSION_ROUTES: { path: string; permission: Permission }[] = [
  { path: '/dashboard/guru/keuangan', permission: 'keuangan.verifikasi' },
  // Halaman /dashboard/admin yang boleh dibuka guru sesuai hak akses jabatannya.
  { path: '/dashboard/admin/tahun-ajaran', permission: 'periode.kelola' },
  { path: '/dashboard/admin/guru', permission: 'jabatan.kelola' },
  { path: '/dashboard/admin/jabatan', permission: 'jabatan.kelola' },
  // Panitia SPMB: verifikasi pendaftar sampai promosi menjadi murid.
  { path: '/dashboard/admin/spmb', permission: 'spmb.kelola' },
];

function matchesRoute(pathname: string, path: string) {
  return pathname === path || pathname.startsWith(`${path}/`);
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isDashboardRoute = pathname.startsWith('/dashboard');
  const isGuestRoute = pathname === '/login';
  const isChangePasswordRoute = pathname === '/ganti-password';

  // Halaman publik tidak membaca sesi: jangan bayar panggilan Auth (getUser) di sini.
  // Route handler /api tetap lewat updateSession agar token disegarkan seperti sebelumnya.
  if (!isGuestRoute && !isChangePasswordRoute && !isDashboardRoute && !pathname.startsWith('/api/')) {
    return NextResponse.next();
  }

  // CSP nonce untuk dashboard, login, dan ganti password: Next.js membaca header CSP di request
  // lalu memasang nonce ke script-nya. Diset sebelum updateSession agar ikut diteruskan oleh NextResponse.next.
  let csp: string | null = null;
  if (isDashboardRoute || isGuestRoute || isChangePasswordRoute) {
    csp = dashboardCsp(createNonce());
    request.headers.set('content-security-policy', csp);
  }

  const { supabaseResponse, user, supabase } = await updateSession(request);
  if (csp) supabaseResponse.headers.set('Content-Security-Policy', csp);

  // Jika bukan rute yang perlu diproteksi atau diarahkan khusus, teruskan
  if (!isGuestRoute && !isChangePasswordRoute && !isDashboardRoute) {
    return supabaseResponse;
  }

  // 1. Kasus Pengguna Belum Login (Guest)
  if (!user) {
    if (isDashboardRoute || isChangePasswordRoute) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirectTo', pathname);
      return NextResponse.redirect(loginUrl);
    }
    return supabaseResponse;
  }

  // 2. Kasus Pengguna Sudah Memiliki Sesi (Authenticated)
  // Ambil profil ringkas untuk memeriksa status aktif, kewajiban ganti password, dan role
  let role: UserRole | null = null;
  let isActive = true;
  let mustChangePassword = false;

  if (supabase) {
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role, is_active, must_change_password')
      .eq('id', user.id)
      .single();

    if (profile) {
      role = profile.role as UserRole;
      isActive = profile.is_active;
      mustChangePassword = profile.must_change_password;
    } else {
      if (profileError) {
        console.error('[Proxy] Gagal mengambil profil user:', {
          userId: user.id,
          code: profileError.code,
          message: profileError.message,
        });
      }

      if (isDashboardRoute || isChangePasswordRoute) {
        // Sesi auth aktif tetapi tidak memiliki biodata profil di database
        if (supabase) {
          await supabase.auth.signOut();
        }
        const loginUrl = new URL('/login', request.url);
        loginUrl.searchParams.set('error', 'no_profile');
        return NextResponse.redirect(loginUrl);
      }
    }
  }

  // A. Jika akun dinonaktifkan
  if (!isActive) {
    if (supabase) {
      await supabase.auth.signOut();
    }
    const inactiveUrl = new URL('/login', request.url);
    inactiveUrl.searchParams.set('error', 'inactive');
    return NextResponse.redirect(inactiveUrl);
  }

  // B. Jika pengguna wajib mengganti password perdana
  if (mustChangePassword) {
    if (!isChangePasswordRoute) {
      return NextResponse.redirect(new URL('/ganti-password', request.url));
    }
    return supabaseResponse;
  }

  // Jika sudah tidak perlu ganti password tapi membuka /ganti-password
  if (isChangePasswordRoute && !mustChangePassword && role) {
    const targetDashboard = ROLE_DASHBOARD_PATH[role] || '/dashboard';
    return NextResponse.redirect(new URL(targetDashboard, request.url));
  }

  // C. Jika user aktif membuka halaman guest (/login)
  if (isGuestRoute) {
    const redirectTo = request.nextUrl.searchParams.get('redirectTo');
    if (redirectTo && redirectTo.startsWith('/dashboard')) {
      try {
        const target = new URL(redirectTo, request.url);
        if (target.origin === request.nextUrl.origin && target.pathname.startsWith('/dashboard')) {
          return NextResponse.redirect(target);
        }
      } catch {
        // Abaikan redirectTo tidak valid
      }
    }
    const defaultDashboard = role ? ROLE_DASHBOARD_PATH[role] : '/dashboard';
    return NextResponse.redirect(new URL(defaultDashboard, request.url));
  }

  // D. Role-based Guard pada /dashboard
  if (isDashboardRoute && role) {
    const roleDashboard = ROLE_DASHBOARD_PATH[role];

    // Jika membuka root /dashboard, redirect ke dashboard spesifik rolenya
    if (pathname === '/dashboard' || pathname === '/dashboard/') {
      return NextResponse.redirect(new URL(roleDashboard, request.url));
    }

    // Kompatibilitas & akses Admin untuk Identitas Sekolah (/dashboard/settings & /dashboard/super-admin/settings)
    if (
      matchesRoute(pathname, '/dashboard/settings') ||
      matchesRoute(pathname, '/dashboard/super-admin/settings')
    ) {
      if (role !== 'super_admin' && role !== 'admin') {
        return NextResponse.redirect(new URL(roleDashboard, request.url));
      }
    } else if (pathname.startsWith('/dashboard/super-admin') && role !== 'super_admin') {
      return NextResponse.redirect(new URL(roleDashboard, request.url));
    }

    // Absensi QR Murid: khusus admin, super admin, dan guru
    if (
      matchesRoute(pathname, '/dashboard/absensi-qr') &&
      role !== 'super_admin' &&
      role !== 'admin' &&
      role !== 'guru'
    ) {
      return NextResponse.redirect(new URL(roleDashboard, request.url));
    }

    // Game edukasi: khusus semua guru, admin, dan super admin
    if (
      (matchesRoute(pathname, '/dashboard/game-matematika') ||
        matchesRoute(pathname, '/dashboard/game-jam-kantin') ||
        matchesRoute(pathname, '/dashboard/game-perkalian-pecahan') ||
        matchesRoute(pathname, '/dashboard/game-bangun-sudut') ||
        matchesRoute(pathname, '/dashboard/game-pecahan-kpk') ||
        matchesRoute(pathname, '/dashboard/game-ruang-data')) &&
      role !== 'super_admin' &&
      role !== 'admin' &&
      role !== 'guru'
    ) {
      return NextResponse.redirect(new URL(roleDashboard, request.url));
    }

    // Kompatibilitas URL lama: /dashboard/admin/berita/* -> /dashboard/berita/*
    if (matchesRoute(pathname, '/dashboard/admin/berita')) {
      if (role === 'super_admin' || role === 'admin' || role === 'guru') {
        const target = pathname.replace('/dashboard/admin/berita', '/dashboard/berita');
        const url = new URL(target, request.url);
        url.search = request.nextUrl.search;
        return NextResponse.redirect(url, 308);
      }
      return NextResponse.redirect(new URL(roleDashboard, request.url));
    }

    // Berita Sekolah: khusus semua guru, admin, dan super admin
    if (
      matchesRoute(pathname, '/dashboard/berita') &&
      role !== 'super_admin' &&
      role !== 'admin' &&
      role !== 'guru'
    ) {
      return NextResponse.redirect(new URL(roleDashboard, request.url));
    }

    // SOP Sekolah: khusus admin, super admin, dan guru pemegang sop.kelola atau laporan.lihat_semua
    if (matchesRoute(pathname, '/dashboard/sop-sekolah')) {
      if (role !== 'super_admin' && role !== 'admin' && role !== 'guru') {
        return NextResponse.redirect(new URL(roleDashboard, request.url));
      }
      if (role === 'guru') {
        const [{ data: canManageSop }, { data: canViewReports }] = supabase
          ? await Promise.all([
              supabase.rpc('has_permission', { perm: 'sop.kelola' }),
              supabase.rpc('has_permission', { perm: 'laporan.lihat_semua' }),
            ])
          : [{ data: false }, { data: false }];
        if (canManageSop !== true && canViewReports !== true) {
          return NextResponse.redirect(new URL(roleDashboard, request.url));
        }
      }
    }

    // Buku Tamu Sekolah: khusus admin, super admin, dan guru pemegang buku_tamu.kelola atau laporan.lihat_semua
    if (matchesRoute(pathname, '/dashboard/buku-tamu')) {
      if (role !== 'super_admin' && role !== 'admin' && role !== 'guru') {
        return NextResponse.redirect(new URL(roleDashboard, request.url));
      }
      if (role === 'guru') {
        const [{ data: canManageGuestBook }, { data: canViewReports }] = supabase
          ? await Promise.all([
              supabase.rpc('has_permission', { perm: 'buku_tamu.kelola' }),
              supabase.rpc('has_permission', { perm: 'laporan.lihat_semua' }),
            ])
          : [{ data: false }, { data: false }];
        if (canManageGuestBook !== true && canViewReports !== true) {
          return NextResponse.redirect(new URL(roleDashboard, request.url));
        }
      }
    }

    // Kehadiran Ekstrakurikuler: khusus admin, super admin, dan guru (pembina/pimpinan dicek di halaman & RLS)
    if (
      matchesRoute(pathname, '/dashboard/ekstrakurikuler') &&
      role !== 'super_admin' &&
      role !== 'admin' &&
      role !== 'guru'
    ) {
      return NextResponse.redirect(new URL(roleDashboard, request.url));
    }

    // Piket Guru: khusus admin, super admin, dan guru (murid/wali hanya melihat Piket Siswa)
    if (
      matchesRoute(pathname, '/dashboard/piket/guru') &&
      role !== 'super_admin' &&
      role !== 'admin' &&
      role !== 'guru'
    ) {
      return NextResponse.redirect(new URL(roleDashboard, request.url));
    }

    // Kompatibilitas URL lama: /dashboard/marketplace -> /dashboard/koperasi/stok
    if (matchesRoute(pathname, '/dashboard/marketplace')) {
      if (role === 'super_admin' || role === 'admin') {
        return NextResponse.redirect(new URL('/dashboard/koperasi/stok', request.url), 308);
      }
      if (role === 'guru') {
        const { data: canManage } = supabase
          ? await supabase.rpc('has_permission', { perm: 'keuangan.verifikasi' })
          : { data: false };
        if (canManage === true) {
          return NextResponse.redirect(new URL('/dashboard/koperasi/stok', request.url), 308);
        }
      }
      return NextResponse.redirect(new URL(roleDashboard, request.url));
    }

    // Koperasi Sekolah: admin/super admin penuh; guru Bendahara penuh; Kepala Sekolah hanya /laporan
    if (matchesRoute(pathname, '/dashboard/koperasi')) {
      if (role !== 'super_admin' && role !== 'admin' && role !== 'guru') {
        return NextResponse.redirect(new URL(roleDashboard, request.url));
      }
      if (role === 'guru') {
        const isReportRoute = matchesRoute(pathname, '/dashboard/koperasi/laporan');
        const [{ data: canFinance }, { data: canViewReports }] = supabase
          ? await Promise.all([
              supabase.rpc('has_permission', { perm: 'keuangan.verifikasi' }),
              supabase.rpc('has_permission', { perm: 'laporan.lihat_semua' }),
            ])
          : [{ data: false }, { data: false }];
        if (isReportRoute) {
          if (canFinance !== true && canViewReports !== true) {
            return NextResponse.redirect(new URL(roleDashboard, request.url));
          }
        } else if (matchesRoute(pathname, '/dashboard/koperasi/stok') || matchesRoute(pathname, '/dashboard/koperasi/penjualan')) {
          if (canFinance !== true) {
            return NextResponse.redirect(new URL(canViewReports === true ? '/dashboard/koperasi/laporan' : roleDashboard, request.url));
          }
        } else if (canFinance !== true && canViewReports !== true) {
          return NextResponse.redirect(new URL(roleDashboard, request.url));
        }
      }
    }

    // Alat Pembelajaran (Spin Wheel & Pengacak Siswa): khusus admin, super admin, dan guru
    if (
      matchesRoute(pathname, '/dashboard/alat-pembelajaran') &&
      role !== 'super_admin' &&
      role !== 'admin' &&
      role !== 'guru'
    ) {
      return NextResponse.redirect(new URL(roleDashboard, request.url));
    }

    // Manajemen Rapat: khusus admin, super admin, dan guru (pengelolaan dicek lewat rapat.kelola & RLS)
    if (
      matchesRoute(pathname, '/dashboard/rapat') &&
      role !== 'super_admin' &&
      role !== 'admin' &&
      role !== 'guru'
    ) {
      return NextResponse.redirect(new URL(roleDashboard, request.url));
    }

    // Rute berbasis permission jabatan (khusus guru)
    const permissionRoute =
      role === 'guru' ? GURU_PERMISSION_ROUTES.find((r) => matchesRoute(pathname, r.path)) : undefined;
    if (permissionRoute) {
      const { data: allowed } = supabase
        ? await supabase.rpc('has_permission', { perm: permissionRoute.permission })
        : { data: false };
      if (allowed !== true) {
        return NextResponse.redirect(new URL(roleDashboard, request.url));
      }
    }

    if (
      pathname.startsWith('/dashboard/admin') &&
      role !== 'admin' &&
      role !== 'super_admin' &&
      !(role === 'guru' && permissionRoute)
    ) {
      return NextResponse.redirect(new URL(roleDashboard, request.url));
    }

    // Absensi & Rekap Presensi Guru: dapat diakses Super Admin, Admin, dan Guru (rekap khusus laporan.lihat_semua / presensi.kelola).
    const isTeacherAttendanceRoute = matchesRoute(pathname, '/dashboard/guru/presensi');
    const isTeacherRecapRoute = matchesRoute(pathname, '/dashboard/guru/rekap-presensi');
    if (isTeacherAttendanceRoute) {
      if (role !== 'super_admin' && role !== 'admin' && role !== 'guru') {
        return NextResponse.redirect(new URL(roleDashboard, request.url));
      }
    }
    if (isTeacherRecapRoute) {
      if (role !== 'super_admin' && role !== 'admin' && role !== 'guru') {
        return NextResponse.redirect(new URL(roleDashboard, request.url));
      }
      if (role === 'guru') {
        const [{ data: canViewReports }, { data: canManageAttendance }] = supabase
          ? await Promise.all([
              supabase.rpc('has_permission', { perm: 'laporan.lihat_semua' }),
              supabase.rpc('has_permission', { perm: 'presensi.kelola' }),
            ])
          : [{ data: false }, { data: false }];
        if (canViewReports !== true && canManageAttendance !== true) {
          return NextResponse.redirect(new URL(roleDashboard, request.url));
        }
      }
    }

    if (
      pathname.startsWith('/dashboard/guru') &&
      role !== 'guru' &&
      !((role === 'admin' || role === 'super_admin') && (isTeacherAttendanceRoute || isTeacherRecapRoute))
    ) {
      return NextResponse.redirect(new URL(roleDashboard, request.url));
    }

    if (pathname.startsWith('/dashboard/murid') && role !== 'murid') {
      return NextResponse.redirect(new URL(roleDashboard, request.url));
    }

    if (pathname.startsWith('/dashboard/wali-murid') && role !== 'wali_murid') {
      return NextResponse.redirect(new URL(roleDashboard, request.url));
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - robots.txt, sitemap.xml
     * - images, public files, etc.
     */
    '/((?!_next/static|_next/image|api/uploads|favicon.ico|robots.txt|sitemap.xml|manifest.webmanifest|sw.js|offline.html|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
