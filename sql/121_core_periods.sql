-- sql/121_core_periods.sql
-- Job 3: date presets (roadmap §3.1; erp-master's decisions, 1 Dec 2026). The home layout store, first planned here, waits for a later
-- migration until Ben picks a new-UI direction (erp-master, 1 Dec; the first version is parked on branch feat/home-tiles-parked).
-- 1. Week start (organizations.settings.week_start: 6 Saturday, 0 Sunday, 1 Monday). "This week" in every period picker starts on it.
--    Unset: from the company country (Egypt: Saturday; packages/shared/src/periods.ts). Owners and admins, audited.
-- 2. core_fiscal_year_dates(): the company's fiscal years, dates only, for every member, so "This year" and "This quarter" are the same
--    for everyone (acc_fiscal_years itself stays readable by accounting readers only).
-- 3. rpt__check accepts a period choice (period.preset: "this_month") kept with a saved report, so a saved "This month" is worked out
--    again each time it is opened or run. Copied from sql/109 (identical to live on 1 Dec 2026, md5 of the body, line endings aside);
--    only the period part changed. Schedules and alerts replace the period as before.
-- Rerun-safe. Needs sql/001-120. Ends with read-only checks. Run the whole file, then sql/tests/118_core_periods.sql.

begin;

-- ---------------------------------------------------------------- 1. week start

create or replace function public.core_set_week_start(p_day int) returns int
language plpgsql security definer set search_path = public as $$
declare
  v_org    uuid := public.require_org_role(array['owner', 'admin']);
  v_before jsonb;
begin
  if p_day is null or p_day not in (0, 1, 6) then
    raise exception 'INVALID_INPUT' using detail = 'the week starts on Saturday (6), Sunday (0) or Monday (1)';
  end if;
  select o.settings -> 'week_start' into v_before from public.organizations o where o.id = v_org;
  update public.organizations o set settings = o.settings || jsonb_build_object('week_start', p_day) where o.id = v_org;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, before, after)
  values (v_org, auth.uid(), 'organization.week_start_changed', 'organization', v_org::text,
          format('First day of the week set to %s', case p_day when 6 then 'Saturday' when 0 then 'Sunday' else 'Monday' end),
          jsonb_build_object('week_start', v_before), jsonb_build_object('week_start', p_day));
  return p_day;
end $$;
revoke all on function public.core_set_week_start(int) from public, anon;
grant execute on function public.core_set_week_start(int) to authenticated;

-- ---------------------------------------------------------------- 2. fiscal year dates for every member

create or replace function public.core_fiscal_year_dates() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_org uuid := public.require_org_role(array['owner', 'admin', 'member', 'viewer']);
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object('startsOn', f.starts_on, 'endsOn', f.ends_on) order by f.starts_on desc)
      from (select y.starts_on, y.ends_on from public.acc_fiscal_years y where y.org_id = v_org order by y.starts_on desc limit 20) f
  ), '[]'::jsonb);
end $$;
revoke all on function public.core_fiscal_year_dates() from public, anon;
grant execute on function public.core_fiscal_year_dates() to authenticated;

-- ---------------------------------------------------------------- 3. a saved report keeps its period choice (rpt__check, from sql/109)

create or replace function public.rpt__check(p_def jsonb, p_org uuid, p_role text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_src     jsonb;
  v_cols    text[];
  v_groups  text[];
  v_keys    text[];
  v_type    text;
  v_op      text;
  v_fn      text;
  v_val     jsonb;
  v_from    date;
  v_to      date;
  e         jsonb;
  k         text;
  v_pairs   text[] := '{}';
begin
  if p_def is null or jsonb_typeof(p_def) <> 'object' then raise exception 'INVALID_INPUT' using detail = 'the report settings are missing'; end if;
  if exists (select 1 from jsonb_object_keys(p_def) x
              where x not in ('source', 'columns', 'filters', 'period', 'groupBy', 'totals', 'sort', 'limit', 'chart')) then
    raise exception 'INVALID_INPUT' using detail = 'unknown setting';
  end if;
  v_src := public.rpt__catalog() -> (p_def ->> 'source');
  if v_src is null then raise exception 'INVALID_INPUT' using detail = 'unknown source'; end if;
  if not exists (select 1 from public.org_modules m where m.org_id = p_org and m.module_key = v_src ->> 'module' and m.disabled_at is null) then
    raise exception 'MODULE_DISABLED';
  end if;
  if not (p_role = any (array(select jsonb_array_elements_text(v_src -> 'roles')))) then raise exception 'FORBIDDEN'; end if;

  -- columns and group by: known keys, no repeats
  v_cols := public.rpt__strings(p_def -> 'columns');
  v_groups := public.rpt__strings(p_def -> 'groupBy');
  if v_cols is null or v_groups is null then raise exception 'INVALID_INPUT' using detail = 'columns and group by are lists of column names'; end if;
  if cardinality(v_cols) > 20 or cardinality(v_groups) > 2 then raise exception 'INVALID_INPUT' using detail = 'at most 20 columns and 2 group-by columns'; end if;
  if cardinality(v_cols) <> (select count(distinct x) from unnest(v_cols) x) or cardinality(v_groups) <> (select count(distinct x) from unnest(v_groups) x) then
    raise exception 'INVALID_INPUT' using detail = 'a column is chosen twice';
  end if;
  foreach k in array v_cols || v_groups loop
    if public.rpt__col_type(v_src, k) is null then raise exception 'INVALID_INPUT' using detail = format('unknown column %s', left(k, 40)); end if;
  end loop;
  foreach k in array v_groups loop
    if public.rpt__col_type(v_src, k) not in ('text', 'date') then raise exception 'INVALID_INPUT' using detail = 'group by a text or date column'; end if;
  end loop;
  if cardinality(v_groups) = 0 and cardinality(v_cols) = 0 then raise exception 'INVALID_INPUT' using detail = 'choose at least one column'; end if;

  -- totals
  if p_def ? 'totals' and jsonb_typeof(p_def -> 'totals') not in ('array', 'null') then raise exception 'INVALID_INPUT' using detail = 'totals is a list'; end if;
  if jsonb_array_length(coalesce(nullif(p_def -> 'totals', 'null'), '[]')) > 5 then raise exception 'INVALID_INPUT' using detail = 'at most 5 totals'; end if;
  for e in select x from jsonb_array_elements(coalesce(nullif(p_def -> 'totals', 'null'), '[]')) x loop
    if jsonb_typeof(e) <> 'object' or jsonb_typeof(e -> 'column') <> 'string' or jsonb_typeof(e -> 'fn') <> 'string' then
      raise exception 'INVALID_INPUT' using detail = 'a total needs a column and a function';
    end if;
    v_type := public.rpt__col_type(v_src, e ->> 'column');
    v_fn := e ->> 'fn';
    if v_type is null then raise exception 'INVALID_INPUT' using detail = format('unknown column %s', left(e ->> 'column', 40)); end if;
    if v_fn not in ('sum', 'count', 'avg', 'min', 'max')
       or (v_fn in ('sum', 'avg') and v_type not in ('number', 'money'))
       or (v_fn in ('min', 'max') and v_type = 'text') then
      raise exception 'INVALID_INPUT' using detail = format('%s cannot be used on that column', left(v_fn, 10));
    end if;
    if (v_fn || '_' || (e ->> 'column')) = any (v_pairs) then raise exception 'INVALID_INPUT' using detail = 'a total is chosen twice'; end if;
    v_pairs := v_pairs || (v_fn || '_' || (e ->> 'column'));
  end loop;
  if cardinality(v_groups) > 0 and cardinality(v_pairs) = 0 then raise exception 'INVALID_INPUT' using detail = 'a grouped report needs at least one total'; end if;

  -- filters: operators that fit the column's type; values checked here and passed as parameters when the report runs
  if p_def ? 'filters' and jsonb_typeof(p_def -> 'filters') not in ('array', 'null') then raise exception 'INVALID_INPUT' using detail = 'filters is a list'; end if;
  if jsonb_array_length(coalesce(nullif(p_def -> 'filters', 'null'), '[]')) > 10 then raise exception 'INVALID_INPUT' using detail = 'at most 10 filters'; end if;
  for e in select x from jsonb_array_elements(coalesce(nullif(p_def -> 'filters', 'null'), '[]')) x loop
    if jsonb_typeof(e) <> 'object' or jsonb_typeof(e -> 'column') <> 'string' or jsonb_typeof(e -> 'op') <> 'string' then
      raise exception 'INVALID_INPUT' using detail = 'a filter needs a column and an operator';
    end if;
    v_type := public.rpt__col_type(v_src, e ->> 'column');
    v_op := e ->> 'op';
    v_val := e -> 'value';
    if v_type is null then raise exception 'INVALID_INPUT' using detail = format('unknown column %s', left(e ->> 'column', 40)); end if;
    if not ((v_type = 'text' and v_op in ('eq', 'ne', 'in', 'contains', 'is_empty'))
         or (v_type in ('number', 'money') and v_op in ('eq', 'ne', 'gt', 'gte', 'lt', 'lte', 'between', 'is_empty'))
         or (v_type = 'date' and v_op in ('eq', 'gt', 'gte', 'lt', 'lte', 'between', 'is_empty'))) then
      raise exception 'INVALID_INPUT' using detail = format('%s cannot be used on that column', left(v_op, 10));
    end if;
    if v_op = 'is_empty' then
      if v_val is not null and jsonb_typeof(v_val) <> 'null' then raise exception 'INVALID_INPUT' using detail = '"is empty" takes no value'; end if;
    elsif v_op = 'in' then
      if jsonb_typeof(v_val) <> 'array' or jsonb_array_length(v_val) not between 1 and 50
         or exists (select 1 from jsonb_array_elements(v_val) x where not public.rpt__value_ok('text', x)) then
        raise exception 'INVALID_INPUT' using detail = '"is one of" takes 1 to 50 texts';
      end if;
    elsif v_op = 'between' then
      if jsonb_typeof(v_val) <> 'array' or jsonb_array_length(v_val) <> 2
         or not public.rpt__value_ok(v_type, v_val -> 0) or not public.rpt__value_ok(v_type, v_val -> 1) then
        raise exception 'INVALID_INPUT' using detail = '"between" takes two values';
      end if;
    elsif v_op = 'contains' then
      if not public.rpt__value_ok('text', v_val) or length(v_val #>> '{}') > 100 then raise exception 'INVALID_INPUT' using detail = '"contains" takes a text'; end if;
    elsif not public.rpt__value_ok(v_type, v_val) then
      raise exception 'INVALID_INPUT' using detail = 'a filter value does not fit its column';
    end if;
  end loop;

  -- period: required for sources that have one (except money owed), at most about 3 years
  if p_def ? 'period' and jsonb_typeof(p_def -> 'period') <> 'null' then
    if v_src ->> 'period' is null then raise exception 'INVALID_INPUT' using detail = 'this source has no period'; end if;
    if jsonb_typeof(p_def -> 'period') <> 'object' or not public.rpt__value_ok('date', p_def -> 'period' -> 'from') or not public.rpt__value_ok('date', p_def -> 'period' -> 'to')
       or exists (select 1 from jsonb_object_keys(p_def -> 'period') x where x not in ('from', 'to', 'preset')) then
      raise exception 'INVALID_INPUT' using detail = 'the period needs a from and a to date';
    end if;
    -- sql/121: the period choice a saved report keeps (the same list as packages/shared/src/periods.ts, "All time" aside)
    if p_def -> 'period' ? 'preset' and (jsonb_typeof(p_def -> 'period' -> 'preset') <> 'string' or (p_def -> 'period' ->> 'preset') not in
        ('today', 'this_week', 'last_7', 'this_month', 'last_month', 'last_30', 'last_90', 'last_180', 'this_quarter', 'last_12_months', 'this_year', 'last_year')) then
      raise exception 'INVALID_INPUT' using detail = 'unknown period choice';
    end if;
    v_from := (p_def -> 'period' ->> 'from')::date;
    v_to := (p_def -> 'period' ->> 'to')::date;
    if v_from > v_to or v_to - v_from > 1096 then raise exception 'INVALID_INPUT' using detail = 'the period is at most 3 years, from before to'; end if;
  elsif (v_src ->> 'periodRequired')::boolean then
    raise exception 'INVALID_INPUT' using detail = 'choose a period';
  end if;

  -- sort: output columns only
  v_keys := case when cardinality(v_groups) > 0 then v_groups || v_pairs else v_cols end;
  if p_def ? 'sort' and jsonb_typeof(p_def -> 'sort') not in ('array', 'null') then raise exception 'INVALID_INPUT' using detail = 'sort is a list'; end if;
  if jsonb_array_length(coalesce(nullif(p_def -> 'sort', 'null'), '[]')) > 3 then raise exception 'INVALID_INPUT' using detail = 'sort by at most 3 columns'; end if;
  for e in select x from jsonb_array_elements(coalesce(nullif(p_def -> 'sort', 'null'), '[]')) x loop
    if jsonb_typeof(e) <> 'object' or not ((e ->> 'column') = any (v_keys)) or coalesce(e ->> 'dir', '') not in ('asc', 'desc') then
      raise exception 'INVALID_INPUT' using detail = 'sort by a shown column, up or down';
    end if;
  end loop;

  -- limit
  if p_def ? 'limit' and jsonb_typeof(p_def -> 'limit') <> 'null' then
    if jsonb_typeof(p_def -> 'limit') <> 'number' or (p_def ->> 'limit') !~ '^[0-9]{1,4}$' or (p_def ->> 'limit')::int not between 1 and 5000 then
      raise exception 'INVALID_INPUT' using detail = 'the row limit is 1 to 5000';
    end if;
  end if;

  -- chart: drawn by the browser from the result; only its shape is checked
  if p_def ? 'chart' and jsonb_typeof(p_def -> 'chart') <> 'null' then
    if jsonb_typeof(p_def -> 'chart') <> 'object' or coalesce(p_def -> 'chart' ->> 'type', '') not in ('bar', 'line', 'pie')
       or not ((p_def -> 'chart' ->> 'x') = any (v_keys)) or not ((p_def -> 'chart' ->> 'y') = any (v_keys))
       or exists (select 1 from jsonb_object_keys(p_def -> 'chart') x where x not in ('type', 'x', 'y')) then
      raise exception 'INVALID_INPUT' using detail = 'the chart needs a type and two shown columns';
    end if;
  end if;
  return v_src;
end $$;
revoke all on function public.rpt__check(jsonb, uuid, text) from public, anon, authenticated;

commit;

-- ---------------------------------------------------------------- verification (read-only)

select 'week start setter' as check, count(*) = 1 as ok from pg_proc where proname = 'core_set_week_start'
union all
select 'fiscal year dates', count(*) = 1 from pg_proc where proname = 'core_fiscal_year_dates'
union all
select 'rpt__check knows preset', bool_and(prosrc like '%''preset''%') from pg_proc where proname = 'rpt__check';
