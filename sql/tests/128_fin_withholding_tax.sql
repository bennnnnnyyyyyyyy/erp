-- sql/tests/128_fin_withholding_tax.sql
-- sql/131: withholding tax. Always rolls back. Needs sql/001-131.
-- Covers: W1 switching on adds the four rates; W2 a bill's WHT (supplier rate, over the threshold); W3 a part payment keeps back its
-- share; W4 the last payment takes the rest and settles the bill; W5 no overpayment; W6 posting Cr WHT payable; W7 a bill's WHT is
-- fixed after its first payment; W8 under the threshold and "none"; W9 a customer receipt with a certificate posts Dr WHT deducted;
-- W10 paying the Tax Authority, never more than withheld; W11 the quarterly report; W12 another company, append-only, inner closed.

do $$
declare
  u uuid := gen_random_uuid(); m uuid := gen_random_uuid(); x uuid := gen_random_uuid();
  o uuid; ob uuid; w uuid; i1 uuid; r14 uuid; r3 uuid; sup uuid; po uuid; po2 uuid; l1 uuid; l2 uuid; b1 uuid; b2 uuid; c uuid; so uuid; rq uuid;
  inv uuid; ol uuid; p1 uuid; p2 uuid; rc uuid; rm uuid; j jsonb; n bigint; ok boolean; q date;
begin
  insert into auth.users (id, aud, role, email) values
    (u, 'authenticated', 'authenticated', 'wht-o@tests.invalid'), (m, 'authenticated', 'authenticated', 'wht-m@tests.invalid'),
    (x, 'authenticated', 'authenticated', 'wht-x@tests.invalid');
  o := public.bootstrap_organization('WHT A', 'wht-a', 'wht-o@tests.invalid');
  ob := public.bootstrap_organization('WHT B', 'wht-b', 'wht-x@tests.invalid');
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
  q := date_trunc('quarter', current_date)::date;

  perform set_config('request.headers', json_build_object('x-org-id', o)::text, true);
  set local role authenticated;
  perform public.core_set_vat(true, r14);
  -- ---- W1: switching on adds 1% contracting, 1% supplies, 3% services, 5% commissions; threshold EGP 300
  j := public.fin_set_wht(true);
  if jsonb_array_length(j -> 'rates') <> 4 or (j ->> 'thresholdMinor')::bigint <> 30000 or not (j ->> 'on')::boolean then raise exception 'FAIL W1: %', j; end if;
  select (r ->> 'id')::uuid into r3 from jsonb_array_elements(j -> 'rates') r where (r ->> 'subType') = 'W004';
  j := public.fin_set_wht(true);   -- again: no second set of rates
  if jsonb_array_length(j -> 'rates') <> 4 then raise exception 'FAIL W1b: rates added twice'; end if;

  -- fixtures: a services supplier at 3%; 10 received at 100.00 (bill 1000.00 + VAT 140.00); 1 more at 200.00 on a second order
  w := public.inv_create_warehouse('MAIN', 'Main');
  i1 := public.inv_create_item('WH-1', 'Goods', null, 'piece', 0, w, 10000);
  sup := public.pur_create_supplier('Services Co', null, null, null);
  perform public.pur_set_supplier_wht(sup, r3);
  perform public.pur_set_po_approval(false, 0);
  po := (public.pur_create_order(sup, w, jsonb_build_array(jsonb_build_object('itemId', i1, 'qty', 10, 'unitCostMinor', 10000))) ->> 'id')::uuid;
  perform public.pur_receive_order(po);
  po2 := (public.pur_create_order(sup, w, jsonb_build_array(jsonb_build_object('itemId', i1, 'qty', 1, 'unitCostMinor', 20000))) ->> 'id')::uuid;
  perform public.pur_receive_order(po2);
  reset role;
  update public.pur_suppliers set tax_number = '111222333' where id = sup;
  select id into l1 from public.pur_order_lines where order_id = po;
  select id into l2 from public.pur_order_lines where order_id = po2;
  set local role authenticated;
  b1 := public.pur_record_supplier_invoice(sup, po, 'S-1', current_date, jsonb_build_array(jsonb_build_object('orderLineId', l1, 'qty', 10)), jsonb_build_object('documentRef', 'ETA-S1'));
  b2 := public.pur_record_supplier_invoice(sup, po2, 'S-2', current_date, jsonb_build_array(jsonb_build_object('orderLineId', l2, 'qty', 1)), jsonb_build_object('documentRef', 'ETA-S2'));
  reset role;
  execute 'set constraints public.acc_post_pur_invoice immediate'; execute 'set constraints all deferred';

  -- ---- W2: the bill's WHT: 3% of 1000.00 = 30.00
  set local role authenticated;
  j := public.pur_bill_wht(b1);
  if (j ->> 'whtMinor')::bigint <> 3000 or (j ->> 'baseMinor')::bigint <> 100000 or j ->> 'source' <> 'supplier' then raise exception 'FAIL W2: %', j; end if;
  -- ---- W8: the second bill is under the threshold (200.00); "none" also gives no WHT
  if (public.pur_bill_wht(b2) ->> 'whtMinor')::bigint <> 0 then raise exception 'FAIL W8a: WHT under the threshold'; end if;
  j := public.pur_set_bill_wht(b2, 'none');
  if j ->> 'source' <> 'bill' or (j ->> 'whtMinor')::bigint <> 0 then raise exception 'FAIL W8b: %', j; end if;

  -- ---- W3: half the cash (555.00 of 1110.00) keeps back half the WHT: 15.00, settling 570.00
  j := public.fin_record_payment('out', 55500, current_date, 'cheque', null, b1);
  p1 := (j ->> 'id')::uuid;
  if (j ->> 'whtMinor')::bigint <> 1500 or (j ->> 'amountMinor')::bigint <> 57000 then raise exception 'FAIL W3: %', j; end if;
  -- ---- W7: the bill's WHT is fixed now
  ok := false; begin perform public.pur_set_bill_wht(b1, 'none'); exception when others then ok := (sqlerrm = 'INVALID_STATE'); end;
  if not ok then raise exception 'FAIL W7: a paid bill''s WHT changed'; end if;
  -- ---- W5: more cash than is left is refused
  ok := false; begin perform public.fin_record_payment('out', 55501, current_date, 'cheque', null, b1); exception when others then ok := (sqlerrm = 'OVERPAYMENT'); end;
  if not ok then raise exception 'FAIL W5: an overpayment was accepted'; end if;
  -- ---- W4: the rest of the cash takes the rest of the WHT and settles the bill
  j := public.fin_record_payment('out', 55500, current_date, 'cheque', null, b1);
  p2 := (j ->> 'id')::uuid;
  if (j ->> 'whtMinor')::bigint <> 1500 then raise exception 'FAIL W4a: %', j; end if;
  reset role;
  if public.pur__bill_due(o, b1) - (select sum(amount_minor) from public.fin_payments where supplier_invoice_id = b1 and status = 'recorded') <> 0 then
    raise exception 'FAIL W4b: the bill is not settled';
  end if;

  -- ---- W6: Dr suppliers 570.00 / Cr cheques 555.00 / Cr WHT payable 15.00
  select count(*) into n from public.acc_entry_lines l join public.acc_entries e on e.id = l.entry_id
    join public.acc_account_roles ro on ro.org_id = l.org_id and ro.account_id = l.account_id
   where e.org_id = o and e.source_type = 'payment' and e.source_id = p1::text and (
         (ro.role_key = 'payables' and l.debit_minor = 57000) or (ro.role_key = 'cheque_out_clearing' and l.credit_minor = 55500)
      or (ro.role_key = 'wht_payable' and l.credit_minor = 1500));
  if n <> 3 then raise exception 'FAIL W6: the payment did not post 570 / 555 / 15 (% of 3)', n; end if;

  -- ---- W9: a customer pays 560.00 of 570.00 and sends a certificate for 10.00
  c := public.sal_create_customer('Customer', null, null, null);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;
  so := (public.sal_create_order(c, w, jsonb_build_array(jsonb_build_object('itemId', i1, 'qty', 1, 'unitPriceMinor', 50000))) ->> 'id')::uuid;
  reset role;
  select id into ol from public.sal_order_lines where order_id = so;
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  set local role authenticated; rq := (public.sal_request_stock(so) ->> 'id')::uuid; reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated; perform public.inv_decide_request(rq, 'approved'); reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  set local role authenticated; perform public.inv_post_issue(rq); reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;
  inv := (public.sal_create_invoice(so, current_date, jsonb_build_array(jsonb_build_object('orderLineId', ol, 'qty', 1, 'taxRateId', r14))) ->> 'id')::uuid;
  ok := false; begin perform public.fin_record_receipt_wht(inv, 56000, 1000, '  ', current_date, 'cheque'); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL W9a: a customer WHT without a certificate was accepted'; end if;
  j := public.fin_record_receipt_wht(inv, 56000, 1000, 'CERT-1', current_date, 'cheque');
  rc := (j ->> 'id')::uuid;
  reset role;
  if (select amount_minor from public.fin_payments where id = rc) <> 57000 or public.sal__invoice_owed(o, inv) <> 0 then raise exception 'FAIL W9b: the invoice is not settled'; end if;
  select count(*) into n from public.acc_entry_lines l join public.acc_entries e on e.id = l.entry_id
    join public.acc_account_roles ro on ro.org_id = l.org_id and ro.account_id = l.account_id
   where e.org_id = o and e.source_type = 'payment' and e.source_id = rc::text and (
         (ro.role_key = 'cheque_in_clearing' and l.debit_minor = 56000) or (ro.role_key = 'wht_receivable' and l.debit_minor = 1000)
      or (ro.role_key = 'receivables' and l.credit_minor = 57000));
  if n <> 3 then raise exception 'FAIL W9c: the receipt did not post 560 / 10 / 570 (% of 3)', n; end if;

  -- ---- W10: pay the Tax Authority 30.00 for the quarter; nothing more
  set local role authenticated;
  rm := (public.fin_pay_wht(q, 3000, current_date, 'cheque', null, 'ETA-RCPT-1') ->> 'id')::uuid;
  ok := false; begin perform public.fin_pay_wht(q, 1, current_date, 'cheque'); exception when others then ok := (sqlerrm = 'OVERPAYMENT'); end;
  if not ok then raise exception 'FAIL W10a: more WHT was paid than was withheld'; end if;
  ok := false; begin perform public.fin_pay_wht(q + 1, 1, current_date, 'cheque'); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL W10b: a quarter not starting on the 1st was accepted'; end if;
  -- ---- W11: the report
  j := public.fin_wht_report(q);
  reset role;
  if (j ->> 'withheldMinor')::bigint <> 3000 or (j ->> 'paidMinor')::bigint <> 3000 or (j ->> 'owedMinor')::bigint <> 0
     or jsonb_array_length(j -> 'withheld') <> 2 or jsonb_array_length(j -> 'deducted') <> 1 or j -> 'deducted' -> 0 ->> 'certificate' <> 'CERT-1'
     or (j -> 'byRate' -> 0 ->> 'baseMinor')::bigint <> 100000 or j -> 'withheld' -> 0 ->> 'taxNumber' <> '111222333' then
    raise exception 'FAIL W11: %', j;
  end if;
  select count(*) into n from public.acc_entry_lines l join public.acc_entries e on e.id = l.entry_id
    join public.acc_account_roles ro on ro.org_id = l.org_id and ro.account_id = l.account_id
   where e.org_id = o and e.source_type = 'wht_remittance' and e.source_id = rm::text and ro.role_key = 'wht_payable' and l.debit_minor = 3000;
  if n <> 1 then raise exception 'FAIL W10c: the payment to the Tax Authority did not post Dr WHT payable 30.00'; end if;

  -- ---- W12: append-only; inner closed; another company
  ok := false; begin update public.fin_wht_remittances set amount_minor = 1 where id = rm; exception when others then ok := true; end;
  if not ok then raise exception 'FAIL W12a: a payment to the Tax Authority was edited'; end if;
  set local role authenticated;
  ok := false; begin perform public.fin__record_payment('out', 1, current_date, 'cheque', null, b2, null, null, null, 0, null); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL W12b: a user called fin__record_payment'; end if;
  reset role;
  perform set_config('request.headers', json_build_object('x-org-id', ob)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.fin_wht_remittances;
  if n <> 0 then raise exception 'FAIL W12c: company B sees % payments to the Tax Authority', n; end if;
  ok := false; begin perform public.pur_bill_wht(b1); exception when others then ok := (sqlerrm = 'NOT_FOUND'); end;
  if not ok then raise exception 'FAIL W12d: company B read A''s bill WHT'; end if;
  ok := false; begin perform public.pur_set_supplier_wht(sup, null); exception when others then ok := (sqlerrm = 'NOT_FOUND'); end;
  if not ok then raise exception 'FAIL W12e: company B changed A''s supplier'; end if;
  reset role;

  raise exception 'ALL TESTS PASSED (everything rolled back)';
end $$;
