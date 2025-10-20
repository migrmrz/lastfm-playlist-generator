import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';

import type { Database } from '@/supabase/types';
import { env } from '@/lib/env';
import { getServiceSupabaseClient } from '@/lib/supabaseServerClient';

export async function getLastfmProfileStatus(): Promise<{ hasCredentials: boolean }> {
  const cookieStore = await cookies();
  const supabase = createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
        set() {
          // noop for read path
        },
        remove() {
          // noop for read path
        }
      }
    }
  );

  const {
    data: { user },
    error
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { hasCredentials: false };
  }

  const serviceClient = getServiceSupabaseClient();
  const { data } = await serviceClient
    .from('lastfm_credentials')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle();

  return { hasCredentials: Boolean(data?.user_id) };
}
