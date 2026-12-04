-- sql/137_inv_expiry_warn_value_brackets.sql
-- 20 Nov meeting, Batch 1 (4 Dec 2026), parts 2 and 3.
--
-- Part 2: expiry warning days.
--   * inv_items.expiry_warn_days and inv_item_groups.expiry_warn_days (0-3650 days, null = not set).
--   * the company default: organizations.settings.expiry_warn_days (30 when not set).
--   * which number counts for a batch: the item's own, else its group's, else the company default.
--   * inv_expiry_warnings_json(): batches with stock that are expired or inside their warning days. For the expiry tile and list.
--
-- Part 3: stock losing value (an ESTIMATE on the screen only).
--   * inv_value_brackets: a company's own brackets, one set per basis ('age' = days since received; 'to_expiry' = days until the
--     expiry date, negative when expired), for the whole company (item_group_id null) or for one item group. Each bracket is
--     {from, to, pct}: days in [from, to) lose pct % of their cost. from null = no lower end; to null = no upper end.
--   * a company with no set of its own uses the built-in brackets (inv__value_brackets_builtin).
--   * inv_stock_value_estimate(basis): cost and the estimated worth of each stock line. Owners and admins only (costs are hidden
--     from the other roles). It NEVER posts to the books and writes nothing.
--
-- Depends on sql/001-136. Rerun-safe. Then run sql/tests/134_inv_expiry_warn_value_brackets.sql.

begin;

-- ---------------------------------------------------------------- part 2: expiry warning days

alter table public.inv_items add column if not exists expiry_warn_days int;
alter table public.inv_item_groups add column if not exists expiry_warn_days int;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'inv_items_expiry_warn_days_check') then
    alter table public.inv_items add constraint inv_items_expiry_warn_days_check check (expiry_warn_days is null or expiry_warn_days between 0 and 3650);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'inv_item_groups_expiry_warn_days_check') then
    alter table public.inv_item_groups add constraint inv_item_groups_expiry_warn_days_check check (expiry_warn_days is null or expiry_warn_days between 0 and 3650);
  end if;
end $$;
-- inv_items has column grants (sql/023): the new column needs its own grant
grant select (expiry_warn_days) on public.inv_items to authenticated;

create or replace function public.inv__expiry_warn_default(p_org uuid) returns int
language sql stable security definer set search_path = public as $$
  select coalesce((select (o.settings ->> 'expiry_warn_days')::int from public.organizations o where o.id = p_org), 30)
$$;
revoke all on function public.inv__expiry_warn_default(uuid) from public, anon, authenticated;

-- Owners and admins set the number for an item, an item group, or the company default. Null clears an item or group.
create or replace function public.inv_set_expiry_warn_days(p_target text, p_id uuid, p_days int) returns void
language plpgsql security definer set search_path = public as $$
declare v_org uuid := public.inv__guard(array['owner', 'admin']); v_before int; v_label text;
begin
  if p_days is not null and (p_days < 0 or p_days > 3650) then raise exception 'INVALID_INPUT' using detail = 'warning days: 0 to 3650'; end if;
  if p_target = 'item' then
    select expiry_warn_days, sku into v_before, v_label from public.inv_items where org_id = v_org and id = p_id and deleted_at is null for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    update public.inv_items set expiry_warn_days = p_days where org_id = v_org and id = p_id;
  elsif p_target = 'group' then
    select expiry_warn_days, code into v_before, v_label from public.inv_item_groups where org_id = v_org and id = p_id and deleted_at is null for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    update public.inv_item_groups set expiry_warn_days = p_days where org_id = v_org and id = p_id;
  elsif p_target = 'company' then
    if p_days is null then raise exception 'INVALID_INPUT' using detail = 'the company default needs a number'; end if;
    v_before := public.inv__expiry_warn_default(v_org); v_label := 'company default'; p_id := v_org;
    update public.organizations o set settings = o.settings || jsonb_build_object('expiry_warn_days', p_days) where o.id = v_org;
  else
    raise exception 'INVALID_INPUT' using detail = 'target: item, group or company';
  end if;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, before, after)
  values (v_org, auth.uid(), 'inventory.expiry_warn_days_set', case p_target when 'company' then 'organization' else p_target end, p_id::text,
          format('Expiry warning days for %s: %s', v_label, coalesce(p_days::text, 'not set')),
          jsonb_build_object('days', v_before), jsonb_build_object('days', p_days));
end $$;

-- Batches with stock that are expired or inside their warning days, soonest first. All roles (no costs in it).
create or replace function public.inv_expiry_warnings_json() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_org uuid := public.inv__guard(array['owner', 'admin', 'member', 'viewer']); v_default int; v_out jsonb;
begin
  v_default := public.inv__expiry_warn_default(v_org);
  select coalesce(jsonb_agg(to_jsonb(x) order by x.expiry_date, x.sku, x.batch_no), '[]'::jsonb) into v_out
    from (
      select b.id as batch_id, i.id as item_id, i.sku, i.name, b.batch_no, bb.warehouse_id, bb.qty, b.expiry_date,
             (b.expiry_date - current_date)::int as days_left,
             coalesce(i.expiry_warn_days, g.expiry_warn_days, v_default) as warn_days,
             case when b.expiry_date < current_date then 'expired' else 'warning' end as state,
             b.status
        from public.inv_batch_balances bb
        join public.inv_batches b on b.org_id = bb.org_id and b.id = bb.batch_id
        join public.inv_items i on i.org_id = b.org_id and i.id = b.item_id
        left join public.inv_item_groups g on g.org_id = i.org_id and g.id = i.group_id
       where bb.org_id = v_org and bb.qty > 0 and b.expiry_date is not null
         and b.expiry_date <= current_date + coalesce(i.expiry_warn_days, g.expiry_warn_days, v_default)
    ) x;
  return jsonb_build_object('defaultDays', v_default, 'rows', v_out);
end $$;

-- ---------------------------------------------------------------- part 3: value brackets (screen only)

create table if not exists public.inv_value_brackets (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references public.organizations(id),
  item_group_id uuid,
  basis         text not null check (basis in ('age', 'to_expiry')),
  brackets      jsonb not null check (jsonb_typeof(brackets) = 'array'),
  updated_by    uuid references auth.users(id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  foreign key (org_id, item_group_id) references public.inv_item_groups (org_id, id)
);
create unique index if not exists inv_value_brackets_company_uidx on public.inv_value_brackets (org_id, basis) where item_group_id is null;
create unique index if not exists inv_value_brackets_group_uidx on public.inv_value_brackets (org_id, item_group_id, basis) where item_group_id is not null;
drop trigger if exists inv_value_brackets_updated_at on public.inv_value_brackets;
create trigger inv_value_brackets_updated_at before update on public.inv_value_brackets for each row execute function public.set_updated_at();
alter table public.inv_value_brackets enable row level security;
revoke all on public.inv_value_brackets from anon, authenticated;
grant select on public.inv_value_brackets to authenticated;
drop policy if exists inv_value_brackets_member_read on public.inv_value_brackets;
create policy inv_value_brackets_member_read on public.inv_value_brackets for select to authenticated using (public.is_org_member(org_id));

-- The built-in brackets, used when a company has no set of its own for a basis.
create or replace function public.inv__value_brackets_builtin(p_basis text) returns jsonb
language sql immutable set search_path = public as $$
  select case p_basis
    when 'age' then '[{"from": 0, "to": 180, "pct": 0}, {"from": 180, "to": 365, "pct": 10}, {"from": 365, "to": 730, "pct": 25}, {"from": 730, "to": null, "pct": 50}]'::jsonb
    when 'to_expiry' then '[{"from": null, "to": 0, "pct": 100}, {"from": 0, "to": 30, "pct": 50}, {"from": 30, "to": 90, "pct": 20}, {"from": 90, "to": null, "pct": 0}]'::jsonb
  end
$$;
grant execute on function public.inv__value_brackets_builtin(text) to authenticated;

-- Checks a set: 1-20 brackets {from, to, pct}; whole days between -36500 and 36500; from < to; pct 0-100; sorted, no overlaps; only
-- the first may have no lower end and only the last no upper end. Returns the set sorted, with only from, to and pct.
create or replace function public.inv__clean_brackets(p_rows jsonb) returns jsonb
language plpgsql immutable set search_path = public as $$
declare r jsonb; v_out jsonb := '[]'::jsonb; v_prev_to numeric; v_from numeric; v_to numeric; v_pct numeric; n int := 0; v_total int;
begin
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) not between 1 and 20 then
    raise exception 'INVALID_INPUT' using detail = 'brackets: a list of 1 to 20';
  end if;
  v_total := jsonb_array_length(p_rows);
  for r in select value from jsonb_array_elements(p_rows) order by (value ->> 'from')::numeric nulls first loop
    n := n + 1;
    if jsonb_typeof(r) <> 'object' or coalesce(jsonb_typeof(r -> 'from'), 'null') not in ('number', 'null')
       or coalesce(jsonb_typeof(r -> 'to'), 'null') not in ('number', 'null') or jsonb_typeof(r -> 'pct') <> 'number' then
      raise exception 'INVALID_INPUT' using detail = 'each bracket: from, to (days or empty) and pct';
    end if;
    v_from := (r ->> 'from')::numeric; v_to := (r ->> 'to')::numeric; v_pct := (r ->> 'pct')::numeric;
    if (v_from is not null and (v_from <> trunc(v_from) or v_from not between -36500 and 36500))
       or (v_to is not null and (v_to <> trunc(v_to) or v_to not between -36500 and 36500))
       or v_pct not between 0 and 100 or round(v_pct, 2) <> v_pct then
      raise exception 'INVALID_INPUT' using detail = 'days are whole numbers; pct is 0 to 100';
    end if;
    if v_from is null and n > 1 then raise exception 'INVALID_INPUT' using detail = 'only the first bracket may have no start'; end if;
    if v_to is null and n < v_total then raise exception 'INVALID_INPUT' using detail = 'only the last bracket may have no end'; end if;
    if v_from is not null and v_to is not null and v_from >= v_to then raise exception 'INVALID_INPUT' using detail = 'each bracket starts before it ends'; end if;
    if n > 1 and v_from < v_prev_to then raise exception 'INVALID_INPUT' using detail = 'brackets overlap'; end if;
    v_prev_to := v_to;
    v_out := v_out || jsonb_build_array(jsonb_build_object('from', v_from::int, 'to', v_to::int, 'pct', v_pct));
  end loop;
  return v_out;
end $$;
revoke all on function public.inv__clean_brackets(jsonb) from public, anon, authenticated;

-- Owners and admins save a set (for the company, or for one item group); p_brackets null removes the set (back to the next level).
create or replace function public.inv_save_value_brackets(p_basis text, p_item_group_id uuid, p_brackets jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_org uuid := public.inv__guard(array['owner', 'admin']); v_set jsonb; v_before jsonb;
begin
  if p_basis is null or p_basis not in ('age', 'to_expiry') then raise exception 'INVALID_INPUT' using detail = 'basis: age or to_expiry'; end if;
  if p_item_group_id is not null and not exists (select 1 from public.inv_item_groups where org_id = v_org and id = p_item_group_id and deleted_at is null) then
    raise exception 'NOT_FOUND';
  end if;
  select brackets into v_before from public.inv_value_brackets
   where org_id = v_org and basis = p_basis and item_group_id is not distinct from p_item_group_id;
  if p_brackets is null then
    delete from public.inv_value_brackets where org_id = v_org and basis = p_basis and item_group_id is not distinct from p_item_group_id;
  else
    v_set := public.inv__clean_brackets(p_brackets);
    if p_item_group_id is null then
      insert into public.inv_value_brackets (org_id, item_group_id, basis, brackets, updated_by) values (v_org, null, p_basis, v_set, auth.uid())
      on conflict (org_id, basis) where item_group_id is null do update set brackets = excluded.brackets, updated_by = excluded.updated_by;
    else
      insert into public.inv_value_brackets (org_id, item_group_id, basis, brackets, updated_by) values (v_org, p_item_group_id, p_basis, v_set, auth.uid())
      on conflict (org_id, item_group_id, basis) where item_group_id is not null do update set brackets = excluded.brackets, updated_by = excluded.updated_by;
    end if;
  end if;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, before, after)
  values (v_org, auth.uid(), 'inventory.value_brackets_saved', case when p_item_group_id is null then 'organization' else 'item_group' end,
          coalesce(p_item_group_id, v_org)::text,
          format('Stock value brackets (%s) %s', p_basis, case when v_set is null then 'removed' else 'saved' end),
          case when v_before is null then null else jsonb_build_object('brackets', v_before) end,
          case when v_set is null then null else jsonb_build_object('brackets', v_set) end);
  return v_set;
end $$;

-- The % drop for a number of days in a set (0 when no bracket covers it).
create or replace function public.inv__bracket_pct(p_set jsonb, p_days int) returns numeric
language sql immutable set search_path = public as $$
  select coalesce((select (e ->> 'pct')::numeric from jsonb_array_elements(p_set) e
                    where (e ->> 'from' is null or p_days >= (e ->> 'from')::int) and (e ->> 'to' is null or p_days < (e ->> 'to')::int)
                    limit 1), 0)
$$;
revoke all on function public.inv__bracket_pct(jsonb, int) from public, anon, authenticated;

-- The estimate. p_basis: 'auto' (days to expiry when the batch has an expiry date, else age), 'age' or 'to_expiry' (lines with no
-- expiry date then lose nothing). Age: a named batch counts from its first receipt; stock without a named batch (the UNBATCHED batch or
-- items that do not track batches) counts from the last receipt into that warehouse. Which set: the item group's, else the
-- company's, else the built-in. Owners and admins only. Reads only: nothing is posted or written.
create or replace function public.inv_stock_value_estimate(p_basis text default 'auto') returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_org uuid := public.inv__guard(array['owner', 'admin']); v_rows jsonb; v_currency text;
begin
  if p_basis is null or p_basis not in ('auto', 'age', 'to_expiry') then raise exception 'INVALID_INPUT' using detail = 'basis: auto, age or to_expiry'; end if;
  select default_currency into v_currency from public.organizations where id = v_org;
  with lines as (
    -- items that track batches: one line per batch and warehouse
    select i.id as item_id, i.sku, i.name, i.group_id, i.avg_cost_minor, bb.warehouse_id, b.id as batch_id, nullif(b.batch_no, 'UNBATCHED') as batch_no,
           b.expiry_date, bb.qty,
           case when b.batch_no = 'UNBATCHED'
                then (select max(m.created_at) from public.inv_batch_moves m where m.org_id = bb.org_id and m.batch_id = b.id and m.warehouse_id = bb.warehouse_id and m.qty > 0)
                else coalesce((select min(m.created_at) from public.inv_batch_moves m where m.org_id = bb.org_id and m.batch_id = b.id and m.qty > 0), b.created_at)
           end as received_at
      from public.inv_batch_balances bb
      join public.inv_batches b on b.org_id = bb.org_id and b.id = bb.batch_id
      join public.inv_items i on i.org_id = b.org_id and i.id = b.item_id
     where bb.org_id = v_org and bb.qty > 0 and i.tracks_batches
    union all
    -- items that do not track batches: one line per warehouse
    select i.id, i.sku, i.name, i.group_id, i.avg_cost_minor, sb.warehouse_id, null, null, null, sb.on_hand,
           (select max(m.posted_at) from public.inv_stock_moves m where m.org_id = sb.org_id and m.item_id = sb.item_id and m.warehouse_id = sb.warehouse_id and m.qty > 0)
      from public.inv_stock_balances sb
      join public.inv_items i on i.org_id = sb.org_id and i.id = sb.item_id
     where sb.org_id = v_org and sb.on_hand > 0 and not coalesce(i.tracks_batches, false)
  ), measured as (
    select l.*, round(l.qty * l.avg_cost_minor)::bigint as cost_minor,
           case when l.received_at is null then null else (current_date - (l.received_at at time zone 'UTC')::date)::int end as age_days,
           (l.expiry_date - current_date)::int as days_to_expiry,
           case when p_basis = 'auto' then case when l.expiry_date is not null then 'to_expiry' else 'age' end else p_basis end as used_basis
      from lines l
  ), priced as (
    select m.*,
           case when (m.used_basis = 'age' and m.age_days is null) or (m.used_basis = 'to_expiry' and m.days_to_expiry is null) then 0::numeric
                else public.inv__bracket_pct(
                       coalesce((select v.brackets from public.inv_value_brackets v where v.org_id = v_org and v.basis = m.used_basis and v.item_group_id = m.group_id),
                                (select v.brackets from public.inv_value_brackets v where v.org_id = v_org and v.basis = m.used_basis and v.item_group_id is null),
                                public.inv__value_brackets_builtin(m.used_basis)),
                       case when m.used_basis = 'age' then m.age_days else m.days_to_expiry end)
           end as drop_pct
      from measured m
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'itemId', p.item_id, 'sku', p.sku, 'name', p.name, 'groupId', p.group_id, 'warehouseId', p.warehouse_id,
           'batchId', p.batch_id, 'batchNo', p.batch_no, 'expiryDate', p.expiry_date, 'qty', p.qty,
           'ageDays', p.age_days, 'daysToExpiry', p.days_to_expiry, 'basis', p.used_basis, 'dropPct', p.drop_pct,
           'costMinor', p.cost_minor, 'estimatedMinor', p.cost_minor - round(p.cost_minor * p.drop_pct / 100)::bigint)
           order by p.drop_pct desc, p.cost_minor desc, p.sku), '[]'::jsonb)
    into v_rows
    from priced p;
  return jsonb_build_object(
    'currency', v_currency, 'basis', p_basis, 'postsToBooks', false,
    'costMinor', coalesce((select sum((r ->> 'costMinor')::bigint) from jsonb_array_elements(v_rows) r), 0),
    'estimatedMinor', coalesce((select sum((r ->> 'estimatedMinor')::bigint) from jsonb_array_elements(v_rows) r), 0),
    'rows', v_rows);
end $$;

revoke all on function public.inv_set_expiry_warn_days(text, uuid, int), public.inv_expiry_warnings_json(),
  public.inv_save_value_brackets(text, uuid, jsonb), public.inv_stock_value_estimate(text) from public, anon;
grant execute on function public.inv_set_expiry_warn_days(text, uuid, int), public.inv_expiry_warnings_json(),
  public.inv_save_value_brackets(text, uuid, jsonb), public.inv_stock_value_estimate(text) to authenticated;

commit;

-- read-only checks
select 'inv_value_brackets has row level security' as check, relrowsecurity as ok from pg_class where oid = 'public.inv_value_brackets'::regclass
union all
select 'signed-in users cannot write it directly',
       not has_table_privilege('authenticated', 'public.inv_value_brackets', 'insert, update, delete, truncate, references, trigger')
union all
select 'signed-in users can read inv_items.expiry_warn_days', has_column_privilege('authenticated', 'public.inv_items', 'expiry_warn_days', 'select')
union all
select 'anon cannot run the estimate', not has_function_privilege('anon', 'public.inv_stock_value_estimate(text)', 'execute');
