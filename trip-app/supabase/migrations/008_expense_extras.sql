-- Per-participant costs already included in the bill, in integer minor units.
begin;
alter table public.expenses add column extras_minor jsonb not null default '{}'::jsonb
  check (jsonb_typeof(extras_minor) = 'object');

create function public.validate_expense_extras() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.extras_minor = '{}'::jsonb then return new; end if;
  if new.split_method <> 'EQUAL' or exists (
    select 1 from jsonb_each_text(new.extras_minor) e
    where not (new.weights ? e.key)
      or jsonb_typeof(new.extras_minor -> e.key) <> 'string'
      or e.value !~ '^[1-9][0-9]{0,18}$'
  ) then raise exception 'Invalid personal cost'; end if;
  if (select sum(value::numeric) from jsonb_each_text(new.extras_minor)) > new.amount_minor
    then raise exception 'Personal costs exceed payment' using errcode='P5002'; end if;
  return new;
end;
$$;
revoke all on function public.validate_expense_extras() from public,anon,authenticated;
create trigger validate_expense_extras before insert or update on public.expenses
for each row execute function public.validate_expense_extras();
commit;
