"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { NavDocuments } from "@/components/nav-documents"
import { NavMain } from "@/components/nav-main"
import { NavSecondary } from "@/components/nav-secondary"
import { NavUser } from "@/components/nav-user"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import {
  LayoutDashboard,
  Users,
  BriefcaseBusiness,
  ShieldCheck,
  Settings2,
  FileSpreadsheet,
  FileCheck2,
  History,
  UserCheck,
  CalendarDays,
  School,
  BookOpen,
  GraduationCap,
  HeartHandshake,
  Newspaper,
  Globe,
  Megaphone,
  ShoppingBag,
  BookMarked,
  Wallet,
  Receipt,
  PiggyBank,
  GraduationCap as SchoolLogoIcon,
} from "lucide-react"
import type { Permission } from "@/constants/permissions"

interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  /** Permission efektif pengguna (role + jabatan guru); menyaring menu berbasis jabatan. */
  permissions?: Permission[];
  /** Guru berjabatan Wali Kelas aktif: menu Tabungan Siswa. */
  isHomeroom?: boolean;
  user?: {
    name: string
    email: string
    role?: string
    avatar?: string | null
  }
}

function getPortalLabel(role: string): string {
  switch (role) {
    case "super_admin":
      return "Super Admin Portal"
    case "admin":
      return "Admin Akademik"
    case "guru":
      return "Portal Guru"
    case "murid":
      return "Portal Murid"
    case "wali_murid":
      return "Portal Wali Murid"
    default:
      return "Portal Akademik"
  }
}

export function AppSidebar({ user, permissions = [], isHomeroom = false, ...props }: AppSidebarProps) {
  const pathname = usePathname()

  // Tentukan role berdasarkan prop atau URL path
  const currentRole = user?.role || (pathname.includes("/super-admin") ? "super_admin" : "admin")

  const currentUser = {
    name: user?.name || (currentRole === "super_admin" ? "Super Admin" : "Administrator"),
    email: user?.email || (currentRole === "super_admin" ? "super_admin@sdit-fajar.sch.id" : "admin@sdit-fajar.sch.id"),
    avatar: user?.avatar || null,
    role: currentRole,
  }

  // Navigasi Super Admin
  const superAdminNavMain = [
    {
      title: "Dashboard",
      url: "/dashboard/super-admin",
      icon: <LayoutDashboard className="size-4" />,
    },
    {
      title: "Manajemen Pengguna",
      url: "/dashboard/super-admin/users",
      icon: <Users className="size-4" />,
    },
    {
      title: "Identitas Sekolah",
      url: "/dashboard/super-admin/settings",
      icon: <Settings2 className="size-4" />,
    },
    {
      title: "Tahun Ajaran & Periode",
      url: "/dashboard/admin/tahun-ajaran",
      icon: <CalendarDays className="size-4" />,
    },
    {
      title: "Audit Log",
      url: "/dashboard/super-admin/audit-logs",
      icon: <History className="size-4" />,
    },
    {
      title: "Import CSV Massal",
      url: "/dashboard/super-admin/import",
      icon: <FileSpreadsheet className="size-4" />,
    },
    {
      title: "Pengumuman",
      url: "/dashboard/pengumuman",
      icon: <Megaphone className="size-4" />,
    },
    {
      title: "Marketplace",
      url: "/dashboard/marketplace",
      icon: <ShoppingBag className="size-4" />,
    },
    {
      title: "Pengaturan Pembayaran",
      url: "/dashboard/super-admin/pembayaran",
      icon: <Wallet className="size-4" />,
    },
  ]

  // Navigasi Admin Sekolah
  const adminNavMain = [
    {
      title: "Dashboard",
      url: "/dashboard/admin",
      icon: <LayoutDashboard className="size-4" />,
    },
    {
      title: "Verifikasi SPMB",
      url: "/dashboard/admin/spmb",
      icon: <UserCheck className="size-4" />,
    },
    {
      title: "Tahun Ajaran & Periode",
      url: "/dashboard/admin/tahun-ajaran",
      icon: <CalendarDays className="size-4" />,
    },
    {
      title: "Penugasan Mengajar",
      url: "/dashboard/admin/penugasan",
      icon: <ShieldCheck className="size-4" />,
    },
    {
      title: "Jadwal Pelajaran",
      url: "/dashboard/jadwal",
      icon: <CalendarDays className="size-4" />,
    },
    {
      title: "Berita Sekolah",
      url: "/dashboard/admin/berita",
      icon: <Newspaper className="size-4" />,
    },
    {
      title: "Pengumuman",
      url: "/dashboard/pengumuman",
      icon: <Megaphone className="size-4" />,
    },
    {
      title: "Marketplace",
      url: "/dashboard/marketplace",
      icon: <ShoppingBag className="size-4" />,
    },
    {
      title: "Tagihan & Pembayaran",
      url: "/dashboard/admin/tagihan",
      icon: <Receipt className="size-4" />,
    },
    {
      title: "Tabungan Siswa",
      url: "/dashboard/tabungan",
      icon: <PiggyBank className="size-4" />,
    },
  ]

  const adminNavDocs = [
    {
      name: "Rombel & Kelas",
      url: "/dashboard/admin/rombel",
      icon: <School className="size-4" />,
    },
    {
      name: "Mata Pelajaran",
      url: "/dashboard/admin/mapel",
      icon: <BookOpen className="size-4" />,
    },
    {
      name: "Data Pokok Murid",
      url: "/dashboard/admin/siswa",
      icon: <GraduationCap className="size-4" />,
    },
    {
      name: "Data Tenaga Pendidik",
      url: "/dashboard/admin/guru",
      icon: <Users className="size-4" />,
    },
    {
      name: "Jabatan",
      url: "/dashboard/admin/jabatan",
      icon: <BriefcaseBusiness className="size-4" />,
    },
    {
      name: "Data Wali Murid",
      url: "/dashboard/admin/wali-murid",
      icon: <HeartHandshake className="size-4" />,
    },
  ]

  // Super admin mewarisi semua halaman admin. Diturunkan dari menu admin agar
  // halaman admin baru otomatis ikut muncul; entri yang sudah ada di menu utama
  // super admin (Pengumuman, Marketplace) tidak diulang.
  const superAdminMainUrls = new Set(superAdminNavMain.map((item) => item.url))
  const superAdminNavDocs = [
    ...adminNavMain
      .filter((item) => item.url !== "/dashboard/admin")
      .map((item) => ({ name: item.title, url: item.url, icon: item.icon })),
    ...adminNavDocs,
  ].filter((item) => !superAdminMainUrls.has(item.url))

  const teacherNavMain = [
    { title: "Dashboard", url: "/dashboard/guru", icon: <LayoutDashboard className="size-4" /> },
    { title: "Materi", url: "/dashboard/guru/materi", icon: <BookOpen className="size-4" /> },
    { title: "Tugas & Penilaian", url: "/dashboard/guru/tugas", icon: <ShieldCheck className="size-4" /> },
    { title: "Buku Nilai", url: "/dashboard/guru/nilai", icon: <GraduationCap className="size-4" /> },
    { title: "Jadwal", url: "/dashboard/jadwal", icon: <CalendarDays className="size-4" /> },
    { title: "Presensi Guru", url: "/dashboard/guru/presensi", icon: <CalendarDays className="size-4" /> },
    { title: "Presensi Murid", url: "/dashboard/guru/presensi-siswa", icon: <UserCheck className="size-4" /> },
    ...(isHomeroom || permissions.includes("tabungan.lihat") ? [{ title: "Tabungan Siswa", url: "/dashboard/tabungan", icon: <PiggyBank className="size-4" /> }] : []),
    { title: "Perizinan", url: "/dashboard/guru/perizinan", icon: <FileCheck2 className="size-4" /> },
    ...(permissions.includes("laporan.lihat_semua") ? [{ title: "Rekap Presensi Guru", url: "/dashboard/guru/rekap-presensi", icon: <FileSpreadsheet className="size-4" /> }] : []),
    { title: "Tahsin & Tahfidz", url: "/dashboard/guru/tahfidz", icon: <BookMarked className="size-4" /> },
    { title: "Pengumuman", url: "/dashboard/pengumuman", icon: <Megaphone className="size-4" /> },
    ...(permissions.includes("keuangan.verifikasi") ? [{ title: "Keuangan", url: "/dashboard/guru/keuangan", icon: <Wallet className="size-4" /> }] : []),
    ...(permissions.includes("spmb.kelola") ? [{ title: "Verifikasi SPMB", url: "/dashboard/admin/spmb", icon: <UserCheck className="size-4" /> }] : []),
    ...(permissions.includes("jabatan.kelola")
      ? [
          { title: "Data Tenaga Pendidik", url: "/dashboard/admin/guru", icon: <Users className="size-4" /> },
          { title: "Jabatan", url: "/dashboard/admin/jabatan", icon: <BriefcaseBusiness className="size-4" /> },
        ]
      : []),
  ]
  const studentNavMain = [
    { title: "Dashboard", url: "/dashboard/murid", icon: <LayoutDashboard className="size-4" /> },
    { title: "Jadwal", url: "/dashboard/murid/jadwal", icon: <CalendarDays className="size-4" /> },
    { title: "Materi", url: "/dashboard/murid/materi", icon: <BookOpen className="size-4" /> },
    { title: "Tugas Saya", url: "/dashboard/murid/tugas", icon: <ShieldCheck className="size-4" /> },
    { title: "Nilai Saya", url: "/dashboard/murid/nilai", icon: <GraduationCap className="size-4" /> },
    { title: "Hafalan Qur'an", url: "/dashboard/murid/tahfidz", icon: <BookMarked className="size-4" /> },
    { title: "Pengumuman", url: "/dashboard/pengumuman", icon: <Megaphone className="size-4" /> },
  ]
  const parentNavMain = [
    { title: "Dashboard", url: "/dashboard/wali-murid", icon: <LayoutDashboard className="size-4" /> },
    { title: "Data Anak", url: "/dashboard/wali-murid/anak", icon: <GraduationCap className="size-4" /> },
    { title: "Tugas Anak", url: "/dashboard/wali-murid/tugas", icon: <ShieldCheck className="size-4" /> },
    { title: "Nilai Anak", url: "/dashboard/wali-murid/nilai", icon: <BookOpen className="size-4" /> },
    { title: "Jadwal Anak", url: "/dashboard/jadwal", icon: <CalendarDays className="size-4" /> },
    { title: "Presensi Anak", url: "/dashboard/wali-murid/absensi", icon: <CalendarDays className="size-4" /> },
    { title: "Hafalan Anak", url: "/dashboard/wali-murid/tahfidz", icon: <BookMarked className="size-4" /> },
    { title: "Tabungan Anak", url: "/dashboard/wali-murid/tabungan", icon: <PiggyBank className="size-4" /> },
    { title: "Pengumuman", url: "/dashboard/pengumuman", icon: <Megaphone className="size-4" /> },
    { title: "Marketplace", url: "/dashboard/wali-murid/marketplace", icon: <ShoppingBag className="size-4" /> },
    { title: "Tagihan & Pembayaran", url: "/dashboard/wali-murid/tagihan", icon: <Receipt className="size-4" /> },
  ]

  const navSecondary = [
    {
      title: "Website Sekolah",
      url: "/",
      icon: <Globe className="size-4" />,
    },
  ]

  const isSuperAdmin = currentRole === "super_admin"
  const isTeacher = currentRole === "guru"
  const isStudent = currentRole === "murid"
  const isParent = currentRole === "wali_murid"
  const homeUrl = isSuperAdmin ? "/dashboard/super-admin" : isTeacher ? "/dashboard/guru" : isStudent ? "/dashboard/murid" : isParent ? "/dashboard/wali-murid" : "/dashboard/admin"
  const mainNavigation = isSuperAdmin ? superAdminNavMain : isTeacher ? teacherNavMain : isStudent ? studentNavMain : isParent ? parentNavMain : adminNavMain

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      {/* Tinggi sama dengan SiteHeader (h-14) agar logo & garis bawah sejajar dengan breadcrumb */}
      <SidebarHeader className="h-14 justify-center border-b border-sidebar-border/70 px-2 py-0">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              asChild
              className="hover:bg-sidebar-accent/80 hover:text-sidebar-accent-foreground transition-all duration-150"
            >
              <Link href={homeUrl}>
                <div className="flex aspect-square size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
                  <SchoolLogoIcon className="size-4" />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight min-w-0">
                  <span className="truncate font-semibold tracking-tight text-sidebar-foreground">SDIT Fajar</span>
                  <span className="truncate text-[11px] text-muted-foreground font-normal">
                    {getPortalLabel(currentUser.role)}
                  </span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={mainNavigation} />
        {!(isTeacher || isStudent || isParent) && <NavDocuments
          label={isSuperAdmin ? "Akses Cepat Akademik" : "Data Pokok Sekolah"}
          items={isSuperAdmin ? superAdminNavDocs : adminNavDocs}
        />}
        <NavSecondary items={navSecondary} className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={currentUser} />
      </SidebarFooter>
    </Sidebar>
  )
}
