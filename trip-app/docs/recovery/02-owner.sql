-- A. 이 여행의 관리자·초대 링크만 교체. 원문 대신 해시를 입력합니다.
do $$
declare
  target uuid := 'TRIP_UUID';
  new_admin text := 'ADMIN_HASH';
  new_invite text := 'INVITE_HASH';
begin
  if new_admin !~ '^[0-9a-f]{64}$' or new_invite !~ '^[0-9a-f]{64}$'
     or new_admin = new_invite then
    raise exception 'Check link hashes';
  end if;
  perform 1 from public.trips where id = target and xmin::text = 'TRIP_VERSION' for update;
  if not found then raise exception 'Recheck trip'; end if;
  perform 1 from public.trip_members where trip_id = target and is_owner
    and id = 'MEMBER_UUID'::uuid and profile_id = 'PROFILE_UUID'::uuid for update;
  if not found then raise exception 'Recheck owner'; end if;
  update public.trips set admin_key_hash = new_admin, invite_key_hash = new_invite
    where id = target;
end $$;
