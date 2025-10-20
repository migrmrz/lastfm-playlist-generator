create extension if not exists "uuid-ossp";

create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create table if not exists public.spotify_tokens (
  user_id uuid primary key,
  access_token text not null,
  refresh_token text not null,
  expires_at timestamptz not null,
  scope text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger handle_updated_at
  before update on public.spotify_tokens
  for each row
  execute procedure public.set_updated_at();

alter table public.spotify_tokens
  enable row level security;

create policy "Users can manage their spotify tokens" on public.spotify_tokens
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
