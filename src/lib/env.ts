import { z } from 'zod';

/**
 * Environment Supabase yang wajib ada, divalidasi sekali lalu di-cache.
 * Variabel NEXT_PUBLIC_* ditulis literal agar Next dapat menyisipkannya ke bundle browser.
 * Dicek saat server start (src/instrumentation.ts) sehingga konfigurasi yang salah langsung
 * terlihat, bukan diam-diam membuat semua pengguna dianggap belum login.
 */
const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url({ message: 'harus berupa URL' }),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20, { message: 'kosong atau terlalu pendek' }),
});

let cached: { supabaseUrl: string; supabaseAnonKey: string } | null = null;

export function publicEnv(): { supabaseUrl: string; supabaseAnonKey: string } {
  if (cached) return cached;
  const parsed = publicEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
  if (!parsed.success) {
    const detail = parsed.error.issues.map((i) => `${i.path.join('.')} ${i.message}`).join('; ');
    throw new Error(`Environment Supabase belum benar: ${detail}.`);
  }
  cached = {
    supabaseUrl: parsed.data.NEXT_PUBLIC_SUPABASE_URL,
    supabaseAnonKey: parsed.data.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  };
  return cached;
}
