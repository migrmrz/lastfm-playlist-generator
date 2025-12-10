import { serverEnv } from '@/lib/serverEnv';

interface SpotifyProfileResponse {
  id: string;
  display_name?: string;
  external_urls?: {
    spotify?: string;
  };
}

interface SpotifyPlaylistResponse {
  id: string;
  external_urls?: {
    spotify?: string;
  };
  name: string;
}

interface SpotifySearchResponse {
  tracks?: {
    items: Array<{
      uri: string;
    }>;
  };
}

interface SpotifyTokenRefreshResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  scope?: string;
}

interface SpotifyTokenPayload {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  scope: string;
}

async function spotifyFetch<T>(
  url: string,
  accessToken: string,
  init?: RequestInit & { skipJson?: boolean }
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {})
    }
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Spotify API error ${response.status}: ${errorBody}`);
  }

  if ((init as { skipJson?: boolean } | undefined)?.skipJson) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export async function getSpotifyProfile(accessToken: string) {
  const profile = await spotifyFetch<SpotifyProfileResponse>('https://api.spotify.com/v1/me', accessToken);

  return {
    id: profile.id,
    name: profile.display_name ?? profile.id,
    url: profile.external_urls?.spotify ?? null
  };
}

export async function createSpotifyPlaylist(
  accessToken: string,
  userId: string,
  options: { name: string; description?: string; isPublic?: boolean }
) {
  const payload = {
    name: options.name,
    description: options.description ?? '',
    public: Boolean(options.isPublic)
  };

  const playlist = await spotifyFetch<SpotifyPlaylistResponse>(
    `https://api.spotify.com/v1/users/${encodeURIComponent(userId)}/playlists`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify(payload)
    }
  );

  return {
    id: playlist.id,
    url: playlist.external_urls?.spotify ?? null,
    name: playlist.name
  };
}

function chunk<T>(items: T[], size: number): T[][] {
  const batches: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    batches.push(items.slice(i, i + size));
  }
  return batches;
}

export async function addTracksToSpotifyPlaylist(
  accessToken: string,
  playlistId: string,
  trackUris: string[]
) {
  const batches = chunk(trackUris, 100);
  for (const batch of batches) {
    await spotifyFetch(
      `https://api.spotify.com/v1/playlists/${encodeURIComponent(playlistId)}/tracks`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({ uris: batch })
      }
    );
  }
}

export async function searchSpotifyTrackUri(accessToken: string, trackName: string, artistName: string) {
  const query = `track:${trackName} artist:${artistName}`;
  const params = new URLSearchParams({
    q: query,
    type: 'track',
    limit: '1',
    market: 'from_token'
  });
  const url = `https://api.spotify.com/v1/search?${params.toString()}`;

  const results = await spotifyFetch<SpotifySearchResponse>(url, accessToken);
  const uri = results.tracks?.items?.[0]?.uri ?? null;
  return uri ?? null;
}

export async function refreshSpotifyAccessToken(refreshToken: string): Promise<SpotifyTokenPayload> {
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: refreshToken
  });

  const credentials = Buffer.from(
    `${serverEnv.SPOTIFY_CLIENT_ID}:${serverEnv.SPOTIFY_CLIENT_SECRET}`,
    'utf8'
  ).toString('base64');

  const response = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Spotify token refresh failed: ${errorBody}`);
  }

  const payload = (await response.json()) as SpotifyTokenRefreshResponse;

  const nextRefreshToken = payload.refresh_token ?? refreshToken;
  const scope = payload.scope ?? '';

  return {
    accessToken: payload.access_token,
    refreshToken: nextRefreshToken,
    expiresAt: new Date(Date.now() + payload.expires_in * 1000).toISOString(),
    scope
  };
}
