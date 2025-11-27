'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

interface LastfmProfileDetails {
  username: string;
  lastSyncedAt: string | null;
}

interface LastfmProfileState {
  hasCredentials: boolean;
  loading: boolean;
  profile: LastfmProfileDetails | null;
  error: string | null;
}

export function useLastfmProfile(accessToken?: string | null): LastfmProfileState {
  const [loading, setLoading] = useState(true);
  const [hasCredentials, setHasCredentials] = useState(false);
  const [profile, setProfile] = useState<LastfmProfileDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const searchParams = useSearchParams();
  const lastfmSignal = searchParams?.get('lastfm') ?? null;

  useEffect(() => {
    if (!accessToken) {
      setHasCredentials(false);
      setProfile(null);
      setError(null);
      setLoading(false);
      return;
    }

    async function fetchStatus() {
      try {
        setLoading(true);
        const response = await fetch('/api/profile/lastfm', {
          credentials: 'include',
          cache: 'no-store',
          headers: {
            Authorization: `Bearer ${accessToken}`
          }
        });

        if (response.status === 401) {
          setHasCredentials(false);
          setProfile(null);
          setError(null);
          return;
        }

        if (!response.ok) {
          throw new Error('Failed to load Last.fm status');
        }

        const data = (await response.json()) as {
          hasCredentials: boolean;
          profile?: LastfmProfileDetails | null;
        };
        setHasCredentials(data.hasCredentials);
        setProfile(data.profile ?? null);
        setError(null);
      } catch (err) {
        console.error('Unable to check Last.fm status', err);
        setHasCredentials(false);
        setProfile(null);
        setError('Unable to load Last.fm profile.');
      } finally {
        setLoading(false);
      }
    }

    fetchStatus().catch(() => setLoading(false));
  }, [accessToken, lastfmSignal]);

  return { hasCredentials, loading, profile, error };
}
