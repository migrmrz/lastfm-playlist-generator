import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { env } from './env';
import { serverEnv } from './serverEnv';

let serviceClient: SupabaseClient | null = null;

export function getServiceSupabaseClient() {
  if (!serviceClient) {
    serviceClient = createClient(env.NEXT_PUBLIC_SUPABASE_URL, serverEnv.SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        persistSession: false
      }
    });
  }

  return serviceClient;
}
