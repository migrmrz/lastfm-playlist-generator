import { NextResponse, type NextRequest } from 'next/server';

import { fetchTopTracks } from '@/lib/services/lastfm';
import { getServiceSupabaseClient } from '@/lib/supabaseServerClient';

const RANGE_LABELS: Record<string, string> = {
  '7day': 'Last 7 days',
  '1month': 'Last 30 days',
  '3month': 'Last 90 days',
  '6month': 'Last 180 days',
  '12month': 'Last 365 days',
  overall: 'All time'
};

export async function POST(request: NextRequest) {
  const { range } = (await request.json().catch(() => ({}))) as { range?: string };

  if (!range || !(range in RANGE_LABELS)) {
    return NextResponse.json({ error: 'invalid_range' }, { status: 400 });
  }

  const authHeader = request.headers.get('authorization') ?? '';
  const accessToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!accessToken) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const serviceClient = getServiceSupabaseClient();
  const {
    data: userResponse,
    error: userError
  } = await serviceClient.auth.getUser(accessToken);

  if (userError || !userResponse?.user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const { data: credentials } = await serviceClient
    .from('lastfm_credentials')
    .select('username')
    .eq('user_id', userResponse.user.id)
    .maybeSingle();

  if (!credentials?.username) {
    return NextResponse.json({
      preview:
        'Last.fm account not connected. We will fall back to Spotify recent plays or curated charts until you authorize Last.fm.',
      tracks: []
    });
  }

  try {
    const tracks = await fetchTopTracks({ username: credentials.username, period: range, limit: 10 });

    const previewLines = tracks.slice(0, 5).map((track, index) => {
      const rank = index + 1;
      return `${rank}. ${track.artist} – ${track.name} (${track.playcount} plays)`;
    });

    return NextResponse.json({
      preview: `Top tracks for ${RANGE_LABELS[range]}\n${previewLines.join('\n')}`,
      tracks
    });
  } catch (err) {
    console.error('Failed to fetch top tracks from Last.fm', err);
    return NextResponse.json({
      preview:
        'Unable to reach Last.fm right now. We can still seed your playlist with Spotify listening history or global charts as a fallback.',
      tracks: []
    });
  }
}
