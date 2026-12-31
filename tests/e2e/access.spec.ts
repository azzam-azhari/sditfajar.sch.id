import { expect, test } from '@playwright/test';
import { ROLES, storageStatePath } from './roles';

const roleByKey = (key: string) => ROLES.find((r) => r.key === key)!;

test.describe('tamu (belum login)', () => {
  for (const path of ['/dashboard', '/dashboard/admin', '/dashboard/admin/dokumentasi', '/dashboard/admin/konten', '/dashboard/admin/profil-manajemen', '/dashboard/murid/nilai', '/dashboard/tabungan', '/dashboard/berita', '/dashboard/game-matematika', '/dashboard/game-jam-kantin', '/dashboard/game-perkalian-pecahan', '/dashboard/game-bangun-sudut', '/dashboard/game-pecahan-kpk', '/dashboard/game-ruang-data', '/ganti-password']) {
    test(`${path} dialihkan ke /login`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL((url) => url.pathname === '/login' && url.searchParams.get('redirectTo') === path);
    });
  }

  test('/api/import/template menolak tamu (401)', async ({ request }) => {
    const response = await request.get('/api/import/template?type=siswa');
    expect(response.status()).toBe(401);
  });

  test('login dengan kata sandi salah ditolak', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('NIS / No. WhatsApp / Email').fill('admin@sditfajar.sch.id');
    await page.locator('#password').fill('kata-sandi-salah-e2e');
    await page.getByRole('button', { name: /masuk/i }).click();
    await expect(page.getByRole('alert').or(page.locator('[data-sonner-toast]')).first()).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });
});

/** Rute yang harus menolak role tertentu: role dikembalikan ke dashboard-nya sendiri. */
const FORBIDDEN: Record<string, string[]> = {
  admin: ['/dashboard/super-admin', '/dashboard/guru', '/dashboard/murid', '/dashboard/wali-murid'],
  // Guru tanpa izin keuangan/SPMB/jabatan: halaman berbasis permission itu ikut ditolak.
  guru: [
    '/dashboard/super-admin/users',
    '/dashboard/admin',
    '/dashboard/admin/siswa',
    '/dashboard/admin/dokumentasi',
    '/dashboard/admin/konten',
    '/dashboard/admin/profil-manajemen',
    '/dashboard/guru/keuangan',
    '/dashboard/admin/spmb',
    '/dashboard/admin/guru',
    '/dashboard/admin/jabatan',
    '/dashboard/murid',
  ],
  murid: ['/dashboard/super-admin', '/dashboard/admin', '/dashboard/admin/dokumentasi', '/dashboard/admin/konten', '/dashboard/admin/profil-manajemen', '/dashboard/guru', '/dashboard/wali-murid', '/dashboard/tabungan', '/dashboard/berita', '/dashboard/game-matematika', '/dashboard/game-jam-kantin', '/dashboard/game-perkalian-pecahan', '/dashboard/game-bangun-sudut', '/dashboard/game-pecahan-kpk', '/dashboard/game-ruang-data'],
  'wali-murid': ['/dashboard/super-admin', '/dashboard/admin/tagihan', '/dashboard/admin/dokumentasi', '/dashboard/admin/konten', '/dashboard/admin/profil-manajemen', '/dashboard/guru', '/dashboard/murid', '/dashboard/tabungan', '/dashboard/berita', '/dashboard/game-matematika', '/dashboard/game-jam-kantin', '/dashboard/game-perkalian-pecahan', '/dashboard/game-bangun-sudut', '/dashboard/game-pecahan-kpk', '/dashboard/game-ruang-data'],
};

for (const [key, paths] of Object.entries(FORBIDDEN)) {
  const role = roleByKey(key);
  test.describe(`penjaga akses: ${key}`, () => {
    test.use({ storageState: storageStatePath(role) });

    test('/dashboard dan /login mengarah ke dashboard role', async ({ page }) => {
      await page.goto('/dashboard');
      await expect(page).toHaveURL(new RegExp(`${role.home}$`));
      await page.goto('/login');
      await expect(page).toHaveURL(new RegExp(`${role.home}$`));
    });

    for (const path of paths) {
      test(`${path} ditolak`, async ({ page }) => {
        await page.goto(path);
        await expect(page).toHaveURL(new RegExp(`${role.home}$`));
      });
    }
  });
}
