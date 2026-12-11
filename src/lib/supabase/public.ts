import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { publicEnv } from '@/lib/env';

/**
 * Stateless Supabase client for public data fetching.
 * Uses NEXT_PUBLIC_SUPABASE_ANON_KEY without reading or writing cookies,
 * making it safe to use inside Next.js 16 'use cache' functions.
 */
export function createPublicClient() {
  const { supabaseUrl, supabaseAnonKey } = publicEnv();

  return createSupabaseClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
