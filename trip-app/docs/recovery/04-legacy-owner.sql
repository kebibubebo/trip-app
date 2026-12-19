-- 소유자 없는 이전 여행에만 사용합니다. 신원이 확인된 연결 멤버를 지정합니다.
do $$
declare
  target uuid := 'TRIP_UUID';
begin
  perform 1 from public.trips where id=target for update;
  if exists(select 1 from public.trip_members where trip_id=target and is_owner)
    then raise exception 'Owner already exists'; end if;
  update public.trip_members set is_owner=true
    where trip_id=target and id='MEMBER_UUID'::uuid and profile_id='PROFILE_UUID'::uuid
      and xmin::text='MEMBER_VERSION';
  if not found then raise exception 'Recheck membership'; end if;
end $$;
