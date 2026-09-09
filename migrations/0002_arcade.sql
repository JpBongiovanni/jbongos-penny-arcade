-- Arcade profiles, owner claim, favorites, and signed-in scores.
create table if not exists arcade_meta (
  id text primary key,
  owner_user_id text,
  claimed_at timestamptz
);

insert into arcade_meta (id, owner_user_id)
values ('floor', null)
on conflict (id) do nothing;

create table if not exists profiles (
  user_id text primary key,
  display_name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists favorites (
  user_id text not null,
  game_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, game_id)
);
create index if not exists favorites_user_id_idx on favorites (user_id);

create table if not exists scores (
  id text primary key,
  user_id text not null,
  game_id text not null,
  mode_id text not null,
  score integer not null,
  lines integer not null,
  level integer not null,
  duration_ms integer not null,
  created_at timestamptz not null default now()
);
create index if not exists scores_user_id_idx on scores (user_id);
create index if not exists scores_game_mode_idx on scores (game_id, mode_id);
