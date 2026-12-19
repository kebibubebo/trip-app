-- 조회 전용. 011 이전 방식으로 만든 여행은 삭제 대상입니다.
select id, title, start_date, end_date, created_at,
       case when admin_key_hash is not null then '삭제 대상' else '유지' end as status
from public.trips
order by created_at;
