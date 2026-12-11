import { expect, type Page } from '@playwright/test';

// Judul error boundary (error.tsx dashboard & publik) dan halaman 404.
const BROKEN_PAGE = /Terjadi Kendala Memuat Halaman|Halaman Tidak Ditemukan/;

// Pesan console yang berasal dari lingkungan dev, bukan dari aplikasi.
const IGNORED_CONSOLE = [/Download the React DevTools/i, /\[HMR\]/, /\[Fast Refresh\]/, /favicon/i];

/** Kumpulkan error console & uncaught exception selama tes. */
export function trackPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    if (IGNORED_CONSOLE.some((re) => re.test(text))) return;
    errors.push(`console: ${text}`);
  });
  return errors;
}

/** Buka halaman dan pastikan: status < 400, tidak jatuh ke error boundary/404, tanpa scroll horizontal. */
export async function expectPageHealthy(page: Page, path: string) {
  const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
  expect(response?.status(), `status ${path}`).toBeLessThan(400);
  await page.waitForLoadState('load');
  await expect(page.getByRole('heading', { name: BROKEN_PAGE })).toHaveCount(0);
  await expect(page.locator('main, [role="main"]').first()).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, `scroll horizontal di ${path}`).toBeLessThanOrEqual(1);
}
