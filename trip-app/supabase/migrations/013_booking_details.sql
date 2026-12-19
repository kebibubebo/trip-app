begin;
alter table public.bookings
  add column details jsonb not null default '{}'::jsonb check (jsonb_typeof(details)='object'),
  add column ends_at timestamp(0) without time zone check (ends_at > starts_at);

-- Existing bookings remain visible and can be corrected on edit.
create function public.check_booking_dates() returns trigger
language plpgsql set search_path='' as $$
begin
  if not exists (select 1 from public.trips t where t.id=new.trip_id
    and new.starts_at::date between t.start_date and t.end_date
    and (new.ends_at is null or new.ends_at::date between t.start_date and t.end_date))
  then raise exception 'Outside trip dates' using errcode='P5003'; end if;
  return new;
end $$;
revoke all on function public.check_booking_dates() from public,anon,authenticated;
create trigger check_booking_dates before insert or update of trip_id,starts_at,ends_at
  on public.bookings for each row execute function public.check_booking_dates();
commit;
