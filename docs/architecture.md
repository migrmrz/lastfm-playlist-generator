# Architecture Overview

## System Goals
- Convert a listener’s Last.fm activity into curated Spotify playlists with minimal friction.
- Persist only the secrets required (encrypted Spotify tokens, minimal profile metadata) while keeping long-term design open to additional providers such as Google or enterprise SSO.
- Maintain a production-ready structure from day one so the codebase can scale with new playlist builders, analytics, and auth flows.

## High-Level Topology
- **Next.js App Router (Frontend + Edge Runtime):** Serves the UI, handles client-side session restoration, and orchestrates user flows. Key entry is `app/page.tsx`, wrapped in `app/layout.tsx` and `components/AppShell.tsx` to provide global styling and navigation.
- **Supabase Platform:** Provides Postgres + Row Level Security (RLS), Supabase Auth, and storage for encrypted OAuth credentials. The Supabase CLI (`supabase/config.toml`) syncs schema changes. Spotify tokens live in `public.spotify_tokens`; Last.fm session keys + usernames live in `public.lastfm_credentials`.
- **External APIs:** Spotify OAuth for authentication and playlist manipulation (future), Last.fm API (to be integrated with its own callback under `/api/auth/callback/lastfm` and signed using the Last.fm shared secret). The `lib/services/` directory houses provider-specific logic.

```
Browser <-> Next.js (app router, server actions, API routes)
           |                    |
           |                    \-- Supabase Auth (session exchange)
           |                             |
           |                             \-- Supabase Postgres (spotify_tokens table)
           \
            \-- External providers (Spotify today, Last.fm soon)
```

## Key Modules & Responsibilities
- `components/`: Presentational React components (header, shells, and panels). They compose Tailwind utility classes and respond to auth state.
- `hooks/useAuthSession.ts`: Client hook that wraps Supabase browser client, restores sessions, and kicks off Spotify OAuth with scoped permissions and state.
- `lib/`: Shared logic.
  - `env.ts` & `serverEnv.ts`: Validate required environment variables for browser/server contexts.
  - `supabaseClient.ts` & `supabaseServerClient.ts`: Lazily instantiate Supabase clients (anon + service role) tailored for runtime.
  - `services/spotify.ts`: Stateless helpers for OAuth state encoding, redirect URIs, and scope management.
  - `services/spotifyServer.ts`: Server-side helper to exchange authorization codes for Spotify access/refresh tokens.
  - `services/tokenStore.ts`: Persists encrypted Spotify tokens into Supabase.
  - `crypto/tokenCipher.ts`: AES-256-GCM encryption utilities using `TOKENS_ENCRYPTION_KEY`.
- `app/(api)/status/route.ts`: Lightweight health endpoint for observability pings.
- `components/SpotifyHashRedirect.tsx`: Detects when Supabase dumps Spotify tokens in the URL hash (e.g., on `/`) and reroutes the browser through `/auth/callback/spotify` so the flow can complete.
- `app/auth/callback/spotify/page.tsx`: Client transition page that lets Supabase finalize the OAuth hash and then routes to `/builder` (or back home with an error).
- `supabase/migrations/`: SQL migrations establishing tables, triggers, and RLS policies.
- `tests/`: Jest environment with unit specs in `tests/lib` and placeholder integration suites under `tests/integration`.

## Data Flow
1. Visitor hits `/` and loads `HomePage`, which renders `WelcomePanel`.
2. `useAuthSession` requests existing session via Supabase. If not authenticated, user clicks “Connect Spotify.”
3. The hook composes OAuth state (`encodeSpotifyState`) and calls `supabase.auth.signInWithOAuth`. Spotify authenticates the user and redirects back to `/auth/callback/spotify`.
4. The Spotify callback exchanges the auth code (`supabase.auth.exchangeCodeForSession`), retrieves provider tokens, encrypts them, and stores them in `public.spotify_tokens`.
5. Last.fm authentication redirects through `/api/auth/callback/lastfm`, which calls `auth.getSession` on the Last.fm API and upserts the session key + username into `public.lastfm_credentials`.
6. `/api/playlist/preview` combines both stores: it checks the signed-in Supabase user, looks up their Last.fm credentials, fetches top tracks via `user.gettoptracks`, and returns the preview. If credentials are missing or the API fails, it responds with guidance/fallback messaging.

## Security Posture
- Environment variables defined in `config/.env.example`; server-only secrets validated via `serverEnv`. Developers generate a base64-encoded 32-byte `TOKENS_ENCRYPTION_KEY` and supply provider secrets (Spotify client secret, Last.fm shared secret) only on the server.
- Encrypted token storage in Supabase with AES-256-GCM; decryption only happens server-side.
- RLS policy (`supabase/migrations/..._create_spotify_tokens.sql`) ties rows to Supabase user IDs, preventing cross-user data leaks.
- `.gitignore` excludes `.env*` and Supabase transient directories.

## Scaling Considerations
- **Additional Providers:** Schema can evolve by adding a `provider` column or sibling tables. Identity linking (`supabase.auth.linkIdentity`) keeps single-user UUID.
- **Playlist Engine:** Future modules in `lib/services` will orchestrate Last.fm data ingestion and Spotify playlist creation, with tests placed under `tests/integration` for live scenarios.
- **CI/CD:** Branch strategy (`main` for production, `dev` for active work) and `docs/supabase-setup.md` support automated Supabase migrations via CI.
- **Observability:** `app/(api)/status` endpoint and conventional Next.js logging provide health hooks; extend with structured logging middleware as the API surface grows.

## Development Workflow
- Install dependencies (`npm install`), start Supabase locally (`supabase start`), and run `npm run dev`.
- Lint (`npm run lint`) and test (`npm run test`). Integration specs are skipped until staging fixtures exist.
- Follow `AGENTS.md` for branching, PR hygiene, and security practices. Deployments promote `dev` -> `main` with tagged release candidates.
