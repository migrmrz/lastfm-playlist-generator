'use client';

import { useEffect, useState } from 'react';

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

export function useLastfmProfile(): LastfmProfileState {
  const [loading, setLoading] = useState(true);
  const [hasCredentials, setHasCredentials] = useState(false);
  const [profile, setProfile] = useState<LastfmProfileDetails | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchStatus() {
      try {
        const response = await fetch('/api/profile/lastfm', {
          credentials: 'include'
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
  }, []);

  return { hasCredentials, loading, profile, error };
}
