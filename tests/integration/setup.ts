import fs from 'node:fs';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

if (!url || !anonKey || !serviceKey) {
  throw new Error('Integration test butuh NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY di .env.local.');
}

/**
 * Tes memakai akun & data dari supabase/migration/seed/seed.sql (project Supabase dev).
 * Kata sandi akun demo dibaca dari seed itu; set TEST_SEED_PASSWORD bila sudah diganti.
 */
function seedPassword(): string {
  const fromEnv = process.env.TEST_SEED_PASSWORD;
  if (fromEnv) return fromEnv;
  const sql = fs.readFileSync(path.resolve('supabase/migration/seed/seed.sql'), 'utf8');
  const match = sql.match(/crypt\('([^']+)'/);
  if (!match) throw new Error('Kata sandi seed tidak ditemukan; set TEST_SEED_PASSWORD.');
  return match[1];
}

/** Murid & wali sasaran IDOR: Ahmad Fajar (NIS 123456789) dan walinya di seed demo. */
export const TARGET_STUDENT_NIS = '123456789';

const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

export const service: SupabaseClient = createClient(url, serviceKey, noSession);
export const anon: SupabaseClient = createClient(url, anonKey, noSession);

export const ACCOUNTS = {
  admin: { email: 'admin@sditfajar.sch.id', password: () => seedPassword() },
  guruSiti: { email: 'ustsiti@sditfajar.sch.id', password: () => seedPassword() },
  guruAzzam: { email: 'azzam@sditfajar.sch.id', password: () => seedPassword() },
  muridQa: { email: `${TARGET_STUDENT_NIS}@siswa.sdit-fajar.sch.id`, password: () => seedPassword() },
  waliQa: { email: '089517795206@wali.sdit-fajar.sch.id', password: () => seedPassword() },
} as const;

export type AccountKey = keyof typeof ACCOUNTS;

/** Client ber-sesi untuk satu akun (RLS berlaku penuh, sama seperti browser). */
export async function signIn(key: AccountKey): Promise<SupabaseClient> {
  const client = createClient(url, anonKey, noSession);
  const { email, password } = ACCOUNTS[key];
  const { error } = await client.auth.signInWithPassword({ email, password: password() });
  if (error) throw new Error(`Login ${key} gagal: ${error.message}`);
  return client;
}

/**
 * Akun penyerang sementara (murid tanpa nilai, wali tanpa anak) dibuat lewat service role,
 * agar tes tidak bergantung pada kata sandi akun nyata yang bisa diganti pemiliknya.
 * Wajib dihapus dengan removeTempUsers() di afterAll.
 */
export interface TempUser { id: string; client: SupabaseClient }

export async function createTempUser(role: 'murid' | 'wali_murid' | 'guru'): Promise<TempUser> {
  const tag = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const email = `qa-attacker-${role}-${tag}@test.sdit-fajar.invalid`;
  const password = `Qa!${tag}xY`;
  const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) throw new Error(`Gagal membuat akun uji ${role}: ${error?.message}`);
  const id = data.user.id;
  const { error: pErr } = await service.from('profiles').upsert({
    id, name: `QA Attacker ${role}`, email, login_identifier: email, role, is_active: true, must_change_password: false,
  });
  if (pErr) throw new Error(`Gagal membuat profil uji: ${pErr.message}`);
  const domain = role === 'murid'
    ? await service.from('students').insert({ profile_id: id, nis: `QAX${tag}` })
    : role === 'guru'
      ? await service.from('teachers').insert({ profile_id: id, nuptk: tag.padEnd(16, '0').slice(0, 16) })
      : await service.from('parents').insert({ profile_id: id });
  if (domain.error) throw new Error(`Gagal membuat data domain uji: ${domain.error.message}`);
  const client = createClient(url, anonKey, noSession);
  const signedIn = await client.auth.signInWithPassword({ email, password });
  if (signedIn.error) throw new Error(`Login akun uji gagal: ${signedIn.error.message}`);
  return { id, client };
}

export async function removeTempUsers(users: TempUser[]): Promise<void> {
  for (const u of users) {
    await service.from('students').delete().eq('profile_id', u.id);
    await service.from('parents').delete().eq('profile_id', u.id);
    await service.from('teachers').delete().eq('profile_id', u.id);
    await service.from('profiles').delete().eq('id', u.id);
    await service.auth.admin.deleteUser(u.id);
  }
}

/** ID data milik murid & wali sasaran yang menjadi sasaran uji IDOR. */
export async function qaFixtures() {
  const { data: student } = await service.from('students').select('id').eq('nis', TARGET_STUDENT_NIS).single();
  if (!student) throw new Error(`Murid sasaran (NIS ${TARGET_STUDENT_NIS}) tidak ditemukan. Jalankan supabase/migration/seed/seed.sql.`);
  const sid = student.id as string;
  const [paidInvoice, submission, proof, material, regDoc] = await Promise.all([
    service.from('payment_invoices').select('id').eq('student_id', sid).eq('status', 'paid').limit(1).maybeSingle(),
    service.from('assignment_submissions').select('id, assignment_id').eq('student_id', sid).limit(1).maybeSingle(),
    service.from('payment_proofs').select('id, file_path').limit(1).maybeSingle(),
    service.from('materials').select('id, file_path, teacher_id, subject_id, classroom_id, semester_id').limit(1).maybeSingle(),
    service.from('student_registration_documents').select('file_path').not('file_path', 'is', null).limit(1).maybeSingle(),
  ]);
  return {
    studentId: sid,
    paidInvoiceId: paidInvoice.data?.id as string | undefined,
    submission: submission.data as { id: string; assignment_id: string } | null,
    proof: proof.data as { id: string; file_path: string } | null,
    material: material.data as {
      id: string; file_path: string | null; teacher_id: string; subject_id: string; classroom_id: string; semester_id: string;
    } | null,
    regDocPath: regDoc.data?.file_path as string | undefined,
  };
}
