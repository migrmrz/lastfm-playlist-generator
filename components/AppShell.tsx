import Link from 'next/link';
import { Suspense, type ReactNode } from 'react';

import { SiteHeader } from './SiteHeader';
import { SpotifyHashRedirect } from './SpotifyHashRedirect';

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Suspense fallback={null}>
        <SpotifyHashRedirect />
      </Suspense>
      <Suspense fallback={null}>
        <SiteHeader />
      </Suspense>
      <main className="mx-auto w-full max-w-4xl px-6 py-12">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6 shadow-lg shadow-slate-900/40">
          {children}
        </div>
      </main>
      <footer className="border-t border-slate-800 bg-slate-950/80 py-6 text-center text-xs uppercase tracking-wide text-slate-500">
        last.fm playlist generator MVP
      </footer>
    </div>
  );
}
