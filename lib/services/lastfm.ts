import crypto from 'node:crypto';

import { serverEnv } from '@/lib/serverEnv';

const API_ROOT = 'https://ws.audioscrobbler.com/2.0/';

interface LastfmSessionResponse {
  session?: {
    key: string;
    name: string;
  };
  error?: number;
  message?: string;
}

interface LastfmTrack {
  name: string;
  artist: {
    name: string;
  };
  playcount: string;
  url: string;
}

interface LastfmTopTracksResponse {
  toptracks?: {
    track: LastfmTrack[];
  };
  error?: number;
  message?: string;
}

function buildSignature(params: Record<string, string>): string {
  const concatenated = Object.keys(params)
    .sort()
    .map((key) => `${key}${params[key]}`)
    .join('');

  const signatureBase = concatenated + serverEnv.LASTFM_SHARED_SECRET;

  return crypto
    .createHash('md5')
    .update(signatureBase)
    .digest('hex');
}

async function callLastfm<T>(params: Record<string, string>): Promise<T> {
  const url = new URL(API_ROOT);
  Object.entries({ format: 'json', ...params }).forEach(([key, value]) => {
    url.searchParams.set(key, value);
  });

  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      'User-Agent': 'lastfm-playlist-generator/0.1.0'
    }
  });

  if (!response.ok) {
    const text = await response.text();
    let message = text;
    try {
      const parsed = JSON.parse(text) as { message?: string };
      if (parsed?.message) {
        message = parsed.message;
      }
    } catch (error) {
      // ignore json parse errors
    }

    throw new Error(`Last.fm request failed with status ${response.status}: ${message}`);
  }

  return (await response.json()) as T;
}

export async function exchangeTokenForSession(token: string) {
  const params = {
    api_key: serverEnv.LASTFM_API_KEY,
    method: 'auth.getSession',
    token
  };

  const apiSig = buildSignature(params);
  const data = await callLastfm<LastfmSessionResponse>({ ...params, api_sig: apiSig });

  if (!data.session?.key || !data.session?.name) {
    throw new Error(data.message ?? 'Failed to obtain Last.fm session');
  }

  return {
    sessionKey: data.session.key,
    username: data.session.name
  };
}

export async function fetchTopTracks({
  username,
  period,
  limit = 20
}: {
  username: string;
  period: string;
  limit?: number;
}) {
  const params = {
    method: 'user.gettoptracks',
    user: username,
    api_key: serverEnv.LASTFM_API_KEY,
    period,
    limit: String(limit)
  };

  const data = await callLastfm<LastfmTopTracksResponse>(params);

  if (!data.toptracks?.track?.length) {
    throw new Error(data.message ?? 'No top tracks available');
  }

  return data.toptracks.track.map((track) => ({
    name: track.name,
    artist: track.artist.name,
    playcount: Number(track.playcount ?? '0'),
    url: track.url
  }));
}
