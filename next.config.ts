import type { NextConfig } from "next";

/**
 * Header keamanan untuk semua route (Fase 8). CSP ketat berbasis nonce dipasang proxy khusus
 * /dashboard (src/lib/security/csp.ts); halaman publik statis hanya memakai frame-ancestors.
 */
const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(self), payment=(), usb=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
];

const nextConfig: NextConfig = {
  // Build verifikasi lokal bisa diarahkan ke folder lain agar tidak menimpa .next milik `next dev`.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  // Hanya berlaku di `next dev`: izinkan aset/HMR diakses lewat tunnel ngrok bila dikonfigurasi di env.
  allowedDevOrigins: process.env.NGROK_DEV_ORIGIN ? [process.env.NGROK_DEV_ORIGIN] : [],
  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      // Dashboard, login, dan ganti password mendapat CSP lengkap berbasis nonce dari proxy; jangan ditimpa header ini.
      {
        source: "/((?!dashboard|login|ganti-password).*)",
        headers: [{ key: "Content-Security-Policy", value: "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'" }],
      },
      // Service worker PWA: jangan di-cache agar pembaruan langsung terpakai.
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
  // URL lama SPMB dipindah ke /spmb; tautan lama & hasil mesin pencari tetap diarahkan.
  async redirects() {
    return [
      { source: "/pendaftaran", destination: "/spmb", permanent: true },
      { source: "/pendaftaran/:path*", destination: "/spmb/:path*", permanent: true },
      { source: "/dashboard/admin/pendaftaran", destination: "/dashboard/admin/spmb", permanent: true },
      { source: "/dashboard/admin/berita", destination: "/dashboard/berita", permanent: true },
      { source: "/dashboard/admin/berita/:path*", destination: "/dashboard/berita/:path*", permanent: true },
    ];
  },
  /* config options here */
  experimental: {
    agentFeedback: process.env.NODE_ENV === "development",
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },
  images: {
    // Foto sementara dari Unsplash (halaman publik). Hanya host ini yang diizinkan.
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      // Thumbnail video YouTube untuk YoutubeFacade.
      { protocol: "https", hostname: "i.ytimg.com", pathname: "/vi/**" },
    ],
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
