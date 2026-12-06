import type { MetadataRoute } from "next";
import { SCHOOL } from "@/lib/seo/site";

/** Manifest PWA: membuat situs bisa diinstall sebagai aplikasi (lihat halaman /aplikasi). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/dashboard",
    name: SCHOOL.name,
    short_name: SCHOOL.name,
    description: `Aplikasi ${SCHOOL.name} untuk guru, murid, dan wali murid.`,
    lang: "id",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#2563eb",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
