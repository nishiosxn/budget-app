\set ON_ERROR_STOP on
-- T6 rehearsal only: not a hosted migration or publication script.
do $$ begin
 if current_database()<>'postgres' or inet_server_port()<>5432
 or not exists(select from auth.users)
 or exists(select from auth.users where email is null or email not like '%@example.test') then
  raise exception 'Disposable fictional fixture required';
 end if;
 if (select count(*) from pg_trigger where tgname='incident_20261116_maintenance_lock' and tgenabled='O')<>6 then
  raise exception 'Historical guards missing';
 end if;
end $$;
begin;
set local lock_timeout='5s';
lock table public.account_opening_balances, public.budgets, public.categories, public.households, public.recurrences, public.transactions in access exclusive mode;
-- Unconditional on these six tables, including SECURITY DEFINER and privileged callers.
-- Other tables, Auth, administration, storage and invites require separate quiescence.
create or replace function incident_backup_20261116.freeze_financial_writes()
 returns trigger language plpgsql set search_path='' as $function$
begin
 raise exception 'Smart Budget : maintenance des écritures financières.' using errcode='P0001';
end;
$function$;
commit;
