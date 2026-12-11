import { expect, test } from '@playwright/test';
import { expectPageHealthy, trackPageErrors } from './helpers';
import { ROLES, storageStatePath } from './roles';

for (const role of ROLES) {
  test.describe(`dashboard ${role.key}`, () => {
    test.use({ storageState: storageStatePath(role) });

    for (const path of role.pages) {
      test(`${path} tampil tanpa error`, async ({ page }) => {
        const errors = trackPageErrors(page);
        await expectPageHealthy(page, path);
        await expect(page).toHaveURL(new RegExp(`${path}$`));
        expect(errors).toEqual([]);
      });
    }
  });
}
