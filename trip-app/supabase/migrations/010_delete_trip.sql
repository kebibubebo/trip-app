-- Apply after 009_profiles.sql. Installing the function does not delete any trips.
begin;

create function public.delete_owned_trip(
  p_trip uuid, p_admin_hash text, p_device text, p_title text
) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  -- Lock in the same order as owner recovery. Recheck both credentials here.
  perform 1 from public.trips
    where id = p_trip and admin_key_hash = p_admin_hash and title = p_title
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

revoke all on function public.delete_owned_trip(uuid,text,text,text) from public, anon, authenticated;
grant execute on function public.delete_owned_trip(uuid,text,text,text) to service_role;

commit;
