# Repository Guidelines

## Project Structure & Module Organization
- Next.js code lives in `app/`; share UI in `components/`, hooks in `hooks/`, and utilities in `lib/`.
- Supabase clients, SQL policies, and migrations sit in `supabase/` (`supabase/migrations/` for files); playlist integrations go in `lib/services/` and route handlers in `app/(api)/`.
- Mirror runtime folders inside `tests/`, keep fixtures in `tests/fixtures/`, static assets in `public/`, and scripts in `scripts/`.

## Build, Test, and Development Commands
- `npm install` — sync dependencies after `package.json` or Supabase CLI changes.
- `npm run dev` — start the Next.js dev server with Supabase auth ready for Spotify OAuth.
- `npm run lint` / `npm run test` — run ESLint + Prettier and Jest + Testing Library suites; use `-- --watch` when iterating.
- `npm run build` — compile the production bundle before any `dev` → `main` promotion.
- `npx supabase db push` — apply local schema updates to Supabase.

## Coding Style & Naming Conventions
- Strict TypeScript targeting Node.js 20; avoid default exports except for page-level components.
- Prettier governs formatting (2 spaces, single quotes, semicolons) alongside the Next.js ESLint config.
- Use kebab-case files, PascalCase React components, camelCase functions/variables, and SCREAMING_SNAKE_CASE env vars.

## Testing Guidelines
- Author `*.spec.ts(x)` unit/component tests with Jest + Testing Library and mocks under `tests/mocks/`.
- Stage integration suites under `tests/integration/` and guard live calls with `SPOTIFY_OAUTH_ENABLED`.
- Hold ≥80% coverage on `lib/services/` and Supabase policies; add regression tests for auth or playlist bugs.

## Branching, Releases, & Deployments
- Work exclusively on `dev`; open PRs into `dev`, secure review, and squash once CI succeeds.
- Promote to production by fast-forwarding tagged `dev` commits (`rc-*`) into `main` after staging validation.
- Keep `.env.local` for development and manage `.env.production` via Supabase secrets to preserve parity.

## Commit & Pull Request Guidelines
- Adopt Conventional Commits (`feat:`, `fix:`, `chore:`) with ≤72 character subjects and contextual bodies.
- PRs must summarize scope, call out migrations touched, list manual test commands with outcomes, and attach UX evidence when relevant.
- Avoid force-pushes after review starts and rerun failing pipelines locally before requesting re-review.

## Security & Configuration Tips
- Persist Spotify tokens encrypted in Supabase; set `TOKENS_ENCRYPTION_KEY` to a base64-encoded 32-byte secret and never commit raw `.env` files.
- Enforce Supabase RLS so users touch only their records; document policy shifts inside PRs.
- Rotate credentials immediately on suspected exposure and log remediation steps in release notes.
