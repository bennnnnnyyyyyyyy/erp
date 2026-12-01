-- sql/tests/120_core_changes_since.sql
-- Live updates (sql/123). Always rolls back. Needs sql/001-123.
-- Covers: the starting point (null gives the newest number and no types); after a change the type is named and the number moves on;
-- nothing changed gives no types; more than 500 changes gives "all"; a viewer may ask; another company's changes never show, and
-- asking for another company is refused; not callable without sign-in.

do $$
declare
  u uuid := gen_random_uuid();   -- owner, company A
  v uuid := gen_random_uuid();   -- viewer, company A
  x uuid := gen_random_uuid();   -- owner, company B
  o uuid; ob uuid; j jsonb; s0 bigint; s1 bigint; code text; i int;
begin
  insert into auth.users (id, aud, role, email) values
    (u, 'authenticated', 'authenticated', 'lc-o@tests.invalid'), (v, 'authenticated', 'authenticated', 'lc-v@tests.invalid'),
    (x, 'authenticated', 'authenticated', 'lc-x@tests.invalid');
  o := public.bootstrap_organization('Live A', 'live-a', 'lc-o@tests.invalid');
  ob := public.bootstrap_organization('Live B', 'live-b', 'lc-x@tests.invalid');
  insert into public.memberships (org_id, user_id, role) values (o, v, 'viewer');
  insert into public.org_modules (org_id, module_key) values (o, 'inventory'), (ob, 'inventory');

  -- ---- S: starting point, then a change in A
  perform set_config('request.headers', json_build_object('x-org-id', o)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v, 'role', 'authenticated')::text, true);
  set local role authenticated;
  j := public.core_changes_since(null);
  s0 := (j ->> 'seq')::bigint;
  if j -> 'types' <> '[]'::jsonb or (j ->> 'all')::boolean then raise exception 'FAIL S1: starting point gave %', j; end if;
  j := public.core_changes_since(s0);
  if j -> 'types' <> '[]'::jsonb or (j ->> 'seq')::bigint <> s0 then raise exception 'FAIL S2: nothing changed gave %', j; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.inv_create_warehouse('LIVE', 'Live warehouse', null);
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v, 'role', 'authenticated')::text, true);
  set local role authenticated;
  j := public.core_changes_since(s0);
  s1 := (j ->> 'seq')::bigint;
  if s1 <= s0 or not (j -> 'types' ? 'warehouse') or (j ->> 'all')::boolean then raise exception 'FAIL S3: after a change gave %', j; end if;
  if exists (select 1 from jsonb_object_keys(j) k where k not in ('seq', 'types', 'all')) then raise exception 'FAIL S4: extra keys %', j; end if;

  -- ---- I: company B's change does not show in A, and B can not ask about A
  reset role;
  perform set_config('request.headers', json_build_object('x-org-id', ob)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.inv_create_warehouse('BWH', 'B warehouse', null);
  perform set_config('request.headers', json_build_object('x-org-id', o)::text, true);
  begin perform public.core_changes_since(0); code := null;
  exception when others then code := sqlerrm; end;
  if code is null or code not in ('FORBIDDEN', 'NOT_A_MEMBER') then raise exception 'FAIL I1: company B asked about A (%)', code; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v, 'role', 'authenticated')::text, true);
  set local role authenticated;
  j := public.core_changes_since(s1);
  if j -> 'types' <> '[]'::jsonb or (j ->> 'seq')::bigint <> s1 then raise exception 'FAIL I2: A saw B''s change: %', j; end if;

  -- ---- A: more than 500 changes gives "all"
  reset role;
  for i in 1..501 loop
    insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
    values (o, u, 'test.bulk', 'item', i::text, 'bulk');
  end loop;
  set local role authenticated;
  j := public.core_changes_since(s1);
  if not (j ->> 'all')::boolean then raise exception 'FAIL A1: 501 changes gave %', j; end if;

  -- ---- P: not callable without sign-in
  reset role;
  if has_function_privilege('anon', 'public.core_changes_since(bigint)', 'execute') then raise exception 'FAIL P1: anon may call it'; end if;

  raise exception 'ALL TESTS PASSED (everything rolled back)';
end $$;
