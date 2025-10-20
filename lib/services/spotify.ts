interface SpotifyAuthState {
  readonly userId: string;
  readonly redirectPath?: string;
}

const DEFAULT_SCOPES = [
  'playlist-modify-public',
  'playlist-modify-private',
  'user-read-email',
  'user-read-private'
] as const;

function resolveScopes(): string[] {
  const envScopes = process.env.SPOTIFY_SCOPES;
  if (!envScopes) {
    return [...DEFAULT_SCOPES];
  }

  return envScopes
    .split(',')
    .map((scope) => scope.trim())
    .filter(Boolean);
}

const SPOTIFY_SCOPES = resolveScopes();

function encode(data: string): string {
  if (typeof globalThis.btoa === 'function') {
    return globalThis.btoa(data);
  }

  const buffer = (globalThis as unknown as { Buffer?: typeof Buffer }).Buffer;

  if (!buffer) {
    throw new Error('Base64 encoding is not supported in this environment.');
  }

  return buffer.from(data, 'utf8').toString('base64');
}

function decode(encoded: string): string {
  if (typeof globalThis.atob === 'function') {
    return globalThis.atob(encoded);
  }

  const buffer = (globalThis as unknown as { Buffer?: typeof Buffer }).Buffer;

  if (!buffer) {
    throw new Error('Base64 decoding is not supported in this environment.');
  }

  return buffer.from(encoded, 'base64').toString('utf8');
}

export function getSpotifyAuthScopes(): string[] {
  return [...SPOTIFY_SCOPES];
}

export function encodeSpotifyState(state: SpotifyAuthState): string {
  return encode(JSON.stringify(state));
}

export function decodeSpotifyState(serialized: string): SpotifyAuthState | null {
  try {
    const parsed = JSON.parse(decode(serialized)) as SpotifyAuthState;

    if (!parsed.userId) {
      return null;
    }

    return parsed;
  } catch (error) {
    console.error('Failed to decode Spotify auth state', error);
    return null;
  }
}

export function getSpotifyRedirectUri(origin: string): string {
  const fallback = '/api/auth/callback/spotify';
  return `${origin.replace(/\/$/, '')}${fallback}`;
}
