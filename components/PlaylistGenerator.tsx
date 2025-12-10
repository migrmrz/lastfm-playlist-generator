'use client';

import { useEffect, useMemo, useState } from 'react';

import { useAuthSession } from '@/hooks/useAuthSession';
import { useLastfmProfile } from '@/hooks/useLastfmProfile';
import {
  LASTFM_RANGE_LABELS,
  LASTFM_TIME_RANGES,
  type LastfmTimeRange
} from '@/lib/services/presets';

function formatLastSynced(timestamp: string | null) {
  if (!timestamp) {
    return 'just now';
  }

  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(new Date(timestamp));
  } catch (error) {
    console.error('Failed to format Last.fm sync time', error);
    return new Date(timestamp).toLocaleString();
  }
}

export function PlaylistGenerator() {
  const { session, signInWithSpotify } = useAuthSession();
  const {
    hasCredentials,
    loading: lastfmStatusLoading,
    profile,
    error: lastfmStatusError
  } = useLastfmProfile(session?.access_token);

  const [range, setRange] = useState<LastfmTimeRange>('1month');
  const [lastfmAuthUrl, setLastfmAuthUrl] = useState<string | null>(null);
  const [lastfmLinkLoading, setLastfmLinkLoading] = useState(false);
  const [syncState, setSyncState] = useState<'idle' | 'syncing' | 'success' | 'error'>('idle');
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncLink, setSyncLink] = useState<string | null>(null);
  const [syncRangeLabel, setSyncRangeLabel] = useState<string | null>(null);

  useEffect(() => {
    if (lastfmStatusLoading) {
      return;
    }

    if (hasCredentials) {
      setLastfmAuthUrl(null);
      setLastfmLinkLoading(false);
      return;
    }

    const accessToken = session?.access_token;
    if (!accessToken) {
      return;
    }

    setLastfmLinkLoading(true);
    fetch('/api/lastfm/login', {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    })
      .then((res) => {
        if (!res.ok) {
          throw new Error('Unable to prepare Last.fm login');
        }
        return res.json();
      })
      .then((data: { state: string; signature: string }) => {
        const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? window.location.origin;
        const callback = `${appUrl}/api/auth/callback/lastfm?state=${data.state}&sig=${data.signature}`;
        const url = new URL('https://www.last.fm/api/auth/');
        url.searchParams.set('api_key', process.env.NEXT_PUBLIC_LASTFM_API_KEY ?? '');
        url.searchParams.set('cb', callback);
        setLastfmAuthUrl(url.toString());
      })
      .catch(() => setLastfmAuthUrl(null))
      .finally(() => setLastfmLinkLoading(false));
  }, [hasCredentials, lastfmStatusLoading, session?.access_token]);

  const lastfmConnectionNotice = useMemo(() => {
    if (lastfmStatusLoading) {
      return 'Checking Last.fm connection…';
    }

    if (hasCredentials && profile) {
      return `Connected as ${profile.username}. Last synced ${formatLastSynced(profile.lastSyncedAt)}.`;
    }

    if (!hasCredentials) {
      return 'Last.fm is not connected. Link your account to unlock personalized presets.';
    }

    return null;
  }, [hasCredentials, lastfmStatusLoading, profile]);

  const spotifyConnected = Boolean(session);
  const spotifyProfileName =
    (session?.user?.user_metadata?.full_name as string | undefined) ??
    (session?.user?.user_metadata?.name as string | undefined) ??
    (session?.user?.email as string | undefined) ??
    'Spotify account';

  async function handleSync() {
    if (!session?.access_token) {
      setSyncState('error');
      setSyncMessage('Sign in with Spotify before syncing.');
      return;
    }

    if (!hasCredentials) {
      setSyncState('error');
      setSyncMessage('Connect Last.fm to select presets for syncing.');
      return;
    }

    setSyncState('syncing');
    setSyncMessage('Syncing playlist with Spotify…');
    setSyncLink(null);
    setSyncRangeLabel(null);

    try {
      const response = await fetch('/api/playlist/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ range })
      });

      const payload = (await response.json().catch(() => ({}))) as {
        playlistUrl?: string;
        playlistName?: string;
        trackCount?: number;
        rangeLabel?: string;
        message?: string;
      };

      if (!response.ok) {
        throw new Error(payload?.message ?? 'Unable to sync playlist with Spotify.');
      }

      setSyncState('success');
      setSyncMessage(
        payload.playlistName
          ? `${payload.playlistName} is ready on Spotify.`
          : 'Playlist synced with Spotify.'
      );
      setSyncLink(payload.playlistUrl ?? null);
      setSyncRangeLabel(payload.rangeLabel ?? LASTFM_RANGE_LABELS[range]);
    } catch (err) {
      console.error('Failed to sync playlist', err);
      setSyncState('error');
      setSyncMessage(
        err instanceof Error ? err.message : 'Unable to sync playlist with Spotify right now.'
      );
    }
  }

  const showPulse = syncState === 'syncing';
  const disableSync = !spotifyConnected || !hasCredentials || syncState === 'syncing';

  return (
    <section className="space-y-8">
      <header className="space-y-2">
        <p className="text-xs uppercase tracking-[0.3em] text-slate-500">Playlist builder</p>
        <h2 className="text-3xl font-semibold text-slate-50">Connect your source and destination</h2>
        <p className="text-sm text-slate-300">
          Last.fm presets feed into Spotify today, with room for additional destinations in the future.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="relative overflow-hidden rounded-3xl border border-slate-800 bg-slate-950/50 p-6 shadow-2xl shadow-black/40">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs uppercase tracking-[0.3em] text-slate-500">Source</p>
              <h3 className="text-2xl font-semibold text-slate-50">Last.fm library</h3>
              <p className="text-sm text-slate-400">
                Choose a preset, then authenticate once to stream your scrobbles.
              </p>
            </div>
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-red-500/30 bg-gradient-to-br from-red-500/20 to-red-600/10 text-2xl text-red-400">
              ♫
            </div>
          </div>

          <div className="mt-6 space-y-2">
            <button
              type="button"
              className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition ${
                hasCredentials
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                  : 'border-red-500/40 bg-red-500/10 text-red-200 hover:border-red-400'
              }`}
              onClick={() => {
                if (!hasCredentials && lastfmAuthUrl) {
                  window.location.href = lastfmAuthUrl;
                }
              }}
              disabled={hasCredentials || lastfmLinkLoading || !lastfmAuthUrl}
            >
              <span>{hasCredentials ? 'Connected to Last.fm' : 'Connect Last.fm'}</span>
              {hasCredentials ? (
                <span aria-hidden="true">✓</span>
              ) : (
                <span className="text-xs uppercase tracking-widest">
                  {lastfmLinkLoading ? 'Preparing…' : 'Authenticate'}
                </span>
              )}
            </button>
            <p className="text-xs text-slate-400">{lastfmConnectionNotice}</p>
          </div>

          <div className="mt-8 space-y-3">
            <div className="flex items-center justify-between text-xs uppercase tracking-[0.3em] text-slate-500">
              <span>Preset</span>
              <span className="text-slate-400">Same set as the classic builder</span>
            </div>
            <div className="relative">
              <select
                className="w-full appearance-none rounded-2xl border border-slate-800 bg-slate-900/60 px-4 py-4 text-base font-medium text-slate-100 shadow-inner shadow-black/40 focus:border-emerald-400 focus:outline-none"
                value={range}
                onChange={(event) => setRange(event.target.value as LastfmTimeRange)}
              >
                {LASTFM_TIME_RANGES.map((option) => (
                  <option key={option} value={option} className="bg-slate-900 text-slate-100">
                    {LASTFM_RANGE_LABELS[option]}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-slate-500">
                ▼
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Presets include 7, 30, 90, 180, 365 days, or all-time listening windows.
            </p>
          </div>

          {lastfmStatusError ? (
            <div className="mt-6 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-200">
              {lastfmStatusError}
            </div>
          ) : null}
        </div>

        <div className="relative overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/60 p-6 shadow-2xl shadow-black/40">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs uppercase tracking-[0.3em] text-slate-500">Destination</p>
              <h3 className="text-2xl font-semibold text-slate-50">Spotify</h3>
              <p className="text-sm text-slate-400">
                Review the connection and trigger a sync whenever you are ready.
              </p>
            </div>
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/20 to-emerald-400/10 text-3xl text-emerald-300">
              ♬
            </div>
          </div>

          <div className="mt-6 space-y-2">
            <button
              type="button"
              className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition ${
                spotifyConnected
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                  : 'border-slate-600 bg-slate-800 text-slate-200 hover:border-emerald-400'
              }`}
              onClick={() => {
                if (!spotifyConnected) {
                  signInWithSpotify().catch(() => {
                    setSyncState('error');
                    setSyncMessage('Unable to start Spotify authentication.');
                  });
                }
              }}
              disabled={spotifyConnected}
            >
              <span>{spotifyConnected ? `Connected as ${spotifyProfileName}` : 'Connect Spotify'}</span>
              <span className="text-xs uppercase tracking-widest">
                {spotifyConnected ? 'Ready' : 'Authenticate'}
              </span>
            </button>
            {!spotifyConnected ? (
              <p className="text-xs text-slate-400">
                Sign in with Spotify to store encrypted tokens and sync playlists.
              </p>
            ) : null}
          </div>

          <div className="mt-8 space-y-3">
            <div className="flex items-center justify-between text-xs uppercase tracking-[0.3em] text-slate-500">
              <span>Sync queue</span>
              <span className="text-slate-400">{LASTFM_RANGE_LABELS[range]}</span>
            </div>
            <button
              type="button"
              className={`w-full rounded-2xl px-4 py-4 text-center text-base font-semibold text-emerald-950 shadow-lg shadow-emerald-900/40 transition ${
                disableSync
                  ? 'cursor-not-allowed bg-slate-800 text-slate-500'
                  : 'bg-gradient-to-r from-emerald-400 to-emerald-500 hover:brightness-110'
              }`}
              onClick={handleSync}
              disabled={disableSync}
            >
              {syncState === 'syncing' ? 'Syncing…' : 'Sync to Spotify'}
            </button>
            <p className="text-xs text-slate-400">
              A live playlist will be created on your Spotify account using your selected Last.fm preset.
            </p>
          </div>

          {syncMessage ? (
            <div
              className={`mt-6 rounded-2xl border p-4 text-sm ${
                syncState === 'success'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                  : syncState === 'error'
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                  : 'border-slate-700 bg-slate-800 text-slate-200'
              }`}
            >
              <p>{syncMessage}</p>
              {syncLink ? (
                <a
                  className="mt-2 inline-flex items-center text-xs font-semibold text-emerald-200 underline"
                  href={syncLink}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open playlist in Spotify
                </a>
              ) : null}
              {syncRangeLabel ? (
                <p className="mt-1 text-xs uppercase tracking-wide text-slate-400">
                  Range synced: {syncRangeLabel}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      <div className="hidden flex-col items-center justify-center space-y-2 lg:flex">
        <div className="sync-bridge" data-active={showPulse}>
          <span className="sync-bridge-dash" />
          <span className="sync-bridge-pulse" />
        </div>
        {showPulse ? (
          <p className="text-sm font-medium text-emerald-200">Sync in progress…</p>
        ) : null}
      </div>
    </section>
  );
}
