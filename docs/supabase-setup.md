# Supabase Setup Playbook

This guide walks through configuring Supabase for local development and staging so Spotify OAuth tokens remain encrypted and protected by row-level security.

## 1. Create the Project
- Sign in to [Supabase](https://supabase.com) and create a project named `lastfm-playlist-generator` (or reuse the existing one noted in `supabase/config.toml`).
- Record the project reference (slug) — you will need it for CLI commands.

## 2. Configure the Supabase CLI
```bash
brew install supabase/tap/supabase
supabase login
supabase link --project-ref <your-project-ref>
supabase projects list   # optional sanity check that the session is active
```
- On non-macOS environments you can still run `npm install --global supabase` instead of Homebrew.
- `supabase status` inspects the local Docker stack, so run it only after `supabase start` (see section 5).

## 3. Apply Database Schema & Policies
```bash
npm run lint       # optional sanity check
supabase db push
```
- This applies the migration at `supabase/migrations/20240425120000_create_spotify_tokens.sql`, creating the `spotify_tokens` table, trigger, and RLS policy.
- Follow-up migrations (e.g., `supabase/migrations/20241014090000_create_lastfm_credentials.sql`) create `lastfm_credentials` for storing Last.fm session keys.
- Verify the policy in the dashboard under **Auth → Policies**; the single policy should scope access to `auth.uid() = user_id`.

## 4. Seed Required Environment Variables
Update `config/.env.example`, then copy it to environment-specific files:
```bash
cp config/.env.example .env.local
```
 Populate values:
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (from project settings)
- `SUPABASE_SERVICE_ROLE_KEY`
- `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_REDIRECT_URI`
- `LASTFM_API_KEY`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_LASTFM_API_KEY`, `LASTFM_SHARED_SECRET`
- `LASTFM_REDIRECT_URI`
- `TOKENS_ENCRYPTION_KEY` — 32-byte secret encoded in base64 (`openssl rand -base64 32`)

> Supabase owns the OAuth callback. Set `SPOTIFY_REDIRECT_URI` to the Supabase Auth endpoint for your environment (e.g., `http://127.0.0.1:54321/auth/v1/callback` for `supabase start`, or `https://<project>.supabase.co/auth/v1/callback` in the cloud). Add the same URL to Spotify’s Redirect URIs list. Supabase will handle the handshake and forward users back to Next.js via the `redirectTo` parameter.

> Register an equivalent callback for Last.fm (e.g., `http://localhost:3000/api/auth/callback/lastfm` while developing). Configure the URL in your Last.fm API application dashboard and mirror the production/staging values with HTTPS domains.

For staging/production, set these in Supabase → **Project Settings → Configuration → Environment Variables**.

## 5. Enable OAuth Providers in Supabase
- In the Supabase dashboard, go to **Authentication → Providers**.
- Toggle **Spotify** on and paste the Client ID, Client Secret, and Supabase callback URL (see note above).
- (Optional) Enable **Last.fm** once its callback route is live, using the API key and shared secret.
- If you run the Supabase CLI locally, mirror these settings in `supabase/config.toml`:
  ```toml
  [auth.external.spotify]
  enabled = true
  client_id = "${SPOTIFY_CLIENT_ID}"
  secret = "${SPOTIFY_CLIENT_SECRET}"
  redirect_uri = "http://127.0.0.1:54321/auth/v1/callback"
  ```
  (Use a single string for `redirect_uri`; the local stack currently rejects arrays.)
  Alternatively, run `supabase secrets set SPOTIFY_CLIENT_ID=... SPOTIFY_CLIENT_SECRET=...` before `supabase start`.

## 6. Run the Stack Locally
```bash
supabase start # launches local Postgres + Auth
npm run dev    # starts Next.js on http://localhost:3000
```
- Once the containers are running, `supabase status` will report healthy services.
- During development, Supabase Auth will handle Spotify OAuth redirects via the Next.js route `/api/auth/callback/spotify`.
- Inspect `public.spotify_tokens` to confirm encrypted blobs are written with the current user’s UUID.

## 7. Verify OAuth Callback in Staging
1. Deploy the migration and code to the staging Supabase instance (`supabase db push --env prod`).
2. Configure Spotify’s app dashboard to allow the staging redirect URI.
3. Sign in with Spotify; confirm the Supabase auth session is created and that `spotify_tokens` receives the encrypted credentials.
4. Check Supabase logs for `auth.uid()` mismatches—none should appear if the policy is intact.

## 8. Link Future Providers
- When adding Google or enterprise SSO, call `supabase.auth.linkIdentity()` so every identity maps to the same Supabase user. The existing `user_id` primary key in `spotify_tokens` continues to act as the owner reference.
- Extend the schema with a `provider` column if storing additional provider-specific credentials.

## Troubleshooting
- `supabase db push` fails: ensure the linked project matches `supabase/config.toml` or pass `--project-ref`.
- `Missing required environment variable`: regenerate your `.env.local` using the template and restart `npm run dev`.
- `token_exchange_failed`: confirm Spotify app credentials and the redirect URI match the environment domain.
