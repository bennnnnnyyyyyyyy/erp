-- sql/tests/122_sal_state_reasons.sql
-- Errors that say which state is needed, batch 2 (sql/125). Always rolls back. Needs sql/001-125.
-- Covers: each flow refused in a wrong state gives its sentence, with the same error code as before (INVALID_STATE): sales orders
-- (request stock, change units, cancel, ship), invoice drafts (save, issue, discard), sales invoices (void, new note), credit and
-- debit notes (decide, cancel), purchase orders (confirm, decide, cancel, receive, units) and supplier notes (decide, cancel); a state
-- with no sentence gives a short detail; the helper is not callable by app roles.

do $$
declare
  u uuid := gen_random_uuid();
  o uuid; w uuid; i uuid; c uuid; so uuid; so2 uuid; rq uuid; ol uuid; d uuid; inv1 uuid; inv2 uuid; il uuid; n1 uuid; n2 uuid;
  s uuid; po uuid; po2 uuid; pl uuid; bill uuid; bl uuid; sn uuid; ok boolean; code text; det text;
begin
  insert into auth.users (id, aud, role, email) values (u, 'authenticated', 'authenticated', 'ssr-o@tests.invalid');
  o := public.bootstrap_organization('Sales Reasons', 'sales-reasons', 'ssr-o@tests.invalid');
  perform public.core_enable_all_modules(o);
  perform set_config('request.headers', json_build_object('x-org-id', o)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;
  w := public.inv_create_warehouse('MAIN', 'Main', null);
  i := public.inv_create_item('SSR-1', 'Reason goods', null, 'piece', 100, w);
  c := public.sal_create_customer('Reason customer', null, 'Cairo', '+201000000000');

  -- ---- O: sales order (a sole owner may decide their own stock request, sql/063)
  so := (public.sal_create_order(c, w, jsonb_build_array(jsonb_build_object('itemId', i, 'qty', 10, 'unitPriceMinor', 250))) ->> 'id')::uuid;
  rq := (public.sal_request_stock(so) ->> 'id')::uuid;
  begin perform public.sal_request_stock(so); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'Stock was already requested for this order. The request is waiting for a manager to approve it.' then
    raise exception 'FAIL O1: request stock twice gave % / %', code, det;
  end if;
  begin perform public.sal_set_order_line_units(so, '[]'::jsonb); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'Stock was already requested for this order, so its units can no longer change.' then
    raise exception 'FAIL O2: change units after the request gave % / %', code, det;
  end if;
  perform public.inv_decide_request(rq, 'approved');
  begin perform public.sal_request_stock(so); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'Stock was already requested and approved for this order. It now waits for the warehouse to issue the goods.' then
    raise exception 'FAIL O3: request stock with an approved request gave % / %', code, det;
  end if;
  perform public.inv_post_issue(rq);
  begin perform public.sal_request_stock(so); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This order is already delivered. Nothing more can be requested.' then
    raise exception 'FAIL O4: request stock for a delivered order gave % / %', code, det;
  end if;
  begin perform public.sal_cancel_order(so); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This order is already delivered, so it can no longer be cancelled.' then
    raise exception 'FAIL O5: cancel a delivered order gave % / %', code, det;
  end if;

  so2 := (public.sal_create_order(c, w, jsonb_build_array(jsonb_build_object('itemId', i, 'qty', 1, 'unitPriceMinor', 250))) ->> 'id')::uuid;
  perform public.sal_cancel_order(so2);
  begin perform public.sal_cancel_order(so2); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This order is already cancelled.' then
    raise exception 'FAIL O6: cancel twice gave % / %', code, det;
  end if;
  begin perform public.sal_request_stock(so2); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This order was cancelled, so no stock can be requested for it.' then
    raise exception 'FAIL O7: request stock for a cancelled order gave % / %', code, det;
  end if;
  begin perform public.sal_set_order_line_units(so2, '[]'::jsonb); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This order was cancelled, so its units can no longer change.' then
    raise exception 'FAIL O8: change units of a cancelled order gave % / %', code, det;
  end if;
  begin perform public.sal_create_shipment(so2, 'Reason customer', '+201000000000', 'Cairo', 'Street 1', 0); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This order was cancelled, so it cannot be shipped.' then
    raise exception 'FAIL O9: ship a cancelled order gave % / %', code, det;
  end if;

  -- ---- D: invoice drafts (an issued draft never changes again)
  reset role;
  select id into ol from public.sal_order_lines where order_id = so;
  set local role authenticated;
  d := (public.sal_save_invoice_draft(null, so, current_date, jsonb_build_array(jsonb_build_object('orderLineId', ol, 'qty', 3))) ->> 'id')::uuid;
  inv1 := (public.sal_issue_invoice_draft(d) ->> 'id')::uuid;
  begin perform public.sal_save_invoice_draft(d, so, current_date, jsonb_build_array(jsonb_build_object('orderLineId', ol, 'qty', 1))); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This draft is already issued as an invoice, so it can no longer change. To correct the invoice, make a credit or debit note.' then
    raise exception 'FAIL D1: save an issued draft gave % / %', code, det;
  end if;
  begin perform public.sal_issue_invoice_draft(d); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This draft is already issued as an invoice.' then
    raise exception 'FAIL D2: issue a draft twice gave % / %', code, det;
  end if;
  begin perform public.sal_discard_invoice_draft(d); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This draft is already issued as an invoice, so it can no longer be discarded. To cancel the invoice, void it.' then
    raise exception 'FAIL D3: discard an issued draft gave % / %', code, det;
  end if;

  -- ---- N: credit and debit notes (a sole owner may decide their own, sql/065)
  reset role;
  select id into il from public.sal_invoice_lines where invoice_id = inv1;
  set local role authenticated;
  n1 := (public.sal_submit_note(inv1, 'credit', 'Damaged', jsonb_build_array(jsonb_build_object('invoiceLineId', il, 'qty', 1))) ->> 'id')::uuid;
  perform public.sal_decide_note(n1, 'approved');
  begin perform public.sal_decide_note(n1, 'approved'); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This note is already approved.' then
    raise exception 'FAIL N1: approve a note twice gave % / %', code, det;
  end if;
  begin perform public.sal_cancel_note(n1); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This note is already approved, so it can no longer be cancelled.' then
    raise exception 'FAIL N2: cancel an approved note gave % / %', code, det;
  end if;
  n2 := (public.sal_submit_note(inv1, 'debit', 'Price rise', jsonb_build_array(jsonb_build_object('invoiceLineId', il, 'qty', 1))) ->> 'id')::uuid;
  perform public.sal_cancel_note(n2);
  begin perform public.sal_decide_note(n2, 'rejected'); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This note was cancelled. If it is still needed, make a new note.' then
    raise exception 'FAIL N3: decide a cancelled note gave % / %', code, det;
  end if;
  begin perform public.sal_cancel_note(n2); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This note is already cancelled.' then
    raise exception 'FAIL N4: cancel a note twice gave % / %', code, det;
  end if;

  -- ---- I: sales invoices
  inv2 := (public.sal_create_invoice(so, current_date, jsonb_build_array(jsonb_build_object('orderLineId', ol, 'qty', 1))) ->> 'id')::uuid;
  perform public.sal_void_invoice(inv2);
  begin perform public.sal_void_invoice(inv2); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This invoice is already void.' then
    raise exception 'FAIL I1: void an invoice twice gave % / %', code, det;
  end if;
  begin perform public.sal_submit_note(inv2, 'credit', 'Late', jsonb_build_array(jsonb_build_object('invoiceLineId', gen_random_uuid(), 'qty', 1))); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This invoice is void, so no credit or debit note can be made for it.' then
    raise exception 'FAIL I2: a note on a void invoice gave % / %', code, det;
  end if;

  -- ---- P: purchase orders (approval is on by default, sql/069; a sole owner may approve their own)
  s := public.pur_create_supplier('Reason supplier', null, null, null);
  po := (public.pur_create_order(s, w, jsonb_build_array(jsonb_build_object('itemId', i, 'qty', 10, 'unitCostMinor', 500))) ->> 'id')::uuid;
  begin perform public.pur_confirm_order(po, current_date + 7); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This purchase order must be approved first. It is waiting for a manager to approve it.' then
    raise exception 'FAIL P1: confirm a waiting order gave % / %', code, det;
  end if;
  perform public.pur_decide_order(po, 'approved');
  begin perform public.pur_decide_order(po, 'approved'); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This purchase order is already approved. It now waits for the goods to arrive.' then
    raise exception 'FAIL P2: approve an order twice gave % / %', code, det;
  end if;
  reset role;
  select id into pl from public.pur_order_lines where order_id = po;
  set local role authenticated;
  perform public.pur_receive_lines(po, jsonb_build_array(jsonb_build_object('lineId', pl, 'qty', 4)), true);
  begin perform public.pur_cancel_order(po); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det not like 'Part of this purchase order was already received, so it can no longer be cancelled.%' then
    raise exception 'FAIL P3: cancel a part-received order gave % / %', code, det;
  end if;
  begin perform public.pur_set_order_line_units(po, '[]'::jsonb); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'Goods were already received on this purchase order, so its units can no longer change.' then
    raise exception 'FAIL P4: change units of a part-received order gave % / %', code, det;
  end if;
  perform public.pur_receive_lines(po, jsonb_build_array(jsonb_build_object('lineId', pl, 'qty', 6)), true);
  begin perform public.pur_receive_order(po); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This purchase order is already received and closed.' then
    raise exception 'FAIL P5: receive a received order gave % / %', code, det;
  end if;
  begin perform public.pur_cancel_order(po); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This purchase order is already received, so it can no longer be cancelled.' then
    raise exception 'FAIL P6: cancel a received order gave % / %', code, det;
  end if;
  begin perform public.pur_decide_order(po, 'approved'); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This purchase order is already received. Nothing is left to decide.' then
    raise exception 'FAIL P7: decide a received order gave % / %', code, det;
  end if;
  po2 := (public.pur_create_order(s, w, jsonb_build_array(jsonb_build_object('itemId', i, 'qty', 2, 'unitCostMinor', 500))) ->> 'id')::uuid;
  perform public.pur_decide_order(po2, 'rejected', 'not needed');
  begin perform public.pur_confirm_order(po2, current_date + 7); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This purchase order was rejected, so it cannot be confirmed.' then
    raise exception 'FAIL P8: confirm a rejected order gave % / %', code, det;
  end if;
  begin perform public.pur_cancel_order(po2); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This purchase order is already cancelled.' then
    raise exception 'FAIL P9: cancel a rejected (cancelled) order gave % / %', code, det;
  end if;
  begin perform public.pur_receive_lines(po2, '[]'::jsonb, false); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This purchase order was cancelled, so nothing can be received.' then
    raise exception 'FAIL P10: receive a cancelled order gave % / %', code, det;
  end if;

  -- ---- S: supplier notes
  bill := public.pur_record_supplier_invoice(s, po, 'SSR-B1', current_date, jsonb_build_array(jsonb_build_object('orderLineId', pl, 'qty', 2)));
  reset role;
  select id into bl from public.pur_supplier_invoice_lines where invoice_id = bill;
  set local role authenticated;
  sn := (public.pur_submit_note(bill, 'credit', 'Damaged', null, jsonb_build_array(jsonb_build_object('billLineId', bl, 'qty', 1))) ->> 'id')::uuid;
  perform public.pur_decide_note(sn, 'approved');
  begin perform public.pur_decide_note(sn, 'approved'); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This supplier note is already approved.' then
    raise exception 'FAIL S1: approve a supplier note twice gave % / %', code, det;
  end if;
  begin perform public.pur_cancel_note(sn); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This supplier note is already approved, so it can no longer be cancelled.' then
    raise exception 'FAIL S2: cancel an approved supplier note gave % / %', code, det;
  end if;

  -- ---- H: the helper is not for app roles; a state with no sentence gives a short detail
  ok := false; begin perform public.sal__state_reason('order', 'cancel', 'cancelled'); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL H1: app roles can call sal__state_reason'; end if;
  reset role;
  if public.sal__state_reason('order', 'cancel', 'open') <> 'the order is open' then
    raise exception 'FAIL H2: a state with no sentence gave %', public.sal__state_reason('order', 'cancel', 'open');
  end if;
  if public.sal__state_reason('purchase_order', 'decide', 'part_received') <> 'the purchase order is part received' then
    raise exception 'FAIL H3: a state with no sentence gave %', public.sal__state_reason('purchase_order', 'decide', 'part_received');
  end if;
  if public.sal__state_reason('draft', 'save', 'discarded') <> 'This draft was discarded, so it can no longer change. Make a new draft.' then
    raise exception 'FAIL H4: discarded draft gave %', public.sal__state_reason('draft', 'save', 'discarded');
  end if;

  raise exception 'ALL TESTS PASSED (everything rolled back)';
end $$;
