-- Additive V3.1 rollout. No changes to historical pilot or existing financial rows.
-- Public tables are included in the existing encrypted public-schema backup;
-- only the narrowly scoped private RPC implementations can access them.
begin;
create table public.smart_assistant_v31_receipts (
 household_id uuid not null references public.households(id) on delete cascade,
 request_id uuid not null,
 actor_user_id uuid not null,
 payload_digest bytea not null check (octet_length(payload_digest)=32),
 operation_count integer not null check (operation_count between 1 and 12),
 created_at timestamptz not null default now(),
 primary key (household_id,request_id)
);
create table public.smart_assistant_v31_rules (
 household_id uuid primary key references public.households(id) on delete cascade,
 revision uuid not null default gen_random_uuid(),
 associations jsonb not null default '{}'::jsonb check (jsonb_typeof(associations)='object'),
 updated_at timestamptz not null default now()
);
alter table public.smart_assistant_v31_receipts enable row level security;
alter table public.smart_assistant_v31_rules enable row level security;
revoke all on public.smart_assistant_v31_receipts, public.smart_assistant_v31_rules from public, anon, authenticated;

-- The internal definer is necessary to make receipt creation non-spoofable.
-- It lives outside the exposed schema and rechecks the verified current identity,
-- the membership, and both production write-guard headers. Membership/household
-- rows stay locked until completion, including a concurrent removal/mode change.
create function private.smart_assistant_v31_authorize(p_household_id uuid,p_write boolean)
returns text language plpgsql security definer set search_path='' as $$
declare v_mode text; v_headers jsonb;
begin
 if auth.uid() is null or p_household_id is null then return null; end if;
 if p_write then
  v_headers:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
  if v_headers->>'x-smart-budget-sync-version' is distinct from '20261116-hf1'
     or v_headers->>'x-smart-budget-client-generation' is distinct from 'v31-t1' then
   return null;
  end if;
 end if;
 select h.household_mode into v_mode from public.households h
 join public.household_members m on m.household_id=h.id
 where h.id=p_household_id and m.user_id=auth.uid()
   and h.household_mode in ('solo','couple')
   and (m.slot in ('A','B') or m.slot is null)
 for share of h,m;
 return v_mode;
end $$;
revoke all on function private.smart_assistant_v31_authorize(uuid,boolean) from public,anon,authenticated;

create function private.smart_assistant_v31_commit(p_household_id uuid,p_request_id uuid,p_actions jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 v_mode text; v_actor uuid:=auth.uid(); v_digest bytea;
 v_receipt public.smart_assistant_v31_receipts%rowtype;
 v_action jsonb; v_category public.categories%rowtype;
 v_category_id uuid; v_slot text; v_kind text; v_cents bigint; v_date date; v_label text;
 v_index integer:=0; v_today date:=(now() at time zone 'Europe/Paris')::date;
begin
 v_mode:=private.smart_assistant_v31_authorize(p_household_id,true);
 if v_mode is null then return jsonb_build_object('status','forbidden'); end if;
 if p_request_id is null or jsonb_typeof(p_actions) is distinct from 'array' then
  return jsonb_build_object('status','invalid'); end if;
 if jsonb_array_length(p_actions) not between 1 and 12 or octet_length(p_actions::text)>24000 then
  return jsonb_build_object('status','invalid'); end if;
 -- Same lock namespace as the historical atomic pilot. Other household writes
 -- using this RPC serialize; ordinary manual entries retain their own semantics.
 perform pg_advisory_xact_lock(hashtextextended(p_household_id::text,3101));
 v_digest:=sha256(convert_to(p_actions::text,'UTF8'));
 select * into v_receipt from public.smart_assistant_v31_receipts
 where household_id=p_household_id and request_id=p_request_id;
 if found then
  if v_receipt.actor_user_id<>v_actor or v_receipt.payload_digest<>v_digest then
   return jsonb_build_object('status','conflict'); end if;
  return jsonb_build_object('status','same','count',v_receipt.operation_count);
 end if;
 -- An exception in this block rolls back every insert, including the receipt.
 begin
  for v_action in select value from jsonb_array_elements(p_actions) loop
   v_index:=v_index+1;
   if jsonb_typeof(v_action) is distinct from 'object' then raise exception using errcode='22023',message='invalid action'; end if;
   v_kind:=v_action->>'kind'; v_label:=btrim(v_action->>'label');
   if v_kind is null or v_kind not in ('expense','income')
      or coalesce(v_action->>'categoryId','') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
      or jsonb_typeof(v_action->'amountCents') is distinct from 'number'
      or coalesce(v_action->>'amountCents','') !~ '^[0-9]{1,9}$'
      or coalesce(v_action->>'date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
      or jsonb_typeof(v_action->'label') is distinct from 'string'
      or coalesce(char_length(v_label),0) not between 1 and 120
      or coalesce(v_action->>'owner','') not in ('A','B','common')
      or (v_mode='solo' and v_action->>'owner'<>'B') then
    raise exception using errcode='22023',message='invalid operation'; end if;
   v_cents:=(v_action->>'amountCents')::bigint; v_date:=(v_action->>'date')::date;
   if v_cents not between 1 and 100000000 or v_date>v_today then
    raise exception using errcode='22023',message='invalid amount or date'; end if;
   v_category_id:=(v_action->>'categoryId')::uuid;
   v_slot:=case when v_action->>'owner'='common' then null else v_action->>'owner' end;
   select * into v_category from public.categories
    where id=v_category_id and household_id=p_household_id and archived_at is null
      and not is_saving and type=v_kind for update;
   if not found or v_date<v_category.created_from
      or v_category.excluded_months ? to_char(v_date,'YYYY-MM') then
    raise exception using errcode='P0002',message='unavailable category'; end if;
   -- Same conservative duplicate criterion as RC2, including preceding rows
   -- of this transaction. No unique natural key on legitimate manual repeats.
   if exists(select from public.transactions t where t.household_id=p_household_id
     and t.category_id=v_category_id and t.owner_slot is not distinct from v_slot
     and t.amount=v_cents::numeric/100 and t.transaction_date=v_date and t.archived_at is null) then
    raise exception using errcode='P0002',message='possible duplicate'; end if;
   insert into public.transactions(household_id,category_id,legacy_id,owner_slot,amount,transaction_date,label,metadata)
   values(p_household_id,v_category_id,'smart-assistant-v31-'||p_request_id::text||'-'||v_index,
    v_slot,v_cents::numeric/100,v_date,v_label,jsonb_build_object('type',v_kind,'assistantRequestId',p_request_id::text,'origin','smart-assistant-v31'));
  end loop;
  insert into public.smart_assistant_v31_receipts(household_id,request_id,actor_user_id,payload_digest,operation_count)
  values(p_household_id,p_request_id,v_actor,v_digest,v_index);
 exception when sqlstate 'P0002' or unique_violation or foreign_key_violation then
  return jsonb_build_object('status','conflict');
 when data_exception or check_violation or not_null_violation then
  return jsonb_build_object('status','invalid');
 end;
 return jsonb_build_object('status','created','count',v_index);
end $$;

-- Shared map by household, with optimistic revision. Never overwrite another
-- device's edits using a stale revision. Invalid/archived categories are omitted
-- at read time, and all supplied UUIDs must belong to this household.
create function private.smart_assistant_v31_read_rules(p_household_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_row public.smart_assistant_v31_rules%rowtype; v_rules jsonb;
begin
 if private.smart_assistant_v31_authorize(p_household_id,false) is null then
  return jsonb_build_object('status','forbidden'); end if;
 select * into v_row from public.smart_assistant_v31_rules where household_id=p_household_id;
 if not found then return jsonb_build_object('status','ok','revision',null,'rules','{}'::jsonb); end if;
 select coalesce(jsonb_object_agg(r.key,r.value),'{}'::jsonb) into v_rules
 from jsonb_each_text(v_row.associations) r join public.categories c on c.id::text=r.value
 where c.household_id=p_household_id and c.archived_at is null and not c.is_saving and c.type in ('income','expense');
 return jsonb_build_object('status','ok','revision',v_row.revision,'rules',v_rules);
end $$;

create function private.smart_assistant_v31_write_rules(p_household_id uuid,p_revision uuid,p_rules jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_current uuid; v_next uuid:=gen_random_uuid(); v_entry record;
begin
 if private.smart_assistant_v31_authorize(p_household_id,true) is null then
  return jsonb_build_object('status','forbidden'); end if;
 if jsonb_typeof(p_rules) is distinct from 'object' or octet_length(p_rules::text)>32000 then
  return jsonb_build_object('status','invalid'); end if;
 if (select count(*) from jsonb_each(p_rules))>200 then return jsonb_build_object('status','invalid'); end if;
 perform pg_advisory_xact_lock(hashtextextended(p_household_id::text,3101));
 select revision into v_current from public.smart_assistant_v31_rules where household_id=p_household_id;
 if v_current is distinct from p_revision then return jsonb_build_object('status','conflict'); end if;
 for v_entry in select key,value from jsonb_each(p_rules) loop
  if char_length(v_entry.key) not between 1 and 80 or v_entry.key !~ '^[a-z0-9]+( [a-z0-9]+)*$'
    or jsonb_typeof(v_entry.value) is distinct from 'string'
    or not exists(select from public.categories c where c.id::text=(v_entry.value#>>'{}')
      and c.household_id=p_household_id and c.archived_at is null and not c.is_saving and c.type in ('income','expense')) then
    return jsonb_build_object('status','invalid'); end if;
 end loop;
 insert into public.smart_assistant_v31_rules(household_id,revision,associations,updated_at)
 values(p_household_id,v_next,p_rules,now()) on conflict(household_id) do update
 set revision=excluded.revision,associations=excluded.associations,updated_at=excluded.updated_at;
 return jsonb_build_object('status','ok','revision',v_next,'rules',p_rules);
end $$;

-- Public endpoints are invokers; implementation schema is intentionally not exposed.
create function public.smart_assistant_commit_batch_v31(p_household_id uuid,p_request_id uuid,p_actions jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select private.smart_assistant_v31_commit(p_household_id,p_request_id,p_actions)
$$;
create function public.smart_assistant_read_rules_v31(p_household_id uuid)
returns jsonb language sql security invoker set search_path='' as $$
 select private.smart_assistant_v31_read_rules(p_household_id)
$$;
create function public.smart_assistant_write_rules_v31(p_household_id uuid,p_revision uuid,p_rules jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select private.smart_assistant_v31_write_rules(p_household_id,p_revision,p_rules)
$$;
revoke all on function private.smart_assistant_v31_commit(uuid,uuid,jsonb),private.smart_assistant_v31_read_rules(uuid),private.smart_assistant_v31_write_rules(uuid,uuid,jsonb),public.smart_assistant_commit_batch_v31(uuid,uuid,jsonb),public.smart_assistant_read_rules_v31(uuid),public.smart_assistant_write_rules_v31(uuid,uuid,jsonb) from public,anon,authenticated;
grant usage on schema private to authenticated;
grant execute on function private.smart_assistant_v31_commit(uuid,uuid,jsonb),private.smart_assistant_v31_read_rules(uuid),private.smart_assistant_v31_write_rules(uuid,uuid,jsonb),public.smart_assistant_commit_batch_v31(uuid,uuid,jsonb),public.smart_assistant_read_rules_v31(uuid),public.smart_assistant_write_rules_v31(uuid,uuid,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
