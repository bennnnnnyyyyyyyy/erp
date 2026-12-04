-- sql/tests/132_sal_salespeople.sql
-- sql/135: salespeople, the order's salesperson and the sales-and-collections report. Always rolls back. Needs sql/001-135.
-- Company A: owner u, member m (marked as a salesperson), member m2 (not marked). Customer 1 is in governorate "Cairo"; customer 2
-- has only a city, "Giza". m sells 10 at 1000 to customer 1 (order 1); u sells 5 at 800 to customer 2 (order 2); 4000 is collected on
-- invoice 1.
-- Covers: P1 the maker becomes the salesperson only when marked; P2 the report by salesperson (with "no salesperson") and by region
-- (governorate, else city); P3 changing the salesperson: members refused by default, owners allowed, only marked people; P4 the
-- company rule lets members change it; P5 marking is for owners and admins, audited; P6 bad dates; P7 members cannot read the
-- report, another company sees nothing, anonymous cannot run it, signed-in users cannot write the table.

do $$
declare
  u uuid := gen_random_uuid(); m uuid := gen_random_uuid(); m2 uuid := gen_random_uuid(); x uuid := gen_random_uuid();
  o uuid; ob uuid; w uuid; i uuid; c1 uuid; c2 uuid; so1 uuid; so2 uuid; rq uuid; ol uuid; inv1 uuid; inv2 uuid;
  n1 bigint; n2 bigint; j jsonb; r jsonb; ok boolean; v uuid;
begin
  insert into auth.users (id, aud, role, email) values
    (u, 'authenticated', 'authenticated', 'sp-o@tests.invalid'), (m, 'authenticated', 'authenticated', 'sp-m@tests.invalid'),
    (m2, 'authenticated', 'authenticated', 'sp-m2@tests.invalid'), (x, 'authenticated', 'authenticated', 'sp-x@tests.invalid');
  o := public.bootstrap_organization('Salesperson Test A', 'salesperson-test-a', 'sp-o@tests.invalid');
  ob := public.bootstrap_organization('Salesperson Test B', 'salesperson-test-b', 'sp-x@tests.invalid');
  insert into public.memberships (org_id, user_id, role) values (o, m, 'member'), (o, m2, 'member');
  perform public.core_enable_all_modules(o); perform public.core_enable_all_modules(ob);
  perform set_config('request.headers', json_build_object('x-org-id', o)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;
  w := public.inv_create_warehouse('MAIN', 'Main');
  i := public.inv_create_item('SP-1', 'Salesperson item', null, 'piece', 50, w);
  perform public.inv_set_item_cost(i, 300);
  c1 := public.sal_create_customer('Cairo customer', null, null, null);
  c2 := public.sal_create_customer('Giza customer', null, null, null);

  -- P5: members cannot mark; the owner marks m
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  ok := false; begin perform public.sal_set_salesperson(m, true); exception when others then ok := (sqlerrm = 'FORBIDDEN'); end;
  if not ok then raise exception 'FAIL P5a: a member marked a salesperson'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform public.sal_set_salesperson(m, true);
  reset role;
  update public.sal_customers set governate = 'Cairo', region_city = 'Nasr City' where id = c1;
  update public.sal_customers set governate = null, region_city = 'Giza' where id = c2;
  if not exists (select 1 from public.audit_log where org_id = o and action = 'sales.salesperson.marked' and entity_id = m::text) then
    raise exception 'FAIL P5b: marking was not audited';
  end if;
  set local role authenticated;

  -- order 1 by m (a salesperson), order 2 by u (not marked)
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  so1 := (public.sal_create_order(c1, w, jsonb_build_array(jsonb_build_object('itemId', i, 'qty', 10, 'unitPriceMinor', 1000))) ->> 'id')::uuid;
  rq := (public.sal_request_stock(so1) ->> 'id')::uuid;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform public.inv_decide_request(rq, 'approved');
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  perform public.inv_post_issue(rq);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  so2 := (public.sal_create_order(c2, w, jsonb_build_array(jsonb_build_object('itemId', i, 'qty', 5, 'unitPriceMinor', 800))) ->> 'id')::uuid;
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  rq := (public.sal_request_stock(so2) ->> 'id')::uuid;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform public.inv_decide_request(rq, 'approved');
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  perform public.inv_post_issue(rq);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);

  -- P1: the maker is the salesperson only when marked
  reset role;
  select salesperson_id into v from public.sal_orders where id = so1;
  if v is distinct from m then raise exception 'FAIL P1a: order 1 salesperson % (expected the maker)', v; end if;
  select salesperson_id into v from public.sal_orders where id = so2;
  if v is not null then raise exception 'FAIL P1b: order 2 has salesperson % (the maker is not marked)', v; end if;
  select id into ol from public.sal_order_lines where order_id = so1;
  set local role authenticated;
  inv1 := (public.sal_create_invoice(so1, current_date, jsonb_build_array(jsonb_build_object('orderLineId', ol, 'qty', 10))) ->> 'id')::uuid;
  reset role; select id into ol from public.sal_order_lines where order_id = so2; set local role authenticated;
  inv2 := (public.sal_create_invoice(so2, current_date, jsonb_build_array(jsonb_build_object('orderLineId', ol, 'qty', 5))) ->> 'id')::uuid;
  perform public.fin_record_payment('in', 4000, current_date, 'cash', inv1);
  reset role;
  select net_minor into n1 from public.sal_invoices where id = inv1;
  select net_minor into n2 from public.sal_invoices where id = inv2;
  if n1 <= 0 or n2 <= 0 then raise exception 'FAIL setup: invoice nets % and %', n1, n2; end if;
  set local role authenticated;

  -- P2: the report
  j := public.sal_salesperson_report(current_date - 30, current_date);
  reset role;
  if jsonb_array_length(j -> 'salespeople') <> 2 then raise exception 'FAIL P2a: % salesperson rows', jsonb_array_length(j -> 'salespeople'); end if;
  select e into r from jsonb_array_elements(j -> 'salespeople') e where e ->> 'userId' = m::text;
  if r is null or (r ->> 'salesMinor')::bigint <> n1 or (r ->> 'collectedMinor')::bigint <> 4000 or (r ->> 'invoices')::int <> 1 then
    raise exception 'FAIL P2b: salesperson row % (expected sales %, collected 4000)', r, n1;
  end if;
  select e into r from jsonb_array_elements(j -> 'salespeople') e where e -> 'userId' = 'null'::jsonb;
  if r is null or (r ->> 'salesMinor')::bigint <> n2 or (r ->> 'collectedMinor')::bigint <> 0 then
    raise exception 'FAIL P2c: no-salesperson row % (expected sales %)', r, n2;
  end if;
  select e into r from jsonb_array_elements(j -> 'regions') e where e ->> 'region' = 'Cairo';
  if r is null or (r ->> 'salesMinor')::bigint <> n1 or (r ->> 'collectedMinor')::bigint <> 4000 then
    raise exception 'FAIL P2d: Cairo row % (the governorate comes first)', r;
  end if;
  select e into r from jsonb_array_elements(j -> 'regions') e where e ->> 'region' = 'Giza';
  if r is null or (r ->> 'salesMinor')::bigint <> n2 then raise exception 'FAIL P2e: Giza row % (the city when no governorate)', r; end if;

  -- P3: changing the salesperson
  perform set_config('request.jwt.claims', json_build_object('sub', m2, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := false; begin perform public.sal_set_order_salesperson(so2, m); exception when others then ok := (sqlerrm = 'FORBIDDEN'); end;
  if not ok then raise exception 'FAIL P3a: a member changed the salesperson by default'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  ok := false; begin perform public.sal_set_order_salesperson(so2, m2); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL P3b: an unmarked person became the salesperson'; end if;
  perform public.sal_set_order_salesperson(so2, m);
  j := public.sal_salesperson_report(current_date - 30, current_date);
  reset role;
  if jsonb_array_length(j -> 'salespeople') <> 1 or (j -> 'salespeople' -> 0 ->> 'salesMinor')::bigint <> n1 + n2 then
    raise exception 'FAIL P3c: after the change %', j -> 'salespeople';
  end if;
  if not exists (select 1 from public.audit_log where org_id = o and action = 'sales.order.salesperson_changed' and entity_id = so2::text
                   and after ->> 'salesperson_id' = m::text) then
    raise exception 'FAIL P3d: the change was not audited';
  end if;

  -- P4: the owner lets members change it
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := false; begin perform public.sal_set_salesperson_rule(false); exception when others then ok := (sqlerrm = 'FORBIDDEN'); end;
  if not ok then raise exception 'FAIL P4a: a member changed the company rule'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform public.sal_set_salesperson_rule(false);
  perform set_config('request.jwt.claims', json_build_object('sub', m2, 'role', 'authenticated')::text, true);
  perform public.sal_set_order_salesperson(so2, null);
  reset role;
  if (select salesperson_id from public.sal_orders where id = so2) is not null then raise exception 'FAIL P4b: the member could not clear it'; end if;

  -- P6: bad dates
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := false; begin perform public.sal_salesperson_report(current_date, current_date - 1); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL P6: to before from was accepted'; end if;
  reset role;

  -- P7: members refused; another company sees nothing; anonymous refused; no direct writes
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := false; begin perform public.sal_salesperson_report(current_date - 30, current_date); exception when others then ok := (sqlerrm = 'FORBIDDEN'); end;
  if not ok then raise exception 'FAIL P7a: a member read the report'; end if;
  ok := false; begin insert into public.sal_salespeople (org_id, user_id) values (o, m2); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL P7b: a signed-in user wrote sal_salespeople directly'; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-org-id', ob)::text, true);
  set local role authenticated;
  j := public.sal_salesperson_report(current_date - 30, current_date);
  if jsonb_array_length(j -> 'salespeople') <> 0 or jsonb_array_length(j -> 'regions') <> 0 then raise exception 'FAIL P7c: another company sees %', j; end if;
  if exists (select 1 from public.sal_salespeople) then raise exception 'FAIL P7d: another company reads the salespeople'; end if;
  ok := false; begin perform public.sal_set_order_salesperson(so1, null); exception when others then ok := (sqlerrm = 'NOT_FOUND'); end;
  if not ok then raise exception 'FAIL P7e: another company changed an order'; end if;
  reset role;
  ok := false; begin set local role anon; perform public.sal_salesperson_report(current_date - 30, current_date); exception when insufficient_privilege then ok := true; end; reset role;
  if not ok then raise exception 'FAIL P7f: anonymous could run it'; end if;

  raise exception 'ALL TESTS PASSED (everything rolled back)';
end $$;
