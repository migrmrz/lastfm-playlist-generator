const serverOnlyVars = [
  'SUPABASE_SERVICE_ROLE_KEY',
  'SPOTIFY_CLIENT_ID',
  'SPOTIFY_CLIENT_SECRET',
  'SPOTIFY_REDIRECT_URI',
  'LASTFM_API_KEY',
  'LASTFM_SHARED_SECRET',
  'TOKENS_ENCRYPTION_KEY'
] as const;

type ServerEnvKey = (typeof serverOnlyVars)[number];

function loadServerEnv(key: ServerEnvKey): string {
  const value = process.env[key];

  if (!value) {
    throw new Error(`Missing required server environment variable: ${key}`);
  }

  return value;
}

export const serverEnv: Record<ServerEnvKey, string> = serverOnlyVars.reduce(
  (acc, key) => {
    acc[key] = loadServerEnv(key);
    return acc;
  },
  {} as Record<ServerEnvKey, string>
);
