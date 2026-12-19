-- Run after 008. Existing tokens stay usable only for an explicit one-time import.
begin;
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  recovery_hash text unique check (recovery_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);
create table public.profile_devices (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  label text not null check(length(label) between 1 and 80),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now()+interval '365 days'
);
create index profile_devices_profile on public.profile_devices(profile_id);
create table public.device_pairings (
  code_hash text primary key check (code_hash ~ '^[0-9a-f]{64}$'),
  request_hash text not null unique check (request_hash ~ '^[0-9a-f]{64}$'),
  approved_by uuid references public.profile_devices on delete cascade,
  expires_at timestamptz not null default now()+interval '3 minutes'
);
create index device_pairings_expiry on public.device_pairings(expires_at);
alter table public.profiles enable row level security;
alter table public.profile_devices enable row level security;
alter table public.device_pairings enable row level security;
revoke all on public.profiles,public.profile_devices,public.device_pairings from public,anon,authenticated;
grant select,insert,update,delete on public.profiles,public.profile_devices,public.device_pairings to service_role;

alter table public.trip_members
  add column profile_id uuid references public.profiles,
  add column is_owner boolean not null default false,
  add column reclaim_hash text check (reclaim_hash ~ '^[0-9a-f]{64}$'),
  add column reclaim_until timestamptz,
  add column access_state text generated always as (case when profile_id is not null then 'linked' when token_hash is not null then 'legacy' when reclaim_hash is not null then 'protected' else 'free' end) stored,
  add constraint membership_one_identity check (num_nonnulls(profile_id,token_hash,reclaim_hash)<=1),
  add constraint reclaim_expiry check ((reclaim_hash is null)=(reclaim_until is null)),
  add constraint owner_attached check (not is_owner or profile_id is not null),
  add unique(profile_id,trip_id);
create unique index one_trip_owner on public.trip_members(trip_id) where is_owner;

-- The server chooses the device hash, never a profile ID supplied by a client.
create function public.attach_membership(
 p_trip uuid,p_device text,p_label text,p_admin boolean,p_mode text,
 p_member uuid default null,p_proof text default null,p_name text default null,
 p_icon text default null,p_color text default null,p_new boolean default false
) returns uuid language plpgsql set search_path='' as $$
declare identity_id uuid; target uuid; owner_id uuid;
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
 select id into owner_id from public.trip_members where trip_id=p_trip and is_owner;
 if p_admin and owner_id is not null and p_mode<>'owner' then raise exception 'Use owner recovery'; end if;
 if p_mode='owner' and p_admin then
   -- Older trips have no recorded owner. An admin may explicitly designate an existing row.
   update public.trip_members set profile_id=identity_id,is_owner=true,token_hash=null,reclaim_hash=null,reclaim_until=null
    where trip_id=p_trip and id=p_member and (owner_id is null or id=owner_id)
    returning id into target;
 elsif p_mode='legacy' then
   update public.trip_members set profile_id=identity_id,is_owner=p_admin,token_hash=null
    where trip_id=p_trip and token_hash=p_proof and profile_id is null returning id into target;
 elsif p_mode='join' and p_member is null then
   insert into public.trip_members(trip_id,profile_id,name,avatar_icon,avatar_color,is_owner)
   values(p_trip,identity_id,p_name,p_icon,p_color,p_admin) returning id into target;
 elsif p_mode='join' then
   update public.trip_members set profile_id=identity_id,avatar_icon=p_icon,avatar_color=p_color,
    is_owner=p_admin,reclaim_hash=null,reclaim_until=null
    where trip_id=p_trip and id=p_member and profile_id is null and token_hash is null
      and (reclaim_hash is null or (reclaim_hash=p_proof and reclaim_until>now()))
    returning id into target;
 end if;
 if target is null then raise exception 'Membership unavailable'; end if;
 return target;
end;
$$;

-- Owner authority is verified by the server with the private URL and again here by membership.
create function public.reset_membership(p_trip uuid,p_device text,p_member uuid,p_reclaim text)
returns void language plpgsql set search_path='' as $$
begin
 perform 1 from public.trips where id=p_trip for update;
 if not exists(select 1 from public.trip_members m join public.profile_devices d on d.profile_id=m.profile_id
   where m.trip_id=p_trip and m.is_owner and d.token_hash=p_device and d.expires_at>now())
 then raise exception 'Owner required'; end if;
 update public.trip_members set profile_id=null,token_hash=null,reclaim_hash=p_reclaim,
  reclaim_until=case when p_reclaim is not null then now()+interval '30 minutes' end
  where trip_id=p_trip and id=p_member and not is_owner;
 if not found then raise exception 'Invalid target'; end if;
end;
$$;

create function public.finish_pairing(p_request text,p_device text,p_label text)
returns boolean language plpgsql set search_path='' as $$
declare approver uuid; identity_id uuid;
begin
 select approved_by into approver from public.device_pairings
  where request_hash=p_request and expires_at>now();
 if approver is null then return false; end if;
 select profile_id into identity_id from public.profile_devices where id=approver and expires_at>now();
 if identity_id is null then return false; end if;
 perform 1 from public.profiles where id=identity_id for update;
 delete from public.device_pairings where request_hash=p_request and approved_by=approver and expires_at>now();
 if not found then return false; end if;
 insert into public.profile_devices(profile_id,token_hash,label) values(identity_id,p_device,p_label);
 return true;
end;
$$;

create function public.recover_profile(p_old text,p_next text,p_device text,p_label text)
returns void language plpgsql set search_path='' as $$
declare identity_id uuid;
begin
 update public.profiles set recovery_hash=p_next where recovery_hash=p_old returning id into identity_id;
 if not found then raise exception 'Invalid recovery key'; end if;
 delete from public.profile_devices where profile_id=identity_id;
 insert into public.profile_devices(profile_id,token_hash,label) values(identity_id,p_device,p_label);
end;
$$;

revoke all on function public.attach_membership(uuid,text,text,boolean,text,uuid,text,text,text,text,boolean),
 public.reset_membership(uuid,text,uuid,text),public.finish_pairing(text,text,text),public.recover_profile(text,text,text,text)
 from public,anon,authenticated;
grant execute on function public.attach_membership(uuid,text,text,boolean,text,uuid,text,text,text,text,boolean),
 public.reset_membership(uuid,text,uuid,text),public.finish_pairing(text,text,text),public.recover_profile(text,text,text,text)
 to service_role;

create or replace function public.change_itinerary(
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
      where id = p_member and trip_id = p_trip and (profile_id is not null or token_hash is not null))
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
