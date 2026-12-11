import { expect, test } from '@playwright/test';
import { expectPageHealthy, trackPageErrors } from './helpers';

const PUBLIC_PAGES = [
  '/',
  '/profil',
  '/profil/sejarah',
  '/profil/manajemen',
  '/kurikulum',
  '/ekstrakurikuler',
  '/berita',
  '/kontak',
  '/spmb',
  '/spmb/status',
  '/marketplace',
  '/aplikasi',
];

test.describe('halaman publik', () => {
  for (const path of PUBLIC_PAGES) {
    test(`${path} tampil tanpa error`, async ({ page }) => {
      const errors = trackPageErrors(page);
      await expectPageHealthy(page, path);
      expect(errors).toEqual([]);
    });
  }

  // /login tidak punya landmark <main>, jadi diperiksa lewat form-nya.
  test('/login menampilkan form masuk', async ({ page }) => {
    const errors = trackPageErrors(page);
    await page.goto('/login');
    await expect(page.getByLabel('NIS / No. WhatsApp / Email')).toBeVisible();
    await expect(page.locator('#password')).toBeVisible();
    await expect(page.getByRole('button', { name: /masuk/i })).toBeEnabled();
    expect(errors).toEqual([]);
  });

  test('detail berita terbuka dari daftar berita', async ({ page }) => {
    const errors = trackPageErrors(page);
    await page.goto('/berita');
    const firstArticle = page.locator('a[href^="/berita/"]').first();
    test.skip((await firstArticle.count()) === 0, 'belum ada berita terbit di data uji');
    const href = await firstArticle.getAttribute('href');
    await expectPageHealthy(page, href!);
    await expect(page.locator('h1').first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('URL tak dikenal menampilkan halaman 404', async ({ page }) => {
    const response = await page.goto('/halaman-yang-tidak-ada');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: /Halaman Tidak Ditemukan/ })).toBeVisible();
  });
});
