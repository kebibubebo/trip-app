-- Each packing row now belongs to its creator. Keep other members' checked copies.
begin;
alter table public.checklist_items
  drop constraint checklist_items_trip_id_template_key_key,
  add unique(trip_id,created_by,template_key),
  add unique(trip_id,id,created_by);

create temporary table packing_copies on commit drop as
  select c.trip_id, c.item_id, c.member_id, gen_random_uuid() as new_id
  from public.packing_checks c join public.checklist_items i on i.id=c.item_id
  where c.member_id <> i.created_by;

insert into public.checklist_items(id,trip_id,kind,title,template_key,created_by,created_at)
select c.new_id,c.trip_id,'PACKING',i.title,i.template_key,c.member_id,i.created_at
from packing_copies c join public.checklist_items i on i.id=c.item_id;

update public.packing_checks p set item_id=c.new_id from packing_copies c
where p.trip_id=c.trip_id and p.item_id=c.item_id and p.member_id=c.member_id;

alter table public.packing_checks add constraint packing_check_owner
  foreign key (trip_id,item_id,member_id) references public.checklist_items(trip_id,id,created_by) on delete cascade;
commit;
