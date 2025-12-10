import { NextResponse, type NextRequest } from 'next/server';

import { fetchTopTracks } from '@/lib/services/lastfm';
import {
  addTracksToSpotifyPlaylist,
  createSpotifyPlaylist,
  getSpotifyProfile,
  refreshSpotifyAccessToken,
  searchSpotifyTrackUri
} from '@/lib/services/spotifyPlaylist';
import { decodeStoredSpotifyTokens, upsertEncryptedSpotifyTokens } from '@/lib/services/tokenStore';
import { getServiceSupabaseClient } from '@/lib/supabaseServerClient';
import { LASTFM_RANGE_LABELS, isValidLastfmRange, type LastfmTimeRange } from '@/lib/services/presets';

const TRACK_LIMIT = 30;
const TOKEN_REFRESH_BUFFER_MS = 60 * 1000;

function errorResponse(message: string, status = 400) {
  return NextResponse.json({ error: 'sync_failed', message }, { status });
}

export async function POST(request: NextRequest) {
  const { range } = (await request.json().catch(() => ({}))) as { range?: LastfmTimeRange };

  if (!range || !isValidLastfmRange(range)) {
    return errorResponse('Select a preset range before syncing.', 400);
  }

  const authHeader = request.headers.get('authorization') ?? '';
  const accessToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!accessToken) {
    return errorResponse('You must be signed in to sync playlists.', 401);
  }

  const serviceClient = getServiceSupabaseClient();

  const {
    data: userResponse,
    error: userError
  } = await serviceClient.auth.getUser(accessToken);

  if (userError || !userResponse?.user) {
    return errorResponse('Authentication expired. Sign in again and retry.', 401);
  }

  const userId = userResponse.user.id;

  const { data: credentialsRow } = await serviceClient
    .from('lastfm_credentials')
    .select('username')
    .eq('user_id', userId)
    .maybeSingle();

  if (!credentialsRow?.username) {
    return errorResponse('Connect Last.fm to choose presets and sync playlists.', 400);
  }

  const { data: spotifyTokenRow } = await serviceClient
    .from('spotify_tokens')
    .select('access_token, refresh_token, expires_at, scope')
    .eq('user_id', userId)
    .maybeSingle();

  if (!spotifyTokenRow) {
    return errorResponse('Connect Spotify to finish the sync.', 400);
  }

  try {
    let tokenSet = decodeStoredSpotifyTokens(spotifyTokenRow);
    const expiresIn = new Date(tokenSet.expiresAt).getTime() - Date.now();

    if (expiresIn <= TOKEN_REFRESH_BUFFER_MS) {
      const refreshed = await refreshSpotifyAccessToken(tokenSet.refreshToken);
      tokenSet = {
        accessToken: refreshed.accessToken,
        refreshToken: refreshed.refreshToken,
        expiresAt: refreshed.expiresAt,
        scope: refreshed.scope || tokenSet.scope
      };

      await upsertEncryptedSpotifyTokens(serviceClient, userId, {
        accessToken: tokenSet.accessToken,
        refreshToken: tokenSet.refreshToken,
        expiresAt: tokenSet.expiresAt,
        scope: tokenSet.scope
      });
    }

    const topTracks = await fetchTopTracks({
      username: credentialsRow.username,
      period: range,
      limit: TRACK_LIMIT
    });

    const uris: string[] = [];
    for (const track of topTracks) {
      try {
        const uri = await searchSpotifyTrackUri(tokenSet.accessToken, track.name, track.artist);
        if (uri && !uris.includes(uri)) {
          uris.push(uri);
        }
      } catch (searchError) {
        console.warn('Unable to map track to Spotify', { track }, searchError);
      }
    }

    if (uris.length === 0) {
      return errorResponse(
        'No matching Spotify tracks were found for this preset. Try another time range.',
        422
      );
    }

    const profile = await getSpotifyProfile(tokenSet.accessToken);
    const playlistName = `Last.fm • ${LASTFM_RANGE_LABELS[range]}`;
    const playlistDescription = `Synced from Last.fm on ${new Date().toLocaleDateString()}`;

    const playlist = await createSpotifyPlaylist(tokenSet.accessToken, profile.id, {
      name: playlistName,
      description: playlistDescription,
      isPublic: false
    });

    await addTracksToSpotifyPlaylist(tokenSet.accessToken, playlist.id, uris);

    return NextResponse.json({
      playlistId: playlist.id,
      playlistUrl: playlist.url,
      playlistName: playlist.name,
      trackCount: uris.length,
      range,
      rangeLabel: LASTFM_RANGE_LABELS[range]
    });
  } catch (error) {
    console.error('Playlist sync failed', error);
    return errorResponse('Unable to sync playlist with Spotify. Try again shortly.', 500);
  }
}
