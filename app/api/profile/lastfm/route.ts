import { NextResponse, type NextRequest } from 'next/server';

import type { Database } from '@/supabase/types';
import { getServiceSupabaseClient } from '@/lib/supabaseServerClient';

interface LastfmProfilePayload {
  hasCredentials: boolean;
  profile?: {
    username: string;
    lastSyncedAt: string | null;
  } | null;
}

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization') ?? '';
  const accessToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!accessToken) {
    return NextResponse.json({ hasCredentials: false }, { status: 401 });
  }

  try {
    const serviceClient = getServiceSupabaseClient();
    const {
      data: userResponse,
      error: userError
    } = await serviceClient.auth.getUser(accessToken);

    if (userError || !userResponse?.user) {
      return NextResponse.json({ hasCredentials: false }, { status: 401 });
    }

    const { data, error } = await serviceClient
      .from('lastfm_credentials')
      .select('username, updated_at, created_at')
      .eq('user_id', userResponse.user.id)
      .maybeSingle();

    if (error) {
      throw error;
    }

    type LastfmCredentialRow = Pick<
      Database['public']['Tables']['lastfm_credentials']['Row'],
      'username' | 'updated_at' | 'created_at'
    >;

    const credential = data as LastfmCredentialRow | null;

    const payload: LastfmProfilePayload = {
      hasCredentials: Boolean(credential?.username),
      profile: credential
        ? {
            username: credential.username,
            lastSyncedAt: credential.updated_at ?? credential.created_at ?? null
          }
        : null
    };

    return NextResponse.json(payload);
  } catch (error) {
    console.error('Failed to load Last.fm profile status', error);
    return NextResponse.json({ hasCredentials: false }, { status: 500 });
  }
}
