'use client';

import { useEffect, useMemo, useState } from 'react';

import { useAuthSession } from '@/hooks/useAuthSession';
import { useLastfmProfile } from '@/hooks/useLastfmProfile';

type TimeRange =
  | '7day'
  | '1month'
  | '3month'
  | '6month'
  | '12month'
  | 'overall';

const RANGE_LABELS: Record<TimeRange, string> = {
  '7day': 'Last 7 days',
  '1month': 'Last 30 days',
  '3month': 'Last 90 days',
  '6month': 'Last 180 days',
  '12month': 'Last 365 days',
  overall: 'All time'
};

const RANGE_OPTIONS: TimeRange[] = ['7day', '1month', '3month', '6month', '12month', 'overall'];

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
  const { session } = useAuthSession();
  const {
    hasCredentials,
    loading: lastfmStatusLoading,
    profile,
    error: lastfmStatusError
  } = useLastfmProfile(session?.access_token);
  const [range, setRange] = useState<TimeRange>('1month');
  const [status, setStatus] = useState<'idle' | 'loading' | 'error' | 'success'>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const [lastfmAuthUrl, setLastfmAuthUrl] = useState<string | null>(null);
  const [lastfmLinkLoading, setLastfmLinkLoading] = useState(false);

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

  async function handleGenerate() {
    setStatus('loading');
    setMessage(null);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json'
      };

      if (session?.access_token) {
        headers.Authorization = `Bearer ${session.access_token}`;
      }

      const response = await fetch('/api/playlist/preview', {
        method: 'POST',
        headers,
        body: JSON.stringify({ range })
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error ?? 'Unknown error');
      }

      const data = (await response.json()) as { preview: string };

      setStatus('success');
      setMessage(data.preview);
    } catch (err) {
      console.error('Failed to generate playlist preview', err);
      setStatus('error');
      setMessage(
        hasCredentials
          ? 'Unable to fetch top tracks automatically. Try again in a moment.'
          : 'Fetching from Last.fm is unavailable. Connect your account or use Spotify recent plays as fallback.'
      );
    }
  }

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

  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold text-slate-50">Top tracks playlist</h2>
        <p className="text-sm text-slate-300">
          Generate a Spotify playlist from your Last.fm profile using preset listening windows. Once
          connected, we’ll pull the top tracks and create a draft playlist ready for review.
        </p>
        <p className="text-xs uppercase tracking-wide text-slate-400">
          Selected range: <span className="text-emerald-300">{RANGE_LABELS[range]}</span>
        </p>
      </div>

      <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium text-slate-200">Select listening window</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {RANGE_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={range === option}
                className={`rounded-lg border px-4 py-2 text-sm transition focus:outline-none focus:ring-2 focus:ring-emerald-500/70 $
                  {range === option
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100 shadow-lg shadow-emerald-900/40'
                    : 'border-slate-700 text-slate-300 hover:border-emerald-400 hover:bg-slate-800/60 hover:text-emerald-100'}`}
                onClick={() => setRange(option)}
              >
                {RANGE_LABELS[option]}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            className="w-full rounded-full bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 shadow-lg shadow-emerald-900/40 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
            onClick={handleGenerate}
            disabled={status === 'loading'}
          >
            {status === 'loading' ? 'Generating…' : 'Generate playlist preview'}
          </button>

          {!hasCredentials ? (
            <button
              type="button"
              className="w-full rounded-full border border-slate-600 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-emerald-400 hover:text-emerald-200 disabled:cursor-not-allowed disabled:text-slate-500"
              onClick={() => lastfmAuthUrl && (window.location.href = lastfmAuthUrl)}
              disabled={lastfmLinkLoading || !lastfmAuthUrl}
            >
              {lastfmLinkLoading ? 'Loading Last.fm link…' : 'Connect Last.fm'}
            </button>
          ) : null}
        </div>

        {lastfmConnectionNotice ? (
          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3 text-xs uppercase tracking-wide text-slate-300">
            {lastfmConnectionNotice}
          </div>
        ) : null}

        {lastfmStatusError ? (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-200">
            {lastfmStatusError}
          </div>
        ) : null}

        {status === 'success' && message ? (
          <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-200">
            {message}
          </div>
        ) : null}
        {status === 'error' && message ? (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-200">
            {message}
          </div>
        ) : null}
        {!hasCredentials ? (
          <div className="space-y-2 text-xs text-slate-400">
            <p>
              Connect Last.fm to use your personal top tracks. Until then, we can seed playlists with
              Spotify recent plays or global charts as a fallback.
            </p>
            <p className="text-amber-300">
              Make sure your Last.fm account has public listening history so we can retrieve the
              presets shown above.
            </p>
          </div>
        ) : null}
      </div>
    </section>
  );
}
