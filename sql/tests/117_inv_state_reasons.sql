-- sql/tests/117_inv_state_reasons.sql
-- Errors that say which state is needed and who acts next (sql/120). Always rolls back. Needs sql/001-120.
-- Covers: each stock flow refused in a wrong state gives its sentence (stock request, transfer, count, adjustment), with the same
-- error codes as before; a state with no sentence keeps the old short detail; the helper is not callable by app roles.

do $$
declare
  u uuid := gen_random_uuid();
  o uuid; w1 uuid; w2 uuid; i1 uuid; rq uuid; tr uuid; cnt uuid; adj uuid; ok boolean; code text; det text;
begin
  insert into auth.users (id, aud, role, email) values (u, 'authenticated', 'authenticated', 'sr-o@tests.invalid');
  o := public.bootstrap_organization('State Reasons', 'state-reasons', 'sr-o@tests.invalid');
  insert into public.org_modules (org_id, module_key) values (o, 'inventory');
  perform set_config('request.headers', json_build_object('x-org-id', o)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;
  w1 := public.inv_create_warehouse('MAIN', 'Main', null);
  w2 := public.inv_create_warehouse('SHOP', 'Shop', null);
  i1 := public.inv_create_item('SR-1', 'Reason stock', null, 'piece', 100, w1);

  -- ---- R: stock request (a sole owner may decide their own, sql/063)
  rq := (public.inv_submit_request(w1, 'for the shop', jsonb_build_array(jsonb_build_object('itemId', i1, 'qty', 2))) ->> 'id')::uuid;
  begin perform public.inv_post_issue(rq); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'APPROVAL_REQUIRED' or det <> 'This request must be approved first. It is waiting for a manager to approve it.' then
    raise exception 'FAIL R1: issue before approval gave % / %', code, det;
  end if;
  perform public.inv_decide_request(rq, 'approved');
  begin perform public.inv_decide_request(rq, 'approved'); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This request is already approved. It now waits for the warehouse to issue the goods.' then
    raise exception 'FAIL R2: approve twice gave % / %', code, det;
  end if;
  perform public.inv_post_issue(rq);
  begin perform public.inv_post_issue(rq); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This request is already issued. The goods have left the warehouse.' then
    raise exception 'FAIL R3: issue twice gave % / %', code, det;
  end if;
  begin perform public.inv_cancel_request(rq); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This request is already issued, so it can no longer be cancelled.' then
    raise exception 'FAIL R4: cancel an issued request gave % / %', code, det;
  end if;

  -- ---- T: transfer
  tr := (public.inv_submit_transfer(w1, w2, 'restock', jsonb_build_array(jsonb_build_object('itemId', i1, 'qty', 5))) ->> 'id')::uuid;
  begin perform public.inv_dispatch_transfer(tr); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'APPROVAL_REQUIRED' or det <> 'This transfer must be approved first. It is waiting for a manager to approve it.' then
    raise exception 'FAIL T1: dispatch before approval gave % / %', code, det;
  end if;
  begin perform public.inv_receive_transfer(tr); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det not like 'This transfer has not been sent yet. It must be approved and dispatched first%' then
    raise exception 'FAIL T2: receive a submitted transfer gave % / %', code, det;
  end if;
  perform public.inv_decide_transfer(tr, 'approved');
  begin perform public.inv_receive_transfer(tr); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if det <> 'This transfer has not been sent yet. It is approved and waits to be dispatched from the sending warehouse.' then
    raise exception 'FAIL T3: receive an approved transfer gave % / %', code, det;
  end if;
  perform public.inv_dispatch_transfer(tr);
  begin perform public.inv_cancel_transfer(tr); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if det <> 'This transfer is already on its way, so it can no longer be cancelled. Receive it at the receiving warehouse.' then
    raise exception 'FAIL T4: cancel a dispatched transfer gave % / %', code, det;
  end if;
  perform public.inv_receive_transfer(tr);
  begin perform public.inv_receive_transfer(tr); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'These goods were already received.' then
    raise exception 'FAIL T5: receive twice gave % / %', code, det;
  end if;

  -- ---- C: stock count
  cnt := (public.inv_start_count(w1, array[i1], null) ->> 'id')::uuid;
  begin perform public.inv_decide_count(cnt, 'approved'); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This count is not submitted yet. Every quantity must be entered and the count submitted first.' then
    raise exception 'FAIL C1: approve a count still counting gave % / %', code, det;
  end if;
  perform public.inv_set_count_line(cnt, i1, 90);
  perform public.inv_submit_count(cnt);
  begin perform public.inv_set_count_line(cnt, i1, 91); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if det <> 'This count is already submitted and waits for a manager to approve it. Its quantities can no longer change.' then
    raise exception 'FAIL C2: change a submitted count gave % / %', code, det;
  end if;
  perform public.inv_decide_count(cnt, 'approved');
  begin perform public.inv_cancel_count(cnt); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if det <> 'This count is already applied to stock, so it can no longer be cancelled.' then
    raise exception 'FAIL C3: cancel an applied count gave % / %', code, det;
  end if;

  -- ---- A: stock adjustment
  adj := (public.inv_submit_adjustment(i1, w1, 80, 'breakage') ->> 'id')::uuid;
  perform public.inv_cancel_adjustment(adj);
  begin perform public.inv_decide_adjustment(adj, 'approved'); code := null;
  exception when others then code := sqlerrm; get stacked diagnostics det = pg_exception_detail; end;
  if code is distinct from 'INVALID_STATE' or det <> 'This adjustment was cancelled.' then
    raise exception 'FAIL A1: approve a cancelled adjustment gave % / %', code, det;
  end if;

  -- ---- H: the helper is not for app roles; a state with no sentence keeps the old short detail
  ok := false; begin perform public.inv__state_reason('request', 'issue', 'submitted'); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL H1: app roles can call inv__state_reason'; end if;
  reset role;
  if public.inv__state_reason('request', 'decide', 'submitted') <> 'the request is submitted' then
    raise exception 'FAIL H2: a state with no sentence gave %', public.inv__state_reason('request', 'decide', 'submitted');
  end if;

  raise exception 'ALL TESTS PASSED (everything rolled back)';
end $$;
