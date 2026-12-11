/** Dijalankan sekali saat server Next start: gagal cepat bila environment wajib belum diisi. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { publicEnv } = await import('@/lib/env');
  publicEnv();
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('Environment Supabase belum benar: SUPABASE_SERVICE_ROLE_KEY kosong.');
  }
}
