create table if not exists public.lastfm_credentials (
  user_id uuid primary key references auth.users (id) on delete cascade,
  username text not null,
  session_key text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger lastfm_credentials_set_updated_at
  before update on public.lastfm_credentials
  for each row
  execute procedure public.set_updated_at();

alter table public.lastfm_credentials enable row level security;

create policy "Users manage their lastfm credentials" on public.lastfm_credentials
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
