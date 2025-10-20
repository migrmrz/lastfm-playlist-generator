# lastfm-playlist-generator

MVP for generating Spotify playlists from Last.fm scrobbles using Next.js (App Router) and Supabase.

## Quick Start
1. Install dependencies: `npm install`
2. Copy environment template: `cp config/.env.example .env.local` and fill in Supabase + Spotify credentials
3. Run Next.js in dev mode: `npm run dev`
4. Optionally launch the Supabase local stack: `supabase start`

Additional setup, including migrations, row-level security, and staging validation steps, lives in `docs/supabase-setup.md`.
