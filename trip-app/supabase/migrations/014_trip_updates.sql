-- Broadcast an empty invalidation signal only. Never publish application rows.
begin;
alter table public.trips add column live_topic uuid not null default gen_random_uuid();
alter table public.trip_members add column packing_topic uuid not null default gen_random_uuid();

create function public.notify_trip_update() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  item record;
  topic uuid;
  person uuid;
begin
  if tg_op='DELETE' then item:=old; else item:=new; end if;
  if tg_table_name='trips' then
    topic:=item.live_topic;
  else
    if tg_table_name='packing_checks' then
      person:=item.member_id;
    elsif tg_table_name='checklist_items' then
      if item.kind='PACKING' then person:=item.created_by; end if;
    end if;
    if person is null then
      select live_topic into topic from public.trips where id=item.trip_id;
    else
      select packing_topic into topic from public.trip_members where id=person;
    end if;
  end if;
  if topic is not null then
    perform realtime.send('{}'::jsonb,'refresh','trip:'||topic::text,false);
  end if;
  return null;
end $$;
revoke all on function public.notify_trip_update() from public,anon,authenticated;

create trigger trip_updates after update or delete on public.trips
  for each row execute function public.notify_trip_update();
do $$
declare
  t text;
begin
  foreach t in array array['trip_members','itinerary_items','bookings','expenses','checklist_items','packing_checks']
  loop
    execute format('create trigger trip_updates after insert or update or delete on public.%I
      for each row execute function public.notify_trip_update()',t);
  end loop;
end $$;
commit;
