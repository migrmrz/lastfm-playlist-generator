import { NextResponse, type NextRequest } from 'next/server';

import { createLastfmState } from '@/lib/server/lastfmState';
import { getServiceSupabaseClient } from '@/lib/supabaseServerClient';

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization') ?? '';
  const accessToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!accessToken) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const serviceClient = getServiceSupabaseClient();
  const {
    data: userResponse,
    error: userError
  } = await serviceClient.auth.getUser(accessToken);

  if (userError || !userResponse?.user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const { state, signature } = createLastfmState(userResponse.user.id);

  return NextResponse.json({ state, signature });
}
