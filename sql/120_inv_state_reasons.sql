-- 120: errors that say which state is needed and who acts next (Ben, 25 Nov 2026, option a), stock flows first: stock requests,
-- transfers, counts and adjustments. Before: "That is not possible in the current state: request is approved". Now the database
-- says, for example, "This request must be approved first. It is waiting for a manager to approve it."
--
-- * public.inv__state_reason(doc, action, status): one sentence for each document, action and state. The same sentences are in
--   packages/shared/src/stateReasons.ts (the demo build; a test checks both are the same). Arabic: apps/web/src/lib/i18nErrors.ts.
--   A state with no sentence keeps the old short detail ("the request is approved").
-- * The stock-flow functions below are copied from their latest migrations (checked identical to live on 30 Nov 2026, line endings
--   aside) with only their refusal details changed. The error codes stay the same (INVALID_STATE, APPROVAL_REQUIRED), so nothing
--   that checks a code changes. The API shows a detail that is a whole sentence as the whole message (apps/api/src/lib/rpc.ts).
-- Rerun-safe: create or replace only. Nothing in any table changes.

begin;

create or replace function public.inv__state_reason(p_doc text, p_action text, p_status text) returns text
language sql immutable set search_path = public as $$
  select coalesce(case p_doc || '/' || p_action || '/' || p_status
    when 'request/decide/approved' then 'This request is already approved. It now waits for the warehouse to issue the goods.'
    when 'request/decide/issued' then 'This request is already approved and issued. Nothing is left to decide.'
    when 'request/decide/rejected' then 'This request was already rejected. If the goods are still needed, make a new request.'
    when 'request/decide/cancelled' then 'This request was cancelled. If the goods are still needed, make a new request.'
    when 'request/issue/submitted' then 'This request must be approved first. It is waiting for a manager to approve it.'
    when 'request/issue/issued' then 'This request is already issued. The goods have left the warehouse.'
    when 'request/issue/rejected' then 'This request was rejected, so nothing can be issued. If the goods are still needed, make a new request.'
    when 'request/issue/cancelled' then 'This request was cancelled, so nothing can be issued. If the goods are still needed, make a new request.'
    when 'request/cancel/issued' then 'This request is already issued, so it can no longer be cancelled.'
    when 'request/cancel/rejected' then 'This request was rejected, so there is nothing to cancel.'
    when 'request/cancel/cancelled' then 'This request is already cancelled.'
    when 'request/reason/issued' then 'This request is already issued, so its reason can no longer change.'
    when 'request/reason/rejected' then 'This request was rejected, so its reason can no longer change.'
    when 'request/reason/cancelled' then 'This request was cancelled, so its reason can no longer change.'
    when 'transfer/decide/approved' then 'This transfer is already approved. It now waits to be dispatched from the sending warehouse.'
    when 'transfer/decide/dispatched' then 'This transfer is already approved and on its way. It now waits to be received at the receiving warehouse.'
    when 'transfer/decide/received' then 'This transfer is already complete: the goods were received.'
    when 'transfer/decide/rejected' then 'This transfer was already rejected. If the goods still need to move, make a new transfer.'
    when 'transfer/decide/cancelled' then 'This transfer was cancelled. If the goods still need to move, make a new transfer.'
    when 'transfer/dispatch/submitted' then 'This transfer must be approved first. It is waiting for a manager to approve it.'
    when 'transfer/dispatch/dispatched' then 'This transfer is already dispatched. It now waits to be received at the receiving warehouse.'
    when 'transfer/dispatch/received' then 'This transfer is already complete: the goods were received.'
    when 'transfer/dispatch/rejected' then 'This transfer was rejected, so it cannot be dispatched. If the goods still need to move, make a new transfer.'
    when 'transfer/dispatch/cancelled' then 'This transfer was cancelled, so it cannot be dispatched. If the goods still need to move, make a new transfer.'
    when 'transfer/receive/submitted' then 'This transfer has not been sent yet. It must be approved and dispatched first: it is waiting for a manager to approve it.'
    when 'transfer/receive/approved' then 'This transfer has not been sent yet. It is approved and waits to be dispatched from the sending warehouse.'
    when 'transfer/receive/received' then 'These goods were already received.'
    when 'transfer/receive/rejected' then 'This transfer was rejected, so there is nothing to receive.'
    when 'transfer/receive/cancelled' then 'This transfer was cancelled, so there is nothing to receive.'
    when 'transfer/cancel/dispatched' then 'This transfer is already on its way, so it can no longer be cancelled. Receive it at the receiving warehouse.'
    when 'transfer/cancel/received' then 'This transfer is already complete, so it can no longer be cancelled.'
    when 'transfer/cancel/rejected' then 'This transfer was rejected, so there is nothing to cancel.'
    when 'transfer/cancel/cancelled' then 'This transfer is already cancelled.'
    when 'count/count/submitted' then 'This count is already submitted and waits for a manager to approve it. Its quantities can no longer change.'
    when 'count/count/approved' then 'This count is already approved and applied to stock. To count again, start a new count.'
    when 'count/count/applied' then 'This count is already approved and applied to stock. To count again, start a new count.'
    when 'count/count/rejected' then 'This count was rejected. To count again, start a new count.'
    when 'count/count/cancelled' then 'This count was cancelled. To count again, start a new count.'
    when 'count/decide/counting' then 'This count is not submitted yet. Every quantity must be entered and the count submitted first.'
    when 'count/decide/approved' then 'This count is already approved and applied to stock.'
    when 'count/decide/applied' then 'This count is already approved and applied to stock.'
    when 'count/decide/rejected' then 'This count was already rejected.'
    when 'count/decide/cancelled' then 'This count was cancelled.'
    when 'count/cancel/approved' then 'This count is already applied to stock, so it can no longer be cancelled.'
    when 'count/cancel/applied' then 'This count is already applied to stock, so it can no longer be cancelled.'
    when 'count/cancel/rejected' then 'This count was rejected, so there is nothing to cancel.'
    when 'count/cancel/cancelled' then 'This count is already cancelled.'
    when 'adjustment/decide/approved' then 'This adjustment is already approved and applied to stock.'
    when 'adjustment/decide/applied' then 'This adjustment is already approved and applied to stock.'
    when 'adjustment/decide/rejected' then 'This adjustment was already rejected.'
    when 'adjustment/decide/cancelled' then 'This adjustment was cancelled.'
    when 'adjustment/cancel/approved' then 'This adjustment is already applied to stock, so it can no longer be cancelled.'
    when 'adjustment/cancel/applied' then 'This adjustment is already applied to stock, so it can no longer be cancelled.'
    when 'adjustment/cancel/rejected' then 'This adjustment was rejected, so there is nothing to cancel.'
    when 'adjustment/cancel/cancelled' then 'This adjustment is already cancelled.'
  end, format('the %s is %s', p_doc, p_status))
$$;
revoke all on function public.inv__state_reason(text, text, text) from public, anon, authenticated;

-- inv_decide_request: copied from sql/063_sole_approver.sql; only its state refusals changed.
create or replace function public.inv_decide_request(p_request_id uuid, p_decision text, p_comment text default null, p_channel text default 'app') returns void
language plpgsql security definer set search_path = public as $$
declare
  v_org      uuid := public.inv__guard(array['owner', 'admin']);
  r          public.inv_requests;
  v_total    numeric;
  v_required int;
  v_have     int;
  v_self     boolean;
  v_mark     text := '';
begin
  if p_decision not in ('approved', 'rejected') or p_channel not in ('app', 'whatsapp', 'voice', 'api') then
    raise exception 'INVALID_INPUT';
  end if;
  if p_channel <> 'app' and current_setting('erp.trusted_channel', true) is distinct from p_channel then
    raise exception 'INVALID_INPUT' using detail = 'only the messaging webhook can record another channel';
  end if;
  select * into r from public.inv_requests q where q.org_id = v_org and q.id = p_request_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  v_self := r.requester_id = auth.uid();
  -- sql/063: one's own request only when nobody else can approve.
  if v_self and not public.core__sole_approver(v_org) then raise exception 'SELF_APPROVAL'; end if;
  if v_self then v_mark := ' (self-approved: no second approver in the company)'; end if;
  if r.status <> 'submitted' then raise exception 'INVALID_STATE' using detail = public.inv__state_reason('request', 'decide', r.status); end if;
  if p_decision = 'approved' and exists (select 1 from public.inv_approvals a where a.request_id = r.id and a.approver_id = auth.uid() and a.decision = 'approved') then
    raise exception 'INVALID_STATE' using detail = 'You have already approved this request. It now waits for another approver.';
  end if;

  insert into public.inv_approvals (org_id, request_id, decision, approver_id, comment, channel)
  values (v_org, r.id, p_decision, auth.uid(), nullif(trim(p_comment), ''), p_channel);

  if p_decision = 'rejected' then
    update public.inv_requests q set status = 'rejected', decided_by = auth.uid(), decided_at = now(), decision_comment = nullif(trim(p_comment), ''), self_decided = v_self where q.id = r.id;
    perform public.inv__release(r);
    insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, channel)
    values (v_org, auth.uid(), 'inventory.request.rejected', 'stock_request', r.id::text, format('%s rejected; reserved stock released', r.number), p_channel);
    return;
  end if;

  select coalesce(sum(l.qty), 0) into v_total from public.inv_request_lines l where l.org_id = v_org and l.request_id = r.id;
  v_required := public.inv__required_approvals(v_org, r.warehouse_id, v_total);
  -- A sole approver is the only one there is, so one approval is enough whatever the policy asks for.
  if v_self then v_required := 1; end if;
  select count(distinct a.approver_id) into v_have from public.inv_approvals a where a.request_id = r.id and a.decision = 'approved';

  if v_have >= v_required then
    update public.inv_requests q set status = 'approved', decided_by = auth.uid(), decided_at = now(), decision_comment = nullif(trim(p_comment), ''), self_decided = v_self where q.id = r.id;
    insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, channel)
    values (v_org, auth.uid(), case when v_self then 'inventory.request.self_approved' else 'inventory.request.approved' end, 'stock_request', r.id::text,
            format('%s approved%s%s', r.number, case when v_required > 1 then format(' (%s of %s approvals)', v_have, v_required) else '' end, v_mark), p_channel);
  else
    insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, channel)
    values (v_org, auth.uid(), 'inventory.request.approval_recorded', 'stock_request', r.id::text,
            format('%s: approval %s of %s recorded, still waiting', r.number, v_have, v_required), p_channel);
  end if;
end $$;

-- inv_cancel_request: copied from sql/006_inventory_core.sql; only its state refusals changed.
create or replace function public.inv_cancel_request(p_request_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_org  uuid := public.inv__guard(array['owner', 'admin', 'member']);
  r      public.inv_requests;
  v_role text;
begin
  select * into r from public.inv_requests q where q.org_id = v_org and q.id = p_request_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  select m.role into v_role from public.memberships m where m.org_id = v_org and m.user_id = auth.uid() and m.disabled_at is null;
  if r.requester_id <> auth.uid() and v_role not in ('owner', 'admin') then raise exception 'FORBIDDEN'; end if;
  if r.status not in ('submitted', 'approved') then raise exception 'INVALID_STATE' using detail = public.inv__state_reason('request', 'cancel', r.status); end if;
  perform public.inv__release(r);
  update public.inv_requests q set status = 'cancelled' where q.id = r.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
  values (v_org, auth.uid(), 'inventory.request.cancelled', 'stock_request', r.id::text, format('%s cancelled; reserved stock released', r.number));
end $$;

-- inv_post_issue: copied from sql/006_inventory_core.sql; only its state refusals changed.
create or replace function public.inv_post_issue(p_request_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_org   uuid := public.inv__guard(array['owner', 'admin', 'member']);
  r       public.inv_requests;
  l       record;
  v_names text := '';
begin
  select * into r from public.inv_requests q where q.org_id = v_org and q.id = p_request_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if r.status = 'issued' then raise exception 'INVALID_STATE' using detail = public.inv__state_reason('request', 'issue', r.status); end if;
  if r.status <> 'approved' then raise exception 'APPROVAL_REQUIRED' using detail = public.inv__state_reason('request', 'issue', r.status); end if;

  for l in select ln.item_id, ln.qty, i.name from public.inv_request_lines ln join public.inv_items i on i.org_id = ln.org_id and i.id = ln.item_id
           where ln.org_id = v_org and ln.request_id = r.id order by ln.item_id loop
    perform 1 from public.inv_stock_balances s where s.org_id = v_org and s.item_id = l.item_id and s.warehouse_id = r.warehouse_id for update;
    insert into public.inv_stock_moves (org_id, item_id, warehouse_id, qty, kind, request_id, posted_by)
    values (v_org, l.item_id, r.warehouse_id, -l.qty, 'issue', r.id, auth.uid());
    update public.inv_stock_balances s set on_hand = s.on_hand - l.qty, reserved = s.reserved - l.qty
    where s.org_id = v_org and s.item_id = l.item_id and s.warehouse_id = r.warehouse_id;
    v_names := v_names || case when v_names = '' then '' else ', ' end || l.qty::text || ' x ' || l.name;
  end loop;

  update public.inv_requests q set status = 'issued', issued_by = auth.uid(), issued_at = now() where q.id = r.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
  values (v_org, auth.uid(), 'inventory.stock.issued', 'stock_request', r.id::text, format('%s issued: %s', r.number, v_names));
end $$;

-- inv_set_request_reason: copied from sql/046_accounting_posting.sql; only its state refusals changed.
create or replace function public.inv_set_request_reason(p_request_id uuid, p_reason_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_org uuid := public.inv__guard(array['owner', 'admin', 'member']); r public.inv_requests; v_role text;
begin
  select * into r from public.inv_requests where org_id = v_org and id = p_request_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  select m.role into v_role from public.memberships m where m.org_id = v_org and m.user_id = auth.uid() and m.disabled_at is null;
  if r.requester_id <> auth.uid() and v_role not in ('owner', 'admin') then raise exception 'FORBIDDEN'; end if;
  if r.status not in ('submitted', 'approved') then raise exception 'INVALID_STATE' using detail = public.inv__state_reason('request', 'reason', r.status); end if;
  if p_reason_id is not null and not exists (select 1 from public.acc_issue_reasons x where x.org_id = v_org and x.id = p_reason_id and x.active) then
    raise exception 'NOT_FOUND';
  end if;
  if r.issue_reason_id is not distinct from p_reason_id then return; end if;
  update public.inv_requests set issue_reason_id = p_reason_id where id = r.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, before, after)
  values (v_org, auth.uid(), 'inventory.request.reason_set', 'request', r.id::text, format('%s: internal-use reason set', r.number),
          jsonb_build_object('issue_reason_id', r.issue_reason_id), jsonb_build_object('issue_reason_id', p_reason_id));
end $$;

-- inv_decide_transfer: copied from sql/065_sole_approver_more.sql; only its state refusals changed.
create or replace function public.inv_decide_transfer(p_transfer_id uuid, p_decision text, p_comment text default null, p_channel text default 'app') returns void
language plpgsql security definer set search_path = public as $$
declare
  v_org      uuid := public.inv__guard(array['owner', 'admin']);
  t          public.inv_transfers;
  v_total    numeric;
  v_required int;
  v_have     int;
  v_self     boolean;
begin
  if p_decision not in ('approved', 'rejected') or p_channel not in ('app', 'whatsapp', 'voice', 'api') then
    raise exception 'INVALID_INPUT';
  end if;
  if p_channel <> 'app' and current_setting('erp.trusted_channel', true) is distinct from p_channel then
    raise exception 'INVALID_INPUT' using detail = 'only the messaging webhook can record another channel';
  end if;
  select * into t from public.inv_transfers x where x.org_id = v_org and x.id = p_transfer_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  v_self := t.requester_id = auth.uid();
  -- sql/065: one's own only when nobody else can decide; marked in the audit log.
  if v_self and not public.core__sole_approver(v_org) then raise exception 'SELF_APPROVAL'; end if;
  if v_self then
    insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, channel)
    values (v_org, auth.uid(), 'inventory.transfer.self_decided', 'stock_transfer', t.id::text, format('%s decided by the person who asked for it (self-approved: no second approver in the company)', t.number), p_channel);
  end if;
  if t.status <> 'submitted' then raise exception 'INVALID_STATE' using detail = public.inv__state_reason('transfer', 'decide', t.status); end if;
  if p_decision = 'approved' and exists (select 1 from public.inv_transfer_approvals a where a.transfer_id = t.id and a.approver_id = auth.uid() and a.decision = 'approved') then
    raise exception 'INVALID_STATE' using detail = 'You have already approved this transfer. It now waits for another approver.';
  end if;

  insert into public.inv_transfer_approvals (org_id, transfer_id, decision, approver_id, comment, channel)
  values (v_org, t.id, p_decision, auth.uid(), nullif(trim(p_comment), ''), p_channel);

  if p_decision = 'rejected' then
    update public.inv_transfers x set status = 'rejected', decided_by = auth.uid(), self_decided = v_self, decided_at = now(), decision_comment = nullif(trim(p_comment), '') where x.id = t.id;
    perform public.inv__release_transfer(t);
    insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, channel)
    values (v_org, auth.uid(), 'inventory.transfer.rejected', 'stock_transfer', t.id::text, format('%s rejected; reserved stock released', t.number), p_channel);
    return;
  end if;

  select coalesce(sum(l.qty), 0) into v_total from public.inv_transfer_lines l where l.org_id = v_org and l.transfer_id = t.id;
  v_required := public.inv__required_approvals(v_org, t.from_warehouse_id, v_total);
  -- A sole approver is the only one there is, so one approval is enough.
  if v_self then v_required := 1; end if;
  select count(distinct a.approver_id) into v_have from public.inv_transfer_approvals a where a.transfer_id = t.id and a.decision = 'approved';

  if v_have >= v_required then
    update public.inv_transfers x set status = 'approved', decided_by = auth.uid(), self_decided = v_self, decided_at = now(), decision_comment = nullif(trim(p_comment), '') where x.id = t.id;
    insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, channel)
    values (v_org, auth.uid(), 'inventory.transfer.approved', 'stock_transfer', t.id::text,
            format('%s approved%s', t.number, case when v_required > 1 then format(' (%s of %s approvals)', v_have, v_required) else '' end), p_channel);
  else
    insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, channel)
    values (v_org, auth.uid(), 'inventory.transfer.approval_recorded', 'stock_transfer', t.id::text,
            format('%s: approval %s of %s recorded, still waiting', t.number, v_have, v_required), p_channel);
  end if;
end $$;

-- inv_dispatch_transfer: copied from sql/033_inventory_transfers.sql; only its state refusals changed.
create or replace function public.inv_dispatch_transfer(p_transfer_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_org   uuid := public.inv__guard(array['owner', 'admin', 'member']);
  t       public.inv_transfers;
  l       record;
  v_move  bigint;
  v_names text := '';
begin
  select * into t from public.inv_transfers x where x.org_id = v_org and x.id = p_transfer_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if t.status in ('dispatched', 'received') then raise exception 'INVALID_STATE' using detail = public.inv__state_reason('transfer', 'dispatch', t.status); end if;
  if t.status <> 'approved' then raise exception 'APPROVAL_REQUIRED' using detail = public.inv__state_reason('transfer', 'dispatch', t.status); end if;

  for l in
    select ln.item_id, ln.qty, i.name from public.inv_transfer_lines ln join public.inv_items i on i.org_id = ln.org_id and i.id = ln.item_id
     where ln.org_id = v_org and ln.transfer_id = t.id order by ln.item_id
  loop
    perform 1 from public.inv_stock_balances s where s.org_id = v_org and s.item_id = l.item_id and s.warehouse_id = t.from_warehouse_id for update;
    insert into public.inv_stock_moves (org_id, item_id, warehouse_id, qty, kind, transfer_id, ref, posted_by)
    values (v_org, l.item_id, t.from_warehouse_id, -l.qty, 'transfer_out', t.id, t.number, auth.uid())
    returning id into v_move;
    update public.inv_stock_balances s set on_hand = s.on_hand - l.qty, reserved = s.reserved - l.qty
    where s.org_id = v_org and s.item_id = l.item_id and s.warehouse_id = t.from_warehouse_id;
    insert into public.inv_transfer_batches (org_id, transfer_id, item_id, batch_id, qty)
    select v_org, t.id, l.item_id, bm.batch_id, -sum(bm.qty)
      from public.inv_batch_moves bm where bm.org_id = v_org and bm.stock_move_id = v_move and bm.qty < 0 group by bm.batch_id;
    v_names := v_names || case when v_names = '' then '' else ', ' end || l.qty::text || ' x ' || l.name;
  end loop;

  update public.inv_transfers x set status = 'dispatched', dispatched_by = auth.uid(), dispatched_at = now() where x.id = t.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
  values (v_org, auth.uid(), 'inventory.transfer.dispatched', 'stock_transfer', t.id::text, format('%s dispatched, in transit: %s', t.number, v_names));
end $$;

-- inv_receive_transfer: copied from sql/033_inventory_transfers.sql; only its state refusals changed.
create or replace function public.inv_receive_transfer(p_transfer_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_org   uuid := public.inv__guard(array['owner', 'admin', 'member']);
  t       public.inv_transfers;
  l       record;
  tb      record;
  v_names text := '';
begin
  select * into t from public.inv_transfers x where x.org_id = v_org and x.id = p_transfer_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if t.status <> 'dispatched' then raise exception 'INVALID_STATE' using detail = public.inv__state_reason('transfer', 'receive', t.status); end if;

  for l in
    select ln.item_id, ln.qty, i.name from public.inv_transfer_lines ln join public.inv_items i on i.org_id = ln.org_id and i.id = ln.item_id
     where ln.org_id = v_org and ln.transfer_id = t.id order by ln.item_id
  loop
    if exists (select 1 from public.inv_transfer_batches b where b.org_id = v_org and b.transfer_id = t.id and b.item_id = l.item_id) then
      for tb in select b.batch_id, b.qty from public.inv_transfer_batches b where b.org_id = v_org and b.transfer_id = t.id and b.item_id = l.item_id order by b.batch_id loop
        perform set_config('erp.batch_id', tb.batch_id::text, true);
        insert into public.inv_stock_moves (org_id, item_id, warehouse_id, qty, kind, transfer_id, ref, posted_by)
        values (v_org, l.item_id, t.to_warehouse_id, tb.qty, 'transfer_in', t.id, t.number, auth.uid());
        perform set_config('erp.batch_id', '', true);
      end loop;
    else
      insert into public.inv_stock_moves (org_id, item_id, warehouse_id, qty, kind, transfer_id, ref, posted_by)
      values (v_org, l.item_id, t.to_warehouse_id, l.qty, 'transfer_in', t.id, t.number, auth.uid());
    end if;
    insert into public.inv_stock_balances (org_id, item_id, warehouse_id, on_hand, reserved) values (v_org, l.item_id, t.to_warehouse_id, l.qty, 0)
    on conflict (org_id, item_id, warehouse_id) do update set on_hand = public.inv_stock_balances.on_hand + excluded.on_hand;
    v_names := v_names || case when v_names = '' then '' else ', ' end || l.qty::text || ' x ' || l.name;
  end loop;

  update public.inv_transfers x set status = 'received', received_by = auth.uid(), received_at = now() where x.id = t.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
  values (v_org, auth.uid(), 'inventory.transfer.received', 'stock_transfer', t.id::text, format('%s received: %s', t.number, v_names));
end $$;

-- inv_cancel_transfer: copied from sql/033_inventory_transfers.sql; only its state refusals changed.
create or replace function public.inv_cancel_transfer(p_transfer_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_org  uuid := public.inv__guard(array['owner', 'admin', 'member']);
  t      public.inv_transfers;
  v_role text;
begin
  select * into t from public.inv_transfers x where x.org_id = v_org and x.id = p_transfer_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  select m.role into v_role from public.memberships m where m.org_id = v_org and m.user_id = auth.uid() and m.disabled_at is null;
  if t.requester_id <> auth.uid() and v_role not in ('owner', 'admin') then raise exception 'FORBIDDEN'; end if;
  if t.status not in ('submitted', 'approved') then raise exception 'INVALID_STATE' using detail = public.inv__state_reason('transfer', 'cancel', t.status); end if;
  update public.inv_transfers x set status = 'cancelled' where x.id = t.id;
  perform public.inv__release_transfer(t);
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
  values (v_org, auth.uid(), 'inventory.transfer.cancelled', 'stock_transfer', t.id::text, format('%s cancelled; reserved stock released', t.number));
end $$;

-- inv_set_count_line: copied from sql/042_stock_counts.sql; only its state refusals changed.
create or replace function public.inv_set_count_line(p_count_id uuid, p_item_id uuid, p_counted_qty numeric) returns void
language plpgsql security definer set search_path = public as $$
declare v_org uuid := public.inv__guard(array['owner', 'admin', 'member']); c public.inv_counts;
begin
  if p_counted_qty is not null and p_counted_qty < 0 then raise exception 'INVALID_INPUT' using detail = 'a count cannot be negative'; end if;
  select * into c from public.inv_counts x where x.org_id = v_org and x.id = p_count_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if c.status <> 'counting' then raise exception 'INVALID_STATE' using detail = public.inv__state_reason('count', 'count', c.status); end if;
  if not exists (select 1 from public.inv_items i where i.org_id = v_org and i.id = p_item_id and i.deleted_at is null) then
    raise exception 'INVALID_INPUT' using detail = 'unknown item';
  end if;
  insert into public.inv_count_lines (org_id, count_id, item_id, expected_qty, counted_qty, counted_by, counted_at)
  select v_org, c.id, p_item_id, coalesce((select b.on_hand from public.inv_stock_balances b where b.org_id = v_org and b.item_id = p_item_id and b.warehouse_id = c.warehouse_id), 0),
         p_counted_qty, case when p_counted_qty is null then null else auth.uid() end, case when p_counted_qty is null then null else now() end
  on conflict (count_id, item_id) do update
    set counted_qty = excluded.counted_qty, counted_by = excluded.counted_by, counted_at = excluded.counted_at;
end $$;

-- inv_submit_count: copied from sql/042_stock_counts.sql; only its state refusals changed.
create or replace function public.inv_submit_count(p_count_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_org uuid := public.inv__guard(array['owner', 'admin', 'member']); c public.inv_counts; v_open int; v_diff int;
begin
  select * into c from public.inv_counts x where x.org_id = v_org and x.id = p_count_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if c.status <> 'counting' then raise exception 'INVALID_STATE' using detail = public.inv__state_reason('count', 'count', c.status); end if;
  select count(*) filter (where counted_qty is null), count(*) filter (where counted_qty is not null and counted_qty <> expected_qty)
    into v_open, v_diff from public.inv_count_lines l where l.org_id = v_org and l.count_id = c.id;
  if v_open > 0 then raise exception 'COUNT_INCOMPLETE' using detail = format('%s line(s) not counted', v_open); end if;
  update public.inv_counts x set status = 'submitted', submitted_by = auth.uid(), submitted_at = now() where x.id = c.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
  values (v_org, auth.uid(), 'inventory.count.submitted', 'stock_count', c.id::text, format('%s submitted for approval: %s line(s) differ from the snapshot', c.number, v_diff));
  return jsonb_build_object('id', c.id, 'number', c.number, 'differences', v_diff);
end $$;

-- inv_decide_count: copied from sql/065_sole_approver_more.sql; only its state refusals changed.
create or replace function public.inv_decide_count(p_count_id uuid, p_decision text, p_comment text default null, p_channel text default 'app') returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_org uuid := public.inv__guard(array['owner', 'admin']);
  c public.inv_counts; l record; b public.inv_stock_balances; v_delta numeric; v_moves int := 0; v_self boolean;
begin
  if p_decision not in ('approved', 'rejected') or p_channel not in ('app', 'whatsapp', 'voice', 'api') then raise exception 'INVALID_INPUT'; end if;
  if p_channel <> 'app' and current_setting('erp.trusted_channel', true) is distinct from p_channel then
    raise exception 'INVALID_INPUT' using detail = 'only the messaging webhook can record another channel';
  end if;
  select * into c from public.inv_counts x where x.org_id = v_org and x.id = p_count_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  v_self := c.requester_id = auth.uid() or c.submitted_by = auth.uid();
  -- sql/065: one's own only when nobody else can decide; marked in the audit log.
  if v_self and not public.core__sole_approver(v_org) then raise exception 'SELF_APPROVAL'; end if;
  if v_self then
    insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, channel)
    values (v_org, auth.uid(), 'inventory.count.self_decided', 'stock_count', c.id::text, format('%s decided by the person who asked for it (self-approved: no second approver in the company)', c.number), p_channel);
  end if;
  if c.status <> 'submitted' then raise exception 'INVALID_STATE' using detail = public.inv__state_reason('count', 'decide', c.status); end if;

  if p_decision = 'rejected' then
    update public.inv_counts x set status = 'rejected', decided_by = auth.uid(), self_decided = v_self, decided_at = now(), decision_comment = nullif(trim(p_comment), '') where x.id = c.id;
    insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, channel)
    values (v_org, auth.uid(), 'inventory.count.rejected', 'stock_count', c.id::text, format('%s rejected; stock unchanged', c.number), p_channel);
    return jsonb_build_object('id', c.id, 'status', 'rejected', 'moves', 0);
  end if;

  update public.inv_counts x set status = 'approved', decided_by = auth.uid(), self_decided = v_self, decided_at = now(), decision_comment = nullif(trim(p_comment), '') where x.id = c.id;
  for l in select * from public.inv_count_lines x where x.org_id = v_org and x.count_id = c.id and x.counted_qty <> x.expected_qty order by x.item_id loop
    v_delta := l.counted_qty - l.expected_qty;
    select * into b from public.inv_stock_balances s where s.org_id = v_org and s.item_id = l.item_id and s.warehouse_id = c.warehouse_id for update;
    if coalesce(b.on_hand, 0) + v_delta < coalesce(b.reserved, 0) then
      raise exception 'INVALID_STATE' using detail = format('item %s: applying %s to %s on hand would go below the %s reserved', l.item_id, v_delta, coalesce(b.on_hand, 0), coalesce(b.reserved, 0));
    end if;
    insert into public.inv_stock_moves (org_id, item_id, warehouse_id, qty, kind, count_id, ref, posted_by)
    values (v_org, l.item_id, c.warehouse_id, v_delta, 'adjust', c.id, c.number, auth.uid());
    -- Update the existing balance row; insert only when there is none (then the snapshot was 0, so the difference is positive).
    -- Not "insert ... on conflict": the not-negative check would fire on the proposed insert before the conflict clause (as in sql/026).
    if b.item_id is not null then
      update public.inv_stock_balances s set on_hand = s.on_hand + v_delta, updated_at = now()
       where s.org_id = v_org and s.item_id = l.item_id and s.warehouse_id = c.warehouse_id;
    else
      insert into public.inv_stock_balances (org_id, item_id, warehouse_id, on_hand, reserved) values (v_org, l.item_id, c.warehouse_id, v_delta, 0);
    end if;
    insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, channel, metadata)
    values (v_org, auth.uid(), 'inventory.count.line_posted', 'stock_count', c.id::text,
            format('%s: item adjusted by %s (snapshot %s, counted %s)', c.number, v_delta, l.expected_qty, l.counted_qty), p_channel,
            jsonb_build_object('item_id', l.item_id, 'delta', v_delta));
    v_moves := v_moves + 1;
  end loop;
  update public.inv_counts x set status = 'applied' where x.id = c.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, channel)
  values (v_org, auth.uid(), 'inventory.count.applied', 'stock_count', c.id::text, format('%s approved and applied: %s stock move(s)', c.number, v_moves), p_channel);
  return jsonb_build_object('id', c.id, 'status', 'applied', 'moves', v_moves);
end $$;

-- inv_cancel_count: copied from sql/042_stock_counts.sql; only its state refusals changed.
create or replace function public.inv_cancel_count(p_count_id uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_org uuid := public.inv__guard(array['owner', 'admin', 'member']); c public.inv_counts;
begin
  select * into c from public.inv_counts x where x.org_id = v_org and x.id = p_count_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if c.requester_id <> auth.uid() and public.core__my_role(v_org) not in ('owner', 'admin') then raise exception 'FORBIDDEN'; end if;
  if c.status not in ('counting', 'submitted') then raise exception 'INVALID_STATE' using detail = public.inv__state_reason('count', 'cancel', c.status); end if;
  update public.inv_counts x set status = 'cancelled', decision_comment = nullif(trim(p_reason), '') where x.id = c.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
  values (v_org, auth.uid(), 'inventory.count.cancelled', 'stock_count', c.id::text, format('%s cancelled%s', c.number, coalesce(': ' || nullif(trim(p_reason), ''), '')));
end $$;

-- inv_decide_adjustment: copied from sql/065_sole_approver_more.sql; only its state refusals changed.
create or replace function public.inv_decide_adjustment(p_adjustment_id uuid, p_decision text, p_comment text default null, p_channel text default 'app') returns void
language plpgsql security definer set search_path = public as $$
declare
  v_org uuid := public.inv__guard(array['owner', 'admin']);
  v_self boolean;
  a     public.inv_adjustments;
  b     public.inv_stock_balances;
begin
  if p_decision not in ('approved', 'rejected') or p_channel not in ('app', 'whatsapp', 'voice', 'api') then raise exception 'INVALID_INPUT'; end if;
  if p_channel <> 'app' and current_setting('erp.trusted_channel', true) is distinct from p_channel then
    raise exception 'INVALID_INPUT' using detail = 'only the messaging webhook can record another channel';
  end if;
  select * into a from public.inv_adjustments x where x.org_id = v_org and x.id = p_adjustment_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  v_self := a.requester_id = auth.uid();
  -- sql/065: one's own only when nobody else can decide; marked in the audit log.
  if v_self and not public.core__sole_approver(v_org) then raise exception 'SELF_APPROVAL'; end if;
  if v_self then
    insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, channel)
    values (v_org, auth.uid(), 'inventory.adjustment.self_decided', 'stock_adjustment', a.id::text, format('%s decided by the person who asked for it (self-approved: no second approver in the company)', a.number), p_channel);
  end if;
  if a.status <> 'submitted' then raise exception 'INVALID_STATE' using detail = public.inv__state_reason('adjustment', 'decide', a.status); end if;

  if p_decision = 'rejected' then
    update public.inv_adjustments x set status = 'rejected', decided_by = auth.uid(), self_decided = v_self, decided_at = now(), decision_comment = nullif(trim(p_comment), '') where x.id = a.id;
    insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, channel)
    values (v_org, auth.uid(), 'inventory.adjustment.rejected', 'stock_adjustment', a.id::text, format('%s rejected; stock unchanged', a.number), p_channel);
    return;
  end if;

  select * into b from public.inv_stock_balances s where s.org_id = v_org and s.item_id = a.item_id and s.warehouse_id = a.warehouse_id for update;
  if coalesce(b.on_hand, 0) <> a.expected_qty then
    raise exception 'INVALID_STATE' using detail = format('stock changed since the count (book is now %s, the count assumed %s); please count again', coalesce(b.on_hand, 0), a.expected_qty);
  end if;
  if a.counted_qty < coalesce(b.reserved, 0) then
    raise exception 'INVALID_STATE' using detail = format('%s is now reserved for open requests; the count cannot be lower', b.reserved);
  end if;

  update public.inv_adjustments x set status = 'approved', decided_by = auth.uid(), self_decided = v_self, decided_at = now(), decision_comment = nullif(trim(p_comment), '') where x.id = a.id;
  insert into public.inv_stock_moves (org_id, item_id, warehouse_id, qty, kind, adjustment_id, ref, posted_by)
  values (v_org, a.item_id, a.warehouse_id, a.delta, 'adjust', a.id, a.number, auth.uid());
  insert into public.inv_stock_balances (org_id, item_id, warehouse_id, on_hand, reserved) values (v_org, a.item_id, a.warehouse_id, a.counted_qty, 0)
  on conflict (org_id, item_id, warehouse_id) do update set on_hand = a.counted_qty;
  update public.inv_adjustments x set status = 'applied' where x.id = a.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, channel)
  values (v_org, auth.uid(), 'inventory.adjustment.applied', 'stock_adjustment', a.id::text, format('%s applied: stock %s to %s (difference %s)', a.number, a.expected_qty, a.counted_qty, a.delta), p_channel);
end $$;

-- inv_cancel_adjustment: copied from sql/012_stock_adjustments.sql; only its state refusals changed.
create or replace function public.inv_cancel_adjustment(p_adjustment_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_org  uuid := public.inv__guard(array['owner', 'admin', 'member']);
  a      public.inv_adjustments;
  v_role text;
begin
  select * into a from public.inv_adjustments x where x.org_id = v_org and x.id = p_adjustment_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  select m.role into v_role from public.memberships m where m.org_id = v_org and m.user_id = auth.uid() and m.disabled_at is null;
  if a.requester_id <> auth.uid() and v_role not in ('owner', 'admin') then raise exception 'FORBIDDEN'; end if;
  if a.status <> 'submitted' then raise exception 'INVALID_STATE' using detail = public.inv__state_reason('adjustment', 'cancel', a.status); end if;
  update public.inv_adjustments x set status = 'cancelled' where x.id = a.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
  values (v_org, auth.uid(), 'inventory.adjustment.cancelled', 'stock_adjustment', a.id::text, format('%s cancelled', a.number));
end $$;

commit;

-- Read-only checks: the helper answers, and every function now uses it.
select public.inv__state_reason('request', 'issue', 'submitted') as request_not_approved,
       public.inv__state_reason('transfer', 'receive', 'approved') as transfer_not_sent,
       public.inv__state_reason('count', 'decide', 'counting') as count_not_submitted;
select p.proname, position('inv__state_reason' in p.prosrc) > 0 as uses_sentences
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('inv_decide_request', 'inv_cancel_request', 'inv_post_issue', 'inv_set_request_reason', 'inv_decide_transfer', 'inv_dispatch_transfer', 'inv_receive_transfer', 'inv_cancel_transfer', 'inv_set_count_line', 'inv_submit_count', 'inv_decide_count', 'inv_cancel_count', 'inv_decide_adjustment', 'inv_cancel_adjustment')
order by 1;
