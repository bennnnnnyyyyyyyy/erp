-- sql/tests/126_sal_price_notes.sql
-- sql/129: price-only credit notes and a discount on the whole invoice. Always rolls back. Needs sql/001-129.
-- Covers: P1 a price-only note (type, VAT per line, audit); P2 goods notes count goods only, and all credit notes on a line never take
-- more than its value; P3 price-only input rules; P4 a percent off the whole invoice, spread exactly; P5 an amount, spread exactly
-- (largest remainders); P6 too much refused; P7 approval posts to 413 Sales discounts; P8 without that role, to 412; P9 amount or
-- percent rules; P10 another company cannot; P11 the inner function is closed to users; P12 the sales forecast still runs.

do $$
declare
  u uuid := gen_random_uuid();  -- owner, org A
  m uuid := gen_random_uuid();  -- member, org A
  x uuid := gen_random_uuid();  -- owner, org B
  o uuid; ob uuid; w uuid; i1 uuid; i2 uuid; c uuid; so uuid; rq uuid; ol1 uuid; ol2 uuid; r14 uuid; r5 uuid;
  inv1 uuid; inv2 uuid; l11 uuid; l12 uuid; p1 uuid; g1 uuid; d1 uuid; d2 uuid; j jsonb; n bigint; ok boolean; r record;
begin
  insert into auth.users (id, aud, role, email) values
    (u, 'authenticated', 'authenticated', 'pn-o@tests.invalid'), (m, 'authenticated', 'authenticated', 'pn-m@tests.invalid'),
    (x, 'authenticated', 'authenticated', 'pn-x@tests.invalid');
  o := public.bootstrap_organization('Price notes A', 'price-notes-a', 'pn-o@tests.invalid');
  ob := public.bootstrap_organization('Price notes B', 'price-notes-b', 'pn-x@tests.invalid');
  insert into public.memberships (org_id, user_id, role) values (o, m, 'member');
  perform public.core_enable_all_modules(o); perform public.core_enable_all_modules(ob);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform public.acc__seed_chart(o);
  perform set_config('acc.switch_on', 'on', true);
  insert into public.org_modules (org_id, module_key) values (o, 'accounting');
  perform set_config('acc.switch_on', '', true);
  r14 := gen_random_uuid(); r5 := gen_random_uuid();
  insert into public.tax_rates (id, org_id, tax_type, sub_type, rate, label, is_default) values
    (r14, o, 'T1', 'V009', 14, 'VAT 14%', true), (r5, o, 'T1', 'V010', 5, 'VAT 5%', false);

  -- two items delivered: 10 at 3.33 (14%) and 2 at 10.50 (5%); two invoices, each 5 + 1 (worth 16.65 + 10.50 = 27.15)
  perform set_config('request.headers', json_build_object('x-org-id', o)::text, true);
  set local role authenticated;
  w := public.inv_create_warehouse('MAIN', 'Main');
  i1 := public.inv_create_item('PN-1', 'Cream', null, 'piece', 50, w, 100);
  i2 := public.inv_create_item('PN-2', 'Soap', null, 'piece', 50, w, 100);
  c := public.sal_create_customer('Discount customer', null, null, null);
  so := (public.sal_create_order(c, w, jsonb_build_array(
          jsonb_build_object('itemId', i1, 'qty', 10, 'unitPriceMinor', 333),
          jsonb_build_object('itemId', i2, 'qty', 2, 'unitPriceMinor', 1050))) ->> 'id')::uuid;
  reset role;
  select id into ol1 from public.sal_order_lines where order_id = so and item_id = i1;
  select id into ol2 from public.sal_order_lines where order_id = so and item_id = i2;
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  set local role authenticated; rq := (public.sal_request_stock(so) ->> 'id')::uuid; reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated; perform public.inv_decide_request(rq, 'approved'); reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  set local role authenticated; perform public.inv_post_issue(rq); reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.core_set_vat(true, r14);
  inv1 := (public.sal_create_invoice(so, current_date, jsonb_build_array(jsonb_build_object('orderLineId', ol1, 'qty', 5, 'taxRateId', r14),
            jsonb_build_object('orderLineId', ol2, 'qty', 1, 'taxRateId', r5))) ->> 'id')::uuid;
  inv2 := (public.sal_create_invoice(so, current_date, jsonb_build_array(jsonb_build_object('orderLineId', ol1, 'qty', 5, 'taxRateId', r14),
            jsonb_build_object('orderLineId', ol2, 'qty', 1, 'taxRateId', r5))) ->> 'id')::uuid;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);   -- notes by the member
  select id into l11 from public.sal_invoice_lines where invoice_id = inv1 and order_line_id = ol1;
  select id into l12 from public.sal_invoice_lines where invoice_id = inv1 and order_line_id = ol2;

  -- ---- P1: a price-only note: 0.33 off each of the 5 creams
  set local role authenticated;
  p1 := (public.sal_submit_price_note(inv1, 'Late delivery', jsonb_build_array(jsonb_build_object('invoiceLineId', l11, 'qty', 5, 'unitPriceMinor', 33))) ->> 'id')::uuid;
  reset role;
  select * into r from public.sal_notes where id = p1;
  if r.adjusts <> 'price' or r.kind <> 'credit' or r.net_minor <> 165 or r.tax_minor <> 23 or r.gross_minor <> 188 then
    raise exception 'FAIL P1a: % / % / % / %', r.adjusts, r.net_minor, r.tax_minor, r.gross_minor;
  end if;
  if not exists (select 1 from public.audit_log where org_id = o and entity_id = p1::text and summary like '%price-only credit note%') then
    raise exception 'FAIL P1b: the audit row does not say price-only';
  end if;

  -- ---- P2: goods are counted apart; value is counted together
  set local role authenticated;
  g1 := (public.sal_submit_note(inv1, 'credit', 'Returned', jsonb_build_array(jsonb_build_object('invoiceLineId', l11, 'qty', 5, 'unitPriceMinor', 300))) ->> 'id')::uuid;
  ok := false; begin perform public.sal_submit_note(inv1, 'credit', 'x', jsonb_build_array(jsonb_build_object('invoiceLineId', l12, 'qty', 1)));
                 perform public.sal_submit_price_note(inv1, 'x', jsonb_build_array(jsonb_build_object('invoiceLineId', l11, 'qty', 1, 'unitPriceMinor', 1)));
  exception when others then ok := (sqlerrm = 'NOTE_EXCEEDS_INVOICE'); end;
  reset role;
  if g1 is null then raise exception 'FAIL P2a: 5 goods after a price-only note on the same 5 were refused'; end if;
  if (select adjusts from public.sal_notes where id = g1) <> 'goods' then raise exception 'FAIL P2b: the 4-argument call is not for goods'; end if;
  if not ok then raise exception 'FAIL P2c: a line worth 16.65 took 16.66 of credit'; end if;

  -- ---- P3: price-only input rules
  set local role authenticated;
  ok := false; begin perform public.sal_submit_price_note(inv2, 'x', jsonb_build_array(jsonb_build_object('invoiceLineId', (select id from public.sal_invoice_lines where invoice_id = inv2 and order_line_id = ol1), 'qty', 5)));
  exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL P3a: a price-only line without an amount was accepted'; end if;
  ok := false; begin perform public.sal_submit_price_note(inv2, 'x', jsonb_build_array(jsonb_build_object('invoiceLineId', (select id from public.sal_invoice_lines where invoice_id = inv2 and order_line_id = ol1), 'qty', 6, 'unitPriceMinor', 1)));
  exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL P3b: more than the invoiced quantity was accepted'; end if;
  ok := false; begin update public.sal_notes set adjusts = 'price' where id = g1; exception when others then ok := true; end;
  if not ok then raise exception 'FAIL P3c: a user changed a note''s type'; end if;
  reset role;
  ok := false; begin insert into public.sal_notes (org_id, number, kind, adjusts, invoice_id, customer_id, currency, reason, total_minor, requester_id)
                 values (o, 'X-1', 'debit', 'price', inv1, c, 'EGP', 'x', 1, m); exception when check_violation then ok := true; end;
  if not ok then raise exception 'FAIL P3d: a price-only debit note was stored'; end if;

  -- ---- P4: 10% off the whole of invoice 2: 27.15 -> 2.72, spread 1.67 + 1.05, each with its own VAT
  set local role authenticated;
  d1 := (public.sal_submit_invoice_discount(inv2, 'Loyalty discount', null, 10) ->> 'id')::uuid;
  reset role;
  select * into r from public.sal_notes where id = d1;
  if r.adjusts <> 'price' or r.net_minor <> 272 or r.tax_minor <> 28 or r.gross_minor <> 300 then
    raise exception 'FAIL P4a: % net % VAT % gross', r.net_minor, r.tax_minor, r.gross_minor;
  end if;
  select count(*) into n from public.sal_note_lines nl join public.sal_invoice_lines il on il.id = nl.invoice_line_id
   where nl.note_id = d1 and ((il.order_line_id = ol1 and nl.net_minor = 167 and nl.tax_minor = 23) or (il.order_line_id = ol2 and nl.net_minor = 105 and nl.tax_minor = 5));
  if n <> 2 then raise exception 'FAIL P4b: the lines are not 1.67 (VAT 0.23) and 1.05 (VAT 0.05)'; end if;

  -- ---- P5: an amount: 1.00 spread 0.61 + 0.39 (the larger remainder gets the last piaster)
  set local role authenticated;
  d2 := (public.sal_submit_invoice_discount(inv2, 'Rounding', 100) ->> 'id')::uuid;
  reset role;
  select count(*) into n from public.sal_note_lines nl join public.sal_invoice_lines il on il.id = nl.invoice_line_id
   where nl.note_id = d2 and ((il.order_line_id = ol1 and nl.net_minor = 61) or (il.order_line_id = ol2 and nl.net_minor = 39));
  if n <> 2 or (select net_minor from public.sal_notes where id = d2) <> 100 then raise exception 'FAIL P5: 1.00 was not spread as 0.61 + 0.39'; end if;

  -- ---- P6: too much: 25.00 would take 15.33 more from a cream line that has 14.98 left
  set local role authenticated;
  ok := false; begin perform public.sal_submit_invoice_discount(inv2, 'x', 2500); exception when others then ok := (sqlerrm = 'NOTE_EXCEEDS_INVOICE'); end;
  if not ok then raise exception 'FAIL P6a: a discount above what a line has left was accepted'; end if;
  ok := false; begin perform public.sal_submit_invoice_discount(inv2, 'x', 2716); exception when others then ok := (sqlerrm = 'NOTE_EXCEEDS_INVOICE'); end;
  if not ok then raise exception 'FAIL P6b: a discount above the invoice was accepted'; end if;
  reset role;

  -- ---- P7: approval posts to 413
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated; perform public.sal_decide_note(p1, 'approved', null, 'app'); reset role;
  execute 'set constraints public.acc_entries_balanced, public.acc_entry_lines_balanced immediate'; execute 'set constraints all deferred';
  select count(*) into n from public.acc_entry_lines l join public.acc_entries e on e.id = l.entry_id join public.acc_accounts ac on ac.id = l.account_id
   where e.org_id = o and e.source_type = 'sales_note' and e.source_id = p1::text and
         ((ac.code = '413' and l.debit_minor = 165) or (ac.code = '2871' and l.debit_minor = 23) or (ac.code = '171' and l.credit_minor = 188 and l.party_id = c));
  if n <> 3 then raise exception 'FAIL P7: the price-only note did not post 413 165 / 2871 23 / 171 188 (% lines)', n; end if;

  -- ---- P8: a company without the sales_discounts role posts to 412
  delete from public.acc_account_roles where org_id = o and role_key = 'sales_discounts';
  set local role authenticated; perform public.sal_decide_note(d1, 'approved', null, 'app'); reset role;
  execute 'set constraints public.acc_entries_balanced, public.acc_entry_lines_balanced immediate'; execute 'set constraints all deferred';
  select count(*) into n from public.acc_entry_lines l join public.acc_entries e on e.id = l.entry_id join public.acc_accounts ac on ac.id = l.account_id
   where e.org_id = o and e.source_type = 'sales_note' and e.source_id = d1::text and ac.code = '412' and l.debit_minor = 272;
  if n <> 1 then raise exception 'FAIL P8: without the role the discount did not post to 412'; end if;

  -- ---- P9: amount or percent
  set local role authenticated;
  ok := false; begin perform public.sal_submit_invoice_discount(inv2, 'x'); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL P9a: no amount and no percent was accepted'; end if;
  ok := false; begin perform public.sal_submit_invoice_discount(inv2, 'x', 100, 5); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL P9b: both an amount and a percent were accepted'; end if;
  ok := false; begin perform public.sal_submit_invoice_discount(inv2, 'x', null, 101); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL P9c: 101 percent was accepted'; end if;

  -- ---- P12: the forecast still runs with price-only notes in the history
  j := public.rpt_sales_forecast('item', 30);
  reset role;

  -- ---- P10: another company
  perform set_config('request.headers', json_build_object('x-org-id', ob)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := false; begin perform public.sal_submit_invoice_discount(inv2, 'x', 10); exception when others then ok := (sqlerrm = 'NOT_FOUND'); end;
  if not ok then raise exception 'FAIL P10a: company B discounted A''s invoice'; end if;
  ok := false; begin perform public.sal_submit_price_note(inv2, 'x', jsonb_build_array(jsonb_build_object('invoiceLineId', l11, 'qty', 1, 'unitPriceMinor', 1)));
  exception when others then ok := (sqlerrm = 'NOT_FOUND'); end;
  if not ok then raise exception 'FAIL P10b: company B made a price-only note on A''s invoice'; end if;
  -- ---- P11: the inner function is closed
  ok := false; begin perform public.sal__submit_note(inv2, 'debit', 'x', '[]', 'price'); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL P11: a user called sal__submit_note'; end if;
  reset role;

  raise exception 'ALL TESTS PASSED (everything rolled back)';
end $$;
