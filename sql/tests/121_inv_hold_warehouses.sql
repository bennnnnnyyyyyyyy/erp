-- sql/tests/121_inv_hold_warehouses.sql
-- Hold areas (sql/124). Always rolls back. Needs sql/001-124.
-- Covers: H1 an owner marks a warehouse as a hold area, audited (and setting the same value again writes nothing); H2 a member
-- cannot; H3 an unknown warehouse is NOT_FOUND; I1 another company's owner cannot set it; S1 a sales order on a hold area is refused;
-- S2 asking for stock for an order whose warehouse became a hold area is refused, and works again once the hold is cleared;
-- A1 stock that sits only in a hold area is not available: the insights low count, the low stock pop-up, the forecast and the
-- stock_below alert see the item as low with 0 available, while the stock value still counts it; T1 a transfer out of a hold area
-- works (and the item is no longer low); T2 a transfer into a hold area and a stock request (write-off) from it still work;
-- SH1 a Shopify order never lands in a hold area (the set code points at one, and the oldest warehouse is one).

do $$
declare
  u uuid := gen_random_uuid(); m uuid := gen_random_uuid(); x uuid := gen_random_uuid();
  o uuid; ob uuid; wh uuid; wm uuid; ws uuid; ih uuid; im uuid; c uuid; so uuid; tr uuid; rq uuid;
  ok boolean; code text; det text; j jsonb; n int; v_stock bigint; v_cur text; r jsonb;
begin
  insert into auth.users (id, aud, role, email) values
    (u, 'authenticated', 'authenticated', 'hw-o@tests.invalid'), (m, 'authenticated', 'authenticated', 'hw-m@tests.invalid'),
    (x, 'authenticated', 'authenticated', 'hw-x@tests.invalid');
  o := public.bootstrap_organization('Hold Areas A', 'hold-areas-a', 'hw-o@tests.invalid');
  ob := public.bootstrap_organization('Hold Areas B', 'hold-areas-b', 'hw-x@tests.invalid');
  insert into public.memberships (org_id, user_id, role) values (o, m, 'member');
  perform public.core_enable_all_modules(o); perform public.core_enable_all_modules(ob);
  select default_currency into v_cur from public.organizations where id = o;
  perform set_config('request.headers', json_build_object('x-org-id', o)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;

  wh := public.inv_create_warehouse('HOLD', 'Quarantine', null);
  wm := public.inv_create_warehouse('MAIN', 'Main', null);
  ws := public.inv_create_warehouse('SHOP', 'Shop', null);
  ih := public.inv_create_item('HW-1', 'Held item', null, 'piece', 50, wh, 1000);   -- all its stock is in HOLD
  im := public.inv_create_item('HW-2', 'Main item', null, 'piece', 20, wm, 500);
  perform public.inv_set_reorder_level(ih, 10);
  c := public.sal_create_customer('Hold customer');
  so := (public.sal_create_order(c, wm, jsonb_build_array(jsonb_build_object('itemId', im, 'qty', 1, 'unitPriceMinor', 100))) ->> 'id')::uuid;

  -- baseline: nothing is a hold area, so the item is not low
  j := public.insights_home();
  if (j ->> 'itemsLow')::int <> 0 then raise exception 'FAIL B1: % items low before any hold area', j ->> 'itemsLow'; end if;
  v_stock := (j ->> 'stockValueMinor')::bigint;
  if exists (select 1 from public.inv_low_stock_popup() where item_id = ih) then raise exception 'FAIL B2: item in the pop-up before the hold'; end if;

  -- ---- H1: an owner marks HOLD as a hold area, audited once
  perform public.inv_set_warehouse_hold(wh, true);
  if not (select hold_area from public.inv_warehouses where id = wh) then raise exception 'FAIL H1a: hold_area not set'; end if;
  perform public.inv_set_warehouse_hold(wh, true);   -- same value: nothing written
  reset role;
  select count(*) into n from public.audit_log where org_id = o and action = 'inventory.warehouse.hold_changed' and entity_id = wh::text
     and actor_user_id = u and before ->> 'hold_area' = 'false' and after ->> 'hold_area' = 'true';
  if n <> 1 then raise exception 'FAIL H1b: % audit rows for the hold (expected 1)', n; end if;
  set local role authenticated;
  ok := false; begin perform public.inv_set_warehouse_hold(wh, null); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL H1c: a null hold accepted'; end if;

  -- ---- H2: a member cannot
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  begin perform public.inv_set_warehouse_hold(ws, true); code := null; exception when others then code := sqlerrm; end;
  if code is distinct from 'FORBIDDEN' then raise exception 'FAIL H2: a member set a hold area (%)', code; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);

  -- ---- H3: an unknown warehouse
  begin perform public.inv_set_warehouse_hold(gen_random_uuid(), true); code := null; exception when others then code := sqlerrm; end;
  if code is distinct from 'NOT_FOUND' then raise exception 'FAIL H3: unknown warehouse gave %', code; end if;

  -- ---- I1: another company's owner, in their own company and claiming ours
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-org-id', ob)::text, true);
  begin perform public.inv_set_warehouse_hold(ws, true); code := null; exception when others then code := sqlerrm; end;
  if code is distinct from 'NOT_FOUND' then raise exception 'FAIL I1a: another company set our hold area (%)', code; end if;
  perform set_config('request.headers', json_build_object('x-org-id', o)::text, true);
  begin perform public.inv_set_warehouse_hold(ws, true); code := null; exception when others then code := sqlerrm; end;
  if code is null or code not in ('NOT_A_MEMBER', 'FORBIDDEN') then raise exception 'FAIL I1b: a non-member set our hold area (%)', code; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  if (select hold_area from public.inv_warehouses where id = ws) then raise exception 'FAIL I1c: SHOP became a hold area'; end if;

  -- ---- S1: no sales order on a hold area
  begin
    perform public.sal_create_order(c, wh, jsonb_build_array(jsonb_build_object('itemId', ih, 'qty', 1, 'unitPriceMinor', 100)));
    code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_INPUT' or det not like '%hold area%' then raise exception 'FAIL S1: order on a hold area gave % / %', code, det; end if;

  -- ---- S2: the order's warehouse became a hold area: no stock request; clearing the hold lets it through
  perform public.inv_set_warehouse_hold(wm, true);
  begin perform public.sal_request_stock(so); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_INPUT' or det not like '%hold area%' then raise exception 'FAIL S2a: request from a hold area gave % / %', code, det; end if;
  if (select status from public.sal_orders where id = so) <> 'open' or (select request_id from public.sal_orders where id = so) is not null then
    raise exception 'FAIL S2b: the refused order changed';
  end if;
  perform public.inv_set_warehouse_hold(wm, false);
  perform public.sal_request_stock(so);
  if (select status from public.sal_orders where id = so) <> 'stock_requested' then raise exception 'FAIL S2c: request after clearing the hold'; end if;
  reset role;
  if not exists (select 1 from public.audit_log where org_id = o and action = 'inventory.warehouse.hold_changed' and entity_id = wm::text
                   and after ->> 'hold_area' = 'false') then raise exception 'FAIL S2d: clearing the hold not audited'; end if;
  set local role authenticated;

  -- ---- A1: stock only in a hold area is not available
  j := public.insights_home();
  if (j ->> 'itemsLow')::int <> 1 then raise exception 'FAIL A1a: % items low (expected 1: HW-1)', j ->> 'itemsLow'; end if;
  if (j ->> 'stockValueMinor')::bigint <> v_stock then raise exception 'FAIL A1b: stock value changed % -> %', v_stock, j ->> 'stockValueMinor'; end if;
  if not exists (select 1 from public.inv_low_stock_popup() where item_id = ih and available = 0) then raise exception 'FAIL A1c: pop-up does not show HW-1 at 0'; end if;
  perform public.alr_create_rule('Held item low', 'stock_below', ih, null, 24, jsonb_build_array(jsonb_build_object('type', 'role', 'role', 'owner')));
  reset role;
  if (select available from public.inv__forecast_for(o) where item_id = ih) <> 0 then raise exception 'FAIL A1d: forecast counts the hold area'; end if;
  if (select available from public.inv__forecast_for(o) where item_id = im) is distinct from (select sum(b.on_hand - b.reserved) from public.inv_stock_balances b where b.org_id = o and b.item_id = im) then raise exception 'FAIL A1e: forecast lost ordinary stock'; end if;
  j := public.alr_run(o);
  if not exists (select 1 from public.msg_outbox where org_id = o and kind = 'alert' and recipient_id = u and body like '%HW-1%0 available%') then
    raise exception 'FAIL A1f: stock_below alert did not fire for stock held in a hold area (%)', j;
  end if;
  set local role authenticated;

  -- ---- T1: a transfer out of the hold area works
  tr := (public.inv_submit_transfer(wh, wm, 'released from quarantine', jsonb_build_array(jsonb_build_object('itemId', ih, 'qty', 50))) ->> 'id')::uuid;
  perform public.inv_decide_transfer(tr, 'approved');
  perform public.inv_dispatch_transfer(tr);
  perform public.inv_receive_transfer(tr);
  if (select on_hand from public.inv_stock_balances where org_id = o and warehouse_id = wm and item_id = ih) <> 50 then raise exception 'FAIL T1a: transfer out of a hold area'; end if;
  if (public.insights_home() ->> 'itemsLow')::int <> 0 then raise exception 'FAIL T1b: item still low after release'; end if;
  if exists (select 1 from public.inv_low_stock_popup() where item_id = ih) then raise exception 'FAIL T1c: item still in the pop-up after release'; end if;

  -- ---- T2: a transfer into the hold area, then a write-off from it
  tr := (public.inv_submit_transfer(wm, wh, 'damaged', jsonb_build_array(jsonb_build_object('itemId', ih, 'qty', 5))) ->> 'id')::uuid;
  perform public.inv_decide_transfer(tr, 'approved');
  perform public.inv_dispatch_transfer(tr);
  perform public.inv_receive_transfer(tr);
  if (select on_hand from public.inv_stock_balances where org_id = o and warehouse_id = wh and item_id = ih) <> 5 then raise exception 'FAIL T2a: transfer into a hold area'; end if;
  rq := (public.inv_submit_request(wh, 'write-off: damaged', jsonb_build_array(jsonb_build_object('itemId', ih, 'qty', 5))) ->> 'id')::uuid;
  perform public.inv_decide_request(rq, 'approved');
  perform public.inv_post_issue(rq);
  if (select on_hand from public.inv_stock_balances where org_id = o and warehouse_id = wh and item_id = ih) <> 0 then raise exception 'FAIL T2b: write-off from a hold area'; end if;

  -- ---- SH1: Shopify: the set code points at the hold area, and the oldest warehouse is the hold area: MAIN is used
  reset role;
  update public.inv_warehouses set created_at = now() - interval '2 days' where id = wh;
  update public.inv_warehouses set created_at = now() - interval '1 day' where id = wm;
  set local role authenticated;
  perform public.core_save_provider_fields('shopify', '{"shop_domain": "hold-areas-121.myshopify.com", "webhook_secret": "whsec-hold", "warehouse_code": "hold", "client_id": "cid-hold"}');
  perform public.core_save_integration('shopify', true, 'live', null);
  reset role;
  r := public.sal__ingest_shopify_order(o, jsonb_build_object('id', '121001', 'name', '#121001', 'currency', v_cur,
    'line_items', jsonb_build_array(jsonb_build_object('sku', 'HW-2', 'quantity', 1, 'price', '5.00'))), null, false);
  if r ->> 'result' <> 'imported' then raise exception 'FAIL SH1a: %', r; end if;
  if (select warehouse_id from public.sal_orders where id = (r ->> 'salesOrderId')::uuid) <> wm then raise exception 'FAIL SH1b: the Shopify order went to a hold area or the wrong warehouse'; end if;

  -- ---- A2: no anonymous use
  ok := false; begin set local role anon; perform public.inv_set_warehouse_hold(wh, false); exception when insufficient_privilege then ok := true; end;
  reset role;
  if not ok then raise exception 'FAIL A2: anon called inv_set_warehouse_hold'; end if;

  raise exception 'ALL TESTS PASSED (everything rolled back)';
end $$;
