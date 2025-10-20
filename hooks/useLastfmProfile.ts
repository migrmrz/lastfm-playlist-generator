'use client';

import { useEffect, useState } from 'react';

interface LastfmProfileState {
  hasCredentials: boolean;
  loading: boolean;
}

export function useLastfmProfile(): LastfmProfileState {
  const [loading, setLoading] = useState(true);
  const [hasCredentials, setHasCredentials] = useState(false);

  useEffect(() => {
    async function fetchStatus() {
      try {
        const response = await fetch('/api/profile/lastfm');

        if (!response.ok) {
          throw new Error('Failed to load Last.fm status');
        }

        const data = (await response.json()) as { hasCredentials: boolean };
        setHasCredentials(data.hasCredentials);
      } catch (err) {
        console.error('Unable to check Last.fm status', err);
        setHasCredentials(false);
      } finally {
        setLoading(false);
      }
    }

    fetchStatus().catch(() => setLoading(false));
  }, []);

  return { hasCredentials, loading };
}
