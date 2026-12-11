import fs from 'node:fs';
import path from 'node:path';

/**
 * Akun demo dari supabase/migration/seed/seed.sql (project Supabase dev).
 * Dipakai integration test (Vitest) dan smoke test E2E (Playwright).
 */

/** Murid & wali sasaran di seed demo: Ahmad Fajar (NIS 123456789) dan walinya. */
export const TARGET_STUDENT_NIS = '123456789';

let cachedSeedPassword: string | undefined;

/** Kata sandi akun demo: TEST_SEED_PASSWORD bila sudah diganti, selain itu dibaca dari seed. */
export function seedPassword(): string {
  const fromEnv = process.env.TEST_SEED_PASSWORD;
  if (fromEnv) return fromEnv;
  if (cachedSeedPassword) return cachedSeedPassword;
  const sql = fs.readFileSync(path.resolve('supabase/migration/seed/seed.sql'), 'utf8');
  const match = sql.match(/crypt\('([^']+)'/);
  if (!match) throw new Error('Kata sandi seed tidak ditemukan; set TEST_SEED_PASSWORD.');
  cachedSeedPassword = match[1];
  return cachedSeedPassword;
}

export const ACCOUNTS = {
  superAdmin: { email: 'superadmin@sditfajar.sch.id', password: () => seedPassword() },
  admin: { email: 'admin@sditfajar.sch.id', password: () => seedPassword() },
  /** Guru dengan jabatan wali kelas & koordinator tahfidz. */
  guruSiti: { email: 'ustsiti@sditfajar.sch.id', password: () => seedPassword() },
  /** Guru tanpa jabatan. */
  guruAzzam: { email: 'azzam@sditfajar.sch.id', password: () => seedPassword() },
  muridQa: { email: `${TARGET_STUDENT_NIS}@siswa.sdit-fajar.sch.id`, password: () => seedPassword() },
  waliQa: { email: '089517795206@wali.sdit-fajar.sch.id', password: () => seedPassword() },
} as const;

export type AccountKey = keyof typeof ACCOUNTS;
