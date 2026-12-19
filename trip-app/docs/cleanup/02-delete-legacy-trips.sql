-- 01의 삭제 대상을 확인한 후 실행하세요. 모든 사용자의 구버전 여행에 적용됩니다.
-- 연결된 멤버, 일정, 예약, 체크리스트, 경비가 함께 삭제됩니다.
delete from public.trips
where admin_key_hash is not null
returning id, title, created_at;
