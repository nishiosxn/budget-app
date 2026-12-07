\set ON_ERROR_STOP on
-- T5 local-only transition candidate, not an authorized hosted migration.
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
create or replace function incident_backup_20261116.freeze_financial_writes()
 returns trigger language plpgsql set search_path='' as $function$
declare v_headers text; v_client_version text; v_generation text;
begin
 if current_user in ('authenticated','anon') then
  v_headers:=current_setting('request.headers',true);
  if v_headers is not null and v_headers<>'' then
   begin
    v_client_version:=(v_headers::jsonb)->>'x-smart-budget-sync-version';
    v_generation:=(v_headers::jsonb)->>'x-smart-budget-client-generation';
   exception when others then v_client_version:=null;v_generation:=null;
   end;
  end if;
  if v_client_version is distinct from '20261116-hf1' or v_generation is distinct from 'v31-t1' then
   raise exception 'Smart Budget : version obsolète bloquée pour protéger les données restaurées. Rechargez la version officielle.' using errcode='P0001';
  end if;
 end if;
 if TG_OP='DELETE' then return OLD; end if;
 return NEW;
end;
$function$;
commit;
