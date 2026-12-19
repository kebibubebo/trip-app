begin;

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 100),
  start_date date not null,
  end_date date not null check (end_date >= start_date),
  base_currency text not null check (base_currency ~ '^[A-Z]{3}$'),
  admin_key_hash text unique not null check (admin_key_hash ~ '^[0-9a-f]{64}$'),
  invite_key_hash text unique not null check (invite_key_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);

create table public.trip_members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips on delete cascade,
  name text not null check (length(trim(name)) between 1 and 40),
  avatar_icon text not null check (avatar_icon in ('✈️','🏝️','🎒','🚲','🏕️','🚂')),
  avatar_color text not null check (avatar_color in ('#BDEBDD','#FFD6C2','#D2E4FF','#FFEBAB','#E3D6FF')),
  token_hash text check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  unique (trip_id, token_hash)
);

alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
revoke all on public.trips, public.trip_members from public, anon, authenticated;
grant select, insert, update on public.trips, public.trip_members to service_role;

commit;
