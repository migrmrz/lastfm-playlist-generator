'use client';

import { useEffect } from 'react';

export function SpotifyHashRedirect() {
  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const { hash, pathname } = window.location;
    if (!hash || pathname === '/auth/callback/spotify') {
      return;
    }

    const normalizedHash = hash.toLowerCase();
    const hasSpotifyAuthParams =
      normalizedHash.includes('access_token=') || normalizedHash.includes('error=');

    if (!hasSpotifyAuthParams) {
      return;
    }

    window.location.replace(`/auth/callback/spotify${hash}`);
  }, []);

  return null;
}
