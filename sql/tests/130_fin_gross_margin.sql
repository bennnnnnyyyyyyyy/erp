-- sql/tests/130_fin_gross_margin.sql
-- sql/133: gross margin by item and by customer. A KNOWN ANSWER. Always rolls back. Needs sql/001-133.
-- Customer 1 buys 10 units at 1000 (issued at a cost of 300); then the item's average cost becomes 500; customer 2 buys 5 at 800
-- (issued at 500); customer 1 returns 4 (credit note approved, goods back at their original 300).
--   item:       qty 10 + 5 - 4 = 11; revenue 10000 + 4000 - 4000 = 10000; cost 3000 + 2500 - 1200 = 4300; margin 5700
--   customer 1: revenue 6000, cost 1800, margin 4200; customer 2: revenue 4000, cost 2500, margin 1500
-- Covers: G1 the known answer by item; G2 by customer, biggest first; G3 cost is the issue cost of the order, not today's average;
-- G4 a period with no sales is empty; G5 bad dates refused; G6 members refused, another company sees nothing, anonymous cannot run it.

do $$
declare
  u uuid := gen_random_uuid(); m uuid := gen_random_uuid(); x uuid := gen_random_uuid();
  o uuid; ob uuid; w uuid; i uuid; c1 uuid; c2 uuid; so1 uuid; so2 uuid; rq uuid; ol uuid; inv1 uuid; inv2 uuid; il uuid; n1 uuid;
  j jsonb; r jsonb; ok boolean;
begin
  insert into auth.users (id, aud, role, email) values
    (u, 'authenticated', 'authenticated', 'gm-o@tests.invalid'), (m, 'authenticated', 'authenticated', 'gm-m@tests.invalid'),
    (x, 'authenticated', 'authenticated', 'gm-x@tests.invalid');
  o := public.bootstrap_organization('Margin Test A', 'margin-test-a', 'gm-o@tests.invalid');
  ob := public.bootstrap_organization('Margin Test B', 'margin-test-b', 'gm-x@tests.invalid');
  insert into public.memberships (org_id, user_id, role) values (o, m, 'member');
  perform public.core_enable_all_modules(o); perform public.core_enable_all_modules(ob);
  perform set_config('request.headers', json_build_object('x-org-id', o)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;
  w := public.inv_create_warehouse('MAIN', 'Main');
  i := public.inv_create_item('GM-1', 'Margin item', null, 'piece', 50, w);
  perform public.inv_set_item_cost(i, 300);
  c1 := public.sal_create_customer('First customer', null, null, null);
  c2 := public.sal_create_customer('Second customer', null, null, null);

  -- customer 1: 10 at 1000, issued at 300
  so1 := (public.sal_create_order(c1, w, jsonb_build_array(jsonb_build_object('itemId', i, 'qty', 10, 'unitPriceMinor', 1000))) ->> 'id')::uuid;
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  rq := (public.sal_request_stock(so1) ->> 'id')::uuid;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform public.inv_decide_request(rq, 'approved');
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  perform public.inv_post_issue(rq);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  reset role; select id into ol from public.sal_order_lines where order_id = so1; set local role authenticated;
  inv1 := (public.sal_create_invoice(so1, current_date, jsonb_build_array(jsonb_build_object('orderLineId', ol, 'qty', 10))) ->> 'id')::uuid;

  -- the average cost changes; customer 2: 5 at 800, issued at 500
  perform public.inv_set_item_cost(i, 500);
  so2 := (public.sal_create_order(c2, w, jsonb_build_array(jsonb_build_object('itemId', i, 'qty', 5, 'unitPriceMinor', 800))) ->> 'id')::uuid;
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  rq := (public.sal_request_stock(so2) ->> 'id')::uuid;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform public.inv_decide_request(rq, 'approved');
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  perform public.inv_post_issue(rq);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  reset role; select id into ol from public.sal_order_lines where order_id = so2; set local role authenticated;
  inv2 := (public.sal_create_invoice(so2, current_date, jsonb_build_array(jsonb_build_object('orderLineId', ol, 'qty', 5))) ->> 'id')::uuid;

  -- customer 1 returns 4 (asked by the member, approved by the owner)
  reset role; select id into il from public.sal_invoice_lines where invoice_id = inv1; set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  n1 := (public.sal_submit_return_note(inv1, 'damaged', jsonb_build_array(jsonb_build_object('invoiceLineId', il, 'qty', 4, 'returnQty', 4, 'warehouseId', w))) ->> 'id')::uuid;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform public.sal_decide_note(n1, 'approved', 'ok');

  j := public.fin_gross_margin(current_date - 30, current_date);
  reset role;

  -- G1, G3: by item
  if jsonb_array_length(j -> 'items') <> 1 then raise exception 'FAIL G1a: % item rows', jsonb_array_length(j -> 'items'); end if;
  r := j -> 'items' -> 0;
  if (r ->> 'qty')::numeric <> 11 then raise exception 'FAIL G1b: qty % (expected 11)', r ->> 'qty'; end if;
  if (r ->> 'revenueMinor')::bigint <> 10000 then raise exception 'FAIL G1c: revenue % (expected 10000)', r ->> 'revenueMinor'; end if;
  if (r ->> 'costMinor')::bigint <> 4300 then raise exception 'FAIL G3: cost % (expected 4300: issue costs 3000 + 2500, return 1200)', r ->> 'costMinor'; end if;
  if (r ->> 'marginMinor')::bigint <> 5700 then raise exception 'FAIL G1d: margin % (expected 5700)', r ->> 'marginMinor'; end if;
  if r ->> 'sku' <> 'GM-1' or r ->> 'currency' <> (j ->> 'currency') then raise exception 'FAIL G1e: item row %', r; end if;

  -- G2: by customer, biggest revenue first
  if jsonb_array_length(j -> 'customers') <> 2 then raise exception 'FAIL G2a: % customer rows', jsonb_array_length(j -> 'customers'); end if;
  r := j -> 'customers' -> 0;
  if r ->> 'name' <> 'First customer' or (r ->> 'revenueMinor')::bigint <> 6000 or (r ->> 'costMinor')::bigint <> 1800 or (r ->> 'marginMinor')::bigint <> 4200 then
    raise exception 'FAIL G2b: first customer %', r;
  end if;
  r := j -> 'customers' -> 1;
  if r ->> 'name' <> 'Second customer' or (r ->> 'revenueMinor')::bigint <> 4000 or (r ->> 'costMinor')::bigint <> 2500 or (r ->> 'marginMinor')::bigint <> 1500 then
    raise exception 'FAIL G2c: second customer %', r;
  end if;

  -- G4: a period with no sales
  set local role authenticated; j := public.fin_gross_margin(current_date - 400, current_date - 300); reset role;
  if jsonb_array_length(j -> 'items') <> 0 or jsonb_array_length(j -> 'customers') <> 0 then raise exception 'FAIL G4: an empty period has rows %', j; end if;

  -- G5: bad dates
  set local role authenticated;
  ok := false; begin perform public.fin_gross_margin(current_date, current_date - 1); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL G5a: to before from was accepted'; end if;
  ok := false; begin perform public.fin_gross_margin(null, current_date); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL G5b: no from date was accepted'; end if;
  reset role;

  -- G6: members refused; another company sees nothing; anonymous cannot run it
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := false; begin perform public.fin_gross_margin(current_date - 30, current_date); exception when others then ok := (sqlerrm = 'FORBIDDEN'); end;
  reset role;
  if not ok then raise exception 'FAIL G6a: a member read the margins'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-org-id', ob)::text, true);
  set local role authenticated; j := public.fin_gross_margin(current_date - 30, current_date); reset role;
  if jsonb_array_length(j -> 'items') <> 0 or jsonb_array_length(j -> 'customers') <> 0 then raise exception 'FAIL G6b: another company sees margins %', j; end if;
  ok := false; begin set local role anon; perform public.fin_gross_margin(current_date - 30, current_date); exception when insufficient_privilege then ok := true; end; reset role;
  if not ok then raise exception 'FAIL G6c: anonymous could run it'; end if;

  raise exception 'ALL TESTS PASSED (everything rolled back)';
end $$;
