import { NextResponse } from 'next/server';

import { requireAuth } from '@/lib/server/authState';

interface LastfmProfilePayload {
  hasCredentials: boolean;
  profile?: {
    username: string;
    lastSyncedAt: string | null;
  } | null;
}

export async function GET() {
  try {
    const { user, supabase } = await requireAuth();

    const { data, error } = await supabase
      .from('lastfm_credentials')
      .select('username, updated_at, created_at')
      .eq('user_id', user.id)
      .maybeSingle();

    if (error) {
      throw error;
    }

    const payload: LastfmProfilePayload = {
      hasCredentials: Boolean(data?.username),
      profile: data
        ? {
            username: data.username,
            lastSyncedAt: data.updated_at ?? data.created_at ?? null
          }
        : null
    };

    return NextResponse.json(payload);
  } catch (error) {
    if (error instanceof Error && error.message === 'auth_missing') {
      return NextResponse.json({ hasCredentials: false }, { status: 401 });
    }

    console.error('Failed to load Last.fm profile status', error);
    return NextResponse.json({ hasCredentials: false }, { status: 500 });
  }
}
