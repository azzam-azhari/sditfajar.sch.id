"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { ThemeToggle } from "@/components/common/theme-toggle"
import Link from "next/link"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { AcademicYearSelect, type AcademicYearOption } from "@/components/academic-year-select"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"

const ROLE_SEGMENTS = ["super-admin", "admin", "guru", "murid", "wali-murid"]

const SEGMENT_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  "super-admin": "Super Admin",
  admin: "Admin",
  guru: "Guru",
  murid: "Murid",
  "wali-murid": "Wali Murid",
  users: "Manajemen Pengguna",
  roles: "Jabatan Guru",
  settings: "Identitas Sekolah",
  "audit-logs": "Audit Log",
  pembayaran: "Pembayaran",
  spmb: "Verifikasi SPMB",
  "tahun-ajaran": "Tahun Ajaran & Periode",
  "sarana-prasarana": "Data Sarana Prasarana",
  "inventaris-barang": "Inventaris Barang",
  "sop-sekolah": "SOP Sekolah",
  "buku-tamu": "Buku Tamu",
  ekstrakurikuler: "Ekstrakurikuler",
  kehadiran: "Kehadiran Ekstrakurikuler",
  piket: "Jadwal Piket",
  rapat: "Manajemen Rapat",
  notulen: "Notulen",
  "follow-up": "Follow Up",
  dokumentasi: "Dokumentasi",
  konten: "Konten Beranda",
  "profil-manajemen": "Profil Manajemen",
  rombel: "Rombel & Kelas",
  mapel: "Mata Pelajaran",
  penugasan: "Penugasan Mengajar",
  siswa: "Data Murid",
  berita: "Berita Sekolah",
  tagihan: "Tagihan & Pembayaran",
  materi: "Materi",
  tugas: "Tugas",
  nilai: "Nilai",
  presensi: "Presensi",
  "presensi-siswa": "Presensi Murid",
  tahsin: "Tahsin",
  tahfidz: "Tahsin",
  keuangan: "Keuangan",
  jadwal: "Jadwal",
  pengumuman: "Pengumuman",
  marketplace: "Marketplace",
  kuitansi: "Kuitansi",
  anak: "Data Anak",
  absensi: "Presensi Anak",
  profil: "Profil Saya",
  "game-matematika": "Game Matematika",
  "game-jam-kantin": "Jam & Kantin Kejujuran",
  "game-perkalian-pecahan": "Kebun & Dapur Berbagi",
  "game-bangun-sudut": "Arsitek & Taman Sekolah",
  "game-pecahan-kpk": "Dapur & Koperasi Cermat",
  "game-ruang-data": "Studio 3D & Data Sekolah",
  "alat-pembelajaran": "Alat Pembelajaran",
  "spin-wheel": "Spin Wheel",
  "pengacak-siswa": "Pengacak Siswa",
  "pilih-pasangan": "Pilih Pasangan Random",
  kahoot: "Kahoot!",
  koperasi: "Koperasi Sekolah",
  stok: "Manajemen Stok",
  penjualan: "Penjualan",
  laporan: "Laporan Keuangan",
}

function labelFor(segment: string): string {
  if (SEGMENT_LABELS[segment]) return SEGMENT_LABELS[segment]
  // Segmen dinamis (UUID / angka / id panjang) tampil sebagai "Detail".
  if (/^[0-9a-f-]{8,}$/i.test(segment) || /\d/.test(segment)) return "Detail"
  const text = decodeURIComponent(segment).replace(/-/g, " ")
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function buildCrumbs(pathname: string): { href: string; label: string }[] {
  const segments = pathname.split("/").filter(Boolean)
  const crumbs = segments.map((segment, i) => {
    const prev = i > 0 ? segments[i - 1] : null
    let label = labelFor(segment)
    if (prev === "piket" && segment === "guru") label = "Piket Guru"
    if (prev === "piket" && segment === "siswa") label = "Piket Siswa"
    if (prev === "rapat" && segment === "jadwal") label = "Jadwal Rapat"
    if (prev === "rapat" && segment === "notulen") label = "Notulen"
    if (prev === "rapat" && segment === "presensi") label = "Presensi"
    if (prev === "rapat" && segment === "follow-up") label = "Follow Up"
    if (prev === "wali-murid" && segment === "ekstrakurikuler") label = "Ekstrakurikuler Anak"
    if (prev === "wali-murid" && (segment === "tahsin" || segment === "tahfidz")) label = "Tahsin Anak"
    return {
      href: "/" + segments.slice(0, i + 1).join("/"),
      label,
    }
  })
  // /dashboard/<role>/... → mulai dari role; root role tampil "<Role> › Dashboard".
  if (segments[0] === "dashboard" && ROLE_SEGMENTS.includes(segments[1])) {
    const rest = crumbs.slice(1)
    if (rest.length === 1) rest.push({ href: rest[0].href, label: "Dashboard" })
    return rest
  }
  return crumbs
}

export function SiteHeader({
  academicYears,
  semesterLabel,
  user,
}: {
  academicYears?: AcademicYearOption[]
  semesterLabel?: string | null
  user?: { name: string; avatar?: string | null }
}) {
  const pathname = usePathname()
  const crumbs = buildCrumbs(pathname)
  const initials = user?.name
    ? user.name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((n) => n[0])
        .join("")
        .toUpperCase()
    : "SD"

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b rounded-t-xl print:hidden">
      <div className="flex w-full min-w-0 items-center px-3 sm:px-4 lg:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <SidebarTrigger className="-ml-1 shrink-0" />
          <Separator
            orientation="vertical"
            className="mx-1 shrink-0 sm:mx-2 data-vertical:h-4 data-vertical:self-center"
          />
          <Breadcrumb className="min-w-0">
            <BreadcrumbList className="flex-nowrap">
              {crumbs.map((crumb, i) => {
                const isLast = i === crumbs.length - 1
                return (
                  <React.Fragment key={`${crumb.href}-${i}`}>
                    {i > 0 && <BreadcrumbSeparator className="hidden md:block" />}
                    <BreadcrumbItem className={isLast ? "min-w-0" : "hidden md:inline-flex"}>
                      {isLast ? (
                        <BreadcrumbPage className="truncate font-medium">{crumb.label}</BreadcrumbPage>
                      ) : (
                        <BreadcrumbLink asChild>
                          <Link href={crumb.href}>{crumb.label}</Link>
                        </BreadcrumbLink>
                      )}
                    </BreadcrumbItem>
                  </React.Fragment>
                )
              })}
            </BreadcrumbList>
          </Breadcrumb>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {academicYears && <AcademicYearSelect years={academicYears} semesterLabel={semesterLabel} />}
          <ThemeToggle />
          {user && (
            <Link
              href="/dashboard/profil"
              aria-label="Profil Saya"
              title="Profil Saya"
              className="md:hidden rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Avatar className="size-8 border border-border/80">
                <AvatarImage src={user.avatar || undefined} alt={user.name} className="object-cover" />
                <AvatarFallback className="bg-primary/10 text-primary text-xs font-medium">
                  {initials}
                </AvatarFallback>
              </Avatar>
            </Link>
          )}
        </div>
      </div>
    </header>
  )
}
