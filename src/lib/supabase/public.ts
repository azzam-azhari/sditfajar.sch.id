import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { publicEnv } from '@/lib/env';
import type { Database } from '@/types/database.types';

/**
 * Stateless Supabase client for public data fetching.
 * Uses NEXT_PUBLIC_SUPABASE_ANON_KEY without reading or writing cookies,
 * making it safe to use inside Next.js 16 'use cache' functions.
 */
export function createPublicClient() {
  const { supabaseUrl, supabaseAnonKey } = publicEnv();

  return createSupabaseClient<Database>(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
