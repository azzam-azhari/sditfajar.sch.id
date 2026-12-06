import Image from "next/image";
import { Bell, BookOpen, CalendarCheck, Wallet } from "lucide-react";
import { pageMeta } from "@/lib/seo/site";
import { InstallButton } from "./_components/install-button";

export const metadata = pageMeta({
  title: "Download Aplikasi",
  description:
    "Install aplikasi SDIT Fajar di HP atau laptop untuk akses cepat presensi, nilai, tahfidz, pengumuman, dan pembayaran — tanpa Play Store atau App Store.",
  path: "/aplikasi",
});

const FEATURES = [
  { icon: CalendarCheck, label: "Presensi & jadwal" },
  { icon: BookOpen, label: "Nilai & tahfidz" },
  { icon: Bell, label: "Pengumuman sekolah" },
  { icon: Wallet, label: "Info pembayaran" },
];

export default function AplikasiPage() {
  return (
    <section className="flex min-h-[calc(100svh-4rem)] items-center justify-center px-4 py-12 sm:px-6">
      <div className="flex w-full max-w-xl flex-col items-center text-center">
        <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-3xl border border-border bg-white p-3 shadow-sm">
          <Image src="/logo.png" alt="Logo SDIT Fajar" width={80} height={80} className="h-full w-full object-contain" priority />
        </div>

        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Aplikasi SDIT Fajar</h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
          Pasang aplikasi SDIT Fajar di HP atau laptop Anda. Ringan, tanpa Play Store atau App Store, dan selalu
          versi terbaru.
        </p>

        <ul className="mt-8 grid w-full grid-cols-2 gap-3 sm:grid-cols-4">
          {FEATURES.map(({ icon: Icon, label }) => (
            <li
              key={label}
              className="flex flex-col items-center gap-2 rounded-lg border border-border bg-card px-3 py-4 text-xs font-medium text-foreground"
            >
              <Icon className="h-5 w-5 text-primary" />
              {label}
            </li>
          ))}
        </ul>

        <div className="mt-10 flex w-full justify-center">
          <InstallButton />
        </div>

        <p className="mt-6 text-xs text-muted-foreground">
          Untuk guru, murid, dan wali murid. Login memakai akun yang sama dengan situs ini.
        </p>
      </div>
    </section>
  );
}
