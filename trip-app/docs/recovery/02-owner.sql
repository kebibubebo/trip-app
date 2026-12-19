-- A. 본인 확인 후 해당 여행의 소유자 연결만 초기화합니다.
-- 보호 코드가 만료되면 01로 새 버전을 조회한 뒤 다시 발급할 수 있습니다.
do $$
declare
  proof text := 'OWNER_HASH';
begin
  if proof !~ '^[0-9a-f]{64}$' then raise exception 'Check recovery hash'; end if;
  perform 1 from public.trips where id = 'TRIP_UUID'::uuid for update;
  update public.trip_members set profile_id=null, reclaim_hash=proof,
    reclaim_until=now()+interval '30 minutes'
    where trip_id='TRIP_UUID'::uuid and is_owner and id='MEMBER_UUID'::uuid
      and xmin::text='MEMBER_VERSION';
  if not found then raise exception 'Recheck owner'; end if;
end $$;
