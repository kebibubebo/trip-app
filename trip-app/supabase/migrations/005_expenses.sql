-- Apply once after 004_checklists.sql. Amounts and split weights never use floats.
begin;

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips on delete cascade,
  booking_id uuid unique references public.bookings on delete cascade,
  created_by uuid not null,
  paid_by uuid not null,
  title text not null check (length(trim(title)) between 1 and 120),
  amount_minor bigint not null check (amount_minor > 0),
  split_method text not null check (split_method in ('EQUAL','EXACT','PERCENTAGE')),
  -- member UUID -> "1", integer minor units, or hundredths of a percent
  weights jsonb not null check (jsonb_typeof(weights)='object' and weights <> '{}'::jsonb),
  created_at timestamptz not null default now(),
  foreign key (trip_id,created_by) references public.trip_members(trip_id,id),
  foreign key (trip_id,paid_by) references public.trip_members(trip_id,id)
);
create index expenses_trip_order on public.expenses(trip_id,created_at,id);
alter table public.expenses enable row level security;
revoke all on public.expenses from public,anon,authenticated;
grant select,insert,update,delete on public.expenses to service_role;

create function public.validate_expense() returns trigger
language plpgsql set search_path = '' as $$
declare total numeric;
begin
  if exists (
    select 1 from jsonb_each_text(new.weights) w
    left join public.trip_members m on m.trip_id=new.trip_id and m.id=w.key::uuid
    where m.id is null or m.id::text <> w.key or w.value is null
       or w.value !~ '^[1-9][0-9]{0,18}$' or jsonb_typeof(new.weights->w.key) <> 'string'
       or (new.split_method='EQUAL' and w.value <> '1')
  ) then raise exception 'Invalid split member or weight'; end if;
  select sum(value::numeric) into total from jsonb_each_text(new.weights);
  if (new.split_method='EXACT' and total<>new.amount_minor)
    or (new.split_method='PERCENTAGE' and total<>10000)
  then raise exception 'Split total mismatch' using errcode='P5001'; end if;
  if new.booking_id is not null and not exists (
    select 1 from public.bookings b where b.id=new.booking_id and b.trip_id=new.trip_id
      and b.title=new.title and b.paid_by=new.paid_by and b.amount_minor=new.amount_minor
  ) then raise exception 'Invalid booking payment'; end if;
  return new;
end;
$$;
create trigger validate_expense before insert or update on public.expenses
for each row execute function public.validate_expense();

create function public.sync_booking_payment() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.amount_minor is null then
    delete from public.expenses where booking_id=new.id;
  else
    update public.expenses set title=new.title, amount_minor=new.amount_minor, paid_by=new.paid_by
    where booking_id=new.id;
    if not found then
      insert into public.expenses(trip_id,booking_id,created_by,paid_by,title,amount_minor,split_method,weights,created_at)
      select new.trip_id,new.id,new.created_by,new.paid_by,new.title,new.amount_minor,'EQUAL',
        jsonb_object_agg(id::text,'1'::text),new.created_at
      from public.trip_members where trip_id=new.trip_id;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.validate_expense(),public.sync_booking_payment() from public,anon,authenticated;
create trigger sync_booking_payment after insert or update of title,paid_by,amount_minor on public.bookings
for each row execute function public.sync_booking_payment();

-- Backfill through the same trigger, preserving original booking creation times.
update public.bookings set amount_minor=amount_minor where amount_minor is not null;
commit;
