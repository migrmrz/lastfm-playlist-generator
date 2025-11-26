'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

import { getBrowserSupabaseClient } from '@/lib/supabaseClient';

function SpotifyCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = getBrowserSupabaseClient();

    function clearHash() {
      if (typeof window === 'undefined') {
        return;
      }

      if (window.location.hash) {
        const nextUrl = `${window.location.pathname}${window.location.search}`;
        window.history.replaceState(null, '', nextUrl);
      }
    }

    async function finalizeAuth() {
      const authError = searchParams.get('error');
      if (authError) {
        router.replace(`/?authError=${encodeURIComponent(authError)}`);
        return;
      }

      try {
        await supabase.auth.getSession();
        clearHash();
        router.replace('/builder');
      } catch (err) {
        console.error('Failed to finalize Spotify OAuth callback', err);
        setError('We could not finish signing you in. Use the back button and try again.');
      }
    }

    finalizeAuth();
  }, [router, searchParams]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 text-center text-slate-200">
      <div className="space-y-2">
        <h1 className="text-lg font-semibold text-slate-50">
          {error ? 'Sign-in failed' : 'Completing Spotify sign-in'}
        </h1>
        <p className="text-sm text-slate-400">
          {error ?? 'Give us a second while we finish linking your accounts.'}
        </p>
      </div>
    </main>
  );
}

export default function SpotifyCallbackPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 text-center text-slate-200">
          <div className="space-y-2">
            <h1 className="text-lg font-semibold text-slate-50">Completing Spotify sign-in</h1>
            <p className="text-sm text-slate-400">Give us a second while we finish linking your accounts.</p>
          </div>
        </main>
      }
    >
      <SpotifyCallbackContent />
    </Suspense>
  );
}
