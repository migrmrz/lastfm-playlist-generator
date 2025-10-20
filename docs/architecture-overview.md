# High-Level Architecture

## System Overview

The Last.fm Playlist Generator is a Next.js 15 App Router application that orchestrates three systems:

- **Next.js UI + API routes** handle the browser experience, collect OAuth tokens, and expose playlist-building endpoints.
- **Supabase** provides authentication, Postgres storage, and encrypted token persistence for Spotify and Last.fm.
- **External APIs** (Spotify + Last.fm) supply listening data and playlist operations.

```mermaid
flowchart LR
  Browser((Browser)) -->|OAuth sign-in| Next[Next.js App Router]
  Next --> SupabaseAuth[Supabase Auth]
  Next -->|Server Actions & API routes| SupabaseDB[(Supabase Postgres)]
  Next -->|Spotify OAuth + playlist calls| Spotify[Spotify API]
  Next -->|Last.fm OAuth + top tracks| Lastfm[Last.fm API]
  SupabaseDB --> Next
```

## Frontend (Next.js App Router)

- **Components**
  - `components/AuthModal.tsx` – Modal entry point for Spotify auth, with future SSO placeholders.
  - `components/PlaylistGenerator.tsx` – Client component that renders Last.fm time-range presets, links to the Last.fm auth flow (using the signed state), and calls the playlist preview API.
  - `components/SiteHeader.tsx` – Displays login status and the modal trigger; automatically reopens the modal on auth errors.
  - `components/BuilderContent.tsx` – Server component that fetches Last.fm credential state and renders the generator.

- **Hooks**
  - `hooks/useAuthSession.ts` – Wraps the Supabase browser client, tracks the current session, and persists Spotify tokens via `/api/auth/store-spotify-tokens`.
  - `hooks/useLastfmProfile` (future) – Placeholder for richer profile checks once Last.fm credential metadata is stored.

- **Pages**
  - `/` – Landing page which prompts the user to log in.
  - `/builder` – Authenticated dashboard with the playlist generator UI.

## API Routes & Server Utilities

| Route | Responsibility |
| --- | --- |
| `/api/auth/callback/spotify` | Exchanges the Supabase OAuth code, encrypts Spotify tokens (`lib/crypto/tokenCipher.ts`), and stores them in `public.spotify_tokens`. |
| `/api/auth/store-spotify-tokens` | Accepts bearer auth, encrypts Spotify tokens, and persists them (used by `useAuthSession`). |
| `/api/lastfm/login` | Requires a Supabase access token, returns a signed state token used to build the Last.fm authorize URL (client combines with `NEXT_PUBLIC_APP_URL`). |
| `/api/auth/callback/lastfm` | Verifies the signed state, exchanges the Last.fm token for a session key, stores it in `public.lastfm_credentials`, and revalidates `/builder`. |
| `/api/playlist/preview` | Requires a Supabase access token, fetches Last.fm top tracks for the requested range, and returns a preview or fallback text. |
| `/api/status` (dev) | Health check. |

**Server Helpers**
- `lib/server/lastfmState.ts` – Generates/verifies HMAC-signed state tokens for Last.fm.
- `lib/server/lastfm.ts` – Calls Last.fm REST endpoints (`auth.getSession`, `user.getTopTracks`).
- `lib/supabaseServerClient.ts` – Lazily instantiates the service-role Supabase client used inside API routes.

## Supabase

- **Authentication**
  - Supabase Auth handles Spotify OAuth start-to-finish; Next.js only stores provider tokens.
  - API routes require the Supabase access token (bearer) when mutating/fetching user-specific data.

- **Database**
  - `public.spotify_tokens` – Encrypted Spotify access/refresh tokens per user (AES-256-GCM).
  - `public.lastfm_credentials` – Stores the Last.fm username and session key per Supabase user.
  - Both tables enforce RLS: `auth.uid() = user_id`.

- **Migrations**
  - `20240425120000_create_spotify_tokens.sql` – Initial Spotify storage.
  - `20241014090000_create_lastfm_credentials.sql` – Adds Last.fm credential persistence + RLS.

```mermaid
erDiagram
  auth_users ||--o{ spotify_tokens : owns
  auth_users ||--o{ lastfm_credentials : owns

  auth_users {
    uuid id PK
    text email
  }

  spotify_tokens {
    uuid user_id PK FK
    text access_token
    text refresh_token
    timestamptz expires_at
    text scope
    timestamptz created_at
    timestamptz updated_at
  }

  lastfm_credentials {
    uuid user_id PK FK
    text username
    text session_key
    timestamptz created_at
    timestamptz updated_at
  }
```

## Auth Flows

### Spotify (handled by Supabase)
1. User clicks “Login” → AuthModal triggers `supabase.auth.signInWithOAuth('spotify')`.
2. Supabase OAuth callback → `exchangeCodeForSession` populates provider tokens.
3. `useAuthSession` observes `session.provider_token`, encrypts tokens via `/api/auth/store-spotify-tokens`.
4. Stored tokens enable playlist write operations in future iterations.

### Last.fm (managed by Next.js)
1. `PlaylistGenerator` calls `/api/lastfm/login` with the Supabase bearer token → receives `{ state, signature }`.
2. Client constructs the Last.fm authorize URL using `NEXT_PUBLIC_APP_URL` for the callback.
3. After the user grants access, Last.fm redirects to `/api/auth/callback/lastfm?state=...&sig=...&token=...`.
4. The callback verifies the signed state, exchanges the token, stores the session key, and revalidates `/builder`.
5. `/api/playlist/preview` uses the stored session key to fetch top tracks and return a preview.

```mermaid
sequenceDiagram
  participant User
  participant Browser
  participant NextJS
  participant SupabaseAuth
  participant Lastfm

  User->>Browser: Click Connect Last.fm
  Browser->>NextJS: GET /api/lastfm/login (Bearer access_token)
  NextJS->>SupabaseAuth: auth.getUser(access_token)
  SupabaseAuth-->>NextJS: user id
  NextJS-->>Browser: { state, signature }
  Browser->>Lastfm: Redirect to authorize (with cb=APP_URL/api/auth/callback/lastfm)
  Lastfm-->>Browser: Redirect back with token/state/signature
  Browser->>NextJS: GET /api/auth/callback/lastfm?token=...&state=...&sig=...
  NextJS->>Lastfm: GET auth.getSession (token)
  Lastfm-->>NextJS: { sessionKey, username }
  NextJS->>SupabaseAuth: upsert lastfm_credentials
  SupabaseAuth-->>NextJS: success
  NextJS-->>Browser: Redirect /builder?lastfm=connected
```

## Playlist Generation Workflow

- Browser triggers `/api/playlist/preview` with the selected period (`7day`, `1month`, …) and the Supabase bearer token.
- API route validates the token, loads the user’s Last.fm credentials, fetches top tracks, and responds with:
  - `preview` – friendly text summary (first 5 tracks and play counts).
  - `tracks` – raw list for future Spotify playlist creation.
- If credentials or API calls fail, the response contains fallback text encouraging Spotify recent plays or global charts.

## Deployment Considerations

- Set `NEXT_PUBLIC_APP_URL` to the production domain (e.g., `https://app.example.com`).
- Configure Last.fm app redirect and Supabase OAuth settings with the same host.
- Protect `TOKENS_ENCRYPTION_KEY`, `SPOTIFY_CLIENT_SECRET`, `LASTFM_SHARED_SECRET`, and the Supabase service role key using your deployment platform’s secret manager.
- The same code works locally; just ensure you use a single hostname (`localhost` or `127.0.0.1`) when testing.

---

This document should serve as the baseline reference for onboardings, future feature work (e.g., Spotify playlist creation), and production hardening.
