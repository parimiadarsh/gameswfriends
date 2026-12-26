create table if not exists rooms (
  code text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists http_clients (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
