import { loadEnvConfig } from '@next/env';
import { defineConfig, devices } from '@playwright/test';

/**
 * Smoke test E2E (hanya membaca data): `npm run test:e2e`.
 * Login memakai akun demo seed (tests/accounts.ts) terhadap project Supabase dev di .env.local;
 * jangan arahkan ke produksi. Memakai `next dev` yang sedang jalan, atau menyalakannya sendiri.
 * E2E_BASE_URL mengarahkan tes ke server lain (mis. preview staging) tanpa menyalakan dev server.
 */
loadEnvConfig(process.cwd());

const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // next dev mengompilasi tiap rute saat pertama dibuka; terlalu banyak worker membuatnya lambat.
  workers: process.env.CI ? 2 : 3,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    navigationTimeout: 45_000,
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, dependencies: ['setup'] },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, dependencies: ['setup'] },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: 'npm run dev',
        url: baseURL,
        reuseExistingServer: true,
        timeout: 180_000,
      },
});
