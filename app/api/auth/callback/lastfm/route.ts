import { NextResponse, type NextRequest } from 'next/server';
import { revalidatePath } from 'next/cache';

import { exchangeTokenForSession } from '@/lib/services/lastfm';
import { verifyLastfmState } from '@/lib/server/lastfmState';
import { getServiceSupabaseClient } from '@/lib/supabaseServerClient';

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const token = url.searchParams.get('token');
  const state = url.searchParams.get('state');
  const signature = url.searchParams.get('sig');
  const origin = url.origin;

  if (!token || !state || !signature) {
    return NextResponse.redirect(`${origin}/builder?lastfm=missing_token`);
  }

  const statePayload = verifyLastfmState(state, signature);

  if (!statePayload) {
    return NextResponse.redirect(`${origin}/builder?lastfm=session_missing`);
  }

  try {
    const { sessionKey, username } = await exchangeTokenForSession(token);

    const serviceClient = getServiceSupabaseClient();
    const { error } = await serviceClient
      .from('lastfm_credentials')
      .upsert(
        {
          user_id: statePayload.userId,
          username,
          session_key: sessionKey
        },
        { onConflict: 'user_id' }
      );

    if (error) {
      throw error;
    }

    revalidatePath('/builder');

    // Attach the Supabase session as a cookie so the redirected page sees it.
    const response = NextResponse.redirect(`${origin}/builder?lastfm=connected`);

    const {
      data: { session }
    } = await serviceClient.auth.getSession();

    if (session?.access_token) {
      response.cookies.set('lastfm-access-token', session.access_token, {
        path: '/',
        httpOnly: false,
        sameSite: 'lax'
      });
    }

    return response;
  } catch (err) {
    console.error('Last.fm callback failed', err);
    return NextResponse.redirect(`${origin}/builder?lastfm=failed`);
  }
}
