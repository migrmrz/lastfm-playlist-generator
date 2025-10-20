import { decodeSpotifyState, encodeSpotifyState, getSpotifyAuthScopes } from '@/lib/services/spotify';

describe('Spotify service helpers', () => {
  it('encodes and decodes state payloads safely', () => {
    const encoded = encodeSpotifyState({ userId: 'user-123', redirectPath: '/builder' });
    const decoded = decodeSpotifyState(encoded);

    expect(decoded).toEqual({ userId: 'user-123', redirectPath: '/builder' });
  });

  it('returns oauth scopes as a stable array copy', () => {
    const scopes = getSpotifyAuthScopes();
    const mutated = scopes.splice(0, 1);

    expect(mutated.length).toBe(1);
    expect(getSpotifyAuthScopes()).toHaveLength(scopes.length + 1);
  });
});
