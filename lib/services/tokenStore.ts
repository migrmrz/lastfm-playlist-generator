import type { SupabaseClient } from '@supabase/supabase-js';

import { decryptToken, encryptToken } from '@/lib/crypto/tokenCipher';

interface SpotifyTokenPayload {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  scope: string;
}

export async function upsertEncryptedSpotifyTokens(
  client: SupabaseClient,
  userId: string,
  payload: SpotifyTokenPayload
): Promise<void> {
  const encrypted = {
    access_token: encryptToken(payload.accessToken),
    refresh_token: encryptToken(payload.refreshToken),
    expires_at: payload.expiresAt,
    scope: payload.scope,
    user_id: userId
  };

  const { error } = await client.from('spotify_tokens').upsert(encrypted, { onConflict: 'user_id' });

  if (error) {
    throw error;
  }
}

export function decodeStoredSpotifyTokens(row: {
  access_token: string;
  refresh_token: string;
  expires_at: string;
  scope: string;
}) {
  return {
    accessToken: decryptToken(row.access_token),
    refreshToken: decryptToken(row.refresh_token),
    expiresAt: row.expires_at,
    scope: row.scope
  };
}
