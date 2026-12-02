-- sql/130_pur_price_differences.sql
-- Price differences between what was received and what the supplier bills (accounting plan job 4; Ben, 2 Dec 2026: Q7 one in-stock /
-- sold rule everywhere).
--  1. inv__price_difference: one rule for every cost change after receipt. The share for the goods still in stock (the item's
--     quantity on hand now, at most the quantity the change is for) goes into the average cost (inv_cost_log); the rest is for goods
--     already sold. A credit never takes the average below 0; what is left over is for goods sold. The average cost is company-wide
--     with no layers, so "on hand now" stands for "this receipt still in stock": the normal estimate for average cost.
--  2. pur_record_supplier_invoice (from sql/088): each line may carry its own price (unitCostMinor, before VAT; default the order
--     price). The difference is split by the rule and kept on the line. Non-deductible VAT uses the same rule (it was all-or-nothing).
--  3. acc__post_pur_invoice (from sql/088): the in-stock share to Inventory (per item), the sold share to Cost of goods sold; 334
--     Purchase price differences keeps only the rounding. Bills recorded before keep their entries.
--  4. Supplier credit and debit notes: on approval the cost change (net, plus the VAT when it is not deductible) is split by the same
--     rule and kept on the note (pur_notes.cost_split); acc__post_pur_note (from sql/094) posts it. Notes approved before stay as they were.
--  5. inv_cost_log gets the source 'price_difference' and 'supplier_note'.
-- Depends on sql/001-129. Rerun-safe. Then run sql/tests/127_pur_price_differences.sql.

begin;

-- ---------------------------------------------------------------- columns

alter table public.pur_supplier_invoice_lines add column if not exists price_diff_minor bigint not null default 0;
alter table public.pur_supplier_invoice_lines add column if not exists price_diff_stock_minor bigint not null default 0;
-- null on lines recorded before sql/130 (their VAT went all to cost_vat_to)
alter table public.pur_supplier_invoice_lines add column if not exists cost_vat_stock_minor bigint;
alter table public.pur_notes add column if not exists cost_split jsonb;
alter table public.inv_cost_log drop constraint if exists inv_cost_log_source_check;
alter table public.inv_cost_log add constraint inv_cost_log_source_check
  check (source in ('purchase_receipt', 'manual', 'customer_return', 'manual_receipt', 'revaluation', 'purchase_vat', 'price_difference', 'supplier_note'));
-- column grants (the column-grant rule): these tables are granted whole (sql/018, sql/094), so nothing to add; checked below.

-- ---------------------------------------------------------------- 1. the rule

-- Returns the share put into stock (signed, minor units); the caller sends p_diff minus that to cost of goods sold.
create or replace function public.inv__price_difference(p_org uuid, p_item uuid, p_qty numeric, p_diff bigint, p_source text, p_ref text) returns bigint
language plpgsql security definer set search_path = public as $$
declare v_avg bigint; v_onhand numeric; v_share bigint; v_new bigint;
begin
  if p_diff is null or p_diff = 0 or p_qty is null or p_qty <= 0 or p_item is null then return 0; end if;
  select coalesce(i.avg_cost_minor, 0) into v_avg from public.inv_items i where i.org_id = p_org and i.id = p_item for update;
  if not found then return 0; end if;
  select coalesce(sum(b.on_hand), 0) into v_onhand from public.inv_stock_balances b where b.org_id = p_org and b.item_id = p_item;
  if v_onhand <= 0 then return 0; end if;
  v_share := round(p_diff::numeric * least(v_onhand, p_qty) / p_qty)::bigint;
  v_share := greatest(v_share, -floor(v_onhand * v_avg)::bigint);   -- never below an average of 0
  if v_share = 0 then return 0; end if;
  v_new := greatest(round((v_onhand * v_avg + v_share) / v_onhand)::bigint, 0);
  update public.inv_items set avg_cost_minor = v_new where org_id = p_org and id = p_item;
  insert into public.inv_cost_log (org_id, item_id, source, ref, qty, unit_cost_minor, avg_before_minor, avg_after_minor, created_by, value_minor)
  values (p_org, p_item, p_source, p_ref, v_onhand, v_new, v_avg, v_new, auth.uid(), v_share);
  return v_share;
end $$;
revoke all on function public.inv__price_difference(uuid, uuid, numeric, bigint, text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------- 2. the bill (sql/088's function; lines marked sql/130 changed)

create or replace function public.pur_record_supplier_invoice(p_supplier_id uuid, p_order_id uuid, p_number text, p_invoice_date date, p_lines jsonb,
  p_vat jsonb default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_org uuid := public.pur__guard(array['owner', 'admin']); v_order public.pur_orders%rowtype; v_invoice uuid; v_line jsonb; v_order_line uuid;
  v_qty numeric; v_cost bigint; v_item uuid; v_received numeric; v_billed numeric; v_count int := 0;
  v_default uuid; v_given text; v_rate_id uuid; v_rate numeric; v_tax bigint; v_vat jsonb; si public.pur_supplier_invoices;
  v_class text; v_classes text[] := '{}'; l record; v_left bigint; v_share bigint; v_n int;
  v_price bigint; v_diff bigint; v_stock bigint; v_line_id uuid;   -- sql/130
begin
  if length(trim(coalesce(p_number, ''))) = 0 or p_invoice_date is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then raise exception 'INVALID_INPUT'; end if;
  select * into v_order from public.pur_orders po where po.org_id = v_org and po.id = p_order_id and po.supplier_id = p_supplier_id
     and (po.status = 'received' or (po.status = 'ordered' and exists (select 1 from public.pur_order_lines x where x.org_id = v_org and x.order_id = po.id and x.received_qty > 0))) for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if exists (select 1 from public.pur_supplier_invoices where org_id = v_org and supplier_id = p_supplier_id and lower(number) = lower(trim(p_number))) then raise exception 'DUPLICATE_INVOICE'; end if;
  select nullif(s.settings ->> 'default_vat_rate_id', '')::uuid into v_default from public.organizations s where s.id = v_org;
  insert into public.pur_supplier_invoices (org_id, number, supplier_id, order_id, invoice_date, currency, created_by)
  values (v_org, trim(p_number), p_supplier_id, p_order_id, p_invoice_date, v_order.currency, auth.uid()) returning id into v_invoice;
  for v_line in select value from jsonb_array_elements(p_lines) loop
    begin v_order_line := (v_line ->> 'orderLineId')::uuid; v_qty := (v_line ->> 'qty')::numeric; exception when others then raise exception 'INVALID_INPUT'; end;
    if v_qty <= 0 then raise exception 'INVALID_INPUT'; end if;
    v_class := coalesce(nullif(trim(coalesce(v_line ->> 'vatClass', '')), ''), nullif(trim(coalesce(p_vat ->> 'vatClass', '')), ''), 'local');
    if v_class not in ('local', 'capital', 'import') then raise exception 'INVALID_INPUT' using detail = 'vatClass must be local, capital or import'; end if;
    select item_id, unit_cost_minor, received_qty into v_item, v_cost, v_received from public.pur_order_lines where org_id = v_org and order_id = p_order_id and id = v_order_line;
    if not found then raise exception 'INVALID_INPUT'; end if;
    select coalesce(sum(il.qty), 0) into v_billed from public.pur_supplier_invoice_lines il join public.pur_supplier_invoices inv on inv.org_id = il.org_id and inv.id = il.invoice_id where il.org_id = v_org and il.order_line_id = v_order_line;
    if v_billed + v_qty > v_received then raise exception 'BILL_QTY_EXCEEDS_RECEIVED'; end if;
    -- sql/130: the bill carries its own price per line (before VAT); default the order price
    v_price := v_cost;
    if nullif(v_line ->> 'unitCostMinor', '') is not null then
      begin v_price := (v_line ->> 'unitCostMinor')::bigint; exception when others then raise exception 'INVALID_INPUT' using detail = 'unitCostMinor must be a whole number'; end;
      if v_price < 0 then raise exception 'INVALID_INPUT' using detail = 'a price cannot be negative'; end if;
    end if;

    v_given := nullif(trim(coalesce(v_line ->> 'taxRateId', '')), '');
    v_rate_id := null; v_rate := 0;
    if v_given is distinct from 'exempt' then
      if v_given is not null then
        begin v_rate_id := v_given::uuid; exception when others then raise exception 'INVALID_INPUT' using detail = 'taxRateId must be a rate id or "exempt"'; end;
      else
        select t.id into v_rate_id from public.inv_items it join public.tax_rates t on t.org_id = it.org_id and t.id = it.default_tax_rate_id
         where it.org_id = v_org and it.id = v_item and t.tax_type = 'T1' and t.deleted_at is null;
        v_rate_id := coalesce(v_rate_id, v_default);
      end if;
      if v_rate_id is not null then
        select t.rate into v_rate from public.tax_rates t where t.org_id = v_org and t.id = v_rate_id and t.tax_type = 'T1' and t.deleted_at is null;
        if not found then
          if v_given is not null then raise exception 'INVALID_INPUT' using detail = 'that VAT rate does not exist'; end if;
          v_rate_id := null; v_rate := 0;
        end if;
      end if;
    end if;
    insert into public.pur_supplier_invoice_lines (org_id, invoice_id, order_line_id, qty, unit_cost_minor, tax_rate_id, tax_rate, vat_class)
    values (v_org, v_invoice, v_order_line, v_qty, v_price, v_rate_id, v_rate, v_class) returning id into v_line_id;
    -- sql/130: a price different from the received cost: the share still in stock goes into the average cost, the rest is for
    -- goods already sold (cost of goods sold); both are kept on the line for the posting
    v_diff := round(v_qty * v_price)::bigint - round(v_qty * v_cost)::bigint;
    if v_diff <> 0 then
      v_stock := public.inv__price_difference(v_org, v_item, v_qty, v_diff, 'price_difference', trim(p_number));
      update public.pur_supplier_invoice_lines set price_diff_minor = v_diff, price_diff_stock_minor = v_stock where id = v_line_id;
    end if;
    if not v_class = any (v_classes) then v_classes := v_classes || v_class; end if;
    v_count := v_count + 1;
  end loop;

  select * into si from public.pur_supplier_invoices where org_id = v_org and id = v_invoice;
  -- the VAT as printed: within the larger of 1 minor unit per line and 5 minor units per bill of the computed VAT
  begin v_tax := coalesce((p_vat ->> 'taxMinor')::bigint, si.line_tax_minor); exception when others then raise exception 'INVALID_INPUT' using detail = 'taxMinor must be a whole number'; end;
  if v_tax < 0 then raise exception 'INVALID_INPUT' using detail = 'VAT cannot be negative'; end if;
  if abs(v_tax - si.line_tax_minor) > greatest(5, v_count) then
    raise exception 'VAT_MISMATCH' using detail = format('the VAT entered (%s) is too far from the VAT worked out from the lines (%s): check the rates on the lines', v_tax, si.line_tax_minor);
  end if;
  v_vat := public.fin__purchase_vat(v_org, (coalesce(p_vat, '{}'::jsonb) - 'vatClass'), v_tax, p_supplier_id);
  perform set_config('erp.doc_totals', 'on', true);
  update public.pur_supplier_invoices
     set tax_minor = v_tax, gross_minor = net_minor + v_tax, vat_deductible = (v_vat ->> 'deductible')::boolean,
         vat_class = case when cardinality(v_classes) = 1 then v_classes[1] else 'mixed' end,
         vat_document_ref = v_vat ->> 'documentRef', supplier_tax_number = v_vat ->> 'supplierTaxNumber'
   where org_id = v_org and id = v_invoice
  returning * into si;
  perform set_config('erp.doc_totals', '', true);

  -- Non-deductible VAT is part of the cost of the goods: shared over the lines by their computed VAT (the rounding difference to the
  -- line with the most VAT, or the first line when none was computed); each item's average cost rises over what is on hand.
  if not si.vat_deductible and si.tax_minor > 0 then
    v_left := si.tax_minor; v_n := 0;
    for l in select il.id, il.qty, il.tax_minor, ol.item_id from public.pur_supplier_invoice_lines il join public.pur_order_lines ol on ol.org_id = il.org_id and ol.id = il.order_line_id
              where il.org_id = v_org and il.invoice_id = v_invoice order by il.tax_minor desc, il.id loop
      v_n := v_n + 1;
      v_share := case when v_n = v_count then v_left
                      when si.line_tax_minor = 0 then 0
                      else least(v_left, round(si.tax_minor::numeric * l.tax_minor / si.line_tax_minor)::bigint) end;
      if v_n = 1 and si.line_tax_minor = 0 then v_share := v_left; end if;
      v_left := v_left - v_share;
      continue when v_share = 0;
      -- sql/130 (Q7): the same in-stock / sold split as a price difference
      v_stock := public.inv__price_difference(v_org, l.item_id, l.qty, v_share, 'purchase_vat', trim(p_number));
      update public.pur_supplier_invoice_lines
         set cost_vat_minor = v_share, cost_vat_stock_minor = v_stock, cost_vat_to = case when v_stock > 0 then 'inventory' else 'cogs' end
       where id = l.id;
    end loop;
  end if;

  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, after)
  values (v_org, auth.uid(), 'purchasing.supplier_invoice.recorded', 'supplier_invoice', v_invoice::text,
          format('Invoice %s recorded for %s minor units (%s before VAT, %s VAT%s) across %s line(s)%s', trim(p_number), si.gross_minor, si.net_minor, si.tax_minor,
                 case when si.tax_minor = 0 then '' when si.vat_deductible then ', deductible' else ', not deductible: added to the cost of the goods' end, v_count,
                 (select case when sum(x.price_diff_minor) <> 0 then format('; price difference %s (%s into stock cost)', sum(x.price_diff_minor), sum(x.price_diff_stock_minor)) else '' end
                    from public.pur_supplier_invoice_lines x where x.org_id = v_org and x.invoice_id = v_invoice)),
          jsonb_build_object('net_minor', si.net_minor, 'tax_minor', si.tax_minor, 'computed_tax_minor', si.line_tax_minor, 'gross_minor', si.gross_minor,
                             'vat_deductible', si.vat_deductible, 'vat_class', si.vat_class, 'vat_document_ref', si.vat_document_ref));
  return v_invoice;
end $$;

-- ---------------------------------------------------------------- 3. bill posting (sql/088's function)

create or replace function public.acc__post_pur_invoice(p_org uuid, p_id uuid, p_backfill boolean default false) returns uuid
language plpgsql security definer set search_path = public as $$
declare si public.pur_supplier_invoices; v_received bigint; v_input bigint; v_diff bigint; v_cost_vat bigint; v_lines jsonb; v_price_diff bigint;
begin
  select * into si from public.pur_supplier_invoices where org_id = p_org and id = p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  select coalesce(sum(round(l.qty * ol.unit_cost_minor)), 0)::bigint, coalesce(sum(l.cost_vat_minor), 0)::bigint, coalesce(sum(l.price_diff_minor), 0)::bigint
    into v_received, v_cost_vat, v_price_diff
    from public.pur_supplier_invoice_lines l join public.pur_order_lines ol on ol.org_id = l.org_id and ol.id = l.order_line_id
   where l.org_id = p_org and l.invoice_id = si.id;
  if si.gross_minor = 0 and v_received = 0 then return null; end if;
  v_input := case when si.vat_deductible then si.tax_minor else 0 end;
  -- VAT neither deducted nor shared over the lines (bills written directly) stays with the price differences, as before
  -- sql/130: price differences split per line (stock / sold) are posted below; 334 keeps only what is left (rounding)
  v_diff := si.net_minor + (si.tax_minor - v_input - v_cost_vat) - v_received - v_price_diff;
  v_lines := jsonb_build_array(
    jsonb_build_object('role', 'grni', 'debit', v_received, 'partyType', 'supplier', 'partyId', si.supplier_id),
    jsonb_build_object('role', 'price_variance', 'debit', greatest(v_diff, 0), 'credit', 0),
    jsonb_build_object('role', 'price_variance', 'credit', greatest(-v_diff, 0), 'debit', 0),
    jsonb_build_object('role', 'input_vat', 'debit', v_input));
  -- sql/130: non-deductible VAT and price differences, each split into the part still in stock (inventory, per item) and the
  -- part already sold (cost of goods sold). Bills from before sql/130 have no split column: all of their VAT went where cost_vat_to says.
  select v_lines || coalesce(jsonb_agg(x.j order by x.ord), '[]'::jsonb)
    into v_lines
    from (
      select l.id::text || '1' as ord, jsonb_build_object('role', 'inventory', 'debit', coalesce(l.cost_vat_stock_minor, case when l.cost_vat_to = 'inventory' then l.cost_vat_minor else 0 end),
               'itemId', ol.item_id, 'memo', 'VAT not deductible, part of the cost') as j
        from public.pur_supplier_invoice_lines l join public.pur_order_lines ol on ol.org_id = l.org_id and ol.id = l.order_line_id
       where l.org_id = p_org and l.invoice_id = si.id and l.cost_vat_minor > 0
      union all
      select l.id::text || '2', jsonb_build_object('role', 'cogs', 'debit', l.cost_vat_minor - coalesce(l.cost_vat_stock_minor, case when l.cost_vat_to = 'inventory' then l.cost_vat_minor else 0 end),
               'itemId', ol.item_id, 'memo', 'VAT not deductible, goods already sold')
        from public.pur_supplier_invoice_lines l join public.pur_order_lines ol on ol.org_id = l.org_id and ol.id = l.order_line_id
       where l.org_id = p_org and l.invoice_id = si.id and l.cost_vat_minor > 0
      union all
      select l.id::text || '3', jsonb_build_object('role', 'inventory', 'debit', greatest(l.price_diff_stock_minor, 0), 'credit', greatest(-l.price_diff_stock_minor, 0),
               'itemId', ol.item_id, 'memo', 'Price difference, goods in stock')
        from public.pur_supplier_invoice_lines l join public.pur_order_lines ol on ol.org_id = l.org_id and ol.id = l.order_line_id
       where l.org_id = p_org and l.invoice_id = si.id and l.price_diff_minor <> 0
      union all
      select l.id::text || '4', jsonb_build_object('role', 'cogs', 'debit', greatest(l.price_diff_minor - l.price_diff_stock_minor, 0),
               'credit', greatest(l.price_diff_stock_minor - l.price_diff_minor, 0), 'itemId', ol.item_id, 'memo', 'Price difference, goods already sold')
        from public.pur_supplier_invoice_lines l join public.pur_order_lines ol on ol.org_id = l.org_id and ol.id = l.order_line_id
       where l.org_id = p_org and l.invoice_id = si.id and l.price_diff_minor <> 0
    ) x;
  v_lines := v_lines || jsonb_build_array(jsonb_build_object('role', 'payables', 'credit', si.gross_minor, 'partyType', 'supplier', 'partyId', si.supplier_id));
  return public.acc__post(p_org, si.invoice_date, si.currency, 'supplier_invoice', si.id::text, 'billed', 'Supplier invoice ' || si.number, v_lines, p_backfill);
end $$;
revoke all on function public.acc__post_pur_invoice(uuid, uuid, boolean) from public, anon, authenticated;

-- ---------------------------------------------------------------- 4. supplier notes

-- On approval, before the posting trigger: each note line's cost change (net, plus its VAT when the note is not deductible) split by
-- the rule; [{lineId, itemId, diffMinor (size, positive), stockMinor (size put into or taken from stock)}].
create or replace function public.pur__note_cost_split() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record; v_sign int; v_size bigint; v_stock bigint; v_split jsonb := '[]'::jsonb;
begin
  if not (new.status = 'approved' and old.status = 'submitted') then return new; end if;
  v_sign := case when new.kind = 'credit' then -1 else 1 end;
  for r in
    select nl.id, nl.qty, nl.net_minor, nl.tax_minor, ol.item_id
      from public.pur_note_lines nl
      join public.pur_supplier_invoice_lines bl on bl.org_id = nl.org_id and bl.id = nl.bill_line_id
      join public.pur_order_lines ol on ol.org_id = bl.org_id and ol.id = bl.order_line_id
     where nl.org_id = new.org_id and nl.note_id = new.id order by nl.id
  loop
    v_size := coalesce(r.net_minor, 0) + case when new.vat_deductible then 0 else r.tax_minor end;
    continue when v_size = 0;
    v_stock := public.inv__price_difference(new.org_id, r.item_id, r.qty, v_sign * v_size, 'supplier_note', new.number);
    v_split := v_split || jsonb_build_array(jsonb_build_object('lineId', r.id, 'itemId', r.item_id, 'diffMinor', v_size, 'stockMinor', v_sign * v_stock));
  end loop;
  new.cost_split := v_split;
  return new;
end $$;
revoke all on function public.pur__note_cost_split() from public, anon, authenticated;
drop trigger if exists pur_notes_cost_split on public.pur_notes;
create trigger pur_notes_cost_split before update of status on public.pur_notes for each row execute function public.pur__note_cost_split();

-- The split is set once, by the trigger above.
create or replace function public.pur__notes_split_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if old.cost_split is not null and new.cost_split is distinct from old.cost_split then
    raise exception 'INVALID_STATE' using detail = 'a supplier note cannot be edited';
  end if;
  return new;
end $$;
revoke all on function public.pur__notes_split_guard() from public, anon, authenticated;
drop trigger if exists pur_notes_split_guard on public.pur_notes;
create trigger pur_notes_split_guard before update on public.pur_notes for each row execute function public.pur__notes_split_guard();

create or replace function public.acc__post_pur_note(p_org uuid, p_id uuid, p_backfill boolean default false) returns uuid
language plpgsql security definer set search_path = public as $$
declare n public.pur_notes; v_input bigint; v_cost bigint; v_party jsonb; v_lines jsonb; v_split bigint; v_sign int; v_items jsonb;
begin
  select * into n from public.pur_notes where org_id = p_org and id = p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  if n.status <> 'approved' or n.gross_minor = 0 then return null; end if;
  v_input := case when n.vat_deductible then n.tax_minor else 0 end;
  v_cost := n.net_minor + n.tax_minor - v_input;     -- the change in what the goods cost (non-deductible VAT included)
  v_party := jsonb_build_object('role', 'payables', 'partyType', 'supplier', 'partyId', n.supplier_id);
  -- sql/130 (Q7): the cost change split on approval (pur__note_cost_split): in stock -> inventory per item, sold -> cost of goods
  -- sold; price differences (334) keep only what is left. Notes approved before sql/130 have no split: all to 334 as before.
  v_sign := case when n.kind = 'credit' then -1 else 1 end;
  select coalesce(sum((e ->> 'diffMinor')::bigint), 0)::bigint into v_split from jsonb_array_elements(coalesce(n.cost_split, '[]'::jsonb)) e;
  select coalesce(jsonb_agg(x.j), '[]'::jsonb)
    into v_items
    from jsonb_array_elements(coalesce(n.cost_split, '[]'::jsonb)) e
    cross join lateral (values
      (jsonb_build_object('role', 'inventory', 'debit', greatest(v_sign * (e ->> 'stockMinor')::bigint, 0), 'credit', greatest(-v_sign * (e ->> 'stockMinor')::bigint, 0),
                          'itemId', e ->> 'itemId', 'memo', 'Supplier note, goods in stock')),
      (jsonb_build_object('role', 'cogs', 'debit', greatest(v_sign * ((e ->> 'diffMinor')::bigint - (e ->> 'stockMinor')::bigint), 0),
                          'credit', greatest(-v_sign * ((e ->> 'diffMinor')::bigint - (e ->> 'stockMinor')::bigint), 0),
                          'itemId', e ->> 'itemId', 'memo', 'Supplier note, goods already sold'))) x(j);
  -- cost_split holds amounts as a size (always positive for a credit or a debit); the sign is the note's kind
  v_cost := v_cost - v_split;
  if n.kind = 'credit' then
    v_lines := jsonb_build_array(v_party || jsonb_build_object('debit', n.gross_minor),
      jsonb_build_object('role', 'price_variance', 'credit', greatest(v_cost, 0), 'debit', greatest(-v_cost, 0)),
      jsonb_build_object('role', 'input_vat', 'credit', v_input)) || v_items;
  else
    v_lines := jsonb_build_array(jsonb_build_object('role', 'price_variance', 'debit', greatest(v_cost, 0), 'credit', greatest(-v_cost, 0)),
      jsonb_build_object('role', 'input_vat', 'debit', v_input),
      v_party || jsonb_build_object('credit', n.gross_minor)) || v_items;
  end if;
  return public.acc__post(p_org, public.acc__local_date(p_org, coalesce(n.decided_at, now())), n.currency, 'supplier_note', n.id::text,
    case when n.kind = 'credit' then 'credited' else 'debited' end, 'Supplier ' || n.kind || ' note ' || n.number, v_lines, p_backfill);
end $$;
revoke all on function public.acc__post_pur_note(uuid, uuid, boolean) from public, anon, authenticated;

commit;

-- ---------------------------------------------------------------- read-only checks
select
  (select count(*) from information_schema.columns where table_name = 'pur_supplier_invoice_lines'
     and column_name in ('price_diff_minor', 'price_diff_stock_minor', 'cost_vat_stock_minor')) = 3 as bill_columns,
  exists (select 1 from information_schema.columns where table_name = 'pur_notes' and column_name = 'cost_split') as note_column,
  exists (select 1 from pg_trigger where tgname = 'pur_notes_cost_split') as split_trigger,
  not has_function_privilege('authenticated', 'public.inv__price_difference(uuid, uuid, numeric, bigint, text, text)', 'execute') as rule_closed,
  has_column_privilege('authenticated', 'public.pur_supplier_invoice_lines', 'price_diff_minor', 'select') as columns_readable;
