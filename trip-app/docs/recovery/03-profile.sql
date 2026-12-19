-- B. 글로벌 프로필 전체에 대한 별도 본인 확인 후에만 실행합니다.
-- 기존 키와 모든 연결 기기를 즉시 무효화합니다.
do $$
declare
  target uuid := 'PROFILE_UUID';
  new_hash text := 'RECOVERY_HASH';
begin
  if new_hash !~ '^[0-9a-f]{64}$' then raise exception 'Check recovery hash'; end if;
  perform 1 from public.trip_members where trip_id = 'TRIP_UUID'::uuid and is_owner
    and id = 'MEMBER_UUID'::uuid and profile_id = target for update;
  if not found then raise exception 'Recheck owner'; end if;
  update public.profiles set recovery_hash = new_hash
    where id = target and xmin::text = 'PROFILE_VERSION';
  if not found then raise exception 'Recheck profile'; end if;
  delete from public.profile_devices where profile_id = target;
end $$;
