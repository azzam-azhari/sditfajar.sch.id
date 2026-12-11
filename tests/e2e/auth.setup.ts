import { expect, test as setup } from '@playwright/test';
import { ACCOUNTS } from '../accounts';
import { ROLES, storageStatePath } from './roles';

// Login lewat UI sekali per role, sesi disimpan untuk dipakai tes lain.
for (const role of ROLES) {
  setup(`login ${role.key}`, async ({ page }) => {
    const account = ACCOUNTS[role.account];
    await page.goto('/login');
    await page.getByLabel('NIS / No. WhatsApp / Email').fill(account.email);
    await page.locator('#password').fill(account.password());
    await page.getByRole('button', { name: /masuk/i }).click();

    // Akun yang masih wajib ganti kata sandi tidak bisa dipakai smoke test.
    await page.waitForURL((url) => url.pathname.startsWith('/dashboard') || url.pathname === '/ganti-password', {
      timeout: 45_000,
    });
    expect(new URL(page.url()).pathname, `${role.account} masih wajib ganti kata sandi`).not.toBe('/ganti-password');
    await expect(page).toHaveURL(new RegExp(`${role.home}$`));

    await page.context().storageState({ path: storageStatePath(role) });
  });
}
