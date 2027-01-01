"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { NavMain, type NavEntry, type NavGroup, type NavLink } from "@/components/nav-main"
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
  Database,
  Users,
  BriefcaseBusiness,
  ShieldCheck,
  Settings2,
  FileSpreadsheet,
  FileText,
  FileCheck2,
  History,
  UserCheck,
  CalendarDays,
  School,
  BookOpen,
  BookText,
  BookUser,
  GraduationCap,
  HeartHandshake,
  Newspaper,
  LayoutTemplate,
  Globe,
  Megaphone,
  ShoppingBag,
  BookMarked,
  Wallet,
  Receipt,
  PiggyBank,
  Trophy,
  TriangleAlert,
  Gamepad2,
  Clock,
  ClipboardCheck,
  PieChart,
  Compass,
  Percent,
  Box,
  Building2,
  Map,
  Disc3,
  Shuffle,
  Sparkles,
  UsersRound,
  Store,
  CreditCard,
  TrendingUp,
  Zap,
  IdCard,
  QrCode,
  GraduationCap as SchoolLogoIcon,
  type LucideIcon,
} from "lucide-react"
import type { Permission } from "@/constants/permissions"

interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  /** Permission efektif pengguna (role + jabatan guru); menyaring menu berbasis jabatan. */
  permissions?: Permission[];
  /** Guru berjabatan Wali Kelas aktif: menu Tabungan Siswa. */
  isHomeroom?: boolean;
  /** Guru yang menjadi pembina ekskul aktif: menu Kehadiran Ekstrakurikuler. */
  isExtracurricularCoach?: boolean;
  /** Murid/wali murid yang memiliki keanggotaan ekstrakurikuler aktif pada tahun ajaran aktif. */
  hasExtracurricular?: boolean;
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

export function AppSidebar({
  user,
  permissions = [],
  isHomeroom = false,
  isExtracurricularCoach = false,
  hasExtracurricular = false,
  ...props
}: AppSidebarProps) {
  const pathname = usePathname()

  // Tentukan role berdasarkan prop atau URL path
  const currentRole = user?.role || (pathname.includes("/super-admin") ? "super_admin" : "admin")

  const currentUser = {
    name: user?.name || (currentRole === "super_admin" ? "Super Admin" : "Administrator"),
    email: user?.email || (currentRole === "super_admin" ? "super_admin@sdit-fajar.sch.id" : "admin@sdit-fajar.sch.id"),
    avatar: user?.avatar || null,
    role: currentRole,
  }

  const icon = (Icon: LucideIcon) => <Icon className="size-4" />
  const link = (title: string, url: string, Icon: LucideIcon): NavLink => ({ title, url, icon: icon(Icon) })
  const disabledLink = (
    title: string,
    key: string,
    Icon: LucideIcon,
    badge = "Segera"
  ): NavLink => ({ title, url: key, icon: icon(Icon), disabled: true, badge })
  const group = (
    title: string,
    Icon: LucideIcon,
    items: NavLink[],
    alwaysCollapsible?: boolean
  ): NavGroup => ({ title, icon: icon(Icon), items, alwaysCollapsible })

  // Navigasi Admin Sekolah
  const adminKeuangan = [
    link("Tagihan & Pembayaran", "/dashboard/admin/tagihan", Receipt),
    link("Tabungan Siswa", "/dashboard/tabungan", PiggyBank),
  ]
  const adminGroups = (keuangan: NavLink[]): NavEntry[] => [
    group("Data Master", Database, [
      link("Tahun Ajaran & Periode", "/dashboard/admin/tahun-ajaran", CalendarDays),
      link("Rombel & Kelas", "/dashboard/admin/rombel", School),
      link("Data Tenaga Pendidik", "/dashboard/admin/guru", Users),
      link("Jabatan", "/dashboard/admin/jabatan", BriefcaseBusiness),
      link("Identitas Sekolah", "/dashboard/settings", Settings2),
    ]),
    group(
      "Sarana Prasarana",
      Building2,
      [
        link("Data Sarana Prasarana", "/dashboard/admin/sarana-prasarana", Building2),
        link("Inventaris Barang", "/dashboard/admin/inventaris-barang", Database),
        disabledLink("Peminjaman", "#sarpras-peminjaman", BookOpen),
        disabledLink("Denah Sekolah", "#sarpras-denah", Map),
      ],
      true
    ),
    group("Kesiswaan", GraduationCap, [
      link("Verifikasi SPMB", "/dashboard/admin/spmb", UserCheck),
      link("Data Pokok Murid", "/dashboard/admin/siswa", GraduationCap),
      link("ID Card Siswa", "/dashboard/admin/id-card-siswa", IdCard),
      link("Absensi QR Murid", "/dashboard/absensi-qr", QrCode),
      link("Data Wali Murid", "/dashboard/admin/wali-murid", HeartHandshake),
      link("Siswa Berprestasi", "/dashboard/prestasi", Trophy),
      link("Pelanggaran Siswa", "/dashboard/pelanggaran", TriangleAlert),
    ]),
    group(
      "Ekskul & Kokurikuler",
      Users,
      [
        link("Ekstrakurikuler", "/dashboard/admin/ekstrakurikuler", Users),
        link("Kehadiran Ekstrakurikuler", "/dashboard/ekstrakurikuler/kehadiran", ClipboardCheck),
      ],
      true
    ),
    group("Pembelajaran", BookOpen, [
      link("Mata Pelajaran", "/dashboard/admin/mapel", BookOpen),
      link("Penugasan Mengajar", "/dashboard/admin/penugasan", ShieldCheck),
      link("Jadwal Pelajaran", "/dashboard/jadwal", CalendarDays),
    ]),
    group(
      "Kehadiran Guru",
      UserCheck,
      [
        link("Presensi & Lokasi Guru", "/dashboard/guru/presensi", UserCheck),
        link("Rekap Presensi Guru", "/dashboard/guru/rekap-presensi", FileSpreadsheet),
      ],
      true
    ),
    group(
      "Jadwal Piket",
      ClipboardCheck,
      [
        link("Piket Guru", "/dashboard/piket/guru", UserCheck),
        link("Piket Siswa", "/dashboard/piket/siswa", Users),
      ],
      true
    ),
    group(
      "Manajemen Rapat",
      Users,
      [
        link("Jadwal", "/dashboard/rapat/jadwal", CalendarDays),
        link("Notulen", "/dashboard/rapat/notulen", FileText),
        link("Presensi", "/dashboard/rapat/presensi", UserCheck),
        link("Follow Up", "/dashboard/rapat/follow-up", ClipboardCheck),
      ],
      true
    ),
    group(
      "Game Edukatif",
      Gamepad2,
      [
        link("Matematika Kelas 1", "/dashboard/game-matematika", Gamepad2),
        link("Jam & Kantin (Kls 2)", "/dashboard/game-jam-kantin", Clock),
        link("Perkalian & Pecahan (Kls 3)", "/dashboard/game-perkalian-pecahan", PieChart),
        link("Bangun & Sudut (Kls 4)", "/dashboard/game-bangun-sudut", Compass),
        link("Pecahan & KPK (Kls 5)", "/dashboard/game-pecahan-kpk", Percent),
        link("Ruang 3D & Data (Kls 6)", "/dashboard/game-ruang-data", Box),
      ],
      true
    ),
    group(
      "Alat Pembelajaran",
      Sparkles,
      [
        link("Spin Wheel", "/dashboard/alat-pembelajaran/spin-wheel", Disc3),
        link("Pengacak Siswa", "/dashboard/alat-pembelajaran/pengacak-siswa", Shuffle),
        link("Pilih Pasangan Random", "/dashboard/alat-pembelajaran/pilih-pasangan", UsersRound),
        link("Kahoot!", "/dashboard/alat-pembelajaran/kahoot", Zap),
      ],
      true
    ),
    group("Keuangan", Wallet, keuangan),
    group(
      "Koperasi Sekolah",
      Store,
      [
        link("Manajemen Stok", "/dashboard/koperasi/stok", Database),
        link("Penjualan", "/dashboard/koperasi/penjualan", CreditCard),
        disabledLink("E-Money", "#koperasi-emoney", Wallet),
        link("Laporan Keuangan", "/dashboard/koperasi/laporan", TrendingUp),
      ],
      true
    ),
    group("Informasi", Megaphone, [
      link("Berita Sekolah", "/dashboard/berita", Newspaper),
      link("Pengumuman", "/dashboard/pengumuman", Megaphone),
    ]),
    group(
      "Manajemen Konten",
      LayoutTemplate,
      [
        link("Konten Beranda", "/dashboard/admin/konten", LayoutTemplate),
        link("Profil Manajemen", "/dashboard/admin/profil-manajemen", UsersRound),
      ],
      true
    ),
    link("Buku Tamu", "/dashboard/buku-tamu", BookUser),
    link("SOP Sekolah", "/dashboard/sop-sekolah", FileCheck2),
    link("Dokumentasi", "/dashboard/admin/dokumentasi", BookText),
  ]

  const adminNav: NavEntry[] = [
    link("Dashboard", "/dashboard/admin", LayoutDashboard),
    ...adminGroups(adminKeuangan),
  ]

  // Super admin mewarisi semua halaman admin lewat adminGroups, ditambah grup Sistem.
  const superAdminNav: NavEntry[] = [
    link("Dashboard", "/dashboard/super-admin", LayoutDashboard),
    ...adminGroups([
      ...adminKeuangan,
      link("Pengaturan Pembayaran", "/dashboard/super-admin/pembayaran", Wallet),
    ]),
    group("Sistem", Settings2, [
      link("Manajemen Pengguna", "/dashboard/super-admin/users", Users),
      link("Audit Log", "/dashboard/super-admin/audit-logs", History),
    ]),
  ]

  const teacherNav: NavEntry[] = [
    link("Dashboard", "/dashboard/guru", LayoutDashboard),
    ...(permissions.includes("sop.kelola") || permissions.includes("laporan.lihat_semua")
      ? [link("SOP Sekolah", "/dashboard/sop-sekolah", FileCheck2)]
      : []),
    ...(permissions.includes("buku_tamu.kelola") || permissions.includes("laporan.lihat_semua")
      ? [link("Buku Tamu", "/dashboard/buku-tamu", BookUser)]
      : []),
    group("Pembelajaran", BookOpen, [
      link("Jadwal", "/dashboard/jadwal", CalendarDays),
      link("Materi", "/dashboard/guru/materi", BookOpen),
      link("Tugas & Penilaian", "/dashboard/guru/tugas", ShieldCheck),
      link("Buku Nilai", "/dashboard/guru/nilai", GraduationCap),
      link("Tahsin", "/dashboard/guru/tahsin", BookMarked),
    ]),
    group(
      "Game Edukatif",
      Gamepad2,
      [
        link("Matematika Kelas 1", "/dashboard/game-matematika", Gamepad2),
        link("Jam & Kantin (Kls 2)", "/dashboard/game-jam-kantin", Clock),
        link("Perkalian & Pecahan (Kls 3)", "/dashboard/game-perkalian-pecahan", PieChart),
        link("Bangun & Sudut (Kls 4)", "/dashboard/game-bangun-sudut", Compass),
        link("Pecahan & KPK (Kls 5)", "/dashboard/game-pecahan-kpk", Percent),
        link("Ruang 3D & Data (Kls 6)", "/dashboard/game-ruang-data", Box),
      ],
      true
    ),
    group(
      "Alat Pembelajaran",
      Sparkles,
      [
        link("Spin Wheel", "/dashboard/alat-pembelajaran/spin-wheel", Disc3),
        link("Pengacak Siswa", "/dashboard/alat-pembelajaran/pengacak-siswa", Shuffle),
        link("Pilih Pasangan Random", "/dashboard/alat-pembelajaran/pilih-pasangan", UsersRound),
        link("Kahoot!", "/dashboard/alat-pembelajaran/kahoot", Zap),
      ],
      true
    ),
    group("Kehadiran", UserCheck, [
      link("Presensi Guru", "/dashboard/guru/presensi", CalendarDays),
      link("Presensi Murid", "/dashboard/guru/presensi-siswa", UserCheck),
      link("Absensi QR Murid", "/dashboard/absensi-qr", QrCode),
      link("Perizinan", "/dashboard/guru/perizinan", FileCheck2),
      ...(permissions.includes("laporan.lihat_semua") || permissions.includes("presensi.kelola")
        ? [link("Rekap Presensi Guru", "/dashboard/guru/rekap-presensi", FileSpreadsheet)]
        : []),
    ]),
    group(
      "Jadwal Piket",
      ClipboardCheck,
      [
        link("Piket Guru", "/dashboard/piket/guru", UserCheck),
        ...(isHomeroom || permissions.includes("laporan.lihat_semua")
          ? [link("Piket Siswa", "/dashboard/piket/siswa", Users)]
          : []),
      ],
      true
    ),
    group(
      "Manajemen Rapat",
      Users,
      [
        link("Jadwal", "/dashboard/rapat/jadwal", CalendarDays),
        link("Notulen", "/dashboard/rapat/notulen", FileText),
        link("Presensi", "/dashboard/rapat/presensi", UserCheck),
        link("Follow Up", "/dashboard/rapat/follow-up", ClipboardCheck),
      ],
      true
    ),
    group("Kesiswaan", GraduationCap, [
      link("Siswa Berprestasi", "/dashboard/prestasi", Trophy),
      link("Pelanggaran Siswa", "/dashboard/pelanggaran", TriangleAlert),
    ]),
    ...(isExtracurricularCoach || permissions.includes("laporan.lihat_semua")
      ? [
          group(
            "Ekskul & Kokurikuler",
            Users,
            [
              link(
                "Kehadiran Ekstrakurikuler",
                "/dashboard/ekstrakurikuler/kehadiran",
                ClipboardCheck
              ),
            ],
            true
          ),
        ]
      : []),
    group("Keuangan", Wallet, [
      ...(isHomeroom || permissions.includes("tabungan.lihat") ? [link("Tabungan Siswa", "/dashboard/tabungan", PiggyBank)] : []),
      ...(permissions.includes("keuangan.verifikasi") ? [link("Keuangan", "/dashboard/guru/keuangan", Wallet)] : []),
    ]),
    ...(permissions.includes("keuangan.verifikasi")
      ? [
          group(
            "Koperasi Sekolah",
            Store,
            [
              link("Manajemen Stok", "/dashboard/koperasi/stok", Database),
              link("Penjualan", "/dashboard/koperasi/penjualan", CreditCard),
              disabledLink("E-Money", "#koperasi-emoney", Wallet),
              link("Laporan Keuangan", "/dashboard/koperasi/laporan", TrendingUp),
            ],
            true
          ),
        ]
      : permissions.includes("laporan.lihat_semua")
        ? [
            group(
              "Koperasi Sekolah",
              Store,
              [link("Laporan Keuangan", "/dashboard/koperasi/laporan", TrendingUp)],
              true
            ),
          ]
        : []),
    group("Data Master", Database, [
      ...(permissions.includes("periode.kelola") ? [link("Tahun Ajaran & Periode", "/dashboard/admin/tahun-ajaran", CalendarDays)] : []),
      ...(permissions.includes("jabatan.kelola")
        ? [
            link("Data Tenaga Pendidik", "/dashboard/admin/guru", Users),
            link("Jabatan", "/dashboard/admin/jabatan", BriefcaseBusiness),
          ]
        : []),
    ]),
    ...(permissions.includes("spmb.kelola") ? [link("Verifikasi SPMB", "/dashboard/admin/spmb", UserCheck)] : []),
    group("Informasi", Megaphone, [
      link("Berita Sekolah", "/dashboard/berita", Newspaper),
      link("Pengumuman", "/dashboard/pengumuman", Megaphone),
    ]),
  ]

  const studentNav: NavEntry[] = [
    link("Dashboard", "/dashboard/murid", LayoutDashboard),
    group("Pembelajaran", BookOpen, [
      link("Jadwal", "/dashboard/murid/jadwal", CalendarDays),
      link("Piket Kelas", "/dashboard/piket/siswa", ClipboardCheck),
      link("Materi", "/dashboard/murid/materi", BookOpen),
      link("Tugas Saya", "/dashboard/murid/tugas", ShieldCheck),
      link("Nilai Saya", "/dashboard/murid/nilai", GraduationCap),
      link("Tahsin", "/dashboard/murid/tahsin", BookMarked),
      link("Gabung Kahoot!", "/kahoot", Zap),
    ]),
    group("Kesiswaan", GraduationCap, [
      ...(hasExtracurricular
        ? [link("Ekstrakurikuler", "/dashboard/murid/ekstrakurikuler", Sparkles)]
        : []),
      link("Siswa Berprestasi", "/dashboard/prestasi", Trophy),
      link("Pelanggaran Saya", "/dashboard/pelanggaran", TriangleAlert),
    ]),
    link("Pengumuman", "/dashboard/pengumuman", Megaphone),
  ]

  const parentNav: NavEntry[] = [
    link("Dashboard", "/dashboard/wali-murid", LayoutDashboard),
    link("Data Anak", "/dashboard/wali-murid/anak", GraduationCap),
    group("Pembelajaran", BookOpen, [
      link("Jadwal Anak", "/dashboard/jadwal", CalendarDays),
      link("Piket Kelas Anak", "/dashboard/piket/siswa", ClipboardCheck),
      link("Tugas Anak", "/dashboard/wali-murid/tugas", ShieldCheck),
      link("Nilai Anak", "/dashboard/wali-murid/nilai", BookOpen),
      link("Tahsin Anak", "/dashboard/wali-murid/tahsin", BookMarked),
      link("Presensi Anak", "/dashboard/wali-murid/absensi", CalendarDays),
    ]),
    group("Kesiswaan", GraduationCap, [
      ...(hasExtracurricular
        ? [link("Ekstrakurikuler Anak", "/dashboard/wali-murid/ekstrakurikuler", Sparkles)]
        : []),
      link("Siswa Berprestasi", "/dashboard/prestasi", Trophy),
      link("Pelanggaran Anak", "/dashboard/pelanggaran", TriangleAlert),
    ]),
    group("Keuangan", Wallet, [
      link("Tagihan & Pembayaran", "/dashboard/wali-murid/tagihan", Receipt),
      link("Tabungan Anak", "/dashboard/wali-murid/tabungan", PiggyBank),
    ]),
    link("Pengumuman", "/dashboard/pengumuman", Megaphone),
    link("Marketplace", "/dashboard/wali-murid/marketplace", ShoppingBag),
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
  const mainNavigation = isSuperAdmin ? superAdminNav : isTeacher ? teacherNav : isStudent ? studentNav : isParent ? parentNav : adminNav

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
        <NavMain label="Menu" items={mainNavigation} />
        <NavSecondary items={navSecondary} className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={currentUser} />
      </SidebarFooter>
    </Sidebar>
  )
}
