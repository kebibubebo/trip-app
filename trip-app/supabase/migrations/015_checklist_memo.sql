alter table public.checklist_items
  add column if not exists memo text
  check (memo is null or (kind = 'SHARED_TODO' and length(memo) <= 500));
