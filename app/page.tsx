import Link from 'next/link';
import { Suspense } from 'react';

import { WelcomePanel } from '@/components/WelcomePanel';

export default function HomePage() {
  return (
    <section className="space-y-8">
      <header className="space-y-4">
        <h1 className="text-3xl font-semibold text-slate-50">Generate playlists that match your listening.</h1>
        <p className="text-base text-slate-300">
          This MVP connects your Last.fm scrobbles with Spotify so you can spin up fresh, auto-curated
          playlists in a few clicks.
        </p>
      </header>
      <Suspense fallback={<p className="text-sm text-slate-300">Preparing your dashboard…</p>}>
        <WelcomePanel />
      </Suspense>
      <div className="space-y-3 text-sm text-slate-400">
        <p>
          Curious how it works? Read the{' '}
          <Link className="underline" href="/docs/architecture">
            architecture notes
          </Link>{' '}
          and follow the contributor guide in <code>AGENTS.md</code>.
        </p>
        <p>
          Ready to contribute? Create a feature branch off <code>dev</code>, keep PRs focused, and cover new
          flows with Jest + Testing Library specs.
        </p>
      </div>
    </section>
  );
}
