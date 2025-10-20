import { Suspense } from 'react';

import { BuilderContent } from '@/components/BuilderContent';
import { LoadingPanel } from '@/components/LoadingPanel';

export const dynamic = 'force-dynamic';

export default function BuilderPage() {
  return (
    <section className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold text-slate-50">Playlist builder</h1>
        <p className="text-sm text-slate-300">
          Connect Last.fm and Spotify to automatically assemble playlists that mirror your listening
          history. Start with the presets below; more controls will arrive as the generator evolves.
        </p>
      </header>

      <Suspense fallback={<LoadingPanel message="Checking Last.fm connection…" />}>
        <BuilderContent />
      </Suspense>
    </section>
  );
}
