-- 운영자 전용. 여행 이름과 출발일을 대조합니다. 동일한 여행이 여러 개면 중단하세요.
select t.id as trip_id, t.title, t.start_date, t.end_date,
       m.id as member_id, m.name, m.profile_id, m.is_owner, m.access_state,
       m.xmin::text as member_version, p.xmin::text as profile_version,
       (select count(*) from public.trip_members x
        where x.profile_id = p.id) as linked_trips,
       (select count(*) from public.profile_devices d
        where d.profile_id = p.id and d.expires_at > now()) as active_devices
from public.trips t
join public.trip_members m on m.trip_id = t.id
left join public.profiles p on p.id = m.profile_id
where t.title = 'TRIP_TITLE' and t.start_date = 'YYYY-MM-DD'::date
  and (m.is_owner or not exists (
    select 1 from public.trip_members o where o.trip_id=t.id and o.is_owner
  ));
