'use client';

import Link from 'next/link';

import { useAuthSession } from '@/hooks/useAuthSession';
import { useLastfmProfile } from '@/hooks/useLastfmProfile';

export function WelcomePanel() {
  const { session, loading, error } = useAuthSession();
  const {
    hasCredentials: lastfmConnected,
    loading: lastfmLoading,
    profile: lastfmProfile,
    error: lastfmError
  } = useLastfmProfile(session?.access_token);

  if (loading) {
    return <p className="text-sm text-slate-300">Checking your session…</p>;
  }

  if (error) {
    return <p className="text-sm text-rose-400">{error}</p>;
  }

  if (!session) {
    return (
      <div className="space-y-4">
        <p className="text-base text-slate-200">
          Connect Spotify to generate playlists from your Last.fm scrobbles. We only store encrypted
          tokens and essential profile metadata in Supabase.
        </p>
        <p className="text-sm text-slate-400">
          Need help? Review the onboarding checklist in{' '}
          <Link className="underline" href="https://github.com/migrmrz/lastfm-playlist-generator/wiki">
            the project wiki
          </Link>
          .
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-base text-slate-200">
        Welcome back, <span className="font-semibold">{session.user.user_metadata?.name ?? 'listener'}</span>!
      </p>
      <p className="text-sm text-slate-300">
        Head to the playlist builder to choose time ranges, filters, and export options.
      </p>
      <div className="space-y-1 text-xs text-slate-400">
        <p>
          {lastfmLoading
            ? 'Checking Last.fm connection…'
            : lastfmConnected
              ? `Last.fm connected as ${lastfmProfile?.username ?? 'your account'}.`
              : 'Last.fm is not connected yet. Link it in the builder to personalize your presets.'}
        </p>
        {lastfmProfile?.lastSyncedAt ? (
          <p>Last synced {new Date(lastfmProfile.lastSyncedAt).toLocaleString()}.</p>
        ) : null}
        {lastfmError ? <p className="text-rose-400">{lastfmError}</p> : null}
      </div>
      <Link
        href="/builder"
        className="inline-flex w-max items-center gap-2 rounded-full bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 shadow-lg shadow-emerald-900/40 transition hover:bg-emerald-400"
      >
        Open playlist builder →
      </Link>
    </div>
  );
}
