-- Run only against the disposable schema in polish-connected.yml.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email) values
 ('a0000000-0000-4000-8000-000000000001','assistant-owner@example.test'),
 ('a0000000-0000-4000-8000-000000000002','assistant-partner@example.test'),
 ('a0000000-0000-4000-8000-000000000003','assistant-outsider@example.test');
insert into public.households(id,name,created_by,household_mode) values
 ('b0000000-0000-4000-8000-000000000001','Foyer partagé fictif','a0000000-0000-4000-8000-000000000001','couple'),
 ('b0000000-0000-4000-8000-000000000002','Foyer seul fictif','a0000000-0000-4000-8000-000000000003','solo');
insert into public.household_members(household_id,user_id,display_name,role,slot) values
 ('b0000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000001','Owner','owner','B'),
 ('b0000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000002','Partner','member','A'),
 ('b0000000-0000-4000-8000-000000000002','a0000000-0000-4000-8000-000000000003','Outsider','owner','B');
insert into public.categories(id,household_id,name,type,created_from,owner_slot,excluded_months) values
 ('c0000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000001','Courses','expense','2026-01-01',null,'[]'),
 ('c0000000-0000-4000-8000-000000000002','b0000000-0000-4000-8000-000000000001','Salaire','income','2026-01-01','A','[]'),
 ('c0000000-0000-4000-8000-000000000003','b0000000-0000-4000-8000-000000000002','Extérieur','expense','2026-01-01','B','[]'),
 ('c0000000-0000-4000-8000-000000000004','b0000000-0000-4000-8000-000000000001','Masquée','expense','2026-01-01','B','["2026-01"]');
set local role authenticated;
select set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000001',true);
select set_config('request.headers','{"x-smart-budget-sync-version":"20261116-hf1","x-smart-budget-client-generation":"v31-t1"}',true);
do $$
declare
 h uuid:='b0000000-0000-4000-8000-000000000001'; h2 uuid:='b0000000-0000-4000-8000-000000000002';
 cat uuid:='c0000000-0000-4000-8000-000000000001'; cat2 uuid:='c0000000-0000-4000-8000-000000000002'; othercat uuid:='c0000000-0000-4000-8000-000000000003';
 request uuid:=gen_random_uuid(); second uuid:=gen_random_uuid();
 a jsonb; b jsonb; res jsonb; rev uuid; nextrev uuid;
begin
 a:=jsonb_build_object('kind','expense','categoryId',cat,'owner','common','amountCents',1234,'date','2026-01-01','label','Courses fictives');
 b:=jsonb_build_object('kind','income','categoryId',cat2,'owner','A','amountCents',4567,'date','2026-01-01','label','Salaire fictif');
 if (public.smart_assistant_commit_batch_v31(h,request,jsonb_build_array(a,b))->>'status') is distinct from 'created' then raise exception 'shared batch failed'; end if;
 if (public.smart_assistant_commit_batch_v31(h,request,jsonb_build_array(a,b))->>'status') is distinct from 'same' then raise exception 'idempotence failed'; end if;
 if (public.smart_assistant_commit_batch_v31(h,request,jsonb_build_array(b,a))->>'status') is distinct from 'conflict' then raise exception 'request reuse failed'; end if;
 if (public.smart_assistant_commit_batch_v31(h,gen_random_uuid(),jsonb_build_array(a))->>'status') is distinct from 'conflict' then raise exception 'duplicate failed'; end if;
 a:=a||'{"amountCents":2222,"owner":"B"}';
 if (public.smart_assistant_commit_batch_v31(h,second,jsonb_build_array(a,b))->>'status') is distinct from 'conflict' then raise exception 'atomic rollback failed'; end if;
 if (public.smart_assistant_commit_batch_v31(h,second,jsonb_build_array(a,a||jsonb_build_object('categoryId',othercat)))->>'status') is distinct from 'conflict' then raise exception 'foreign category failed'; end if;
 if (public.smart_assistant_commit_batch_v31(h,second,jsonb_build_array(a,a-'amountCents'))->>'status') is distinct from 'invalid' then raise exception 'missing amount failed'; end if;
 if (public.smart_assistant_commit_batch_v31(h,second,jsonb_build_array(a,a||'{"date":"2026-02-31"}'))->>'status') is distinct from 'invalid' then raise exception 'invalid date failed'; end if;
 if (public.smart_assistant_commit_batch_v31(h,second,jsonb_build_array(a,a||'{"categoryId":"c0000000-0000-4000-8000-000000000004"}'))->>'status') is distinct from 'conflict' then raise exception 'excluded month failed'; end if;
 if (public.smart_assistant_commit_batch_v31(h,second,jsonb_build_array(a))->>'status') is distinct from 'created' then raise exception 'rollback left partial transaction or receipt'; end if;
 if (public.smart_assistant_commit_batch_v31(h2,gen_random_uuid(),jsonb_build_array(a))->>'status') is distinct from 'forbidden' then raise exception 'household isolation failed'; end if;
 if (public.smart_assistant_read_rules_v31(h2)->>'status') is distinct from 'forbidden' then raise exception 'rule isolation failed'; end if;
 if (public.smart_assistant_write_rules_v31(h,null,jsonb_build_object('fake',othercat))->>'status') is distinct from 'invalid' then raise exception 'foreign rule category failed'; end if;
 res:=public.smart_assistant_write_rules_v31(h,null,jsonb_build_object('courses',cat));
 if res->>'status' is distinct from 'ok' then raise exception 'rule creation failed'; end if;
 rev:=(res->>'revision')::uuid;
 perform set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000002',true);
 res:=public.smart_assistant_read_rules_v31(h);
 if res->'rules' is distinct from jsonb_build_object('courses',cat) or (res->>'revision')::uuid is distinct from rev then raise exception 'shared rule failed'; end if;
 if (public.smart_assistant_commit_batch_v31(h,request,jsonb_build_array(a,b))->>'status') is distinct from 'conflict' then raise exception 'other actor replay failed'; end if;
 res:=public.smart_assistant_write_rules_v31(h,rev,jsonb_build_object('salaire',cat2));
 if res->>'status' is distinct from 'ok' then raise exception 'partner rule edit failed'; end if;
 nextrev:=(res->>'revision')::uuid;
 if (public.smart_assistant_write_rules_v31(h,rev,'{}')->>'status') is distinct from 'conflict' then raise exception 'lost update protection failed'; end if;
 if (public.smart_assistant_write_rules_v31(h,nextrev,'{}')->>'status') is distinct from 'ok' then raise exception 'clear failed'; end if;
 perform set_config('request.headers','{}',true);
 if (public.smart_assistant_commit_batch_v31(h,gen_random_uuid(),jsonb_build_array(a))->>'status') is distinct from 'forbidden' then raise exception 'old client guard failed'; end if;
 if (public.smart_assistant_write_rules_v31(h,nextrev,'{}')->>'status') is distinct from 'forbidden' then raise exception 'old rule client guard failed'; end if;
 if has_table_privilege('authenticated','public.smart_assistant_v31_receipts','INSERT') or has_table_privilege('authenticated','public.smart_assistant_v31_rules','UPDATE') or has_function_privilege('anon','public.smart_assistant_commit_batch_v31(uuid,uuid,jsonb)','EXECUTE') then raise exception 'unsafe grants'; end if;
 perform set_config('request.headers','{"x-smart-budget-sync-version":"20261116-hf1","x-smart-budget-client-generation":"v31-t1"}',true);
 perform set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000003',true);
 if (public.smart_assistant_commit_batch_v31(h2,gen_random_uuid(),jsonb_build_array(a||jsonb_build_object('categoryId',othercat,'owner','A')))->>'status') is distinct from 'invalid' then raise exception 'solo owner restriction failed'; end if;
 if (public.smart_assistant_commit_batch_v31(h2,gen_random_uuid(),jsonb_build_array(a||jsonb_build_object('categoryId',othercat,'owner','B')))->>'status') is distinct from 'created' then raise exception 'solo valid operation failed'; end if;
end $$;
reset role;
do $$ begin
 if (select count(*) from public.transactions where household_id='b0000000-0000-4000-8000-000000000001')<>3 then raise exception 'partial or duplicate writes'; end if;
 if (select sum(amount) from public.transactions where household_id='b0000000-0000-4000-8000-000000000001')<>80.23 then raise exception 'cent totals wrong'; end if;
 if (select count(*) from public.smart_assistant_v31_receipts)<>3 then raise exception 'receipt count wrong'; end if;
 if not exists(select from public.transactions where owner_slot is null and amount=12.34) then raise exception 'shared owner mapping wrong'; end if;
end $$;
rollback;
