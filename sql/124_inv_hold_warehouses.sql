-- sql/124_inv_hold_warehouses.sql
-- Hold areas (Ben, 1 Dec 2026): a warehouse can be marked "hold area" (quarantine, returns, damaged goods). Its stock is never offered
-- for sale and is not counted as available for ordering or low stock.
-- 1. inv_warehouses.hold_area (default false). inv_warehouses has table-level SELECT for signed-in users (sql/006), so no column grant.
-- 2. inv_set_warehouse_hold(warehouse, hold): owners and admins only (the same guard as sql/105), audited in the same transaction.
-- 3. sal_create_order (sql/019) refuses a hold-area warehouse; sal_request_stock (sql/020) refuses when the order's warehouse has
--    become a hold area since. Both: INVALID_INPUT with a plain detail.
-- 4. sal__ingest_shopify_order (sql/059): the warehouse it picks (the set code, else the oldest) is never a hold area.
-- 5. Available stock leaves out hold areas in: inv__forecast_for (sql/064), inv_low_stock_popup (sql/106), the stock_below alert
--    rule in alr__run_core (body of sql/086 alr_run, renamed by sql/111), and the low-item count of insights_home (sql/112; the stock
--    value still counts every warehouse).
-- Not changed, on purpose: stock requests (write-offs, returns), transfers out of and into a hold area, issue/dispatch/receive,
-- counts, adjustments, reports, valuation, and open reservations.
-- Each function is copied from its latest migration (repo body = live body, md5 checked 1 Dec 2026); each change is marked "sql/124".
-- Rerun-safe. Needs sql/001-123. Run the whole file, then sql/tests/121_inv_hold_warehouses.sql. Ends with read-only checks.

begin;

-- ---------------------------------------------------------------- 1. the flag

alter table public.inv_warehouses add column if not exists hold_area boolean not null default false;

-- ---------------------------------------------------------------- 2. set or clear it

create or replace function public.inv_set_warehouse_hold(p_warehouse_id uuid, p_hold boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_org uuid := public.inv__guard(array['owner', 'admin']);
  w public.inv_warehouses;
begin
  if p_hold is null then raise exception 'INVALID_INPUT' using detail = 'say whether the warehouse is a hold area'; end if;
  select * into w from public.inv_warehouses where org_id = v_org and id = p_warehouse_id and deleted_at is null for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if w.hold_area = p_hold then return; end if;
  update public.inv_warehouses set hold_area = p_hold where id = w.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, before, after)
  values (v_org, auth.uid(), 'inventory.warehouse.hold_changed', 'warehouse', w.id::text,
          format(case when p_hold then 'Warehouse %s is now a hold area' else 'Warehouse %s is no longer a hold area' end, w.code),
          jsonb_build_object('hold_area', w.hold_area), jsonb_build_object('hold_area', p_hold));
end $$;

revoke all on function public.inv_set_warehouse_hold(uuid, boolean) from public, anon;
grant execute on function public.inv_set_warehouse_hold(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------- 3. sales orders (from sql/019 and sql/020)

create or replace function public.sal_create_order(p_customer_id uuid,p_warehouse_id uuid,p_lines jsonb) returns jsonb language plpgsql security definer set search_path=public as $$ declare v_org uuid:=public.sal__guard(array['owner','admin','member']);v_id uuid;v_no text;v_currency char(3);e jsonb;v_item uuid;v_qty numeric;v_price bigint;v_count int:=0;begin if not exists(select 1 from public.sal_customers where org_id=v_org and id=p_customer_id and deleted_at is null) or not exists(select 1 from public.inv_warehouses where org_id=v_org and id=p_warehouse_id and deleted_at is null) then raise exception 'NOT_FOUND';end if;
  -- sql/124: a hold area's stock is never sold
  if exists(select 1 from public.inv_warehouses where org_id=v_org and id=p_warehouse_id and hold_area) then raise exception 'INVALID_INPUT' using detail='this warehouse is a hold area (quarantine, returns, damaged): its stock can not be sold';end if;
  if jsonb_typeof(p_lines)<>'array' or jsonb_array_length(p_lines)=0 then raise exception 'INVALID_INPUT';end if;select default_currency into v_currency from public.organizations where id=v_org;v_no:=public.sal__next_number(v_org);insert into public.sal_orders(org_id,number,customer_id,warehouse_id,currency,created_by) values(v_org,v_no,p_customer_id,p_warehouse_id,v_currency,auth.uid()) returning id into v_id;for e in select value from jsonb_array_elements(p_lines) loop begin v_item:=(e->>'itemId')::uuid;v_qty:=(e->>'qty')::numeric;v_price:=(e->>'unitPriceMinor')::bigint;exception when others then raise exception 'INVALID_INPUT';end;if v_qty<=0 or v_price<0 or not exists(select 1 from public.inv_items where org_id=v_org and id=v_item and deleted_at is null) then raise exception 'INVALID_INPUT';end if;insert into public.sal_order_lines(org_id,order_id,item_id,qty,unit_price_minor) values(v_org,v_id,v_item,v_qty,v_price);v_count:=v_count+1;end loop;insert into public.audit_log(org_id,actor_user_id,action,entity_type,entity_id,summary) values(v_org,auth.uid(),'sales.order.created','sales_order',v_id::text,format('%s created with %s line(s)',v_no,v_count));return jsonb_build_object('id',v_id,'number',v_no);end; $$;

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
  if o.status = 'cancelled' then raise exception 'INVALID_STATE'; end if;
  if o.request_id is null then
    if o.status <> 'open' then raise exception 'INVALID_STATE'; end if;
  else
    select r.status into v_old from public.inv_requests r where r.org_id = v_org and r.id = o.request_id;
    -- only a dead request (rejected or cancelled) may be replaced; a live or issued one blocks a second request
    if v_old is null or v_old not in ('rejected', 'cancelled') then raise exception 'INVALID_STATE'; end if;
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

revoke all on function public.sal_create_order(uuid, uuid, jsonb), public.sal_request_stock(uuid) from public, anon;
grant execute on function public.sal_create_order(uuid, uuid, jsonb), public.sal_request_stock(uuid) to authenticated;

-- ---------------------------------------------------------------- 4. Shopify orders (from sql/059)

create or replace function public.sal__ingest_shopify_order(p_org uuid, p_order jsonb, p_webhook_id text default null, p_simulated boolean default false)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_int public.core_integrations; v_sid text := p_order ->> 'id'; v_name text := p_order ->> 'name'; v_cur char(3); v_org_cur char(3);
  v_wh uuid; v_cust uuid; v_phone text; v_cname text; v_so uuid; v_no text; v_reason text; v_total bigint := 0; l record; v_item uuid; v_missing text[] := '{}';
  v_user uuid; v_lines int := 0;
begin
  if v_sid is null or length(v_sid) = 0 or jsonb_typeof(p_order -> 'line_items') <> 'array' then return jsonb_build_object('result', 'invalid'); end if;
  select * into v_int from public.core_integrations where org_id = p_org and kind = 'shopify';
  if v_int.id is null or not v_int.enabled then return jsonb_build_object('result', 'off'); end if;
  if (v_int.mode = 'simulated') is distinct from coalesce(p_simulated, false) then return jsonb_build_object('result', 'mode_mismatch'); end if;
  if exists (select 1 from public.sal_shopify_orders where org_id = p_org and shopify_order_id = v_sid) then return jsonb_build_object('result', 'duplicate'); end if;
  v_user := v_int.updated_by;
  select default_currency into v_org_cur from public.organizations where id = p_org;
  v_cur := upper(coalesce(p_order ->> 'currency', v_org_cur));

  -- every check first; a single problem holds the whole order
  if v_cur is distinct from v_org_cur then v_reason := format('the order is in %s but the company currency is %s', v_cur, v_org_cur); end if;
  if v_reason is null then
    for l in select coalesce(nullif(trim(e ->> 'sku'), ''), '') as sku, sum((e ->> 'quantity')::numeric) as qty,
                    count(distinct (e ->> 'price')) as prices, min(round((e ->> 'price')::numeric * 100)::bigint) as price_minor
               from jsonb_array_elements(p_order -> 'line_items') e group by 1 loop
      v_lines := v_lines + 1;
      select id into v_item from public.inv_items where org_id = p_org and lower(sku) = lower(l.sku) and deleted_at is null;
      if l.sku = '' or v_item is null then v_missing := v_missing || coalesce(nullif(l.sku, ''), '(no SKU)');
      elsif l.prices > 1 then v_reason := format('the SKU %s appears at two different prices', l.sku);
      elsif l.qty <= 0 then v_reason := format('the SKU %s has no quantity', l.sku); end if;
    end loop;
    if v_lines = 0 then v_reason := 'the order has no lines'; end if;
    if v_reason is null and array_length(v_missing, 1) > 0 then v_reason := 'no item with SKU ' || array_to_string(v_missing, ', '); end if;
  end if;
  if v_reason is null and v_user is null then v_reason := 'no user to attribute the order to: save the Shopify settings again'; end if;

  if v_reason is not null then
    insert into public.sal_shopify_orders (org_id, shopify_order_id, shopify_name, status, review_reason, simulated, currency, webhook_id)
    values (p_org, v_sid, v_name, 'review', v_reason, coalesce(p_simulated, false), v_cur, p_webhook_id);
    insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
    values (p_org, v_user, 'sales.shopify.review', 'shopify_order', v_sid, format('Shopify order %s held for review: %s', coalesce(v_name, v_sid), v_reason));
    return jsonb_build_object('result', 'review', 'reason', v_reason);
  end if;

  -- warehouse and customer
  -- sql/124: never a hold area (the set code may point at one: then the oldest warehouse that is not a hold area)
  select id into v_wh from public.inv_warehouses where org_id = p_org and deleted_at is null and not hold_area and lower(code) = lower(coalesce(v_int.settings -> 'config' ->> 'warehouse_code', ''));
  if v_wh is null then select id into v_wh from public.inv_warehouses where org_id = p_org and deleted_at is null and not hold_area order by created_at limit 1; end if;
  if v_wh is null then
    insert into public.sal_shopify_orders (org_id, shopify_order_id, shopify_name, status, review_reason, simulated, currency, webhook_id)
    values (p_org, v_sid, v_name, 'review', 'the company has no warehouse', coalesce(p_simulated, false), v_cur, p_webhook_id);
    return jsonb_build_object('result', 'review', 'reason', 'the company has no warehouse');
  end if;
  v_phone := nullif(trim(coalesce(p_order -> 'customer' ->> 'phone', p_order -> 'shipping_address' ->> 'phone', '')), '');
  v_cname := nullif(trim(coalesce(p_order -> 'customer' ->> 'first_name', '') || ' ' || coalesce(p_order -> 'customer' ->> 'last_name', '')), '');
  if v_phone is not null then select id into v_cust from public.sal_customers where org_id = p_org and phone = v_phone and deleted_at is null order by created_at limit 1; end if;
  if v_cust is null then
    insert into public.sal_customers (org_id, name, contact, city, phone)
    values (p_org, left(coalesce(v_cname, 'Shopify customer ' || coalesce(v_name, v_sid)), 200), nullif(p_order -> 'customer' ->> 'email', ''),
            nullif(p_order -> 'shipping_address' ->> 'city', ''), v_phone)
    on conflict do nothing returning id into v_cust;
    if v_cust is null then
      select id into v_cust from public.sal_customers where org_id = p_org and lower(name) = lower(left(coalesce(v_cname, 'Shopify customer ' || coalesce(v_name, v_sid)), 200)) and deleted_at is null limit 1;
    end if;
  end if;

  v_no := public.sal__next_number(p_org);
  insert into public.sal_orders (org_id, number, customer_id, warehouse_id, currency, created_by) values (p_org, v_no, v_cust, v_wh, v_cur, v_user) returning id into v_so;
  for l in select lower(trim(e ->> 'sku')) as sku, sum((e ->> 'quantity')::numeric) as qty, min(round((e ->> 'price')::numeric * 100)::bigint) as price_minor
             from jsonb_array_elements(p_order -> 'line_items') e group by 1 loop
    select id into v_item from public.inv_items where org_id = p_org and lower(sku) = l.sku and deleted_at is null;
    insert into public.sal_order_lines (org_id, order_id, item_id, qty, unit_price_minor) values (p_org, v_so, v_item, l.qty, l.price_minor);
    v_total := v_total + round(l.qty * l.price_minor)::bigint;
  end loop;
  insert into public.sal_shopify_orders (org_id, shopify_order_id, shopify_name, status, sales_order_id, simulated, total_minor, currency, webhook_id)
  values (p_org, v_sid, v_name, 'imported', v_so, coalesce(p_simulated, false), v_total, v_cur, p_webhook_id);
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
  values (p_org, v_user, 'sales.shopify.imported', 'sales_order', v_so::text,
          format('%s created from Shopify order %s (%s lines, %s minor units %s)%s', v_no, coalesce(v_name, v_sid), v_lines, v_total, v_cur, case when p_simulated then ' (simulated)' else '' end));
  return jsonb_build_object('result', 'imported', 'orderNumber', v_no, 'salesOrderId', v_so);
end $$;

revoke all on function public.sal__ingest_shopify_order(uuid, jsonb, text, boolean) from public, anon, authenticated;
grant execute on function public.sal__ingest_shopify_order(uuid, jsonb, text, boolean) to service_role;

-- ---------------------------------------------------------------- 5. available stock without hold areas

-- from sql/064
create or replace function public.inv__forecast_for(v_org uuid)
returns table (item_id uuid, sku text, name text, uom text, available numeric, daily_rate numeric, days_of_cover int, runs_out_on date, history_days int, issues_count int, confidence text, lead_days int, on_order numeric, suggested_order numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  return query
  with usage as (
    select m.item_id,
           sum(-m.qty) filter (where m.posted_at >= now() - interval '30 days') as p1,
           sum(-m.qty) filter (where m.posted_at < now() - interval '30 days' and m.posted_at >= now() - interval '60 days') as p2,
           sum(-m.qty) filter (where m.posted_at < now() - interval '60 days') as p3,
           count(*) as n, min(m.posted_at)::date as first_at
      from public.inv_stock_moves m
     where m.org_id = v_org and m.kind = 'issue' and m.posted_at >= now() - interval '90 days'
     group by m.item_id),
  stock as (   -- sql/124: stock in a hold area is not available
    select b.item_id, sum(b.on_hand - b.reserved) as avail from public.inv_stock_balances b where b.org_id = v_org
       and not exists (select 1 from public.inv_warehouses hw where hw.org_id = v_org and hw.id = b.warehouse_id and hw.hold_area) group by b.item_id),
  lead as (
    select pl.item_id, round(avg(extract(epoch from (po.received_at - po.created_at)) / 86400))::int as days
      from public.pur_orders po join public.pur_order_lines pl on pl.org_id = po.org_id and pl.order_id = po.id
     where po.org_id = v_org and po.status = 'received' and po.received_at >= now() - interval '12 months' group by pl.item_id),
  ordered as (
    select pl.item_id, sum(pl.qty - pl.received_qty) as qty from public.pur_orders po join public.pur_order_lines pl on pl.org_id = po.org_id and pl.order_id = po.id
     where po.org_id = v_org and po.status = 'ordered' group by pl.item_id),
  calc as (
    select it.id, it.sku, it.name, it.uom, coalesce(s.avail, 0) as avail,
           (0.5 * coalesce(u.p1, 0) + 0.3 * coalesce(u.p2, 0) + 0.2 * coalesce(u.p3, 0)) / 30.0 as rate,
           coalesce(u.n, 0)::int as n, coalesce(current_date - u.first_at, 0)::int as hist,
           coalesce(l.days, 7)::int as lead, coalesce(o.qty, 0) as ord
      from public.inv_items it left join usage u on u.item_id = it.id left join stock s on s.item_id = it.id left join lead l on l.item_id = it.id left join ordered o on o.item_id = it.id
     where it.org_id = v_org and it.deleted_at is null)
  select c.id, c.sku, c.name, c.uom, c.avail, round(c.rate, 4),
         case when c.rate > 0 then least(floor(greatest(c.avail, 0) / c.rate), 3650)::int end,
         case when c.rate > 0 then current_date + least(floor(greatest(c.avail, 0) / c.rate), 3650)::int end,
         c.hist, c.n,
         case when c.rate <= 0 then 'none' when c.n >= 8 and c.hist >= 60 then 'good' else 'thin' end,
         c.lead, c.ord,
         case when c.rate > 0 then greatest(0, ceil(c.rate * (c.lead + 7) - c.avail - c.ord)) end
    from calc c
   order by case when c.rate > 0 then floor(greatest(c.avail, 0) / c.rate) end nulls last, c.sku;
end $$;

revoke all on function public.inv__forecast_for(uuid) from public, anon, authenticated;

-- from sql/106
create or replace function public.inv_low_stock_popup()
returns table (item_id uuid, sku text, name text, name_ar text, uom text, available numeric, reorder_level numeric, max_level numeric,
               on_order numeric, suggested_qty numeric, supplier_id uuid, supplier_name text, last_cost_minor bigint, currency text)
language plpgsql stable security definer set search_path = public as $$
declare v_org uuid := public.inv__guard(array['owner', 'admin', 'member']);
begin
  return query
  with stock as (
    select i.id, i.sku, i.name, i.name_ar, i.uom, i.reorder_level, i.max_level,
           -- sql/124: stock in a hold area is not available
           coalesce((select sum(b.on_hand - b.reserved) from public.inv_stock_balances b where b.org_id = i.org_id and b.item_id = i.id
                        and not exists (select 1 from public.inv_warehouses hw where hw.org_id = i.org_id and hw.id = b.warehouse_id and hw.hold_area)), 0)::numeric as avail
      from public.inv_items i
     where i.org_id = v_org and i.deleted_at is null and i.reorder_level is not null
  ), low as (
    select s.* from stock s
     where s.avail <= s.reorder_level
       and not exists (select 1 from public.inv_stock_alert_states st
                        where st.org_id = v_org and st.user_id = auth.uid() and st.item_id = s.id
                          and ((st.snoozed_until is not null and st.snoozed_until > now()) or (st.muted_at is not null and s.avail > 0)))
  ), fc as (
    select f.item_id, f.on_order, f.suggested_order from public.inv__forecast_for(v_org) f
  ), sup as (
    select distinct on (p.item_id) p.item_id, p.supplier_id, p.last_cost_minor, p.currency::text as currency
      from public.pur_supplier_prices p where p.org_id = v_org order by p.item_id, p.recorded_at desc
  )
  select l.id, l.sku, l.name, l.name_ar, l.uom, l.avail, l.reorder_level, l.max_level,
         coalesce(fc.on_order, 0),
         greatest(0, case when l.max_level is not null then l.max_level - l.avail - coalesce(fc.on_order, 0)
                          when coalesce(fc.suggested_order, 0) > 0 then fc.suggested_order
                          else l.reorder_level * 2 - l.avail - coalesce(fc.on_order, 0) end),
         sup.supplier_id, ps.name, sup.last_cost_minor, sup.currency
    from low l
    left join fc on fc.item_id = l.id
    left join sup on sup.item_id = l.id
    left join public.pur_suppliers ps on ps.org_id = v_org and ps.id = sup.supplier_id
   order by l.avail - l.reorder_level, l.sku;
end $$;

revoke all on function public.inv_low_stock_popup() from public, anon;
grant execute on function public.inv_low_stock_popup() to authenticated;

-- body of sql/086 alr_run, renamed alr__run_core by sql/111 (alr_run is now the wrapper: do not change it here)
create or replace function public.alr__run_core(p_org uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r record; c record; f public.alr_firings%rowtype; rcp record;
  v_lines text[]; v_n int; v_first text; v_title text; v_body text;
  v_fire boolean; v_worse boolean; v_sent int; n_rules int := 0; n_alerts int := 0; n_msgs int := 0; org_alerts int; v_org uuid;
  m0 date := date_trunc('month', current_date)::date; v_rev bigint; v_cogs bigint; v_exp bigint;
begin
  for v_org in
    select o.id from public.organizations o
     where o.deleted_at is null and (p_org is null or o.id = p_org)
       and exists (select 1 from public.org_modules mo where mo.org_id = o.id and mo.module_key = 'alerts' and mo.disabled_at is null)
  loop
    org_alerts := 0;
    for r in select * from public.alr_rules where alr_rules.org_id = v_org and enabled and deleted_at is null loop
      n_rules := n_rules + 1;

      v_lines := '{}'; v_n := 0; v_first := null;
      -- candidates: subject key, current value, whether a larger value is worse (or a smaller one), message text
      for c in
        select * from (
          select 'item:' || it.id as subject, coalesce(sum(b.on_hand - b.reserved), 0) as val, false as bigger_is_worse,
                 format('%s %s: %s available (alert level %s)', it.sku, it.name, coalesce(sum(b.on_hand - b.reserved), 0), coalesce(r.threshold, it.reorder_level)) as txt,
                 'Low stock: ' || it.sku as title
            -- sql/124: stock in a hold area is not available
            from public.inv_items it left join public.inv_stock_balances b on b.org_id = it.org_id and b.item_id = it.id
                 and not exists (select 1 from public.inv_warehouses hw where hw.org_id = it.org_id and hw.id = b.warehouse_id and hw.hold_area)
           where r.kind = 'stock_below' and it.org_id = r.org_id and it.deleted_at is null and (r.item_id is null or it.id = r.item_id)
           group by it.id, it.sku, it.name, it.reorder_level
          having coalesce(r.threshold, it.reorder_level) is not null and coalesce(sum(b.on_hand - b.reserved), 0) <= coalesce(r.threshold, it.reorder_level)
          union all
          select 'batch:' || b.id, (b.expiry_date - current_date)::numeric, false,
                 format('%s %s batch %s: %s in stock, %s', it.sku, it.name, b.batch_no, sum(bb.qty),
                        case when b.expiry_date < current_date then 'EXPIRED ' || (current_date - b.expiry_date) || ' day(s) ago' else 'expires in ' || (b.expiry_date - current_date) || ' day(s)' end),
                 case when b.expiry_date < current_date then 'Expired stock: ' else 'Expiring stock: ' end || it.sku
            from public.inv_batches b join public.inv_items it on it.org_id = b.org_id and it.id = b.item_id join public.inv_batch_balances bb on bb.org_id = b.org_id and bb.batch_id = b.id
           where r.kind = 'expiry_within' and b.org_id = r.org_id and b.expiry_date is not null and b.expiry_date <= current_date + r.threshold::int
           group by b.id, b.batch_no, b.expiry_date, it.sku, it.name having sum(bb.qty) > 0
          union all
          select 'invoice:' || t.id, t.remaining::numeric, true,
                 format('Invoice %s for %s is unpaid %s day(s) after its due date %s: %s %s still owed', t.number, t.cname, current_date - t.due_date, t.due_date, round(t.remaining / 100.0, 2), t.currency),
                 'Overdue invoice ' || t.number
            from (select i.id, i.number, i.invoice_date, i.due_date, i.currency, cu.name as cname,
                         public.sal__invoice_due(i.org_id, i.id)
                         - coalesce((select sum(p.amount_minor) from public.fin_payments p where p.org_id = i.org_id and p.customer_invoice_id = i.id and p.status = 'recorded'), 0)::bigint as remaining
                    from public.sal_invoices i join public.sal_customers cu on cu.org_id = i.org_id and cu.id = i.customer_id
                   where r.kind = 'receivable_overdue' and i.org_id = r.org_id and i.status = 'issued' and i.due_date < current_date - r.threshold::int) t
           where t.remaining > 0
          union all
          select 'fc:' || fc.item_id, fc.days_of_cover::numeric, false,
                 format('%s %s: about %s day(s) left (runs out around %s); %s available, using %s a day; %s%s',
                        fc.sku, fc.name, fc.days_of_cover, fc.runs_out_on, fc.available, fc.daily_rate,
                        case fc.confidence when 'good' then 'solid history' else 'THIN history, treat as a guess' end,
                        case when coalesce(fc.suggested_order, 0) > 0 then '; suggested order ' || fc.suggested_order else '' end),
                 'Running out soon: ' || fc.sku
            from public.inv__forecast_for(r.org_id) fc
           where r.kind = 'forecast_stockout' and fc.confidence <> 'none' and fc.days_of_cover <= r.threshold::int and (r.item_id is null or fc.item_id = r.item_id)
        ) q
      loop
        select * into f from public.alr_firings where rule_id = r.id and subject = c.subject;
        v_worse := f.rule_id is not null and ((c.bigger_is_worse and c.val > f.last_value) or (not c.bigger_is_worse and r.kind = 'stock_below' and c.val < f.last_value));
        v_fire := f.rule_id is null or f.last_fired_at <= now() - make_interval(hours => r.repeat_hours) or (v_worse and f.last_fired_at <= now() - interval '1 hour');
        continue when not v_fire;
        -- everything that is due goes into ONE message per person (a digest), never one message per item or invoice
        v_n := v_n + 1;
        if v_n <= 10 then v_lines := v_lines || c.txt; end if;
        v_first := coalesce(v_first, c.title);
        insert into public.alr_firings (org_id, rule_id, subject, last_fired_at, last_value, times) values (r.org_id, r.id, c.subject, now(), c.val, 1)
        on conflict (rule_id, subject) do update set last_fired_at = now(), last_value = excluded.last_value, times = public.alr_firings.times + 1;
      end loop;
      if v_n > 0 then
        v_title := case when v_n = 1 then v_first
                        else case r.kind when 'stock_below' then 'Low stock: ' || v_n || ' items' when 'expiry_within' then 'Expiring stock: ' || v_n || ' batches' when 'forecast_stockout' then 'Running out soon: ' || v_n || ' items' else 'Overdue invoices: ' || v_n end end;
        v_body := array_to_string(v_lines, E'\n') || case when v_n > 10 then E'\n...and ' || (v_n - 10) || ' more' else '' end;
        v_sent := 0;
        for rcp in select * from public.alr__recipients(r.org_id, r.id) loop
          if public.msg__enqueue(r.org_id, rcp.user_id, 'alert', v_title, v_body, null, null, 'alr:' || r.id || ':' || floor(extract(epoch from clock_timestamp()) * 1000000)::bigint || ':' || rcp.user_id) is not null then v_sent := v_sent + 1; end if;
        end loop;
        n_alerts := n_alerts + v_n; org_alerts := org_alerts + v_n; n_msgs := n_msgs + v_sent;
      end if;

      -- profit so far this month (sales - cost of goods - expenses) below zero
      if r.kind = 'profit_negative' then
        select coalesce(sum(round(il.qty * il.unit_price_minor)), 0)::bigint into v_rev from public.sal_invoices i join public.sal_invoice_lines il on il.org_id = i.org_id and il.invoice_id = i.id
         where i.org_id = r.org_id and i.status = 'issued' and i.invoice_date >= m0;
        select coalesce(sum(round(-mv.qty * coalesce(mv.unit_cost_minor, it.avg_cost_minor))), 0)::bigint into v_cogs from public.inv_stock_moves mv join public.inv_items it on it.org_id = mv.org_id and it.id = mv.item_id
         where mv.org_id = r.org_id and mv.kind = 'issue' and mv.posted_at >= m0 and mv.request_id in (select so.request_id from public.sal_orders so where so.org_id = r.org_id and so.request_id is not null);
        select coalesce(sum(e.amount_minor), 0)::bigint into v_exp from public.fin_expenses e where e.org_id = r.org_id and e.status = 'recorded' and e.expense_date >= m0;
        if v_rev - v_cogs - v_exp < 0 then
          select * into f from public.alr_firings where rule_id = r.id and subject = 'month:' || to_char(m0, 'YYYY-MM');
          v_worse := f.rule_id is not null and (v_rev - v_cogs - v_exp) < f.last_value;
          if f.rule_id is null or f.last_fired_at <= now() - make_interval(hours => r.repeat_hours) or (v_worse and f.last_fired_at <= now() - interval '1 hour') then
            v_sent := 0;
            for rcp in select * from public.alr__recipients(r.org_id, r.id) loop
              if public.msg__enqueue(r.org_id, rcp.user_id, 'alert', 'Losing money this month',
                   format('This month so far: sales %s, cost of goods %s, expenses %s: a loss of %s %s.', round(v_rev / 100.0), round(v_cogs / 100.0), round(v_exp / 100.0), round(-(v_rev - v_cogs - v_exp) / 100.0),
                          (select default_currency from public.organizations where id = r.org_id)), null, null, 'alr:' || r.id || ':month:' || (coalesce(f.times, 0) + 1) || ':' || rcp.user_id) is not null then v_sent := v_sent + 1; end if;
            end loop;
            insert into public.alr_firings (org_id, rule_id, subject, last_fired_at, last_value, times) values (r.org_id, r.id, 'month:' || to_char(m0, 'YYYY-MM'), now(), v_rev - v_cogs - v_exp, 1)
            on conflict (rule_id, subject) do update set last_fired_at = now(), last_value = excluded.last_value, times = public.alr_firings.times + 1;
            n_alerts := n_alerts + 1; org_alerts := org_alerts + 1; n_msgs := n_msgs + v_sent;
          end if;
        end if;
      end if;
    end loop;

    if org_alerts > 0 then
      insert into public.audit_log (org_id, action, entity_type, summary, metadata)
      values (v_org, 'alerts.run', 'organization', format('Alert rules fired %s time(s)', org_alerts), jsonb_build_object('fired', org_alerts));
    end if;
  end loop;
  return jsonb_build_object('rules', n_rules, 'alerts', n_alerts, 'messages', n_msgs);
end $$;

revoke all on function public.alr__run_core(uuid) from public, anon, authenticated;

-- from sql/112
create or replace function public.insights_home() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_org  uuid := public.require_org_role(array['owner', 'admin']);
  v_cur  text;
  m0     date := date_trunc('month', current_date)::date;
  v_months jsonb; v_owed bigint; v_overdue bigint; v_owe bigint; v_stock bigint; v_low int; v_exp jsonb; v_dec jsonb; v_top jsonb; v_sup jsonb; v_single int;
begin
  select default_currency into v_cur from public.organizations where id = v_org;

  -- last 12 months, oldest first
  select jsonb_agg(jsonb_build_object('month', to_char(x.ms, 'YYYY-MM'), 'revenue', x.rev, 'cogs', x.cogs, 'expenses', x.exp, 'net', x.rev - x.cogs - x.exp) order by x.ms)
    into v_months
    from (
      select s.ms,
        coalesce((select sum(round(il.qty * il.unit_price_minor)) from public.sal_invoices i join public.sal_invoice_lines il on il.org_id = i.org_id and il.invoice_id = i.id
                   where i.org_id = v_org and i.status = 'issued' and i.invoice_date >= s.ms and i.invoice_date < (s.ms + interval '1 month')::date), 0)::bigint as rev,
        coalesce((select sum(round(-m.qty * coalesce(m.unit_cost_minor, it.avg_cost_minor))) from public.inv_stock_moves m join public.inv_items it on it.org_id = m.org_id and it.id = m.item_id
                   where m.org_id = v_org and m.kind = 'issue' and m.posted_at >= s.ms and m.posted_at < (s.ms + interval '1 month')
                     and m.request_id in (select so.request_id from public.sal_orders so where so.org_id = v_org and so.request_id is not null)), 0)::bigint as cogs,
        coalesce((select sum(e.amount_minor) from public.fin_expenses e where e.org_id = v_org and e.status = 'recorded' and e.expense_date >= s.ms and e.expense_date < (s.ms + interval '1 month')::date), 0)::bigint as exp
      from (select (m0 - make_interval(months => k))::date as ms from generate_series(0, 11) k) s
    ) x;

  -- money owed to me, and the overdue part
  select coalesce(sum(t.total - t.paid), 0), coalesce(sum(t.total - t.paid) filter (where t.invoice_date < current_date - 30), 0)
    into v_owed, v_overdue
    from (select i.invoice_date,
                 public.sal__invoice_due(i.org_id, i.id) as total,
                 (select coalesce(sum(p.amount_minor), 0) from public.fin_payments p where p.org_id = i.org_id and p.customer_invoice_id = i.id and p.status = 'recorded')::bigint as paid
            from public.sal_invoices i where i.org_id = v_org and i.status = 'issued') t;

  -- money I owe: supplier invoices and recorded expenses, less what was paid
  select coalesce(sum(t.total - t.paid), 0) into v_owe from (
    select public.pur__bill_due(i.org_id, i.id) as total,
           (select coalesce(sum(p.amount_minor), 0) from public.fin_payments p where p.org_id = i.org_id and p.supplier_invoice_id = i.id and p.status = 'recorded')::bigint as paid
      from public.pur_supplier_invoices i where i.org_id = v_org
    union all
    select e.amount_minor, (select coalesce(sum(p.amount_minor), 0) from public.fin_payments p where p.org_id = e.org_id and p.expense_id = e.id and p.status = 'recorded')::bigint
      from public.fin_expenses e where e.org_id = v_org and e.status = 'recorded') t;

  select coalesce(round(sum(b.on_hand * it.avg_cost_minor)), 0)::bigint into v_stock
    from public.inv_stock_balances b join public.inv_items it on it.org_id = b.org_id and it.id = b.item_id where b.org_id = v_org and it.deleted_at is null;

  select count(*) into v_low from (
    -- sql/124: stock in a hold area is not available (the stock value above still counts every warehouse)
    select it.id from public.inv_items it left join public.inv_stock_balances b on b.org_id = it.org_id and b.item_id = it.id
                 and not exists (select 1 from public.inv_warehouses hw where hw.org_id = it.org_id and hw.id = b.warehouse_id and hw.hold_area)
     where it.org_id = v_org and it.deleted_at is null and it.reorder_level is not null
     group by it.id, it.reorder_level having coalesce(sum(b.on_hand - b.reserved), 0) <= it.reorder_level) z;

  -- stock that expires: batches, quantity and value at cost, by window (quarantined stock is counted too: it still sits there)
  select jsonb_build_object(
      'expired',  jsonb_build_object('batches', count(*) filter (where d < 0),               'valueMinor', coalesce(sum(val) filter (where d < 0), 0)::bigint),
      'in30',     jsonb_build_object('batches', count(*) filter (where d between 0 and 30),  'valueMinor', coalesce(sum(val) filter (where d between 0 and 30), 0)::bigint),
      'in60',     jsonb_build_object('batches', count(*) filter (where d between 31 and 60), 'valueMinor', coalesce(sum(val) filter (where d between 31 and 60), 0)::bigint),
      'in90',     jsonb_build_object('batches', count(*) filter (where d between 61 and 90), 'valueMinor', coalesce(sum(val) filter (where d between 61 and 90), 0)::bigint))
    into v_exp
    from (select (b.expiry_date - current_date) as d, round(sum(bb.qty * it.avg_cost_minor))::bigint as val
            from public.inv_batch_balances bb join public.inv_batches b on b.org_id = bb.org_id and b.id = bb.batch_id join public.inv_items it on it.org_id = b.org_id and it.id = b.item_id
           where bb.org_id = v_org and bb.qty > 0 and b.expiry_date is not null and b.expiry_date <= current_date + 90 group by b.id, b.expiry_date) z;

  select jsonb_build_object('submitted', count(*) filter (where status = 'submitted'), 'approvedNotIssued', count(*) filter (where status = 'approved'),
                            'oldestSubmittedHours', coalesce(round(extract(epoch from (now() - min(created_at) filter (where status = 'submitted'))) / 3600), 0))
    into v_dec from public.inv_requests where org_id = v_org and status in ('submitted', 'approved');

  -- best sellers, last 90 days
  select coalesce(jsonb_agg(jsonb_build_object('sku', t.sku, 'name', t.name, 'revenue', t.rev) order by t.rev desc), '[]'::jsonb) into v_top from (
    select it.sku, it.name, sum(round(il.qty * il.unit_price_minor))::bigint as rev
      from public.sal_invoices i join public.sal_invoice_lines il on il.org_id = i.org_id and il.invoice_id = i.id
      join public.sal_order_lines ol on ol.org_id = il.org_id and ol.id = il.order_line_id join public.inv_items it on it.org_id = ol.org_id and it.id = ol.item_id
     where i.org_id = v_org and i.status = 'issued' and i.invoice_date >= public.acc__local_date(v_org, now()) - 89 group by it.sku, it.name order by rev desc limit 5) t;

  -- who we depend on: purchases of the last 12 months by supplier, and items bought from only one supplier
  select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'valueMinor', t.val, 'sharePercent', round(100.0 * t.val / nullif(t.tot, 0), 1)) order by t.val desc), '[]'::jsonb) into v_sup from (
    select s.name, sum(round(pl.qty * pl.unit_cost_minor))::bigint as val, sum(sum(round(pl.qty * pl.unit_cost_minor))) over ()::bigint as tot
      from public.pur_orders po join public.pur_order_lines pl on pl.org_id = po.org_id and pl.order_id = po.id join public.pur_suppliers s on s.org_id = po.org_id and s.id = po.supplier_id
     where po.org_id = v_org and po.status = 'received' and po.received_at >= now() - interval '12 months' group by s.name order by val desc limit 3) t;
  select count(*) into v_single from (
    select pl.item_id from public.pur_orders po join public.pur_order_lines pl on pl.org_id = po.org_id and pl.order_id = po.id
     where po.org_id = v_org and po.status = 'received' and po.received_at >= now() - interval '12 months' group by pl.item_id having count(distinct po.supplier_id) = 1) z;

  return jsonb_build_object(
    'currency', v_cur, 'asOf', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'months', coalesce(v_months, '[]'::jsonb),
    'owedToMeMinor', v_owed, 'overdueMinor', v_overdue, 'iOweMinor', v_owe, 'stockValueMinor', v_stock, 'itemsLow', v_low,
    'expiry', v_exp, 'decisions', v_dec, 'topProducts', v_top, 'topSuppliers', v_sup, 'singleSourceItems', v_single);
end $$;

revoke all on function public.insights_home() from public, anon;
grant execute on function public.insights_home() to authenticated;

commit;

-- Verification (read-only).
select 'hold_area column' as check_name,
       exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'inv_warehouses'
                 and column_name = 'hold_area' and is_nullable = 'NO') as ok
union all
select 'eight functions know hold areas',
       (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace and n.nspname = 'public'
         where p.proname in ('inv_set_warehouse_hold', 'sal_create_order', 'sal_request_stock', 'sal__ingest_shopify_order',
                             'inv__forecast_for', 'inv_low_stock_popup', 'alr__run_core', 'insights_home')
           and p.prosrc like '%hold_area%') = 8
union all
select 'anon cannot set hold areas', not has_function_privilege('anon', 'public.inv_set_warehouse_hold(uuid, boolean)', 'execute')
union all
select 'signed-in users can call it', has_function_privilege('authenticated', 'public.inv_set_warehouse_hold(uuid, boolean)', 'execute')
union all
select 'alr_run still calls alr__run_core', (select prosrc like '%alr__run_core%' from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                                             and n.nspname = 'public' where p.proname = 'alr_run');
