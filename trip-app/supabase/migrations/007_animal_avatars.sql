-- Apply after 006_translations.sql. Includes reserved profiles.
begin;

alter table public.trip_members drop constraint trip_members_avatar_icon_check;

create function public.animal_avatars() returns text[]
language sql immutable set search_path = ''
as $$
  select array['🐯','🦆','🐶','🐱','🐰','🦊','🐻','🐼','🐨','🦁','🐮','🐷','🐸','🐵','🐧','🐤','🦉','🦄','🐴','🐺','🐹','🐭','🐙','🐢','🐳','🐬','🦈','🐠','🦀','🐝','🦋','🐞','🐘','🦒','🦓','🦌','🐏','🦔','🦦','🦥','🐊','🐍','🦜','🦩','🦚','🦝','🦖','🐫' ]::text[];
$$;
revoke all on function public.animal_avatars() from public,anon,authenticated;
grant execute on function public.animal_avatars() to service_role;

do $$
begin
  if exists (select 1 from public.trip_members group by trip_id
             having count(*) > cardinality(public.animal_avatars())) then
    raise exception 'Expand the animal palette before migrating this group';
  end if;
end;
$$;

with ranked as (
  select id, row_number() over (partition by trip_id order by created_at,id) as position
  from public.trip_members
)
update public.trip_members m
set avatar_icon = (public.animal_avatars())[ranked.position]
from ranked where ranked.id=m.id;

alter table public.trip_members
  add constraint trip_members_avatar_icon_check check (avatar_icon = any(public.animal_avatars())),
  add constraint trip_members_avatar_unique unique (trip_id,avatar_icon);
commit;
