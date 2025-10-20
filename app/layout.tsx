import type { Metadata } from 'next';
import { AppShell } from '@/components/AppShell';

import './globals.css';

export const metadata: Metadata = {
  title: 'Last.fm Playlist Generator',
  description: 'Generate dynamic Spotify playlists from your Last.fm listening history.'
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
