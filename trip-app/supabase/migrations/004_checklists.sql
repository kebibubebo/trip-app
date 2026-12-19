-- Apply once after 003_bookings.sql (trip_members composite key).
begin;

create table public.checklist_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips on delete cascade,
  kind text not null check (kind in ('SHARED_TODO','PACKING')),
  title text check (length(trim(title)) between 1 and 120),
  template_key text check (template_key in ('passport','wallet','charger','clothes','toiletries','medicine')),
  created_by uuid not null,
  assignee_id uuid,
  due_date date,
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (trip_id,created_by) references public.trip_members(trip_id,id),
  foreign key (trip_id,assignee_id) references public.trip_members(trip_id,id),
  check (title is not null or template_key is not null),
  check (kind = 'PACKING' or template_key is null),
  check (kind = 'SHARED_TODO' or (assignee_id is null and due_date is null and not completed)),
  unique (trip_id,template_key),
  unique (trip_id,id,kind)
);

create index checklist_trip_order on public.checklist_items(trip_id,created_at,id);

-- Presence of a row means this member packed the item.
create table public.packing_checks (
  trip_id uuid not null,
  item_id uuid not null,
  member_id uuid not null,
  kind text not null default 'PACKING' check (kind = 'PACKING'),
  primary key (trip_id,member_id,item_id),
  foreign key (trip_id,item_id,kind) references public.checklist_items(trip_id,id,kind) on delete cascade,
  foreign key (trip_id,member_id) references public.trip_members(trip_id,id) on delete cascade
);
create index packing_checks_item on public.packing_checks(trip_id,item_id);

alter table public.checklist_items enable row level security;
alter table public.packing_checks enable row level security;
revoke all on public.checklist_items, public.packing_checks from public, anon, authenticated;
grant select,insert,update,delete on public.checklist_items, public.packing_checks to service_role;
commit;
