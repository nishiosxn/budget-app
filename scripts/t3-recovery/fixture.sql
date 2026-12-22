-- Fictional fixture only. Auth identities are deliberately synthetic.
insert into auth.users(id,email) values
 ('10000000-0000-4000-8000-000000000001','t3-owner@example.test'),
 ('10000000-0000-4000-8000-000000000002','t3-partner@example.test'),
 ('10000000-0000-4000-8000-000000000003','t3-other@example.test');
insert into public.households(id,name,created_by,person_b_label,person_a_label,household_mode) values
 ('20000000-0000-4000-8000-000000000001','Foyer fictif A','10000000-0000-4000-8000-000000000001','Alex','Camille','couple'),
 ('20000000-0000-4000-8000-000000000002','Foyer fictif B','10000000-0000-4000-8000-000000000003','Robin','Sam','solo');
insert into public.household_members(household_id,user_id,role,display_name,slot) values
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','owner','Alex','B'),
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','member','Camille','A'),
 ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000003','owner','Robin','B');
insert into public.household_invites(household_id,token_hash,slot,created_by,accepted_by,accepted_at,expires_at) values
 ('20000000-0000-4000-8000-000000000001',repeat('a',64),'A','10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002',now(),now()+interval '1 day'),
 ('20000000-0000-4000-8000-000000000002',repeat('b',64),'A','10000000-0000-4000-8000-000000000003',null,null,now()+interval '1 day');
insert into public.categories(id,household_id,legacy_id,name,type,group_name,created_from,owner_slot,archived_at) values
 ('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','food','Courses','expense','Vie courante','2026-11-01','B',null),
 ('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','old','Ancienne','expense','Vie courante','2026-11-01','A',now()),
 ('30000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000002','food','Courses','expense','Vie courante','2026-11-01','B',null);
insert into public.budgets(household_id,category_id,month,planned_amount,scope,owner_slot,archived_at) values
 ('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','2026-11-01',500.01,'forward','B',null),
 ('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002','2026-11-01',20.02,'month','A',now()),
 ('20000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000003','2026-11-01',100.03,'forward','B',null);
insert into public.recurrences(id,household_id,category_id,legacy_id,start_month,start_day,amount,owner_slot,overrides,excluded_months,metadata,archived_at) values
 ('40000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','monthly','2026-11-01',8,12.34,'B','{"2027-01":{"amount":20.01}}','["2026-12"]','{"seriesId":"monthly"}',null),
 ('40000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002','old','2026-11-01',1,5.67,'A','{}','[]','{}',now()),
 ('40000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000003','monthly','2026-11-01',1,8.90,'B','{}','[]','{}',null);
insert into public.transactions(id,household_id,category_id,legacy_id,recurrence_id,transaction_date,amount,owner_slot,label,archived_at) values
 ('50000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','reference','40000000-0000-4000-8000-000000000001','2026-11-08',28.01,'B','Fictif',null),
 ('50000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002','archive',null,'2026-11-01',19.05,'A','Archive fictive',now()),
 ('50000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000003','reference',null,'2026-11-01',-1.23,'B','Ajustement fictif',null);
insert into public.account_opening_balances(household_id,month,owner_slot,amount) values
 ('20000000-0000-4000-8000-000000000001','2026-11-01','B',123.45),
 ('20000000-0000-4000-8000-000000000001','2026-11-01','A',-25.10),
 ('20000000-0000-4000-8000-000000000002','2026-11-01','B',0);
create table incident_backup_20261116.t3_fixture_marker(id integer primary key, note text);
insert into incident_backup_20261116.t3_fixture_marker values(1,'Fictional incident marker');
