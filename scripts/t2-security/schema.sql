\set ON_ERROR_STOP on
-- T2 disposable schema: generated solely from catalog metadata, 2026-12-07.
-- No data, credentials, auth rows, backups or production connection details.
-- Do not apply to a hosted instance.
do $$ begin
 if current_database()<>'postgres' or inet_server_port()<>5432 or exists(select from auth.users) or to_regclass('public.households') is not null then
  raise exception 'Expected a fresh disposable Supabase instance';
 end if;
end $$;
set search_path=public,pg_catalog;
create schema if not exists private;
create schema if not exists incident_backup_20261116;
create extension if not exists pgcrypto with schema extensions;
revoke all on schema "private" from public,anon,authenticated,service_role;
grant usage on schema "private" to "authenticated";
revoke all on schema "incident_backup_20261116" from public,anon,authenticated,service_role;
create table public."account_opening_balances"(
 "household_id" uuid not null,
 "month" date not null,
 "owner_slot" text not null,
 "amount" numeric default 0 not null,
 "created_at" timestamp with time zone default now() not null,
 "updated_at" timestamp with time zone default now() not null
);
revoke all on table public."account_opening_balances" from public,anon,authenticated,service_role;
alter table public."account_opening_balances" enable row level security;
create table public."admin_audit_log"(
 "id" bigint generated always as identity not null,
 "actor_user_id" uuid,
 "action" text not null,
 "target_user_id" uuid,
 "target_household_id" uuid,
 "details" jsonb default '{}'::jsonb not null,
 "created_at" timestamp with time zone default now() not null
);
revoke all on table public."admin_audit_log" from public,anon,authenticated,service_role;
alter table public."admin_audit_log" enable row level security;
create table public."app_admins"(
 "user_id" uuid not null,
 "created_at" timestamp with time zone default now() not null,
 "created_by" uuid
);
revoke all on table public."app_admins" from public,anon,authenticated,service_role;
alter table public."app_admins" enable row level security;
create table public."budgets"(
 "id" uuid default gen_random_uuid() not null,
 "household_id" uuid not null,
 "category_id" uuid not null,
 "month" date not null,
 "planned_amount" numeric(12,2) default 0 not null,
 "created_at" timestamp with time zone default now() not null,
 "updated_at" timestamp with time zone default now() not null,
 "scope" text default 'forward'::text not null,
 "owner_slot" text,
 "archived_at" timestamp with time zone
);
revoke all on table public."budgets" from public,anon,authenticated,service_role;
alter table public."budgets" enable row level security;
create table public."categories"(
 "id" uuid default gen_random_uuid() not null,
 "household_id" uuid not null,
 "legacy_id" text,
 "name" text not null,
 "type" text not null,
 "group_name" text,
 "owner_user_id" uuid,
 "is_saving" boolean default false not null,
 "created_from" date default (date_trunc('month'::text, (CURRENT_DATE)::timestamp with time zone))::date not null,
 "archived_at" timestamp with time zone,
 "sort_order" integer default 0 not null,
 "created_at" timestamp with time zone default now() not null,
 "updated_at" timestamp with time zone default now() not null,
 "owner_slot" text,
 "excluded_months" jsonb default '[]'::jsonb not null,
 "is_custom" boolean default false not null
);
revoke all on table public."categories" from public,anon,authenticated,service_role;
alter table public."categories" enable row level security;
create table public."household_invites"(
 "id" uuid default gen_random_uuid() not null,
 "household_id" uuid not null,
 "slot" text not null,
 "created_by" uuid not null,
 "created_at" timestamp with time zone default now() not null,
 "expires_at" timestamp with time zone default (now() + '7 days'::interval) not null,
 "accepted_by" uuid,
 "accepted_at" timestamp with time zone,
 "token_hash" text not null
);
revoke all on table public."household_invites" from public,anon,authenticated,service_role;
alter table public."household_invites" enable row level security;
create table public."household_members"(
 "household_id" uuid not null,
 "user_id" uuid not null,
 "display_name" text not null,
 "role" text default 'member'::text not null,
 "joined_at" timestamp with time zone default now() not null,
 "slot" text
);
revoke all on table public."household_members" from public,anon,authenticated,service_role;
alter table public."household_members" enable row level security;
create table public."households"(
 "id" uuid default gen_random_uuid() not null,
 "name" text not null,
 "created_by" uuid,
 "created_at" timestamp with time zone default now() not null,
 "updated_at" timestamp with time zone default now() not null,
 "person_b_label" text default 'Personne 1'::text not null,
 "person_a_label" text default 'Personne 2'::text not null,
 "household_mode" text default 'couple'::text not null
);
revoke all on table public."households" from public,anon,authenticated,service_role;
alter table public."households" enable row level security;
create table public."recurrences"(
 "id" uuid default gen_random_uuid() not null,
 "household_id" uuid not null,
 "category_id" uuid not null,
 "amount" numeric(12,2) not null,
 "label" text,
 "owner_user_id" uuid,
 "start_month" date not null,
 "end_month" date,
 "excluded_months" jsonb default '[]'::jsonb not null,
 "overrides" jsonb default '{}'::jsonb not null,
 "created_at" timestamp with time zone default now() not null,
 "updated_at" timestamp with time zone default now() not null,
 "legacy_id" text,
 "owner_slot" text,
 "start_day" smallint default 1 not null,
 "metadata" jsonb default '{}'::jsonb not null,
 "archived_at" timestamp with time zone
);
revoke all on table public."recurrences" from public,anon,authenticated,service_role;
alter table public."recurrences" enable row level security;
create table public."smart_assistant_pilot_batch_receipts"(
 "household_id" uuid not null,
 "request_id" uuid not null,
 "payload_hash" text not null,
 "result" jsonb not null,
 "created_at" timestamp with time zone default now() not null
);
revoke all on table public."smart_assistant_pilot_batch_receipts" from public,anon,authenticated,service_role;
alter table public."smart_assistant_pilot_batch_receipts" enable row level security;
create table public."transactions"(
 "id" uuid default gen_random_uuid() not null,
 "household_id" uuid not null,
 "category_id" uuid not null,
 "legacy_id" text,
 "amount" numeric(12,2) not null,
 "transaction_date" date not null,
 "label" text,
 "owner_user_id" uuid,
 "recurrence_id" uuid,
 "is_adjustment" boolean default false not null,
 "adjustment_label" text,
 "created_at" timestamp with time zone default now() not null,
 "updated_at" timestamp with time zone default now() not null,
 "owner_slot" text,
 "metadata" jsonb default '{}'::jsonb not null,
 "archived_at" timestamp with time zone
);
revoke all on table public."transactions" from public,anon,authenticated,service_role;
alter table public."transactions" enable row level security;
alter table public."account_opening_balances" add constraint "account_opening_balances_month_check" CHECK ((month = (date_trunc('month'::text, (month)::timestamp with time zone))::date));
alter table public."account_opening_balances" add constraint "account_opening_balances_owner_slot_check" CHECK ((owner_slot = ANY (ARRAY['B'::text, 'A'::text])));
alter table public."account_opening_balances" add constraint "account_opening_balances_pkey" PRIMARY KEY (household_id, month, owner_slot);
alter table public."admin_audit_log" add constraint "admin_audit_log_action_check" CHECK (((char_length(action) >= 1) AND (char_length(action) <= 80)));
alter table public."admin_audit_log" add constraint "admin_audit_log_pkey" PRIMARY KEY (id);
alter table public."app_admins" add constraint "app_admins_pkey" PRIMARY KEY (user_id);
alter table public."budgets" add constraint "budgets_household_id_category_id_month_key" UNIQUE (household_id, category_id, month);
alter table public."budgets" add constraint "budgets_month_check" CHECK ((month = (date_trunc('month'::text, (month)::timestamp with time zone))::date));
alter table public."budgets" add constraint "budgets_owner_slot_check" CHECK (((owner_slot IS NULL) OR (owner_slot = ANY (ARRAY['B'::text, 'A'::text]))));
alter table public."budgets" add constraint "budgets_pkey" PRIMARY KEY (id);
alter table public."budgets" add constraint "budgets_planned_amount_check" CHECK ((planned_amount >= (0)::numeric));
alter table public."budgets" add constraint "budgets_scope_check" CHECK ((scope = ANY (ARRAY['month'::text, 'forward'::text])));
alter table public."categories" add constraint "categories_created_from_check" CHECK ((created_from = (date_trunc('month'::text, (created_from)::timestamp with time zone))::date));
alter table public."categories" add constraint "categories_id_household_id_key" UNIQUE (id, household_id);
alter table public."categories" add constraint "categories_name_check" CHECK (((char_length(name) >= 1) AND (char_length(name) <= 100)));
alter table public."categories" add constraint "categories_owner_slot_check" CHECK (((owner_slot IS NULL) OR (owner_slot = ANY (ARRAY['B'::text, 'A'::text]))));
alter table public."categories" add constraint "categories_pkey" PRIMARY KEY (id);
alter table public."categories" add constraint "categories_type_check" CHECK ((type = ANY (ARRAY['income'::text, 'expense'::text])));
alter table public."household_invites" add constraint "household_invites_pkey" PRIMARY KEY (id);
alter table public."household_invites" add constraint "household_invites_slot_check" CHECK ((slot = ANY (ARRAY['B'::text, 'A'::text])));
alter table public."household_invites" add constraint "household_invites_token_hash_format" CHECK ((token_hash ~ '^[0-9a-f]{64}$'::text));
alter table public."household_members" add constraint "household_members_display_name_check" CHECK (((char_length(display_name) >= 1) AND (char_length(display_name) <= 60)));
alter table public."household_members" add constraint "household_members_pkey" PRIMARY KEY (household_id, user_id);
alter table public."household_members" add constraint "household_members_role_check" CHECK ((role = ANY (ARRAY['owner'::text, 'member'::text])));
alter table public."household_members" add constraint "household_members_slot_check" CHECK (((slot IS NULL) OR (slot = ANY (ARRAY['B'::text, 'A'::text]))));
alter table public."households" add constraint "households_household_mode_check" CHECK ((household_mode = ANY (ARRAY['solo'::text, 'couple'::text])));
alter table public."households" add constraint "households_name_check" CHECK (((char_length(name) >= 1) AND (char_length(name) <= 80)));
alter table public."households" add constraint "households_pkey" PRIMARY KEY (id);
alter table public."recurrences" add constraint "recurrences_check" CHECK (((end_month IS NULL) OR (end_month >= start_month)));
alter table public."recurrences" add constraint "recurrences_end_month_check" CHECK (((end_month IS NULL) OR (end_month = (date_trunc('month'::text, (end_month)::timestamp with time zone))::date)));
alter table public."recurrences" add constraint "recurrences_id_household_id_key" UNIQUE (id, household_id);
alter table public."recurrences" add constraint "recurrences_owner_slot_check" CHECK (((owner_slot IS NULL) OR (owner_slot = ANY (ARRAY['B'::text, 'A'::text]))));
alter table public."recurrences" add constraint "recurrences_pkey" PRIMARY KEY (id);
alter table public."recurrences" add constraint "recurrences_start_day_check" CHECK (((start_day >= 1) AND (start_day <= 31)));
alter table public."recurrences" add constraint "recurrences_start_month_check" CHECK ((start_month = (date_trunc('month'::text, (start_month)::timestamp with time zone))::date));
alter table public."smart_assistant_pilot_batch_receipts" add constraint "smart_assistant_pilot_batch_receipts_pkey" PRIMARY KEY (household_id, request_id);
alter table public."transactions" add constraint "transactions_owner_slot_check" CHECK (((owner_slot IS NULL) OR (owner_slot = ANY (ARRAY['B'::text, 'A'::text]))));
alter table public."transactions" add constraint "transactions_pkey" PRIMARY KEY (id);
alter table public."account_opening_balances" add constraint "account_opening_balances_household_id_fkey" FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE;
alter table public."admin_audit_log" add constraint "admin_audit_log_actor_user_id_fkey" FOREIGN KEY (actor_user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public."admin_audit_log" add constraint "admin_audit_log_target_household_id_fkey" FOREIGN KEY (target_household_id) REFERENCES households(id) ON DELETE SET NULL;
alter table public."admin_audit_log" add constraint "admin_audit_log_target_user_id_fkey" FOREIGN KEY (target_user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public."app_admins" add constraint "app_admins_created_by_fkey" FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public."app_admins" add constraint "app_admins_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public."budgets" add constraint "budgets_category_id_household_id_fkey" FOREIGN KEY (category_id, household_id) REFERENCES categories(id, household_id) ON DELETE CASCADE;
alter table public."budgets" add constraint "budgets_household_id_fkey" FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE;
alter table public."categories" add constraint "categories_household_id_fkey" FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE;
alter table public."categories" add constraint "categories_owner_user_id_fkey" FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public."household_invites" add constraint "household_invites_accepted_by_fkey" FOREIGN KEY (accepted_by) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public."household_invites" add constraint "household_invites_created_by_fkey" FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public."household_invites" add constraint "household_invites_household_id_fkey" FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE;
alter table public."household_members" add constraint "household_members_household_id_fkey" FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE;
alter table public."household_members" add constraint "household_members_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public."households" add constraint "households_created_by_fkey" FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public."recurrences" add constraint "recurrences_category_id_household_id_fkey" FOREIGN KEY (category_id, household_id) REFERENCES categories(id, household_id) ON DELETE RESTRICT;
alter table public."recurrences" add constraint "recurrences_household_id_fkey" FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE;
alter table public."recurrences" add constraint "recurrences_owner_user_id_fkey" FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public."smart_assistant_pilot_batch_receipts" add constraint "smart_assistant_pilot_batch_receipts_household_id_fkey" FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE;
alter table public."transactions" add constraint "transactions_category_id_household_id_fkey" FOREIGN KEY (category_id, household_id) REFERENCES categories(id, household_id) ON DELETE RESTRICT;
alter table public."transactions" add constraint "transactions_household_id_fkey" FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE;
alter table public."transactions" add constraint "transactions_owner_user_id_fkey" FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public."transactions" add constraint "transactions_recurrence_id_fkey" FOREIGN KEY (recurrence_id) REFERENCES recurrences(id) ON DELETE SET NULL;
CREATE INDEX admin_audit_log_actor_user_idx ON public.admin_audit_log USING btree (actor_user_id);
CREATE INDEX admin_audit_log_target_household_idx ON public.admin_audit_log USING btree (target_household_id);
CREATE INDEX admin_audit_log_target_user_idx ON public.admin_audit_log USING btree (target_user_id);
CREATE INDEX app_admins_created_by_idx ON public.app_admins USING btree (created_by);
CREATE INDEX budgets_category_household_idx ON public.budgets USING btree (category_id, household_id);
CREATE INDEX budgets_household_month_idx ON public.budgets USING btree (household_id, month);
CREATE INDEX categories_household_idx ON public.categories USING btree (household_id);
CREATE UNIQUE INDEX categories_household_legacy_uidx ON public.categories USING btree (household_id, legacy_id) WHERE (legacy_id IS NOT NULL);
CREATE INDEX categories_owner_user_idx ON public.categories USING btree (owner_user_id);
CREATE INDEX household_invites_accepted_by_idx ON public.household_invites USING btree (accepted_by);
CREATE INDEX household_invites_created_by_idx ON public.household_invites USING btree (created_by);
CREATE INDEX household_invites_household_idx ON public.household_invites USING btree (household_id);
CREATE UNIQUE INDEX household_invites_token_hash_unique ON public.household_invites USING btree (token_hash);
CREATE UNIQUE INDEX household_members_household_slot_unique ON public.household_members USING btree (household_id, slot) WHERE (slot IS NOT NULL);
CREATE INDEX household_members_user_idx ON public.household_members USING btree (user_id);
CREATE INDEX households_created_by_idx ON public.households USING btree (created_by);
CREATE INDEX recurrences_category_household_idx ON public.recurrences USING btree (category_id, household_id);
CREATE INDEX recurrences_household_idx ON public.recurrences USING btree (household_id);
CREATE UNIQUE INDEX recurrences_household_legacy_uidx ON public.recurrences USING btree (household_id, legacy_id) WHERE (legacy_id IS NOT NULL);
CREATE INDEX recurrences_owner_user_idx ON public.recurrences USING btree (owner_user_id);
CREATE INDEX transactions_category_household_idx ON public.transactions USING btree (category_id, household_id);
CREATE INDEX transactions_household_date_idx ON public.transactions USING btree (household_id, transaction_date);
CREATE UNIQUE INDEX transactions_household_legacy_uidx ON public.transactions USING btree (household_id, legacy_id) WHERE (legacy_id IS NOT NULL);
CREATE INDEX transactions_owner_user_idx ON public.transactions USING btree (owner_user_id);
CREATE INDEX transactions_recurrence_idx ON public.transactions USING btree (recurrence_id);
CREATE OR REPLACE FUNCTION incident_backup_20261116.freeze_financial_writes()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
declare
 v_headers text;
 v_client_version text;
begin
 if current_user in ('authenticated','anon') then
  v_headers:=current_setting('request.headers',true);
  if v_headers is not null and v_headers<>'' then
   begin
    v_client_version:=(v_headers::jsonb)->>'x-smart-budget-sync-version';
   exception when others then
    v_client_version:=null;
   end;
  end if;
  if v_client_version is distinct from '20261116-hf1' then
   raise exception 'Smart Budget : version obsolète bloquée pour protéger les données restaurées. Rechargez la version officielle.' using errcode='P0001';
  end if;
 end if;
 if TG_OP='DELETE' then return OLD; end if;
 return NEW;
end;
$function$;
revoke all on function "incident_backup_20261116"."freeze_financial_writes"() from public,anon,authenticated,service_role;
grant execute on function "incident_backup_20261116"."freeze_financial_writes"() to PUBLIC;
grant execute on function "incident_backup_20261116"."freeze_financial_writes"() to "anon";
grant execute on function "incident_backup_20261116"."freeze_financial_writes"() to "authenticated";
grant execute on function "incident_backup_20261116"."freeze_financial_writes"() to "service_role";
CREATE OR REPLACE FUNCTION private.enforce_household_member_limit()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if (select count(*) from public.household_members where household_id = new.household_id) >= 2 then
    raise exception 'Household already has two members';
  end if;
  return new;
end;
$function$;
revoke all on function "private"."enforce_household_member_limit"() from public,anon,authenticated,service_role;
grant execute on function "private"."enforce_household_member_limit"() to PUBLIC;
grant execute on function "private"."enforce_household_member_limit"() to "anon";
grant execute on function "private"."enforce_household_member_limit"() to "authenticated";
grant execute on function "private"."enforce_household_member_limit"() to "service_role";
CREATE OR REPLACE FUNCTION private.grant_app_admin_by_email(p_email text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user uuid;
begin
  select id into v_user
  from auth.users
  where lower(email) = lower(trim(p_email))
  limit 1;

  if v_user is null then
    raise exception 'No account exists for this email';
  end if;

  insert into public.app_admins(user_id)
  values (v_user)
  on conflict (user_id) do nothing;

  return v_user;
end;
$function$;
revoke all on function "private"."grant_app_admin_by_email"(p_email text) from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.is_household_creator(p_household_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1
    from public.households h
    where h.id = p_household_id
      and h.created_by = (select auth.uid())
  );
$function$;
revoke all on function "private"."is_household_creator"(p_household_id uuid) from public,anon,authenticated,service_role;
grant execute on function "private"."is_household_creator"(p_household_id uuid) to "authenticated";
CREATE OR REPLACE FUNCTION private.is_household_member(p_household_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1
    from public.household_members hm
    where hm.household_id = p_household_id
      and hm.user_id = (select auth.uid())
  );
$function$;
revoke all on function "private"."is_household_member"(p_household_id uuid) from public,anon,authenticated,service_role;
grant execute on function "private"."is_household_member"(p_household_id uuid) to "authenticated";
CREATE OR REPLACE FUNCTION private.is_household_owner(p_household_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1
    from public.household_members hm
    where hm.household_id = p_household_id
      and hm.user_id = (select auth.uid())
      and hm.role = 'owner'
  );
$function$;
revoke all on function "private"."is_household_owner"(p_household_id uuid) from public,anon,authenticated,service_role;
grant execute on function "private"."is_household_owner"(p_household_id uuid) to "authenticated";
CREATE OR REPLACE FUNCTION private.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  new.updated_at = now();
  return new;
end;
$function$;
revoke all on function "private"."set_updated_at"() from public,anon,authenticated,service_role;
grant execute on function "private"."set_updated_at"() to PUBLIC;
grant execute on function "private"."set_updated_at"() to "anon";
grant execute on function "private"."set_updated_at"() to "authenticated";
grant execute on function "private"."set_updated_at"() to "service_role";
CREATE OR REPLACE FUNCTION private.user_is_household_member(p_household_id uuid, p_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1
    from public.household_members hm
    where hm.household_id = p_household_id
      and hm.user_id = p_user_id
  );
$function$;
revoke all on function "private"."user_is_household_member"(p_household_id uuid, p_user_id uuid) from public,anon,authenticated,service_role;
grant execute on function "private"."user_is_household_member"(p_household_id uuid, p_user_id uuid) to "authenticated";
CREATE OR REPLACE FUNCTION public.accept_household_invite(p_token text, p_display_name text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user uuid := auth.uid();
  v_invite public.household_invites%rowtype;
begin
  if v_user is null then
    raise exception 'Authentication required';
  end if;
  if p_token is null or char_length(p_token) < 32 then
    raise exception 'Invite invalid or expired';
  end if;
  if p_display_name is null or char_length(trim(p_display_name)) = 0 then
    raise exception 'Display name required';
  end if;

  select * into v_invite
  from public.household_invites
  where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and accepted_at is null
    and expires_at > now()
  for update;

  if not found then
    raise exception 'Invite invalid or expired';
  end if;

  if exists (
    select 1 from public.household_members
    where household_id = v_invite.household_id and user_id = v_user
  ) then
    update public.household_invites
    set accepted_by = v_user, accepted_at = now()
    where id = v_invite.id;
    return v_invite.household_id;
  end if;

  if (select count(*) from public.household_members where household_id = v_invite.household_id) >= 2 then
    raise exception 'Household already has two members';
  end if;
  if exists (
    select 1 from public.household_members
    where household_id = v_invite.household_id and slot = v_invite.slot
  ) then
    raise exception 'Slot already occupied';
  end if;

  insert into public.household_members(household_id, user_id, display_name, role, slot)
  values (v_invite.household_id, v_user, left(trim(p_display_name), 60), 'member', v_invite.slot);

  update public.household_invites
  set accepted_by = v_user, accepted_at = now()
  where id = v_invite.id;

  return v_invite.household_id;
end;
$function$;
revoke all on function "public"."accept_household_invite"(p_token text, p_display_name text) from public,anon,authenticated,service_role;
grant execute on function "public"."accept_household_invite"(p_token text, p_display_name text) to "authenticated";
CREATE OR REPLACE FUNCTION public.create_household(p_name text, p_display_name text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user uuid := auth.uid();
  v_household uuid := gen_random_uuid();
begin
  if v_user is null then
    raise exception 'Authentication required';
  end if;
  if p_name is null or char_length(trim(p_name)) = 0 then
    raise exception 'Household name required';
  end if;
  if p_display_name is null or char_length(trim(p_display_name)) = 0 then
    raise exception 'Display name required';
  end if;

  insert into public.households(id,name,created_by)
  values(v_household,trim(p_name),v_user);

  insert into public.household_members(household_id,user_id,display_name,role,slot)
  values(v_household,v_user,trim(p_display_name),'owner','B');

  return v_household;
end;
$function$;
revoke all on function "public"."create_household"(p_name text, p_display_name text) from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.create_household_invite(p_household_id uuid, p_slot text DEFAULT 'A'::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user uuid := auth.uid();
  v_token text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
begin
  if v_user is null then
    raise exception 'Authentication required';
  end if;
  if not private.is_household_owner(p_household_id) then
    raise exception 'Owner required';
  end if;
  if p_slot not in ('B', 'A') then
    raise exception 'Invalid slot';
  end if;
  if (select count(*) from public.household_members where household_id = p_household_id) >= 2 then
    raise exception 'Household already has two members';
  end if;
  if exists (
    select 1 from public.household_members
    where household_id = p_household_id and slot = p_slot
  ) then
    raise exception 'Slot already occupied';
  end if;

  delete from public.household_invites
  where household_id = p_household_id
    and slot = p_slot
    and accepted_at is null;

  insert into public.household_invites(household_id, token_hash, slot, created_by)
  values (p_household_id, encode(extensions.digest(v_token, 'sha256'), 'hex'), p_slot, v_user);

  return v_token;
end;
$function$;
revoke all on function "public"."create_household_invite"(p_household_id uuid, p_slot text) from public,anon,authenticated,service_role;
grant execute on function "public"."create_household_invite"(p_household_id uuid, p_slot text) to "authenticated";
CREATE OR REPLACE FUNCTION public.ensure_personal_household(p_household_name text DEFAULT 'Mon foyer'::text, p_display_name text DEFAULT 'Personne 1'::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user uuid := auth.uid();
  v_household uuid;
  v_household_name text := left(coalesce(nullif(trim(p_household_name), ''), 'Mon foyer'), 80);
  v_display_name text := left(coalesce(nullif(trim(p_display_name), ''), 'Personne 1'), 60);
begin
  if v_user is null then
    raise exception 'Authentication required';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_user::text, 0));

  select hm.household_id into v_household
  from public.household_members hm
  where hm.user_id = v_user
  order by hm.joined_at, hm.household_id
  limit 1;

  if v_household is not null then
    return v_household;
  end if;

  v_household := gen_random_uuid();
  insert into public.households(id, name, created_by, person_b_label, person_a_label)
  values (v_household, v_household_name, v_user, v_display_name, 'Personne 2');

  insert into public.household_members(household_id, user_id, display_name, role, slot)
  values (v_household, v_user, v_display_name, 'owner', 'B');

  return v_household;
end;
$function$;
revoke all on function "public"."ensure_personal_household"(p_household_name text, p_display_name text) from public,anon,authenticated,service_role;
grant execute on function "public"."ensure_personal_household"(p_household_name text, p_display_name text) to "authenticated";
create policy "members can create account opening balances" on public."account_opening_balances" as permissive for insert to "authenticated" with check (private.is_household_member(household_id));
create policy "members can delete account opening balances" on public."account_opening_balances" as permissive for delete to "authenticated" using (private.is_household_member(household_id));
create policy "members can read account opening balances" on public."account_opening_balances" as permissive for select to "authenticated" using (private.is_household_member(household_id));
create policy "members can update account opening balances" on public."account_opening_balances" as permissive for update to "authenticated" using (private.is_household_member(household_id)) with check (private.is_household_member(household_id));
create policy "service role can manage admin audit log" on public."admin_audit_log" as permissive for all to "service_role" using (true) with check (true);
create policy "service role can manage app admins" on public."app_admins" as permissive for all to "service_role" using (true) with check (true);
create policy "members can create budgets" on public."budgets" as permissive for insert to "authenticated" with check (private.is_household_member(household_id));
create policy "members can delete budgets" on public."budgets" as permissive for delete to "authenticated" using (private.is_household_member(household_id));
create policy "members can read budgets" on public."budgets" as permissive for select to "authenticated" using (private.is_household_member(household_id));
create policy "members can update budgets" on public."budgets" as permissive for update to "authenticated" using (private.is_household_member(household_id)) with check (private.is_household_member(household_id));
create policy "members can create categories" on public."categories" as permissive for insert to "authenticated" with check ((private.is_household_member(household_id) AND ((owner_user_id IS NULL) OR private.user_is_household_member(household_id, owner_user_id))));
create policy "members can delete categories" on public."categories" as permissive for delete to "authenticated" using (private.is_household_member(household_id));
create policy "members can read categories" on public."categories" as permissive for select to "authenticated" using (private.is_household_member(household_id));
create policy "members can update categories" on public."categories" as permissive for update to "authenticated" using (private.is_household_member(household_id)) with check ((private.is_household_member(household_id) AND ((owner_user_id IS NULL) OR private.user_is_household_member(household_id, owner_user_id))));
create policy "owners can delete invites" on public."household_invites" as permissive for delete to "authenticated" using (private.is_household_owner(household_id));
create policy "owners can read invites" on public."household_invites" as permissive for select to "authenticated" using (private.is_household_owner(household_id));
create policy "creator can bootstrap owner membership" on public."household_members" as permissive for insert to "authenticated" with check ((((user_id = ( SELECT auth.uid() AS uid)) AND (role = 'owner'::text) AND private.is_household_creator(household_id)) OR ((role = 'member'::text) AND private.is_household_owner(household_id))));
create policy "members can read memberships" on public."household_members" as permissive for select to "authenticated" using (private.is_household_member(household_id));
create policy "owner or self can update membership" on public."household_members" as permissive for update to "authenticated" using (((user_id = ( SELECT auth.uid() AS uid)) OR private.is_household_owner(household_id))) with check (((user_id = ( SELECT auth.uid() AS uid)) OR private.is_household_owner(household_id)));
create policy "owners can remove members" on public."household_members" as permissive for delete to "authenticated" using ((private.is_household_owner(household_id) AND (user_id <> ( SELECT auth.uid() AS uid))));
create policy "members can read household" on public."households" as permissive for select to "authenticated" using (private.is_household_member(id));
create policy "owners can delete household" on public."households" as permissive for delete to "authenticated" using (private.is_household_owner(id));
create policy "owners can update household" on public."households" as permissive for update to "authenticated" using (private.is_household_owner(id)) with check (private.is_household_owner(id));
create policy "users can create household" on public."households" as permissive for insert to "authenticated" with check ((created_by = ( SELECT auth.uid() AS uid)));
create policy "members can create recurrences" on public."recurrences" as permissive for insert to "authenticated" with check ((private.is_household_member(household_id) AND ((owner_user_id IS NULL) OR private.user_is_household_member(household_id, owner_user_id))));
create policy "members can delete recurrences" on public."recurrences" as permissive for delete to "authenticated" using (private.is_household_member(household_id));
create policy "members can read recurrences" on public."recurrences" as permissive for select to "authenticated" using (private.is_household_member(household_id));
create policy "members can update recurrences" on public."recurrences" as permissive for update to "authenticated" using (private.is_household_member(household_id)) with check ((private.is_household_member(household_id) AND ((owner_user_id IS NULL) OR private.user_is_household_member(household_id, owner_user_id))));
create policy "members can create transactions" on public."transactions" as permissive for insert to "authenticated" with check ((private.is_household_member(household_id) AND ((owner_user_id IS NULL) OR private.user_is_household_member(household_id, owner_user_id))));
create policy "members can delete transactions" on public."transactions" as permissive for delete to "authenticated" using (private.is_household_member(household_id));
create policy "members can read transactions" on public."transactions" as permissive for select to "authenticated" using (private.is_household_member(household_id));
create policy "members can update transactions" on public."transactions" as permissive for update to "authenticated" using (private.is_household_member(household_id)) with check ((private.is_household_member(household_id) AND ((owner_user_id IS NULL) OR private.user_is_household_member(household_id, owner_user_id))));
grant DELETE on table public."account_opening_balances" to "authenticated";
grant INSERT on table public."account_opening_balances" to "authenticated";
grant REFERENCES on table public."account_opening_balances" to "authenticated";
grant SELECT on table public."account_opening_balances" to "authenticated";
grant TRIGGER on table public."account_opening_balances" to "authenticated";
grant TRUNCATE on table public."account_opening_balances" to "authenticated";
grant UPDATE on table public."account_opening_balances" to "authenticated";
grant REFERENCES on table public."account_opening_balances" to "service_role";
grant TRIGGER on table public."account_opening_balances" to "service_role";
grant TRUNCATE on table public."account_opening_balances" to "service_role";
grant INSERT on table public."admin_audit_log" to "service_role";
grant REFERENCES on table public."admin_audit_log" to "service_role";
grant SELECT on table public."admin_audit_log" to "service_role";
grant TRIGGER on table public."admin_audit_log" to "service_role";
grant TRUNCATE on table public."admin_audit_log" to "service_role";
grant REFERENCES on table public."app_admins" to "service_role";
grant SELECT on table public."app_admins" to "service_role";
grant TRIGGER on table public."app_admins" to "service_role";
grant TRUNCATE on table public."app_admins" to "service_role";
grant DELETE on table public."budgets" to "authenticated";
grant INSERT on table public."budgets" to "authenticated";
grant SELECT on table public."budgets" to "authenticated";
grant REFERENCES on table public."budgets" to "service_role";
grant SELECT on table public."budgets" to "service_role";
grant TRIGGER on table public."budgets" to "service_role";
grant TRUNCATE on table public."budgets" to "service_role";
grant DELETE on table public."categories" to "authenticated";
grant INSERT on table public."categories" to "authenticated";
grant SELECT on table public."categories" to "authenticated";
grant REFERENCES on table public."categories" to "service_role";
grant SELECT on table public."categories" to "service_role";
grant TRIGGER on table public."categories" to "service_role";
grant TRUNCATE on table public."categories" to "service_role";
grant DELETE on table public."household_invites" to "authenticated";
grant SELECT on table public."household_invites" to "authenticated";
grant REFERENCES on table public."household_invites" to "service_role";
grant SELECT on table public."household_invites" to "service_role";
grant TRIGGER on table public."household_invites" to "service_role";
grant TRUNCATE on table public."household_invites" to "service_role";
grant SELECT on table public."household_members" to "authenticated";
grant REFERENCES on table public."household_members" to "service_role";
grant SELECT on table public."household_members" to "service_role";
grant TRIGGER on table public."household_members" to "service_role";
grant TRUNCATE on table public."household_members" to "service_role";
grant DELETE on table public."households" to "authenticated";
grant SELECT on table public."households" to "authenticated";
grant DELETE on table public."households" to "service_role";
grant REFERENCES on table public."households" to "service_role";
grant SELECT on table public."households" to "service_role";
grant TRIGGER on table public."households" to "service_role";
grant TRUNCATE on table public."households" to "service_role";
grant DELETE on table public."recurrences" to "authenticated";
grant INSERT on table public."recurrences" to "authenticated";
grant SELECT on table public."recurrences" to "authenticated";
grant REFERENCES on table public."recurrences" to "service_role";
grant SELECT on table public."recurrences" to "service_role";
grant TRIGGER on table public."recurrences" to "service_role";
grant TRUNCATE on table public."recurrences" to "service_role";
grant INSERT on table public."smart_assistant_pilot_batch_receipts" to "service_role";
grant REFERENCES on table public."smart_assistant_pilot_batch_receipts" to "service_role";
grant SELECT on table public."smart_assistant_pilot_batch_receipts" to "service_role";
grant TRIGGER on table public."smart_assistant_pilot_batch_receipts" to "service_role";
grant TRUNCATE on table public."smart_assistant_pilot_batch_receipts" to "service_role";
grant DELETE on table public."transactions" to "authenticated";
grant INSERT on table public."transactions" to "authenticated";
grant SELECT on table public."transactions" to "authenticated";
grant REFERENCES on table public."transactions" to "service_role";
grant SELECT on table public."transactions" to "service_role";
grant TRIGGER on table public."transactions" to "service_role";
grant TRUNCATE on table public."transactions" to "service_role";
grant UPDATE ("archived_at","owner_slot","planned_amount","scope") on table public."budgets" to "authenticated";
grant UPDATE ("archived_at","excluded_months","group_name","is_custom","is_saving","name","owner_slot","owner_user_id","sort_order") on table public."categories" to "authenticated";
grant UPDATE ("household_mode","name","person_a_label","person_b_label") on table public."households" to "authenticated";
grant UPDATE ("amount","archived_at","category_id","end_month","excluded_months","label","legacy_id","metadata","overrides","owner_slot","owner_user_id","start_day","start_month") on table public."recurrences" to "authenticated";
grant UPDATE ("adjustment_label","amount","archived_at","category_id","is_adjustment","label","metadata","owner_slot","owner_user_id","recurrence_id","transaction_date") on table public."transactions" to "authenticated";
CREATE TRIGGER incident_20261116_maintenance_lock BEFORE INSERT OR DELETE OR UPDATE ON public.account_opening_balances FOR EACH ROW EXECUTE FUNCTION incident_backup_20261116.freeze_financial_writes();
CREATE TRIGGER budgets_updated_at BEFORE UPDATE ON public.budgets FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER incident_20261116_maintenance_lock BEFORE INSERT OR DELETE OR UPDATE ON public.budgets FOR EACH ROW EXECUTE FUNCTION incident_backup_20261116.freeze_financial_writes();
CREATE TRIGGER categories_updated_at BEFORE UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER incident_20261116_maintenance_lock BEFORE INSERT OR DELETE OR UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION incident_backup_20261116.freeze_financial_writes();
CREATE TRIGGER household_members_limit_two BEFORE INSERT ON public.household_members FOR EACH ROW EXECUTE FUNCTION private.enforce_household_member_limit();
CREATE TRIGGER households_updated_at BEFORE UPDATE ON public.households FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER incident_20261116_maintenance_lock BEFORE INSERT OR DELETE OR UPDATE ON public.households FOR EACH ROW EXECUTE FUNCTION incident_backup_20261116.freeze_financial_writes();
CREATE TRIGGER incident_20261116_maintenance_lock BEFORE INSERT OR DELETE OR UPDATE ON public.recurrences FOR EACH ROW EXECUTE FUNCTION incident_backup_20261116.freeze_financial_writes();
CREATE TRIGGER recurrences_updated_at BEFORE UPDATE ON public.recurrences FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER incident_20261116_maintenance_lock BEFORE INSERT OR DELETE OR UPDATE ON public.transactions FOR EACH ROW EXECUTE FUNCTION incident_backup_20261116.freeze_financial_writes();
CREATE TRIGGER transactions_updated_at BEFORE UPDATE ON public.transactions FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
alter publication supabase_realtime add table public."account_opening_balances";
alter publication supabase_realtime add table public."budgets";
alter publication supabase_realtime add table public."categories";
alter publication supabase_realtime add table public."household_members";
alter publication supabase_realtime add table public."households";
alter publication supabase_realtime add table public."recurrences";
alter publication supabase_realtime add table public."transactions";
notify pgrst, 'reload schema';
