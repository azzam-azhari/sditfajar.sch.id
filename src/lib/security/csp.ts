/**
 * CSP ketat berbasis nonce untuk halaman dashboard (semuanya dirender dinamis, jadi nonce per
 * request bisa disuntikkan Next.js ke script framework). Halaman publik yang statis tetap memakai
 * header dasar di next.config.ts karena nonce memaksa render dinamis.
 *
 * Satu-satunya script inline di luar kendali Next.js adalah script anti-kedip tema dari
 * next-themes (dipasang root layout tanpa nonce). Script itu diizinkan lewat hash-nya.
 * Bila next-themes di-upgrade atau props ThemeProvider di src/app/layout.tsx diubah, hash
 * berubah: tema sempat berkedip dan console mencatat pelanggaran CSP. Hitung ulang hash
 * (sha256 dari isi script, base64) dari HTML `next dev` dan `next start`, lalu perbarui di bawah.
 * Isi script berbeda antara dev (tidak di-minify) dan produksi (di-minify), jadi ada dua hash.
 */
const NEXT_THEMES_SCRIPT_HASHES = {
  development: 'sha256-rbbnijHn7DZ6ps39myQ3cVQF1H+U/PJfHh5ei/Q2kb8=',
  production: 'sha256-n46vPwSWuMC0W703pBofImv82Z26xo4LXymv0E9caPk=',
};

export function createNonce(): string {
  return btoa(crypto.randomUUID());
}

export function dashboardCsp(nonce: string, isDev = process.env.NODE_ENV === 'development'): string {
  const supabaseOrigin = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin : '';
  return [
    "default-src 'self'",
    // 'unsafe-eval' hanya di dev: React memakai eval untuk stack error server di browser.
    `script-src 'self' 'nonce-${nonce}' '${NEXT_THEMES_SCRIPT_HASHES[isDev ? 'development' : 'production']}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ''}`,
    // Atribut style inline (Radix, sonner) tidak bisa memakai nonce.
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${supabaseOrigin}`.trim(),
    "frame-src 'self' https://www.youtube-nocookie.com",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}
