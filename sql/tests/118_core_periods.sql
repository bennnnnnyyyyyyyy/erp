-- sql/tests/118_core_periods.sql
-- Date presets (sql/121). Always rolls back. Needs sql/001-121.
-- Covers: the week start (owners and admins only, only Saturday, Sunday or Monday, audited); fiscal year dates for every member (a
-- viewer too), only the caller's company; rpt__check keeps a known period choice and refuses an unknown one; company isolation
-- (another company neither reads company A's fiscal years nor sets its week start).

do $$
declare
  u uuid := gen_random_uuid();   -- owner, company A
  m uuid := gen_random_uuid();   -- member, company A
  v uuid := gen_random_uuid();   -- viewer, company A
  x uuid := gen_random_uuid();   -- owner, company B
  o uuid; ob uuid; code text; det text; n int; j jsonb;
begin
  insert into auth.users (id, aud, role, email) values
    (u, 'authenticated', 'authenticated', 'ph-o@tests.invalid'), (m, 'authenticated', 'authenticated', 'ph-m@tests.invalid'),
    (v, 'authenticated', 'authenticated', 'ph-v@tests.invalid'), (x, 'authenticated', 'authenticated', 'ph-x@tests.invalid');
  o := public.bootstrap_organization('Periods A', 'periods-a', 'ph-o@tests.invalid');
  insert into public.memberships (org_id, user_id, role) values (o, m, 'member'), (o, v, 'viewer');
  insert into public.org_modules (org_id, module_key) values (o, 'sales');
  insert into public.acc_fiscal_years (org_id, name, starts_on, ends_on) values
    (o, 'FY 2025/26', '2025-07-01', '2026-06-30'), (o, 'FY 2024/25', '2024-07-01', '2025-06-30');

  -- ---- W: week start
  perform set_config('request.headers', json_build_object('x-org-id', o)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if public.core_set_week_start(1) <> 1 then raise exception 'FAIL W1: owner could not set Monday'; end if;
  begin perform public.core_set_week_start(3); code := null;
  exception when others then code := sqlerrm; end;
  if code is distinct from 'INVALID_INPUT' then raise exception 'FAIL W2: Wednesday gave %', code; end if;
  reset role;
  if (select settings -> 'week_start' from public.organizations where id = o) <> '1'::jsonb then raise exception 'FAIL W3: not saved'; end if;
  if not exists (select 1 from public.audit_log where org_id = o and action = 'organization.week_start_changed') then
    raise exception 'FAIL W4: no audit row';
  end if;
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin perform public.core_set_week_start(0); code := null;
  exception when others then code := sqlerrm; end;
  if code is distinct from 'FORBIDDEN' then raise exception 'FAIL W5: a member changed the week start (%)', code; end if;

  -- ---- F: fiscal year dates, for a viewer too
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v, 'role', 'authenticated')::text, true);
  set local role authenticated;
  j := public.core_fiscal_year_dates();
  if jsonb_array_length(j) <> 2 or j -> 0 ->> 'startsOn' <> '2025-07-01' or j -> 0 ->> 'endsOn' <> '2026-06-30' or j -> 0 ? 'name' then
    raise exception 'FAIL F1: viewer got %', j;
  end if;

  -- ---- I: another company sees nothing of company A
  reset role;
  ob := public.bootstrap_organization('Periods B', 'periods-b', 'ph-x@tests.invalid');
  perform set_config('request.headers', json_build_object('x-org-id', ob)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if jsonb_array_length(public.core_fiscal_year_dates()) <> 0 then raise exception 'FAIL I3: company B sees A''s fiscal years'; end if;
  -- B's owner asking for company A's data by its id is refused
  perform set_config('request.headers', json_build_object('x-org-id', o)::text, true);
  begin perform public.core_fiscal_year_dates(); code := null;
  exception when others then code := sqlerrm; end;
  if code is null or code not in ('FORBIDDEN', 'NOT_A_MEMBER') then raise exception 'FAIL I4: company B read company A''s fiscal years (%)', code; end if;
  begin perform public.core_set_week_start(0); code := null;
  exception when others then code := sqlerrm; end;
  if code is null or code not in ('FORBIDDEN', 'NOT_A_MEMBER') then raise exception 'FAIL I5: company B set company A''s week start (%)', code; end if;

  -- ---- R: report period choice (rpt__check is closed to users: checked as the database owner)
  reset role;
  perform public.rpt__check('{"source":"sales_lines","columns":["customer"],"period":{"from":"2026-03-01","to":"2026-03-15","preset":"this_month"}}', o, 'owner');
  begin
    perform public.rpt__check('{"source":"sales_lines","columns":["customer"],"period":{"from":"2026-03-01","to":"2026-03-15","preset":"next_month"}}', o, 'owner');
    code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_INPUT' or det <> 'unknown period choice' then raise exception 'FAIL R1: unknown choice gave % / %', code, det; end if;
  begin
    perform public.rpt__check('{"source":"sales_lines","columns":["customer"],"period":{"from":"2026-03-01","to":"2026-03-15","label":"x"}}', o, 'owner');
    code := null;
  exception when others then code := sqlerrm; end;
  if code is distinct from 'INVALID_INPUT' then raise exception 'FAIL R2: an unknown period key gave %', code; end if;

  raise exception 'ALL TESTS PASSED (everything rolled back)';
end $$;
