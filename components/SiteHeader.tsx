'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';

import { useAuthSession } from '@/hooks/useAuthSession';

import { AuthModal } from './AuthModal';

export function SiteHeader() {
  const searchParams = useSearchParams();
  const hasAuthError = Boolean(searchParams.get('authError'));
  const { session, error, signInWithSpotify, signOut } = useAuthSession();
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    if (session) {
      setIsModalOpen(false);
    }
  }, [session]);

  useEffect(() => {
    if (hasAuthError && !session) {
      setIsModalOpen(true);
    }
  }, [hasAuthError, session]);

  const cta = useMemo(() => {
    if (!session) {
      return (
        <button
          type="button"
          className="rounded-full border border-emerald-400 px-4 py-2 text-sm font-semibold text-emerald-300 transition hover:bg-emerald-500 hover:text-emerald-950"
          onClick={() => setIsModalOpen(true)}
        >
          Login
        </button>
      );
    }

    return (
      <div className="flex items-center gap-3">
        <span className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-300">
          {session.user.email ?? session.user.id}
        </span>
        <button
          type="button"
          className="rounded-full border border-slate-700 px-4 py-2 text-sm text-slate-200 transition hover:bg-slate-800"
          onClick={signOut}
        >
          Sign out
        </button>
      </div>
    );
  }, [session, signOut]);

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-4">
          <Link href="/" className="text-lg font-semibold text-slate-50">
            last.fm playlist generator
          </Link>
          {cta}
        </div>
      </header>

      {!session ? (
        <AuthModal
          open={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSpotify={signInWithSpotify}
          error={error}
        />
      ) : null}
    </>
  );
}
