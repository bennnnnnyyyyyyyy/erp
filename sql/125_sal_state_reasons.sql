-- 125: errors that say which state is needed and who acts next (Ben, 25 Nov 2026, option a), batch 2: sales orders, sales invoices,
-- invoice drafts and credit/debit notes, and also purchase orders and supplier notes (the same short refusals). Batch 1 was the
-- stock flows (sql/120). Before: "That is not possible in the current state: note is approved". Now the database says, for
-- example, "This note is already approved, so it can no longer be cancelled."
--
-- * public.sal__state_reason(doc, action, status): one sentence for each document, action and state. Documents: order, invoice,
--   draft, note (credit or debit note), purchase_order, supplier_note. The same sentences are in packages/shared/src/stateReasons.ts
--   (a test checks both are the same). Arabic: apps/web/src/lib/i18nErrors.ts. A state with no sentence gives a short detail
--   ("the order is open"). No app role may call it; the functions below are security definer.
-- * Some states are worked out for the sentence only: an order whose stock request is issued is "delivered"; a purchase order that
--   is part received is "part_received"; a purchase order uses its approval ("pending", "rejected") while it is still open.
-- * The functions below are copied from their latest migrations (each body checked identical to live on 1 Dec 2026, md5 with line
--   endings removed) with only their refusal details changed; each change is marked "sql/125". One exception: sal_request_stock is
--   copied from live, because live has the sql/124 hold-area check (sql/124 is on another branch). So this file needs sql/124 first.
-- * The error codes stay the same (INVALID_STATE), so nothing that checks a code changes. The API shows a detail that is a whole
--   sentence as the whole message (apps/api/src/lib/rpc.ts, since sql/120).
-- Rerun-safe: create or replace only, same signatures (the grants stay). Nothing in any table changes.
-- Needs sql/001-124. Run the whole file, then sql/tests/122_sal_state_reasons.sql. Ends with read-only checks.

begin;

create or replace function public.sal__state_reason(p_doc text, p_action text, p_status text) returns text
language sql immutable set search_path = public as $$
  select coalesce(case p_doc || '/' || p_action || '/' || p_status
    when 'order/request/requested' then 'Stock was already requested for this order. The request is waiting for a manager to approve it.'
    when 'order/request/approved' then 'Stock was already requested and approved for this order. It now waits for the warehouse to issue the goods.'
    when 'order/request/delivered' then 'This order is already delivered. Nothing more can be requested.'
    when 'order/request/stock_requested' then 'Stock was already requested for this order.'
    when 'order/request/cancelled' then 'This order was cancelled, so no stock can be requested for it.'
    when 'order/cancel/delivered' then 'This order is already delivered, so it can no longer be cancelled.'
    when 'order/cancel/cancelled' then 'This order is already cancelled.'
    when 'order/units/stock_requested' then 'Stock was already requested for this order, so its units can no longer change.'
    when 'order/units/cancelled' then 'This order was cancelled, so its units can no longer change.'
    when 'order/ship/cancelled' then 'This order was cancelled, so it cannot be shipped.'
    when 'invoice/void/void' then 'This invoice is already void.'
    when 'invoice/note/void' then 'This invoice is void, so no credit or debit note can be made for it.'
    when 'draft/save/issued' then 'This draft is already issued as an invoice, so it can no longer change. To correct the invoice, make a credit or debit note.'
    when 'draft/save/discarded' then 'This draft was discarded, so it can no longer change. Make a new draft.'
    when 'draft/issue/issued' then 'This draft is already issued as an invoice.'
    when 'draft/issue/discarded' then 'This draft was discarded, so it cannot be issued. Make a new draft.'
    when 'draft/discard/issued' then 'This draft is already issued as an invoice, so it can no longer be discarded. To cancel the invoice, void it.'
    when 'draft/discard/discarded' then 'This draft is already discarded.'
    when 'note/decide/approved' then 'This note is already approved.'
    when 'note/decide/rejected' then 'This note was already rejected. If it is still needed, make a new note.'
    when 'note/decide/cancelled' then 'This note was cancelled. If it is still needed, make a new note.'
    when 'note/decide/invoice_void' then 'The invoice of this note is void, so the note cannot be approved. Reject it instead.'
    when 'note/cancel/approved' then 'This note is already approved, so it can no longer be cancelled.'
    when 'note/cancel/rejected' then 'This note was rejected, so there is nothing to cancel.'
    when 'note/cancel/cancelled' then 'This note is already cancelled.'
    when 'purchase_order/decide/approved' then 'This purchase order is already approved. It now waits for the goods to arrive.'
    when 'purchase_order/decide/not_needed' then 'This purchase order does not need approval. It now waits for the goods to arrive.'
    when 'purchase_order/decide/rejected' then 'This purchase order was already rejected.'
    when 'purchase_order/decide/received' then 'This purchase order is already received. Nothing is left to decide.'
    when 'purchase_order/decide/cancelled' then 'This purchase order was cancelled. Nothing is left to decide.'
    when 'purchase_order/confirm/pending' then 'This purchase order must be approved first. It is waiting for a manager to approve it.'
    when 'purchase_order/confirm/rejected' then 'This purchase order was rejected, so it cannot be confirmed.'
    when 'purchase_order/confirm/received' then 'This purchase order is already received, so it can no longer be confirmed.'
    when 'purchase_order/confirm/cancelled' then 'This purchase order was cancelled, so it cannot be confirmed.'
    when 'purchase_order/cancel/received' then 'This purchase order is already received, so it can no longer be cancelled.'
    when 'purchase_order/cancel/cancelled' then 'This purchase order is already cancelled.'
    when 'purchase_order/cancel/part_received' then 'Part of this purchase order was already received, so it can no longer be cancelled. Close it instead: receive it and say the rest will not come.'
    when 'purchase_order/receive/received' then 'This purchase order is already received and closed.'
    when 'purchase_order/receive/cancelled' then 'This purchase order was cancelled, so nothing can be received.'
    when 'purchase_order/units/received' then 'This purchase order is already received, so its units can no longer change.'
    when 'purchase_order/units/cancelled' then 'This purchase order was cancelled, so its units can no longer change.'
    when 'purchase_order/units/part_received' then 'Goods were already received on this purchase order, so its units can no longer change.'
    when 'supplier_note/decide/approved' then 'This supplier note is already approved.'
    when 'supplier_note/decide/rejected' then 'This supplier note was already rejected. If it is still needed, make a new note.'
    when 'supplier_note/decide/cancelled' then 'This supplier note was cancelled. If it is still needed, make a new note.'
    when 'supplier_note/cancel/approved' then 'This supplier note is already approved, so it can no longer be cancelled.'
    when 'supplier_note/cancel/rejected' then 'This supplier note was rejected, so there is nothing to cancel.'
    when 'supplier_note/cancel/cancelled' then 'This supplier note is already cancelled.'
  end, format('the %s is %s', replace(p_doc, '_', ' '), replace(p_status, '_', ' ')))
$$;
revoke all on function public.sal__state_reason(text, text, text) from public, anon, authenticated;

-- sal_request_stock: copied from live (1 Dec 2026; sql/020 plus the sql/124 hold-area check, which is not on this branch yet); only its state refusals changed.
create or replace function public.sal_request_stock(p_order_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_org uuid := public.sal__guard(array['owner', 'admin', 'member']);
  o     public.sal_orders%rowtype;
  v_old text;
  v_req jsonb;
begin
  select * into o from public.sal_orders where org_id = v_org and id = p_order_id and deleted_at is null for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  -- sql/125: the refusal is a sentence (sal__state_reason).
  if o.status = 'cancelled' then raise exception 'INVALID_STATE' using detail = public.sal__state_reason('order', 'request', 'cancelled'); end if;
  if o.request_id is null then
    -- sql/125: the refusal is a sentence (sal__state_reason).
    if o.status <> 'open' then raise exception 'INVALID_STATE' using detail = public.sal__state_reason('order', 'request', o.status); end if;
  else
    select r.status into v_old from public.inv_requests r where r.org_id = v_org and r.id = o.request_id;
    -- only a dead request (rejected or cancelled) may be replaced; a live or issued one blocks a second request
    -- sql/125: the refusal is a sentence (sal__state_reason).
    if v_old is null or v_old not in ('rejected', 'cancelled') then
      raise exception 'INVALID_STATE' using detail = public.sal__state_reason('order', 'request', case v_old when 'submitted' then 'requested' when 'approved' then 'approved' when 'issued' then 'delivered' else o.status end);
    end if;
  end if;

  -- sql/124: the order's warehouse may have become a hold area since the order was made
  if exists (select 1 from public.inv_warehouses where org_id = v_org and id = o.warehouse_id and hold_area) then
    raise exception 'INVALID_INPUT' using detail = 'this warehouse is a hold area (quarantine, returns, damaged): its stock can not be sold';
  end if;

  select public.inv_submit_request(o.warehouse_id, format('Sales order %s', o.number),
           coalesce(jsonb_agg(jsonb_build_object('itemId', item_id, 'qty', qty) order by item_id), '[]'::jsonb))
    into v_req from public.sal_order_lines where org_id = v_org and order_id = o.id;

  update public.sal_orders set status = 'stock_requested', request_id = (v_req ->> 'id')::uuid where id = o.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
  values (v_org, auth.uid(), 'sales.order.stock_requested', 'sales_order', o.id::text,
          format('%s linked to request %s%s', o.number, v_req ->> 'number', case when v_old is null then '' else format(' (retry after %s request)', v_old) end));
  return v_req;
end $$;

-- sal_cancel_order: copied from sql/020_sales_retry.sql; only its state refusals changed.
create or replace function public.sal_cancel_order(p_order_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_org uuid := public.sal__guard(array['owner', 'admin', 'member']);
  o     public.sal_orders%rowtype;
  v_rs  text;
begin
  select * into o from public.sal_orders where org_id = v_org and id = p_order_id and deleted_at is null for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  -- sql/125: the refusal is a sentence (sal__state_reason).
  if o.status = 'cancelled' then raise exception 'INVALID_STATE' using detail = public.sal__state_reason('order', 'cancel', 'cancelled'); end if;
  if o.request_id is not null then
    select r.status into v_rs from public.inv_requests r where r.org_id = v_org and r.id = o.request_id;
    -- sql/125: the refusal is a sentence (sal__state_reason).
    if v_rs = 'issued' then raise exception 'INVALID_STATE' using detail = public.sal__state_reason('order', 'cancel', 'delivered'); end if;  -- already delivered
    if v_rs in ('submitted', 'approved') then perform public.inv_cancel_request(o.request_id); end if;  -- rejected/cancelled: nothing to cancel
  end if;
  update public.sal_orders set status = 'cancelled' where id = o.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
  values (v_org, auth.uid(), 'sales.order.cancelled', 'sales_order', o.id::text, format('%s cancelled', o.number));
end $$;

-- sal_set_order_line_units: copied from sql/101_doc_line_units.sql; only its state refusals changed.
create or replace function public.sal_set_order_line_units(p_order_id uuid, p_lines jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_org uuid := public.sal__guard(array['owner', 'admin', 'member']); o public.sal_orders; e jsonb; l public.sal_order_lines; u jsonb;
  v_changed int := 0; v_item uuid;
begin
  select * into o from public.sal_orders x where x.org_id = v_org and x.id = p_order_id and x.deleted_at is null for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  -- sql/125: the refusal is a sentence (sal__state_reason).
  if o.status <> 'open' or o.request_id is not null then
    raise exception 'INVALID_STATE' using detail = public.sal__state_reason('order', 'units', case when o.status = 'open' then 'stock_requested' else o.status end);
  end if;
  if jsonb_typeof(p_lines) <> 'array' then raise exception 'INVALID_INPUT'; end if;
  for e in select value from jsonb_array_elements(p_lines) loop
    begin v_item := (e->>'itemId')::uuid; exception when others then raise exception 'INVALID_INPUT'; end;
    select * into l from public.sal_order_lines x where x.org_id = v_org and x.order_id = o.id and x.item_id = v_item for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    u := public.inv__line_unit(v_org, v_item, e->>'unit', l.qty, 'sale');
    if l.unit is not distinct from (u->>'unit') and l.unit_factor is not distinct from (u->>'factor')::numeric then continue; end if;
    update public.sal_order_lines x set unit = u->>'unit', unit_factor = (u->>'factor')::numeric where x.id = l.id;
    v_changed := v_changed + 1;
  end loop;
  if v_changed > 0 then
    insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, after)
    values (v_org, auth.uid(), 'sales.order.units_set', 'sales_order', o.id::text, format('%s: units on %s line(s)', o.number, v_changed), p_lines);
  end if;
end $$;

-- sal_create_shipment: copied from sql/058_bosta_shipments.sql; only its state refusals changed.
create or replace function public.sal_create_shipment(p_order_id uuid, p_recipient_name text, p_recipient_phone text, p_city text, p_address text,
  p_cod_minor bigint default 0) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_org uuid := public.sal__guard(array['owner', 'admin', 'member']); o public.sal_orders; v_int public.core_integrations; v_id uuid; v_ref text;
begin
  select * into o from public.sal_orders where org_id = v_org and id = p_order_id and deleted_at is null;
  if not found then raise exception 'NOT_FOUND'; end if;
  -- sql/125: the refusal is a sentence (sal__state_reason).
  if o.status = 'cancelled' then raise exception 'INVALID_STATE' using detail = public.sal__state_reason('order', 'ship', o.status); end if;
  select * into v_int from public.core_integrations where org_id = v_org and kind = 'bosta';
  if v_int.id is null or not v_int.enabled then raise exception 'INVALID_STATE' using detail = 'switch Bosta on in Settings > Integrations first'; end if;
  if coalesce(p_cod_minor, 0) < 0 then raise exception 'INVALID_INPUT'; end if;
  if exists (select 1 from public.sal_shipments where org_id = v_org and order_id = p_order_id and status in ('pending', 'created', 'picked_up', 'in_transit', 'delivered')) then
    raise exception 'INVALID_STATE' using detail = 'this order already has an open shipment; cancel it first';
  end if;
  v_ref := 'SH' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 20);
  insert into public.sal_shipments (org_id, order_id, reference, cod_minor, currency, recipient_name, recipient_phone, city, address, simulated, created_by, status)
  values (v_org, p_order_id, v_ref, coalesce(p_cod_minor, 0), o.currency, p_recipient_name, p_recipient_phone, p_city, p_address, v_int.mode = 'simulated', auth.uid(),
          case when v_int.mode = 'simulated' then 'created' else 'pending' end)
  returning id into v_id;
  if v_int.mode = 'simulated' then
    update public.sal_shipments set tracking = 'SIM-' || upper(substr(v_ref, 3, 8)) where id = v_id;
  end if;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
  values (v_org, auth.uid(), 'sales.shipment.created', 'sales_shipment', v_id::text,
          format('Bosta shipment for %s, cash on delivery %s minor units %s%s', o.number, coalesce(p_cod_minor, 0), o.currency, case when v_int.mode = 'simulated' then ' (simulated)' else '' end));
  return jsonb_build_object('id', v_id, 'reference', v_ref, 'simulated', v_int.mode = 'simulated', 'orderNumber', o.number, 'codMinor', coalesce(p_cod_minor, 0),
    'currency', o.currency, 'recipientName', p_recipient_name, 'recipientPhone', p_recipient_phone, 'city', p_city, 'address', p_address);
end $$;

-- sal_void_invoice: copied from sql/037_credit_debit_notes.sql; only its state refusals changed.
create or replace function public.sal_void_invoice(p_invoice_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_org uuid := public.sal__guard(array['owner', 'admin']);
  i     public.sal_invoices%rowtype;
begin
  select * into i from public.sal_invoices where org_id = v_org and id = p_invoice_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  -- sql/125: the refusal is a sentence (sal__state_reason).
  if i.status = 'void' then raise exception 'INVALID_STATE' using detail = public.sal__state_reason('invoice', 'void', i.status); end if;
  if exists (select 1 from public.sal_notes n where n.org_id = v_org and n.invoice_id = i.id and n.status in ('submitted', 'approved')) then
    raise exception 'ACTIVE_NOTES' using detail = 'credit or debit notes still refer to this invoice';
  end if;
  update public.sal_invoices set status = 'void', voided_at = now(), voided_by = auth.uid() where id = i.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
  values (v_org, auth.uid(), 'sales.invoice.voided', 'sales_invoice', i.id::text, format('%s voided', i.number));
end $$;

-- sal_submit_note: copied from sql/103_sales_invoice_printing.sql; only its state refusals changed.
create or replace function public.sal_submit_note(p_invoice_id uuid, p_kind text, p_reason text, p_lines jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_org     uuid := public.sal__guard(array['owner', 'admin', 'member']);
  inv       public.sal_invoices;
  il        public.sal_invoice_lines;
  v_id      uuid := gen_random_uuid();
  v_number  text;
  v_n       bigint;
  r         record;
  e         jsonb;
  v_price   bigint;
  v_taken   numeric;
  v_valid   jsonb := '[]'::jsonb;
  v_lnet    bigint;
  v_net     bigint := 0;
  v_tax     bigint := 0;
  v_chk_net bigint;
  v_chk_tax bigint;
begin
  if p_kind is null or p_kind not in ('credit', 'debit') then raise exception 'INVALID_INPUT' using detail = 'kind must be credit or debit'; end if;
  if length(trim(coalesce(p_reason, ''))) = 0 or length(p_reason) > 500 then raise exception 'INVALID_INPUT' using detail = 'a reason of up to 500 characters is required'; end if;
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then raise exception 'INVALID_INPUT' using detail = 'add at least one line'; end if;

  -- Lock the invoice so two notes against it are checked one after the other.
  select * into inv from public.sal_invoices i where i.org_id = v_org and i.id = p_invoice_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  -- sql/125: the refusal is a sentence (sal__state_reason).
  if inv.status <> 'issued' then raise exception 'INVALID_STATE' using detail = public.sal__state_reason('invoice', 'note', inv.status); end if;

  -- First pass: check every line against the invoice and add up the totals. The same invoice line twice is summed.
  for r in
    select (x ->> 'invoiceLineId')::uuid as line_id, sum((x ->> 'qty')::numeric) as qty, max((x ->> 'unitPriceMinor')::bigint) as price
    from jsonb_array_elements(p_lines) x group by 1 order by 1
  loop
    if r.line_id is null or r.qty is null or r.qty <= 0 or (r.price is not null and r.price < 0) then
      raise exception 'INVALID_INPUT' using detail = 'quantities must be above zero and prices not negative';
    end if;
    select * into il from public.sal_invoice_lines l where l.org_id = v_org and l.invoice_id = inv.id and l.id = r.line_id;
    if not found then raise exception 'INVALID_INPUT' using detail = 'that line is not on the invoice'; end if;
    v_price := coalesce(r.price, il.unit_price_minor);
    if p_kind = 'credit' then
      if v_price > il.unit_price_minor then raise exception 'NOTE_EXCEEDS_INVOICE' using detail = 'a credit note cannot credit more per unit than was invoiced'; end if;
      select coalesce(sum(nl.qty), 0) into v_taken
        from public.sal_note_lines nl join public.sal_notes n on n.org_id = nl.org_id and n.id = nl.note_id
       where nl.org_id = v_org and nl.invoice_line_id = il.id and n.kind = 'credit' and n.status in ('submitted', 'approved');
      if v_taken + r.qty > il.qty then
        raise exception 'NOTE_EXCEEDS_INVOICE' using detail = format('%s invoiced, %s already credited or waiting, %s requested', il.qty, v_taken, r.qty);
      end if;
    end if;
    v_valid := v_valid || jsonb_build_array(jsonb_build_object('line', il.id, 'qty', r.qty, 'price', v_price, 'rateId', il.tax_rate_id, 'rate', il.tax_rate, 'incl', il.price_includes_vat));
    -- same maths as sal__line_tax (the trigger writes the stored figures; the check below proves they agree)
    if il.price_includes_vat then   -- sql/093: the note line is typed as the invoice line was (price with VAT)
      v_lnet := round(round(r.qty * v_price) * 100 / (100 + il.tax_rate))::bigint;
      v_net := v_net + v_lnet;
      v_tax := v_tax + round(r.qty * v_price)::bigint - v_lnet;
    else
      v_lnet := round(r.qty * v_price)::bigint;
      v_net := v_net + v_lnet;
      v_tax := v_tax + round(v_lnet * il.tax_rate / 100)::bigint;
    end if;
  end loop;

  -- sql/103: one sequence per type and year (CN-2026-00001, DN-2026-00001); the year is the company's local date today
  v_number := public.sal__doc_number(v_org, p_kind, public.acc__local_date(v_org, now()));

  insert into public.sal_notes (id, org_id, number, kind, invoice_id, customer_id, currency, reason, total_minor, net_minor, tax_minor, gross_minor, requester_id)
  values (v_id, v_org, v_number, p_kind, inv.id, inv.customer_id, inv.currency, trim(p_reason), v_net + v_tax, v_net, v_tax, v_net + v_tax, auth.uid());
  for e in select x from jsonb_array_elements(v_valid) x loop
    insert into public.sal_note_lines (org_id, note_id, invoice_line_id, qty, unit_price_minor, tax_rate_id, tax_rate, price_includes_vat)
    values (v_org, v_id, (e ->> 'line')::uuid, (e ->> 'qty')::numeric, (e ->> 'price')::bigint, (e ->> 'rateId')::uuid, (e ->> 'rate')::numeric, (e ->> 'incl')::boolean);
  end loop;
  select coalesce(sum(nl.net_minor), 0)::bigint, coalesce(sum(nl.tax_minor), 0)::bigint into v_chk_net, v_chk_tax
    from public.sal_note_lines nl where nl.org_id = v_org and nl.note_id = v_id;
  if v_chk_net <> v_net or v_chk_tax <> v_tax then
    raise exception 'INVALID_STATE' using detail = 'note totals do not match its lines';
  end if;

  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, after)
  values (v_org, auth.uid(), 'sales.note.submitted', 'sales_note', v_id::text,
          format('%s %s note for invoice %s: %s minor units (%s before VAT, %s VAT) across %s line(s)', v_number, p_kind, inv.number, v_net + v_tax, v_net, v_tax, jsonb_array_length(v_valid)),
          jsonb_build_object('net_minor', v_net, 'tax_minor', v_tax, 'gross_minor', v_net + v_tax));
  return jsonb_build_object('id', v_id, 'number', v_number);
end $$;

-- sal_decide_note: copied from sql/065_sole_approver_more.sql; only its state refusals changed.
create or replace function public.sal_decide_note(p_note_id uuid, p_decision text, p_comment text default null, p_channel text default 'app') returns void
language plpgsql security definer set search_path = public as $$
declare
  v_org uuid := public.sal__guard(array['owner', 'admin']);
  n     public.sal_notes;
  v_inv text;
  v_self boolean;
begin
  if p_decision not in ('approved', 'rejected') or p_channel not in ('app', 'whatsapp', 'voice', 'api') then raise exception 'INVALID_INPUT'; end if;
  if p_channel <> 'app' and current_setting('erp.trusted_channel', true) is distinct from p_channel then
    raise exception 'INVALID_INPUT' using detail = 'only the messaging webhook can record another channel';
  end if;
  select * into n from public.sal_notes x where x.org_id = v_org and x.id = p_note_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  v_self := n.requester_id = auth.uid();
  -- sql/065: one's own only when nobody else can decide; marked in the audit log.
  if v_self and not public.core__sole_approver(v_org) then raise exception 'SELF_APPROVAL'; end if;
  if v_self then
    insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, channel)
    values (v_org, auth.uid(), 'sales.note.self_decided', 'sales_note', n.id::text, format('%s decided by the person who asked for it (self-approved: no second approver in the company)', n.number), p_channel);
  end if;
  -- sql/125: the refusal is a sentence (sal__state_reason).
  if n.status <> 'submitted' then raise exception 'INVALID_STATE' using detail = public.sal__state_reason('note', 'decide', n.status); end if;
  select i.number into v_inv from public.sal_invoices i where i.org_id = v_org and i.id = n.invoice_id and i.status = 'issued';
  -- sql/125: the refusal is a sentence (sal__state_reason).
  if p_decision = 'approved' and v_inv is null then raise exception 'INVALID_STATE' using detail = public.sal__state_reason('note', 'decide', 'invoice_void'); end if;

  insert into public.sal_note_approvals (org_id, note_id, decision, approver_id, comment, channel)
  values (v_org, n.id, p_decision, auth.uid(), nullif(trim(p_comment), ''), p_channel);
  update public.sal_notes x set status = p_decision, decided_by = auth.uid(), self_decided = v_self, decided_at = now(), decision_comment = nullif(trim(p_comment), '') where x.id = n.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, channel)
  values (v_org, auth.uid(), case p_decision when 'approved' then 'sales.note.approved' else 'sales.note.rejected' end, 'sales_note', n.id::text,
          format('%s %s', n.number, p_decision), p_channel);
end $$;

-- sal_cancel_note: copied from sql/037_credit_debit_notes.sql; only its state refusals changed.
create or replace function public.sal_cancel_note(p_note_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_org  uuid := public.sal__guard(array['owner', 'admin', 'member']);
  n      public.sal_notes;
  v_role text;
begin
  select * into n from public.sal_notes x where x.org_id = v_org and x.id = p_note_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  select m.role into v_role from public.memberships m where m.org_id = v_org and m.user_id = auth.uid() and m.disabled_at is null;
  if n.requester_id <> auth.uid() and v_role not in ('owner', 'admin') then raise exception 'FORBIDDEN'; end if;
  -- sql/125: the refusal is a sentence (sal__state_reason).
  if n.status <> 'submitted' then raise exception 'INVALID_STATE' using detail = public.sal__state_reason('note', 'cancel', n.status); end if;
  update public.sal_notes x set status = 'cancelled' where x.id = n.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
  values (v_org, auth.uid(), 'sales.note.cancelled', 'sales_note', n.id::text, format('%s cancelled', n.number));
end $$;

-- sal_save_invoice_draft: copied from sql/103_sales_invoice_printing.sql; only its state refusals changed.
create or replace function public.sal_save_invoice_draft(p_draft_id uuid, p_order_id uuid, p_invoice_date date, p_lines jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_org    uuid := public.sal__guard(array['owner', 'admin']);
  o        public.sal_orders%rowtype;
  d        public.sal_invoice_drafts%rowtype;
  v_rs     text;
  v_id     uuid;
  e        jsonb;
  v_line   uuid;
  v_qty    numeric;
  v_choice text;
  r        record;
  v_billed numeric;
  v_new    boolean := p_draft_id is null;
begin
  if p_order_id is null or p_invoice_date is null or p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then
    raise exception 'INVALID_INPUT';
  end if;
  select * into o from public.sal_orders where org_id = v_org and id = p_order_id and deleted_at is null;
  if not found then raise exception 'NOT_FOUND'; end if;
  if o.status = 'cancelled' or o.request_id is null then raise exception 'NOT_DELIVERED'; end if;
  select q.status into v_rs from public.inv_requests q where q.org_id = v_org and q.id = o.request_id;
  if v_rs is distinct from 'issued' then raise exception 'NOT_DELIVERED'; end if;

  if v_new then
    insert into public.sal_invoice_drafts (org_id, order_id, customer_id, invoice_date, currency, created_by)
    values (v_org, o.id, o.customer_id, p_invoice_date, o.currency, auth.uid()) returning id into v_id;
  else
    select * into d from public.sal_invoice_drafts where org_id = v_org and id = p_draft_id and deleted_at is null for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    -- sql/125: the refusal is a sentence (sal__state_reason).
    if d.status <> 'draft' then raise exception 'INVALID_STATE' using detail = public.sal__state_reason('draft', 'save', d.status); end if;
    if d.order_id <> o.id then raise exception 'INVALID_INPUT' using detail = 'a draft keeps its order'; end if;
    update public.sal_invoice_drafts set invoice_date = p_invoice_date where id = d.id;
    delete from public.sal_invoice_draft_lines where org_id = v_org and draft_id = d.id;
    v_id := d.id;
  end if;

  for e in select value from jsonb_array_elements(p_lines) loop
    begin
      v_line := (e ->> 'orderLineId')::uuid;
      v_qty := (e ->> 'qty')::numeric;
    exception when others then raise exception 'INVALID_INPUT'; end;
    v_choice := nullif(trim(coalesce(e ->> 'taxRateId', '')), '');
    if v_line is null or v_qty is null or v_qty <= 0 then raise exception 'INVALID_INPUT'; end if;
    if v_choice is not null and v_choice <> 'exempt' and v_choice !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'INVALID_INPUT' using detail = 'taxRateId must be a rate id or "exempt"';
    end if;
    if not exists (select 1 from public.sal_order_lines l where l.org_id = v_org and l.order_id = o.id and l.id = v_line) then
      raise exception 'INVALID_INPUT' using detail = 'that line is not on the order';
    end if;
    insert into public.sal_invoice_draft_lines (org_id, draft_id, order_line_id, qty, tax_choice)
    values (v_org, v_id, v_line, v_qty, v_choice)
    on conflict (draft_id, order_line_id) do update set qty = public.sal_invoice_draft_lines.qty + excluded.qty,
      tax_choice = coalesce(excluded.tax_choice, public.sal_invoice_draft_lines.tax_choice);
  end loop;

  -- Not more than is left to invoice (issued invoices only; other drafts do not reserve anything).
  for r in select dl.order_line_id, dl.qty, l.qty as ordered from public.sal_invoice_draft_lines dl
             join public.sal_order_lines l on l.org_id = dl.org_id and l.id = dl.order_line_id
            where dl.org_id = v_org and dl.draft_id = v_id loop
    select coalesce(sum(il.qty), 0) into v_billed
      from public.sal_invoice_lines il join public.sal_invoices i on i.org_id = il.org_id and i.id = il.invoice_id
     where il.org_id = v_org and il.order_line_id = r.order_line_id and i.status = 'issued';
    if v_billed + r.qty > r.ordered then raise exception 'INVOICE_QTY_EXCEEDS_DELIVERED'; end if;
  end loop;

  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
  values (v_org, auth.uid(), case when v_new then 'sales.invoice_draft.created' else 'sales.invoice_draft.saved' end, 'sales_invoice_draft', v_id::text,
          format('Draft invoice for %s, dated %s, %s line(s)', o.number, p_invoice_date,
                 (select count(*) from public.sal_invoice_draft_lines x where x.org_id = v_org and x.draft_id = v_id)));
  return jsonb_build_object('id', v_id, 'status', 'draft');
end $$;

-- sal_discard_invoice_draft: copied from sql/103_sales_invoice_printing.sql; only its state refusals changed.
create or replace function public.sal_discard_invoice_draft(p_draft_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_org uuid := public.sal__guard(array['owner', 'admin']);
  d     public.sal_invoice_drafts%rowtype;
  v_no  text;
begin
  select * into d from public.sal_invoice_drafts where org_id = v_org and id = p_draft_id and deleted_at is null for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  -- sql/125: the refusal is a sentence (sal__state_reason).
  if d.status <> 'draft' then raise exception 'INVALID_STATE' using detail = public.sal__state_reason('draft', 'discard', d.status); end if;
  update public.sal_invoice_drafts set status = 'discarded', deleted_at = now() where id = d.id;
  select o.number into v_no from public.sal_orders o where o.org_id = v_org and o.id = d.order_id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
  values (v_org, auth.uid(), 'sales.invoice_draft.discarded', 'sales_invoice_draft', d.id::text, format('Draft invoice for %s discarded', v_no));
end $$;

-- sal_issue_invoice_draft: copied from sql/103_sales_invoice_printing.sql; only its state refusals changed.
create or replace function public.sal_issue_invoice_draft(p_draft_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_org   uuid := public.sal__guard(array['owner', 'admin']);
  d       public.sal_invoice_drafts%rowtype;
  v_lines jsonb;
  v_made  jsonb;
begin
  select * into d from public.sal_invoice_drafts where org_id = v_org and id = p_draft_id and deleted_at is null for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  -- sql/125: the refusal is a sentence (sal__state_reason).
  if d.status <> 'draft' then raise exception 'INVALID_STATE' using detail = public.sal__state_reason('draft', 'issue', d.status); end if;
  select coalesce(jsonb_agg(jsonb_build_object('orderLineId', l.order_line_id, 'qty', l.qty)
                            || case when l.tax_choice is null then '{}'::jsonb else jsonb_build_object('taxRateId', l.tax_choice) end
                            order by l.created_at, l.id), '[]'::jsonb)
    into v_lines from public.sal_invoice_draft_lines l where l.org_id = v_org and l.draft_id = d.id;
  if jsonb_array_length(v_lines) = 0 then raise exception 'INVALID_INPUT' using detail = 'the draft has no lines'; end if;

  v_made := public.sal_create_invoice(d.order_id, d.invoice_date, v_lines);
  update public.sal_invoice_drafts set status = 'issued', invoice_id = (v_made ->> 'id')::uuid, issued_by = auth.uid(), issued_at = now() where id = d.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
  values (v_org, auth.uid(), 'sales.invoice_draft.issued', 'sales_invoice_draft', d.id::text, format('Draft issued as invoice %s', v_made ->> 'number'));
  return v_made || jsonb_build_object('draftId', d.id);
end $$;

-- pur_decide_order: copied from sql/069_pur_order_approval.sql; only its state refusals changed.
create or replace function public.pur_decide_order(p_order_id uuid, p_decision text, p_note text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_org uuid := public.pur__guard(array['owner', 'admin']); o public.pur_orders; v_self boolean; v_note text := nullif(trim(coalesce(p_note, '')), '');
  v_action text;
begin
  if p_decision not in ('approved', 'rejected') then raise exception 'INVALID_INPUT'; end if;
  if p_decision = 'rejected' and v_note is null then raise exception 'INVALID_INPUT' using detail = 'a reason is needed to reject'; end if;
  select * into o from public.pur_orders where org_id = v_org and id = p_order_id and deleted_at is null for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  -- sql/125: the refusal is a sentence (sal__state_reason).
  if o.approval <> 'pending' or o.status <> 'ordered' then
    raise exception 'INVALID_STATE' using detail = public.sal__state_reason('purchase_order', 'decide', case when o.approval = 'rejected' then 'rejected' when o.status <> 'ordered' then o.status else o.approval end);
  end if;
  v_self := o.created_by = auth.uid();
  if v_self and not public.core__sole_approver(v_org) then raise exception 'SELF_APPROVAL'; end if;
  if p_decision = 'approved' then
    update public.pur_orders set approval = 'approved', approval_decided_by = auth.uid(), approval_decided_at = now(), approval_note = v_note, approval_self = v_self
     where id = o.id;
    v_action := case when v_self then 'purchasing.order.self_approved' else 'purchasing.order.approved' end;
  else
    update public.pur_orders set approval = 'rejected', approval_decided_by = auth.uid(), approval_decided_at = now(), approval_note = v_note, approval_self = v_self,
           status = 'cancelled', cancelled_by = auth.uid(), cancelled_at = now()
     where id = o.id;
    v_action := 'purchasing.order.rejected';
  end if;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
  values (v_org, auth.uid(), v_action, 'purchase_order', o.id::text,
          format('%s %s%s%s', o.number, p_decision, case when v_self then ' (self-approved: no second approver in the company)' else '' end,
                 case when v_note is not null then ': ' || v_note else '' end));
  return jsonb_build_object('id', o.id, 'approval', p_decision);
end $$;

-- pur_cancel_order: copied from sql/064_partial_receipts.sql; only its state refusals changed.
create or replace function public.pur_cancel_order(p_order_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare v_org uuid := public.pur__guard(array['owner','admin']); v_order public.pur_orders%rowtype;
begin
  select * into v_order from public.pur_orders where org_id=v_org and id=p_order_id and deleted_at is null for update;
  -- sql/125: the refusal is a sentence (sal__state_reason).
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_order.status <> 'ordered' then raise exception 'INVALID_STATE' using detail = public.sal__state_reason('purchase_order', 'cancel', v_order.status); end if;
  if exists (select 1 from public.pur_order_lines where org_id=v_org and order_id=v_order.id and received_qty > 0) then
    -- sql/125: the refusal is a sentence (sal__state_reason).
    raise exception 'INVALID_STATE' using detail = public.sal__state_reason('purchase_order', 'cancel', 'part_received');
  end if;
  update public.pur_orders set status='cancelled',cancelled_by=auth.uid(),cancelled_at=now() where id=v_order.id;
  insert into public.audit_log(org_id,actor_user_id,action,entity_type,entity_id,summary) values(v_org,auth.uid(),'purchasing.order.cancelled','purchase_order',v_order.id::text,format('%s cancelled',v_order.number));
end $$;

-- pur_confirm_order: copied from sql/073_pur_order_confirmation.sql; only its state refusals changed.
create or replace function public.pur_confirm_order(p_order_id uuid, p_promised_date date, p_supplier_ref text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_org uuid := public.pur__guard(array['owner', 'admin', 'member']);
  o public.pur_orders;
  v_ref text := nullif(trim(coalesce(p_supplier_ref, '')), '');
begin
  if p_promised_date is null then raise exception 'INVALID_INPUT' using detail = 'the promised delivery date is needed'; end if;
  if v_ref is not null and length(v_ref) > 60 then raise exception 'INVALID_INPUT'; end if;
  select * into o from public.pur_orders where org_id = v_org and id = p_order_id and deleted_at is null for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if o.status <> 'ordered' or o.approval in ('pending', 'rejected') then
    -- sql/125: the refusal is a sentence (sal__state_reason).
    raise exception 'INVALID_STATE' using detail = public.sal__state_reason('purchase_order', 'confirm', case when o.approval = 'rejected' then 'rejected' when o.status <> 'ordered' then o.status else o.approval end);
  end if;
  if p_promised_date < (o.created_at at time zone 'UTC')::date then
    raise exception 'INVALID_INPUT' using detail = 'the promised date is before the order date';
  end if;
  update public.pur_orders
     set promised_date = p_promised_date, supplier_ref = v_ref, confirmed_by = auth.uid(), confirmed_at = now()
   where id = o.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, before, after)
  values (v_org, auth.uid(),
          case when o.promised_date is null then 'purchasing.order.confirmed' else 'purchasing.order.promised_date_changed' end,
          'purchase_order', o.id::text,
          format('%s confirmed by the supplier for %s%s', o.number, p_promised_date, case when v_ref is null then '' else ' (ref ' || v_ref || ')' end),
          jsonb_build_object('promisedDate', o.promised_date, 'supplierRef', o.supplier_ref),
          jsonb_build_object('promisedDate', p_promised_date, 'supplierRef', v_ref));
  return jsonb_build_object('id', o.id, 'promisedDate', p_promised_date, 'supplierRef', v_ref);
end $$;

-- pur_receive_lines: copied from sql/064_partial_receipts.sql; only its state refusals changed.
create or replace function public.pur_receive_lines(p_order_id uuid, p_lines jsonb, p_rest_coming boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_org     uuid := public.pur__guard(array['owner', 'admin', 'member']);
  v_order   public.pur_orders%rowtype;
  v_line    jsonb;
  v_line_id uuid;
  v_qty     numeric;
  l         public.pur_order_lines;
  v_got     numeric := 0;
  v_count   int := 0;
  v_left    numeric;
  v_closed  boolean;
begin
  if p_rest_coming is null or jsonb_typeof(p_lines) is distinct from 'array' then raise exception 'INVALID_INPUT'; end if;
  select * into v_order from public.pur_orders where org_id = v_org and id = p_order_id and deleted_at is null for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  -- sql/125: the refusal is a sentence (sal__state_reason).
  if v_order.status <> 'ordered' then raise exception 'INVALID_STATE' using detail = public.sal__state_reason('purchase_order', 'receive', v_order.status); end if;

  for v_line in select value from jsonb_array_elements(p_lines) loop
    begin
      v_line_id := (v_line ->> 'lineId')::uuid; v_qty := coalesce((v_line ->> 'qty')::numeric, 0);
    exception when others then raise exception 'INVALID_INPUT';
    end;
    if v_qty < 0 then raise exception 'INVALID_INPUT'; end if;
    continue when v_qty = 0;
    select * into l from public.pur_order_lines where org_id = v_org and order_id = v_order.id and id = v_line_id for update;
    if not found then raise exception 'INVALID_INPUT' using detail = 'that line is not on this order'; end if;
    if l.received_qty + v_qty > l.qty then raise exception 'INVALID_INPUT' using detail = 'more than is still to come on this order'; end if;
    perform public.inv__receipt(v_org, l.item_id, v_order.warehouse_id, v_qty, v_order.number, l.unit_cost_minor, v_order.id);
    perform public.inv__apply_cost(v_org, l.item_id, v_qty, l.unit_cost_minor, v_order.number);
    update public.pur_order_lines set received_qty = received_qty + v_qty where id = l.id;
    v_got := v_got + v_qty; v_count := v_count + 1;
  end loop;

  select coalesce(sum(qty - received_qty), 0) into v_left from public.pur_order_lines where org_id = v_org and order_id = v_order.id;
  if v_got = 0 and (p_rest_coming or v_left = (select sum(qty) from public.pur_order_lines where org_id = v_org and order_id = v_order.id)) then
    -- Nothing arrived: nothing to record. Closing an order where nothing ever arrived is a cancellation, not a receipt.
    raise exception 'INVALID_INPUT' using detail = 'enter what arrived, or cancel the order';
  end if;

  v_closed := v_left = 0 or not p_rest_coming;
  if v_closed then
    update public.pur_orders set status = 'received', received_by = auth.uid(), received_at = now() where id = v_order.id;
  end if;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
  values (v_org, auth.uid(), case when v_closed then 'purchasing.order.received' else 'purchasing.order.partly_received' end, 'purchase_order', v_order.id::text,
          format('%s: %s received on %s line(s)%s', v_order.number, v_got, v_count,
                 case when v_left = 0 then '; complete' when v_closed then format('; closed short, %s will not come', v_left) else format('; %s still to come', v_left) end));
  return jsonb_build_object('status', case when v_closed then 'received' else 'ordered' end, 'stillToCome', case when v_closed then 0 else v_left end);
end $$;

-- pur_receive_order: copied from sql/064_partial_receipts.sql; only its state refusals changed.
create or replace function public.pur_receive_order(p_order_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare v_org uuid := public.pur__guard(array['owner','admin','member']); v_order public.pur_orders%rowtype; l record;
begin
  select * into v_order from public.pur_orders where org_id=v_org and id=p_order_id and deleted_at is null for update;
  -- sql/125: the refusal is a sentence (sal__state_reason).
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_order.status <> 'ordered' then raise exception 'INVALID_STATE' using detail = public.sal__state_reason('purchase_order', 'receive', v_order.status); end if;
  for l in select id,item_id,qty-received_qty as qty,unit_cost_minor from public.pur_order_lines where org_id=v_org and order_id=v_order.id and received_qty < qty order by item_id for update loop
    perform public.inv__receipt(v_org,l.item_id,v_order.warehouse_id,l.qty,v_order.number,l.unit_cost_minor,v_order.id);
    perform public.inv__apply_cost(v_org,l.item_id,l.qty,l.unit_cost_minor,v_order.number);
    update public.pur_order_lines set received_qty = qty where id = l.id;
  end loop;
  update public.pur_orders set status='received',received_by=auth.uid(),received_at=now() where id=v_order.id;
  insert into public.audit_log(org_id,actor_user_id,action,entity_type,entity_id,summary) values(v_org,auth.uid(),'purchasing.order.received','purchase_order',v_order.id::text,format('%s received into stock',v_order.number));
end $$;

-- pur_set_order_line_units: copied from sql/101_doc_line_units.sql; only its state refusals changed.
create or replace function public.pur_set_order_line_units(p_order_id uuid, p_lines jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_org uuid := public.pur__guard(array['owner', 'admin']); o public.pur_orders; e jsonb; l public.pur_order_lines; u jsonb;
  v_changed int := 0; v_item uuid;
begin
  select * into o from public.pur_orders x where x.org_id = v_org and x.id = p_order_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if o.status <> 'ordered' or exists (select 1 from public.pur_order_lines x where x.order_id = o.id and x.received_qty > 0) then
    -- sql/125: the refusal is a sentence (sal__state_reason).
    raise exception 'INVALID_STATE' using detail = public.sal__state_reason('purchase_order', 'units', case when o.status <> 'ordered' then o.status else 'part_received' end);
  end if;
  if jsonb_typeof(p_lines) <> 'array' then raise exception 'INVALID_INPUT'; end if;
  for e in select value from jsonb_array_elements(p_lines) loop
    begin v_item := (e->>'itemId')::uuid; exception when others then raise exception 'INVALID_INPUT'; end;
    select * into l from public.pur_order_lines x where x.org_id = v_org and x.order_id = o.id and x.item_id = v_item and x.deleted_at is null for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    u := public.inv__line_unit(v_org, v_item, e->>'unit', l.qty, 'purchase');
    if l.unit is not distinct from (u->>'unit') and l.unit_factor is not distinct from (u->>'factor')::numeric then continue; end if;
    update public.pur_order_lines x set unit = u->>'unit', unit_factor = (u->>'factor')::numeric where x.id = l.id;
    v_changed := v_changed + 1;
  end loop;
  if v_changed > 0 then
    insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, after)
    values (v_org, auth.uid(), 'purchasing.order.units_set', 'purchase_order', o.id::text, format('%s: units on %s line(s)', o.number, v_changed), p_lines);
  end if;
end $$;

-- pur_decide_note: copied from sql/094_pur_supplier_notes.sql; only its state refusals changed.
create or replace function public.pur_decide_note(p_note_id uuid, p_decision text, p_comment text default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_org uuid := public.pur__guard(array['owner', 'admin']); n public.pur_notes; v_self boolean := false;
begin
  if p_decision is null or p_decision not in ('approved', 'rejected') then raise exception 'INVALID_INPUT'; end if;
  if p_comment is not null and length(p_comment) > 500 then raise exception 'INVALID_INPUT'; end if;
  select * into n from public.pur_notes where org_id = v_org and id = p_note_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  -- sql/125: the refusal is a sentence (sal__state_reason).
  if n.status <> 'submitted' then raise exception 'INVALID_STATE' using detail = public.sal__state_reason('supplier_note', 'decide', n.status); end if;
  if n.requester_id = auth.uid() then
    if not public.core__sole_approver(v_org) then raise exception 'SELF_APPROVAL'; end if;
    v_self := true;
  end if;
  update public.pur_notes set status = p_decision, decided_by = auth.uid(), decided_at = now(), decision_comment = nullif(trim(p_comment), ''), self_decided = v_self
   where id = n.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, metadata)
  values (v_org, auth.uid(), 'purchasing.note.' || p_decision, 'supplier_note', n.id::text,
          format('%s %s%s', n.number, p_decision, case when v_self then ' (self-approved)' else '' end),
          jsonb_build_object('self_decided', v_self));
end $$;

-- pur_cancel_note: copied from sql/094_pur_supplier_notes.sql; only its state refusals changed.
create or replace function public.pur_cancel_note(p_note_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_org uuid := public.pur__guard(array['owner', 'admin', 'member']); n public.pur_notes; v_role text;
begin
  select * into n from public.pur_notes where org_id = v_org and id = p_note_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  -- sql/125: the refusal is a sentence (sal__state_reason).
  if n.status <> 'submitted' then raise exception 'INVALID_STATE' using detail = public.sal__state_reason('supplier_note', 'cancel', n.status); end if;
  select m.role into v_role from public.memberships m where m.org_id = v_org and m.user_id = auth.uid() and m.disabled_at is null;
  if n.requester_id <> auth.uid() and v_role not in ('owner', 'admin') then raise exception 'FORBIDDEN'; end if;
  update public.pur_notes set status = 'cancelled' where id = n.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
  values (v_org, auth.uid(), 'purchasing.note.cancelled', 'supplier_note', n.id::text, n.number || ' cancelled');
end $$;

commit;

-- Read-only checks: the helper answers, and every function now uses it.
select public.sal__state_reason('order', 'cancel', 'delivered') as order_delivered,
       public.sal__state_reason('draft', 'save', 'issued') as draft_issued,
       public.sal__state_reason('purchase_order', 'confirm', 'pending') as po_not_approved;
select p.proname, position('sal__state_reason' in p.prosrc) > 0 as uses_sentences
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('sal_request_stock', 'sal_cancel_order', 'sal_set_order_line_units', 'sal_create_shipment', 'sal_void_invoice', 'sal_submit_note', 'sal_decide_note', 'sal_cancel_note', 'sal_save_invoice_draft', 'sal_discard_invoice_draft', 'sal_issue_invoice_draft', 'pur_decide_order', 'pur_cancel_order', 'pur_confirm_order', 'pur_receive_lines', 'pur_receive_order', 'pur_set_order_line_units', 'pur_decide_note', 'pur_cancel_note')
order by 1;
