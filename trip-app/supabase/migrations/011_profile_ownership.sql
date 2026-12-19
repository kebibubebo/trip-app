-- One share link per trip. Old links remain entry aliases only.
begin;
alter table public.trips alter column admin_key_hash drop not null;
-- Derive a reusable link from the server-only seed, without storing the URL.
alter table public.trips add column share_key_hash text generated always as
  (encode(sha256(sha256(decode(invite_key_hash,'hex'))),'hex')) stored unique;

-- Only a verified operator may put an owner into protected recovery.
alter table public.trip_members drop constraint owner_attached,
  add constraint owner_attached check (not is_owner or profile_id is not null or reclaim_hash is not null);

drop function public.attach_membership(uuid,text,text,boolean,text,uuid,text,text,text,text,boolean);
create function public.attach_membership(
 p_trip uuid,p_device text,p_label text,p_mode text,
 p_member uuid default null,p_proof text default null,p_name text default null,
 p_icon text default null,p_color text default null,p_new boolean default false
) returns uuid language plpgsql set search_path='' as $$
declare identity_id uuid; target uuid;
begin
 perform 1 from public.trips where id=p_trip for update;
 if not found then raise exception 'Missing trip'; end if;
 if p_new then
   insert into public.profiles default values returning id into identity_id;
   insert into public.profile_devices(profile_id,token_hash,label) values(identity_id,p_device,p_label);
 else
   select profile_id into strict identity_id from public.profile_devices
    where token_hash=p_device and expires_at>now() for update;
 end if;
 if p_mode='legacy' then
   update public.trip_members set profile_id=identity_id,token_hash=null
    where trip_id=p_trip and token_hash=p_proof and profile_id is null returning id into target;
 elsif p_mode='join' and p_member is null then
   insert into public.trip_members(trip_id,profile_id,name,avatar_icon,avatar_color)
   values(p_trip,identity_id,p_name,p_icon,p_color) returning id into target;
 elsif p_mode='join' then
   update public.trip_members set profile_id=identity_id,avatar_icon=p_icon,avatar_color=p_color,
    reclaim_hash=null,reclaim_until=null
    where trip_id=p_trip and id=p_member and profile_id is null and token_hash is null
      and (reclaim_hash is null or (reclaim_hash=p_proof and reclaim_until>now()))
    returning id into target;
 end if;
 if target is null then raise exception 'Membership unavailable'; end if;
 return target;
end;
$$;


create function public.create_owned_trip(
  p_title text,p_start date,p_end date,p_currency text,p_seed text,
  p_device text,p_new boolean,p_label text,p_name text,p_icon text,p_color text
) returns uuid language plpgsql set search_path='' as $$
declare
  target uuid;
  creator uuid;
begin
  insert into public.trips(title,start_date,end_date,base_currency,invite_key_hash)
    values(p_title,p_start,p_end,p_currency,p_seed) returning id into target;
  creator := public.attach_membership(target,p_device,p_label,'join',null,null,p_name,p_icon,p_color,p_new);
  update public.trip_members set is_owner=true where trip_id=target and id=creator;
  return target;
end;
$$;

revoke all on function public.attach_membership(uuid,text,text,text,uuid,text,text,text,text,boolean),
  public.create_owned_trip(text,date,date,text,text,text,boolean,text,text,text,text)
  from public,anon,authenticated;
grant execute on function public.attach_membership(uuid,text,text,text,uuid,text,text,text,text,boolean),
  public.create_owned_trip(text,date,date,text,text,text,boolean,text,text,text,text)
  to service_role;

drop function if exists public.delete_owned_trip(uuid,text,text,text);
create function public.delete_owned_trip(
  p_trip uuid, p_device text, p_title text
) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  -- Recheck the title and current owner under lock.
  perform 1 from public.trips
    where id = p_trip and title = p_title
    for update;
  if not found then return false; end if;

  perform 1 from public.trip_members m
    join public.profile_devices d on d.profile_id = m.profile_id
    where m.trip_id = p_trip and m.is_owner
      and d.token_hash = p_device and d.expires_at > clock_timestamp()
    for update of m, d;
  if not found then return false; end if;

  -- Existing foreign keys cascade only through this trip's records.
  delete from public.trips where id = p_trip;
  return found;
end;
$$;

revoke all on function public.delete_owned_trip(uuid,text,text) from public, anon, authenticated;
grant execute on function public.delete_owned_trip(uuid,text,text) to service_role;

commit;
