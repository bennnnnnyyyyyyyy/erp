-- sql/tests/134_inv_expiry_warn_value_brackets.sql
-- sql/137: expiry warning days and stock value brackets (screen only). Always rolls back. Needs sql/001-137.
-- Covers: E1 the item's days, else the group's, else the company default decide which batches are listed (expired and warning);
-- E2 audit rows; members cannot set, but can read the list; bad input refused; V1 the built-in brackets; V2 company and item group
-- sets; V3 age basis and auto; V4 bracket shape checks; V5 members cannot see the estimate, and it writes nothing; V6 removing a set
-- goes back to the built-in; V7 another company sees nothing, no direct writes, anonymous refused.

do $$
declare
  u uuid := gen_random_uuid(); m uuid := gen_random_uuid(); x uuid := gen_random_uuid();
  o uuid; ob uuid; w uuid; ia uuid; ib uuid; ic uuid; idd uuid; g uuid; bc uuid;
  j jsonb; r jsonb; t text; ok boolean; n int; n_audit int; n_entries int;
begin
  insert into auth.users (id, aud, role, email) values
    (u, 'authenticated', 'authenticated', 'ev-o@tests.invalid'), (m, 'authenticated', 'authenticated', 'ev-m@tests.invalid'),
    (x, 'authenticated', 'authenticated', 'ev-x@tests.invalid');
  o  := public.bootstrap_organization('Expiry Value A', 'expiry-value-a', 'ev-o@tests.invalid');
  ob := public.bootstrap_organization('Expiry Value B', 'expiry-value-b', 'ev-x@tests.invalid');
  insert into public.memberships (org_id, user_id, role) values (o, m, 'member');
  perform public.core_enable_all_modules(o); perform public.core_enable_all_modules(ob);
  insert into public.inv_item_groups (org_id, code, name) values (o, 'GRP', 'Group') returning id into g;

  perform set_config('request.headers', json_build_object('x-org-id', o)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;
  w  := public.inv_create_warehouse('EV', 'Expiry warehouse', null);
  ia := public.inv_create_item('EV-A', 'Item A', null, 'piece', 0, w);
  ib := public.inv_create_item('EV-B', 'Item B', null, 'piece', 0, w);
  ic := public.inv_create_item('EV-C', 'Item C', null, 'piece', 0, w);
  idd := public.inv_create_item('EV-D', 'Item D', null, 'piece', 4, w, 500);   -- no batches
  perform public.inv_set_item_batching(ia, true); perform public.inv_set_item_batching(ib, true); perform public.inv_set_item_batching(ic, true);
  perform public.inv_receive_batch(ia, w, 1, 'A1', null, current_date + 7);
  perform public.inv_receive_batch(ia, w, 2, 'A2', null, current_date + 3);
  perform public.inv_receive_batch(ib, w, 1, 'B1', null, current_date + 30);
  perform public.inv_receive_batch(ic, w, 1, 'C1', null, current_date + 20);
  bc := public.inv_receive_batch(ic, w, 1, 'C2', null, current_date + 20);
  reset role;
  update public.inv_items set group_id = g where id = ib;
  update public.inv_batches set expiry_date = current_date - 2 where org_id = o and item_id = ic and batch_no = 'C2';   -- now expired
  update public.inv_items set avg_cost_minor = 1000 where id in (ia, ib, ic);
  update public.inv_items set avg_cost_minor = 500 where id = idd;

  -- E1: company default 10, item A 5, group 40 (item B)
  set local role authenticated;
  perform public.inv_set_expiry_warn_days('company', null, 10);
  perform public.inv_set_expiry_warn_days('item', ia, 5);
  perform public.inv_set_expiry_warn_days('group', g, 40);
  j := public.inv_expiry_warnings_json();
  reset role;
  if (j ->> 'defaultDays')::int <> 10 then raise exception 'FAIL E1a: default %', j ->> 'defaultDays'; end if;
  select string_agg((e ->> 'batch_no') || ':' || (e ->> 'state') || ':' || (e ->> 'warn_days'), ',' order by e ->> 'batch_no') into t
    from jsonb_array_elements(j -> 'rows') e;
  if t is distinct from 'A2:warning:5,B1:warning:40,C2:expired:10' then
    raise exception 'FAIL E1b: listed %', t;
  end if;

  -- E2: audited; a member cannot set but can read; bad input
  select count(*) into n from public.audit_log where org_id = o and action = 'inventory.expiry_warn_days_set';
  if n <> 3 then raise exception 'FAIL E2a: % audit rows (expected 3)', n; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := false; begin perform public.inv_set_expiry_warn_days('item', ia, 9); exception when others then ok := (sqlerrm = 'FORBIDDEN'); end;
  if not ok then raise exception 'FAIL E2b: a member set warning days'; end if;
  if jsonb_array_length(public.inv_expiry_warnings_json() -> 'rows') <> 3 then raise exception 'FAIL E2c: a member cannot read the list'; end if;
  ok := false; begin perform public.inv_stock_value_estimate('auto'); exception when others then ok := (sqlerrm = 'FORBIDDEN'); end;
  reset role;
  if not ok then raise exception 'FAIL V5a: a member saw the stock value estimate (costs)'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := false; begin perform public.inv_set_expiry_warn_days('item', ia, 4000); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL E2d: 4000 days accepted'; end if;
  ok := false; begin perform public.inv_set_expiry_warn_days('shelf', ia, 4); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL E2e: a bad target accepted'; end if;
  ok := false; begin perform public.inv_set_expiry_warn_days('company', null, null); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL E2f: an empty company default accepted'; end if;

  -- V1: built-in brackets. A2 (3 days left) loses 50 %: 2 x 1000 = 2000 -> 1000. D has no expiry date: age 0 -> 0 %.
  select count(*) into n_audit from public.audit_log where org_id = o;
  select count(*) into n_entries from public.acc_entries where org_id = o;
  j := public.inv_stock_value_estimate('auto');
  select e into r from jsonb_array_elements(j -> 'rows') e where e ->> 'batchNo' = 'A2';
  if (r ->> 'dropPct')::numeric <> 50 or (r ->> 'costMinor')::bigint <> 2000 or (r ->> 'estimatedMinor')::bigint <> 1000 or r ->> 'basis' <> 'to_expiry' then
    raise exception 'FAIL V1a: A2 %', r;
  end if;
  select e into r from jsonb_array_elements(j -> 'rows') e where e ->> 'itemId' = idd::text;
  if r ->> 'basis' <> 'age' or (r ->> 'ageDays')::int <> 0 or (r ->> 'dropPct')::numeric <> 0 or (r ->> 'costMinor')::bigint <> 2000 then
    raise exception 'FAIL V1b: D %', r;
  end if;
  select e into r from jsonb_array_elements(j -> 'rows') e where e ->> 'batchNo' = 'C2';
  if (r ->> 'dropPct')::numeric <> 100 or (r ->> 'estimatedMinor')::bigint <> 0 then raise exception 'FAIL V1c: expired C2 %', r; end if;
  if (j ->> 'postsToBooks')::boolean or j ->> 'currency' is null then raise exception 'FAIL V1d: %', j - 'rows'; end if;

  -- V2: a company set (to_expiry) and a group set for item B's group
  perform public.inv_save_value_brackets('to_expiry', null, '[{"from": 10, "to": null, "pct": 0}, {"from": null, "to": 10, "pct": 30}]'::jsonb);
  perform public.inv_save_value_brackets('to_expiry', g, '[{"from": null, "to": null, "pct": 5}]'::jsonb);
  j := public.inv_stock_value_estimate('to_expiry');
  select e into r from jsonb_array_elements(j -> 'rows') e where e ->> 'batchNo' = 'A2';
  if (r ->> 'dropPct')::numeric <> 30 then raise exception 'FAIL V2a: A2 with the company set %', r; end if;
  select e into r from jsonb_array_elements(j -> 'rows') e where e ->> 'batchNo' = 'B1';
  if (r ->> 'dropPct')::numeric <> 5 then raise exception 'FAIL V2b: B1 with the group set %', r; end if;
  select e into r from jsonb_array_elements(j -> 'rows') e where e ->> 'itemId' = idd::text;
  if (r ->> 'dropPct')::numeric <> 0 then raise exception 'FAIL V2c: D has no expiry date, so no drop on to_expiry %', r; end if;

  -- V3: an age set; D (age 0) loses 40 % on age and on auto
  perform public.inv_save_value_brackets('age', null, '[{"from": 0, "to": 1, "pct": 40}, {"from": 1, "to": null, "pct": 0}]'::jsonb);
  j := public.inv_stock_value_estimate('auto');
  select e into r from jsonb_array_elements(j -> 'rows') e where e ->> 'itemId' = idd::text;
  if (r ->> 'dropPct')::numeric <> 40 or (r ->> 'estimatedMinor')::bigint <> 1200 then raise exception 'FAIL V3a: D on auto %', r; end if;
  j := public.inv_stock_value_estimate('age');
  select e into r from jsonb_array_elements(j -> 'rows') e where e ->> 'batchNo' = 'A2';
  if (r ->> 'dropPct')::numeric <> 40 or r ->> 'basis' <> 'age' then raise exception 'FAIL V3b: A2 on age %', r; end if;
  if (j ->> 'costMinor')::bigint <> (select sum((e ->> 'costMinor')::bigint) from jsonb_array_elements(j -> 'rows') e) then raise exception 'FAIL V3c: totals'; end if;

  -- V4: shape checks
  ok := false; begin perform public.inv_save_value_brackets('age', null, '[{"from": 0, "to": 100, "pct": 0}, {"from": 50, "to": null, "pct": 10}]'::jsonb); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL V4a: overlapping brackets accepted'; end if;
  ok := false; begin perform public.inv_save_value_brackets('age', null, '[{"from": 10, "to": 10, "pct": 0}]'::jsonb); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL V4b: an empty bracket accepted'; end if;
  ok := false; begin perform public.inv_save_value_brackets('age', null, '[{"from": 0, "to": null, "pct": 101}]'::jsonb); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL V4c: 101 percent accepted'; end if;
  ok := false; begin perform public.inv_save_value_brackets('age', null, '[{"from": 0, "to": null, "pct": 0}, {"from": 5, "to": 9, "pct": 0}]'::jsonb); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL V4d: an open end before the last bracket accepted'; end if;
  ok := false; begin perform public.inv_save_value_brackets('age', null, '[]'::jsonb); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL V4e: an empty set accepted'; end if;
  ok := false; begin perform public.inv_save_value_brackets('price', null, '[{"from": 0, "to": null, "pct": 0}]'::jsonb); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL V4f: a bad basis accepted'; end if;
  ok := false; begin perform public.inv_save_value_brackets('age', null, '[{"from": 0.5, "to": null, "pct": 0}]'::jsonb); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL V4g: part days accepted'; end if;

  -- V6: removing the company to_expiry set goes back to the built-in (A2 50 % again)
  perform public.inv_save_value_brackets('to_expiry', null, null);
  j := public.inv_stock_value_estimate('to_expiry');
  reset role;
  select e into r from jsonb_array_elements(j -> 'rows') e where e ->> 'batchNo' = 'A2';
  if (r ->> 'dropPct')::numeric <> 50 then raise exception 'FAIL V6: A2 after removing the set %', r; end if;
  -- V5b: the estimate wrote nothing and posted nothing (the 4 saves and 1 removal are the only new audit rows)
  if (select count(*) from public.acc_entries where org_id = o) <> n_entries then raise exception 'FAIL V5b: the estimate posted to the books'; end if;
  if (select count(*) from public.audit_log where org_id = o) <> n_audit + 4 then raise exception 'FAIL V5c: unexpected audit rows'; end if;

  -- V7: direct writes refused; another company sees nothing; anonymous refused
  set local role authenticated;
  ok := false; begin insert into public.inv_value_brackets (org_id, basis, brackets) values (o, 'age', '[]'); exception when insufficient_privilege then ok := true; end;
  reset role;
  if not ok then raise exception 'FAIL V7a: a signed-in user wrote the brackets table directly'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-org-id', ob)::text, true);
  set local role authenticated;
  select count(*) into n from public.inv_value_brackets;
  if n <> 0 then raise exception 'FAIL V7b: another company sees % bracket sets', n; end if;
  if jsonb_array_length(public.inv_expiry_warnings_json() -> 'rows') <> 0 then raise exception 'FAIL V7c: another company sees the expiry list'; end if;
  if jsonb_array_length(public.inv_stock_value_estimate('auto') -> 'rows') <> 0 then raise exception 'FAIL V7d: another company sees the estimate'; end if;
  reset role;
  ok := false; begin set local role anon; perform public.inv_expiry_warnings_json(); exception when insufficient_privilege then ok := true; end; reset role;
  if not ok then raise exception 'FAIL V7e: anonymous read the expiry list'; end if;

  raise exception 'ALL TESTS PASSED (everything rolled back)';
end $$;
