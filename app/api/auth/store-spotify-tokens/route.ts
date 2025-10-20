import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@supabase/supabase-js';

import type { Database } from '@/supabase/types';
import { upsertEncryptedSpotifyTokens } from '@/lib/services/tokenStore';
import { getServiceSupabaseClient } from '@/lib/supabaseServerClient';
import { env } from '@/lib/env';

interface PersistSpotifyRequest {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  scope: string;
}

export async function POST(request: NextRequest) {
  let payload: PersistSpotifyRequest;

  try {
    payload = (await request.json()) as PersistSpotifyRequest;
  } catch (err) {
    return NextResponse.json({ error: 'invalid_payload' }, { status: 400 });
  }

  if (!payload.accessToken || !payload.refreshToken || !payload.expiresAt) {
    return NextResponse.json({ error: 'missing_fields' }, { status: 400 });
  }

  const authHeader = request.headers.get('authorization') ?? '';
  const accessToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!accessToken) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const supabase = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: {
      persistSession: false
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    }
  });

  const {
    data: userData,
    error: userError
  } = await supabase.auth.getUser();

  if (userError || !userData?.user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const serviceClient = getServiceSupabaseClient();

  try {
    await upsertEncryptedSpotifyTokens(serviceClient, userData.user.id, {
      accessToken: payload.accessToken,
      refreshToken: payload.refreshToken,
      expiresAt: payload.expiresAt,
      scope: payload.scope
    });
  } catch (err) {
    console.error('Failed to persist spotify tokens', err);
    return NextResponse.json({ error: 'storage_failed' }, { status: 500 });
  }

  return NextResponse.json({ status: 'ok' });
}
