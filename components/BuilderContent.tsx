import { PlaylistGenerator } from '@/components/PlaylistGenerator';
import { getLastfmProfileStatus } from '@/lib/server/lastfm';

export async function BuilderContent() {
  const { hasCredentials } = await getLastfmProfileStatus();

  return <PlaylistGenerator hasLastfmCredentials={hasCredentials} />;
}
