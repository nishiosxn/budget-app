-- UX7: household planning only. Never writes to transactions, budgets or recurrences.
create table public.financial_goals (
 id uuid primary key,
 household_id uuid not null references public.households(id) on delete cascade,
 name text not null check(length(name) between 1 and 80 and name=trim(name) and name !~ '[[:cntrl:]]'),
 target_cents bigint not null check(target_cents between 1 and 1000000000),
 saved_cents bigint not null check(saved_cents between 0 and 1000000000),
 due_date date not null check(due_date between date '2000-01-01' and date '2100-12-31'),
 revision bigint not null default 1 check(revision>=1),
 archived_at timestamptz
);
create index financial_goals_household_idx on public.financial_goals(household_id);
alter table public.financial_goals enable row level security;
revoke all on public.financial_goals from public,anon,authenticated;
grant select on public.financial_goals to authenticated;
create policy household_members_read_goals on public.financial_goals
 for select to authenticated using(private.is_household_member(household_id));

-- No direct browser writes. Check membership again under lock and use a revision
-- compare-and-swap. Soft archive retains the goal for independent backup/restore.
create function public.edit_financial_goal(
 p_household uuid,p_id uuid,p_revision bigint,p_action text,
 p_name text default null,p_target bigint default null,p_saved bigint default null,p_due date default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare goal public.financial_goals%rowtype;
begin
 if auth.uid() is null or not private.is_household_member(p_household) then raise insufficient_privilege;end if;
 perform 1 from public.households where id=p_household for update;
 if not found then raise insufficient_privilege;end if;
 perform 1 from public.household_members where household_id=p_household and user_id=auth.uid() for share;
 if not found then raise insufficient_privilege;end if;
 if p_id is null or p_revision is null or p_revision<0 or p_action is null or p_action not in ('save','archive') then raise invalid_parameter_value;end if;
 if p_action='save' and (p_name is null or length(p_name) not between 1 and 80 or p_name<>trim(p_name) or p_name ~ '[[:cntrl:]]' or p_target is null or p_target not between 1 and 1000000000 or p_saved is null or p_saved not between 0 and 1000000000 or p_due is null or p_due not between date '2000-01-01' and date '2100-12-31') then raise invalid_parameter_value;end if;
 select * into goal from public.financial_goals where household_id=p_household and id=p_id for update;
 if not found then
  if p_action<>'save' or p_revision<>0 then return jsonb_build_object('status','conflict');end if;
  if (select count(*) from public.financial_goals where household_id=p_household and archived_at is null)>=50 then raise invalid_parameter_value;end if;
  insert into public.financial_goals(id,household_id,name,target_cents,saved_cents,due_date)
  values(p_id,p_household,p_name,p_target,p_saved,p_due) on conflict(id) do nothing returning * into goal;
  if not found then return jsonb_build_object('status','conflict');end if;
 elsif goal.revision<>p_revision or goal.archived_at is not null then
  return jsonb_build_object('status','conflict');
 elsif p_action='archive' then
  update public.financial_goals set archived_at=clock_timestamp(),revision=revision+1 where id=p_id and household_id=p_household returning * into goal;
 else
  update public.financial_goals set name=p_name,target_cents=p_target,saved_cents=p_saved,due_date=p_due,revision=revision+1 where id=p_id and household_id=p_household returning * into goal;
 end if;
 return jsonb_build_object('status','ok','goal',to_jsonb(goal));
end $$;
revoke all on function public.edit_financial_goal(uuid,uuid,bigint,text,text,bigint,bigint,date) from public,anon,authenticated;
grant execute on function public.edit_financial_goal(uuid,uuid,bigint,text,text,bigint,bigint,date) to authenticated;
