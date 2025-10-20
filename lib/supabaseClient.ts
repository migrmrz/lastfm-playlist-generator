import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { env } from './env';

let browserClient: SupabaseClient | null = null;

export function getBrowserSupabaseClient() {
  if (!browserClient) {
    browserClient = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        detectSessionInUrl: true
      }
    });
  }

  return browserClient;
}
