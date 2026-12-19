-- 조회 전용. 여행 UUID만 입력합니다.
select t.id as trip_id, t.title, t.start_date, t.end_date,
       m.id as member_id, m.name, m.profile_id,
       t.xmin::text as trip_version, p.xmin::text as profile_version,
       (select count(*) from public.trip_members x
        where x.profile_id = p.id) as linked_trips,
       (select count(*) from public.profile_devices d
        where d.profile_id = p.id and d.expires_at > now()) as active_devices
from public.trips t
join public.trip_members m on m.trip_id = t.id and m.is_owner
join public.profiles p on p.id = m.profile_id
where t.id = 'TRIP_UUID'::uuid;
