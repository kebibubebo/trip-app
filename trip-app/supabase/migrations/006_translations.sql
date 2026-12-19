-- Apply once after 005_expenses.sql. Keep original travel text in its source table.
begin;
create table public.translations (
  source_hash text not null check (source_hash ~ '^[0-9a-f]{64}$'),
  target_locale text not null check (target_locale in ('ko','en','ja')),
  translated_text text not null check (length(trim(translated_text)) between 1 and 8000),
  created_at timestamptz not null default now(),
  primary key (source_hash,target_locale)
);
alter table public.translations enable row level security;
revoke all on public.translations from public,anon,authenticated;
grant select,insert on public.translations to service_role;

alter table public.bookings add column notes text check (length(notes)<=1000);
alter table public.expenses add column memo text check (length(memo)<=1000);
alter table public.itinerary_items add column description text check (length(description)<=1000);

-- Replace only the phase 2 signature to keep PostgREST RPC resolution unambiguous.
drop function public.change_itinerary(uuid,uuid,text,integer,uuid,integer,text,time);
create function public.change_itinerary(
  p_trip uuid, p_member uuid, p_action text, p_day integer,
  p_id uuid default null, p_target integer default null,
  p_title text default null, p_time time default null, p_description text default null
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  last_day integer;
  current_order bigint;
  adjacent bigint;
begin
  select end_date - start_date into strict last_day
    from public.trips where id = p_trip for update;
  if not exists (select 1 from public.trip_members
      where id = p_member and trip_id = p_trip and token_hash is not null)
    or p_day < 0 or p_day > last_day or p_target < 0 or p_target > last_day then
    raise exception 'Invalid member or day';
  end if;

  if p_action = 'add' then
    insert into public.itinerary_items (trip_id, created_by, day_index, title, start_time, description)
      values (p_trip, p_member, p_day, p_title, p_time, p_description);
    return;
  end if;

  select sort_order into strict current_order from public.itinerary_items
    where trip_id = p_trip and id = p_id and day_index is not distinct from p_day;
  case p_action
    when 'delete' then
      delete from public.itinerary_items where id = p_id;
    when 'edit' then
      update public.itinerary_items set title = p_title, start_time = p_time, description = p_description where id = p_id;
    when 'move' then
      if p_day is distinct from p_target then
        update public.itinerary_items set day_index = p_target, sort_order = default where id = p_id;
      end if;
    when 'up', 'down' then
      select case when p_action = 'up' then max(sort_order) filter (where sort_order < current_order)
                  else min(sort_order) filter (where sort_order > current_order) end
        into adjacent from public.itinerary_items
        where trip_id = p_trip and day_index is not distinct from p_day;
      if adjacent is not null then
        update public.itinerary_items
          set sort_order = case when id = p_id then adjacent else current_order end
          where trip_id = p_trip and sort_order in (current_order, adjacent);
      end if;
    else raise exception 'Unknown action';
  end case;
end;
$$;

revoke all on function public.change_itinerary(uuid,uuid,text,integer,uuid,integer,text,time,text)
  from public, anon, authenticated;
grant execute on function public.change_itinerary(uuid,uuid,text,integer,uuid,integer,text,time,text)
  to service_role;
commit;
