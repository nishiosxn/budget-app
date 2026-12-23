-- Disposable historical catalog plus the previously qualified T2/T5 guards.
\set ON_ERROR_STOP on
do $$ begin
 if current_database()<>'postgres' or inet_server_port()<>5432 or exists(select from auth.users) then
  raise exception 'Fresh disposable catalog required';
 end if;
end $$;
insert into auth.users(id,email) values ('b1000000-0000-4000-8000-000000000001','catalog-fixture@example.test');
\ir ../t2-security/candidate-hardening.sql
\ir ../t5-recipe/transition-candidate.sql
delete from auth.users where id='b1000000-0000-4000-8000-000000000001';
