'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';

import { getBrowserSupabaseClient } from '@/lib/supabaseClient';
import { getSpotifyAuthScopes, getSpotifyRedirectUri } from '@/lib/services/spotify';

interface UseAuthSessionState {
  session: Session | null;
  loading: boolean;
  error: string | null;
  signInWithSpotify: () => Promise<void>;
  signOut: () => Promise<void>;
}

export function useAuthSession(): UseAuthSessionState {
  const supabase = getBrowserSupabaseClient();
  type ExtendedSession = Session & {
    provider_token?: string;
    provider_refresh_token?: string;
    access_token?: string;
    expires_at?: number;
    expires_in?: number;
    provider?: {
      scopes?: string;
    };
  };

  const [session, setSession] = useState<ExtendedSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const lastPersistedToken = useRef<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!isMounted) return;
        setSession((data.session as ExtendedSession | null) ?? null);
      })
      .catch((err) => {
        console.error('Failed to get existing session', err);
        if (!isMounted) return;
        setError('Unable to restore session');
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false);
        }
      });

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession((nextSession as ExtendedSession | null) ?? null);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  useEffect(() => {
    if (!session) {
      lastPersistedToken.current = null;
    }
  }, [session]);

  useEffect(() => {
    if (!session?.provider_token || !session.provider_refresh_token) {
      return;
    }

    if (lastPersistedToken.current === session.provider_refresh_token) {
      return;
    }

    const scope = session.provider?.scopes ?? getSpotifyAuthScopes().join(' ');
    const expiresAt = session.expires_at
      ? new Date(session.expires_at * 1000).toISOString()
      : new Date(Date.now() + (session.expires_in ?? 3600) * 1000).toISOString();

    const bearer = session.access_token;

    fetch('/api/auth/store-spotify-tokens', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(bearer ? { Authorization: `Bearer ${bearer}` } : {})
      },
      credentials: 'include',
      body: JSON.stringify({
        accessToken: session.provider_token,
        refreshToken: session.provider_refresh_token,
        expiresAt,
        scope
      })
    })
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to persist tokens: ${res.status}`);
        }
      })
      .catch((err) => {
        console.error('Failed to persist spotify tokens', err);
        setError('Unable to store Spotify tokens. Try reconnecting.');
      });

    lastPersistedToken.current = session.provider_refresh_token;
  }, [session, supabase, setError]);

  const signInWithSpotify = useCallback(async () => {
    setError(null);
    try {
      const origin = window.location.origin;
      const redirectTo = getSpotifyRedirectUri(origin);
      const scopes = getSpotifyAuthScopes();
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: 'spotify',
        options: {
          scopes: scopes.join(' '),
          redirectTo
        }
      });

      if (authError) {
        throw authError;
      }
    } catch (err) {
      console.error('Spotify OAuth failed', err);
      setError('Spotify sign-in failed. Retry in a moment.');
    }
  }, [supabase]);

  const signOut = useCallback(async () => {
    setError(null);
    try {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) {
        throw signOutError;
      }
    } catch (err) {
      console.error('Sign-out failed', err);
      setError('Unable to sign out right now.');
    }
  }, [supabase]);

  return {
    session,
    loading,
    error,
    signInWithSpotify,
    signOut
  };
}
