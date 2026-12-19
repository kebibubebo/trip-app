-- Apply once after 002_itinerary.sql. Times are local to the reservation.
begin;

alter table public.trip_members add constraint trip_members_trip_id_id_key unique (trip_id,id);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips on delete cascade,
  created_by uuid not null,
  kind text not null check (kind in ('FLIGHT','STAY','CAR','ACTIVITY','OTHER')),
  title text not null check (length(trim(title)) between 1 and 120),
  reference_code text check (length(reference_code) between 1 and 100),
  starts_at timestamp(0) without time zone not null,
  location_url text check (length(location_url) <= 2048 and location_url ~* '^https?://'),
  voucher_url text check (length(voucher_url) <= 2048 and voucher_url ~* '^https?://'),
  on_itinerary boolean not null default false,
  amount_minor bigint check (amount_minor > 0),
  paid_by uuid,
  created_at timestamptz not null default now(),
  check ((amount_minor is null) = (paid_by is null)),
  foreign key (trip_id,created_by) references public.trip_members(trip_id,id),
  foreign key (trip_id,paid_by) references public.trip_members(trip_id,id)
);

create index bookings_trip_time on public.bookings(trip_id,starts_at,id);
alter table public.bookings enable row level security;
revoke all on public.bookings from public, anon, authenticated;
grant select,insert,update,delete on public.bookings to service_role;
commit;
