-- sql/tests/127_pur_price_differences.sql
-- sql/130: price differences split into goods in stock and goods sold. Always rolls back. Needs sql/001-130.
-- Covers: D1 a bill line at its own price; D2 the in-stock share raises the average cost, the rest is for goods sold; D3 a credit
-- never takes the average below 0; D4 the bill posts Inventory / Cost of goods sold per item, nothing to 334; D5 non-deductible VAT
-- uses the same split; D6 a negative price is refused; D7 a supplier credit note splits the same way on approval and posts it;
-- D8 a supplier debit note too; D9 the rule is closed to users and another company cannot bill A's order.

do $$
declare
  u uuid := gen_random_uuid(); m uuid := gen_random_uuid(); x uuid := gen_random_uuid();
  o uuid; ob uuid; w uuid; i1 uuid; i2 uuid; i3 uuid; r14 uuid; sup uuid; po uuid; l1 uuid; l2 uuid; l3 uuid; c uuid; so uuid; rq uuid;
  b1 uuid; b2 uuid; bl1 uuid; bl2 uuid; cn uuid; dn uuid; n bigint; ok boolean; r record;
begin
  insert into auth.users (id, aud, role, email) values
    (u, 'authenticated', 'authenticated', 'ppd-o@tests.invalid'), (m, 'authenticated', 'authenticated', 'ppd-m@tests.invalid'),
    (x, 'authenticated', 'authenticated', 'ppd-x@tests.invalid');
  o := public.bootstrap_organization('Price differences A', 'price-diff-a', 'ppd-o@tests.invalid');
  ob := public.bootstrap_organization('Price differences B', 'price-diff-b', 'ppd-x@tests.invalid');
  update public.organizations set default_currency = 'EGP' where id in (o, ob);
  insert into public.memberships (org_id, user_id, role) values (o, m, 'member');
  perform public.core_enable_all_modules(o); perform public.core_enable_all_modules(ob);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform public.acc__seed_chart(o);
  perform set_config('acc.switch_on', 'on', true);
  insert into public.org_modules (org_id, module_key) values (o, 'accounting');
  perform set_config('acc.switch_on', '', true);
  r14 := gen_random_uuid();
  insert into public.tax_rates (id, org_id, tax_type, sub_type, rate, label, is_default) values (r14, o, 'T1', 'V009', 14, 'VAT 14%', true);

  -- fixtures: three items, 10 of each received at 1.00; 6 of item 1 and 5 of item 3 sold; item 2's average forced down to 0.05
  perform set_config('request.headers', json_build_object('x-org-id', o)::text, true);
  set local role authenticated;
  perform public.core_set_vat(true, r14);
  w := public.inv_create_warehouse('MAIN', 'Main');
  i1 := public.inv_create_item('PD-1', 'Sold in part', null, 'piece', 0, w, 100);
  i2 := public.inv_create_item('PD-2', 'Low average', null, 'piece', 0, w, 100);
  i3 := public.inv_create_item('PD-3', 'VAT not deductible', null, 'piece', 0, w, 100);
  sup := public.pur_create_supplier('Supplier', null, null, null);
  perform public.pur_set_po_approval(false, 0);
  po := (public.pur_create_order(sup, w, jsonb_build_array(jsonb_build_object('itemId', i1, 'qty', 10, 'unitCostMinor', 100),
          jsonb_build_object('itemId', i2, 'qty', 10, 'unitCostMinor', 100), jsonb_build_object('itemId', i3, 'qty', 10, 'unitCostMinor', 100))) ->> 'id')::uuid;
  perform public.pur_receive_order(po);
  c := public.sal_create_customer('Customer', null, null, null);
  so := (public.sal_create_order(c, w, jsonb_build_array(jsonb_build_object('itemId', i1, 'qty', 6, 'unitPriceMinor', 200),
          jsonb_build_object('itemId', i3, 'qty', 5, 'unitPriceMinor', 200))) ->> 'id')::uuid;
  reset role;
  update public.pur_suppliers set tax_number = '111222333' where id = sup;
  update public.inv_items set avg_cost_minor = 5 where id = i2;
  select id into l1 from public.pur_order_lines where order_id = po and item_id = i1;
  select id into l2 from public.pur_order_lines where order_id = po and item_id = i2;
  select id into l3 from public.pur_order_lines where order_id = po and item_id = i3;
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  set local role authenticated; rq := (public.sal_request_stock(so) ->> 'id')::uuid; reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated; perform public.inv_decide_request(rq, 'approved'); reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  set local role authenticated; perform public.inv_post_issue(rq); reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);

  -- ---- D1-D3: bill B-1: item 1 at 1.10 (difference +1.00, 4 of 10 in stock), item 2 at 0.00 (difference -10.00, all 10 in stock)
  set local role authenticated;
  b1 := public.pur_record_supplier_invoice(sup, po, 'B-1', current_date, jsonb_build_array(
          jsonb_build_object('orderLineId', l1, 'qty', 10, 'unitCostMinor', 110), jsonb_build_object('orderLineId', l2, 'qty', 10, 'unitCostMinor', 0)),
          jsonb_build_object('documentRef', 'ETA-B1'));
  reset role;
  execute 'set constraints public.acc_post_pur_invoice immediate'; execute 'set constraints all deferred';
  select id into bl1 from public.pur_supplier_invoice_lines where invoice_id = b1 and order_line_id = l1;
  select id into bl2 from public.pur_supplier_invoice_lines where invoice_id = b1 and order_line_id = l2;
  select * into r from public.pur_supplier_invoice_lines where id = bl1;
  if r.unit_cost_minor <> 110 or r.net_minor <> 1100 or r.price_diff_minor <> 100 or r.price_diff_stock_minor <> 40 then
    raise exception 'FAIL D1: price % net % difference % in stock %', r.unit_cost_minor, r.net_minor, r.price_diff_minor, r.price_diff_stock_minor;
  end if;
  if (select avg_cost_minor from public.inv_items where id = i1) <> 110 then raise exception 'FAIL D2a: item 1 average is not 1.10'; end if;
  if not exists (select 1 from public.inv_cost_log where item_id = i1 and source = 'price_difference' and value_minor = 40 and avg_before_minor = 100 and avg_after_minor = 110) then
    raise exception 'FAIL D2b: no cost history row for the price difference';
  end if;
  select * into r from public.pur_supplier_invoice_lines where id = bl2;
  if r.price_diff_minor <> -1000 or r.price_diff_stock_minor <> -50 or (select avg_cost_minor from public.inv_items where id = i2) <> 0 then
    raise exception 'FAIL D3: difference % in stock % (expected -1000 / -50, average 0)', r.price_diff_minor, r.price_diff_stock_minor;
  end if;

  -- ---- D4: the bill's entry: Dr GRNI 2000, input VAT 154, Inventory 40 (item 1), COGS 60 (item 1) / Cr Inventory 50 (item 2),
  -- COGS 950 (item 2), Suppliers 1254; nothing to 334
  select count(*) into n from public.acc_entry_lines l join public.acc_entries e on e.id = l.entry_id
    join public.acc_account_roles ro on ro.org_id = l.org_id and ro.account_id = l.account_id
   where e.org_id = o and e.source_type = 'supplier_invoice' and e.source_id = b1::text and (
         (ro.role_key = 'grni' and l.debit_minor = 2000) or (ro.role_key = 'input_vat' and l.debit_minor = 154)
      or (ro.role_key = 'inventory' and l.item_id = i1 and l.debit_minor = 40) or (ro.role_key = 'cogs' and l.item_id = i1 and l.debit_minor = 60)
      or (ro.role_key = 'inventory' and l.item_id = i2 and l.credit_minor = 50) or (ro.role_key = 'cogs' and l.item_id = i2 and l.credit_minor = 950)
      or (ro.role_key = 'payables' and l.credit_minor = 1254));
  if n <> 7 then raise exception 'FAIL D4a: the bill did not post the split (% of 7 lines)', n; end if;
  select count(*) into n from public.acc_entry_lines l join public.acc_entries e on e.id = l.entry_id
    join public.acc_account_roles ro on ro.org_id = l.org_id and ro.account_id = l.account_id and ro.role_key = 'price_variance'
   where e.org_id = o and e.source_id = b1::text;
  if n <> 0 then raise exception 'FAIL D4b: the bill posted to purchase price differences'; end if;

  -- ---- D6: a negative price is refused
  set local role authenticated;
  ok := false; begin perform public.pur_record_supplier_invoice(sup, po, 'B-X', current_date, jsonb_build_array(jsonb_build_object('orderLineId', l3, 'qty', 10, 'unitCostMinor', -1)));
  exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL D6: a negative price was accepted'; end if;

  -- ---- D5: bill B-2, VAT 1.40 not deductible on item 3 (5 of 10 in stock): 0.70 into stock (average 1.14), 0.70 to goods sold
  b2 := public.pur_record_supplier_invoice(sup, po, 'B-2', current_date, jsonb_build_array(jsonb_build_object('orderLineId', l3, 'qty', 10)),
          jsonb_build_object('deductible', false));
  reset role;
  execute 'set constraints public.acc_post_pur_invoice immediate'; execute 'set constraints all deferred';
  select * into r from public.pur_supplier_invoice_lines where invoice_id = b2;
  if r.cost_vat_minor <> 140 or r.cost_vat_stock_minor <> 70 or r.cost_vat_to <> 'inventory' or r.price_diff_minor <> 0 or (select avg_cost_minor from public.inv_items where id = i3) <> 114 then
    raise exception 'FAIL D5a: VAT % in stock % to % (average %)', r.cost_vat_minor, r.cost_vat_stock_minor, r.cost_vat_to, (select avg_cost_minor from public.inv_items where id = i3);
  end if;
  select count(*) into n from public.acc_entry_lines l join public.acc_entries e on e.id = l.entry_id
    join public.acc_account_roles ro on ro.org_id = l.org_id and ro.account_id = l.account_id
   where e.org_id = o and e.source_type = 'supplier_invoice' and e.source_id = b2::text and (
         (ro.role_key = 'grni' and l.debit_minor = 1000) or (ro.role_key = 'inventory' and l.item_id = i3 and l.debit_minor = 70)
      or (ro.role_key = 'cogs' and l.item_id = i3 and l.debit_minor = 70) or (ro.role_key = 'payables' and l.credit_minor = 1140));
  if n <> 4 then raise exception 'FAIL D5b: the non-deductible VAT did not post 70 / 70 (% of 4 lines)', n; end if;

  -- ---- D7: a supplier credit note: 0.10 off each of the 10 of item 1 (1.00 + 0.14 VAT); 4 in stock: 0.40 out of stock, 0.60 goods sold
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  set local role authenticated;
  cn := (public.pur_submit_note(b1, 'credit', 'Price agreed lower', null, jsonb_build_array(jsonb_build_object('billLineId', bl1, 'qty', 10, 'unitCostMinor', 10))) ->> 'id')::uuid;
  dn := (public.pur_submit_note(b1, 'debit', 'Freight added', null, jsonb_build_array(jsonb_build_object('billLineId', bl2, 'qty', 1, 'unitCostMinor', 5))) ->> 'id')::uuid;
  reset role;
  if (select cost_split from public.pur_notes where id = cn) is not null then raise exception 'FAIL D7a: a waiting note changed the cost'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated; perform public.pur_decide_note(cn, 'approved'); perform public.pur_decide_note(dn, 'approved'); reset role;
  if (select avg_cost_minor from public.inv_items where id = i1) <> 100 then raise exception 'FAIL D7b: item 1 average is not back to 1.00'; end if;
  if (select (cost_split -> 0 ->> 'diffMinor')::bigint * 1000 + (cost_split -> 0 ->> 'stockMinor')::bigint from public.pur_notes where id = cn) <> 100040 then
    raise exception 'FAIL D7c: split %', (select cost_split from public.pur_notes where id = cn);
  end if;
  select count(*) into n from public.acc_entry_lines l join public.acc_entries e on e.id = l.entry_id
    join public.acc_account_roles ro on ro.org_id = l.org_id and ro.account_id = l.account_id
   where e.org_id = o and e.source_type = 'supplier_note' and e.source_id = cn::text and (
         (ro.role_key = 'payables' and l.debit_minor = 114) or (ro.role_key = 'inventory' and l.item_id = i1 and l.credit_minor = 40)
      or (ro.role_key = 'cogs' and l.item_id = i1 and l.credit_minor = 60) or (ro.role_key = 'input_vat' and l.credit_minor = 14));
  if n <> 4 then raise exception 'FAIL D7d: the credit note did not post 114 / 40 / 60 / 14 (% of 4 lines)', n; end if;
  -- ---- D8: the debit note: 0.05 on 1 of item 2 (10 in stock): all into stock, average 0.01 (half rounds up)
  select count(*) into n from public.acc_entry_lines l join public.acc_entries e on e.id = l.entry_id
    join public.acc_account_roles ro on ro.org_id = l.org_id and ro.account_id = l.account_id
   where e.org_id = o and e.source_type = 'supplier_note' and e.source_id = dn::text and (
         (ro.role_key = 'inventory' and l.item_id = i2 and l.debit_minor = 5) or (ro.role_key = 'input_vat' and l.debit_minor = 1)
      or (ro.role_key = 'payables' and l.credit_minor = 6));
  if n <> 3 or (select avg_cost_minor from public.inv_items where id = i2) <> 1 then raise exception 'FAIL D8: the debit note did not post 5 / 1 / 6 (% of 3)', n; end if;
  -- the split cannot be changed afterwards
  ok := false; begin update public.pur_notes set cost_split = '[]' where id = cn; exception when others then ok := (sqlerrm = 'INVALID_STATE'); end;
  if not ok then raise exception 'FAIL D8b: the split was changed'; end if;

  -- ---- D9: closed to users; another company
  set local role authenticated;
  ok := false; begin perform public.inv__price_difference(o, i1, 1, 100, 'manual', 'x'); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL D9a: a user called inv__price_difference'; end if;
  reset role;
  perform set_config('request.headers', json_build_object('x-org-id', ob)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := false; begin perform public.pur_record_supplier_invoice(sup, po, 'B-Z', current_date, jsonb_build_array(jsonb_build_object('orderLineId', l1, 'qty', 1, 'unitCostMinor', 1)));
  exception when others then ok := (sqlerrm = 'NOT_FOUND'); end;
  if not ok then raise exception 'FAIL D9b: company B billed A''s order'; end if;
  reset role;

  raise exception 'ALL TESTS PASSED (everything rolled back)';
end $$;
