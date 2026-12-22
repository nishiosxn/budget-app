\set ON_ERROR_STOP on
-- T2 local-only proposal. NOT a production migration. Run only after catalog parity.
do $$ begin
 if current_database()<>'postgres' or inet_server_port()<>5432
 or not exists(select from auth.users)
 or exists(select from auth.users where email is null or email not like '%@example.test') then
  raise exception 'Disposable fictional fixture required';
 end if;
end $$;
begin;
alter table public.transactions add constraint t2_candidate_recurrence_household_fk
 foreign key(recurrence_id,household_id) references public.recurrences(id,household_id)
 on delete set null (recurrence_id) not valid;
alter table public.transactions validate constraint t2_candidate_recurrence_household_fk;
revoke truncate,references,trigger on public.account_opening_balances from authenticated;
create function private.t2_keep_opening_identity() returns trigger
 language plpgsql set search_path='' as $$
begin
 if new.household_id is distinct from old.household_id
 or new.month is distinct from old.month
 or new.owner_slot is distinct from old.owner_slot then
  raise exception 'Opening balance identity is immutable' using errcode='23514';
 end if;
 return new;
end $$;
revoke all on function private.t2_keep_opening_identity() from public,anon,authenticated,service_role;
create trigger t2_opening_identity before update on public.account_opening_balances
 for each row execute function private.t2_keep_opening_identity();
commit;
notify pgrst, 'reload schema';
