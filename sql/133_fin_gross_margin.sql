-- sql/133_fin_gross_margin.sql
-- Gross margin by item and by customer (Grant's report list, report 6; Ben, 3 Dec 2026). Read-only, one function, no table.
-- Item costs are hidden from signed-in users column by column (sql/023), so the margin is summed here, for owners and admins only
-- (the same rule as fin_product_sales, sql/114, and the owner home, sql/027), the caller's company only.
--
-- fin_gross_margin(p_from, p_to): for each item and each customer, in each currency:
--   sold qty  = invoiced quantity - quantity returned (customer returns, sql/043)
--   revenue   = issued invoice lines (by invoice date, without VAT) - approved credit note lines + approved debit note lines (by the
--               day the note was approved, in the company's time zone)
--   cost      = for each invoice line, its quantity x the average cost at which that item was issued for that sales order (the
--               stock moves of the order's request; the item's average cost when there is none), less the cost of goods that came
--               back on a customer return (at their original issue cost, by the day of the return)
--   margin    = revenue - cost
-- Cost is in the company's currency. Sales in another currency show revenue only (cost and margin null): the ledger keeps them in
-- their own currency too, and a sales invoice stores no exchange rate.
-- Depends on sql/001-132 (019, 022, 023, 037, 043, 086, 129). Rerun-safe. Then run sql/tests/130_fin_gross_margin.sql.

begin;

create or replace function public.fin_gross_margin(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_org uuid := public.require_org_role(array['owner', 'admin']);
  v_cur text;
  v_tz  text;
begin
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 3660 then
    raise exception 'INVALID_INPUT' using detail = 'from and to, at most ten years apart';
  end if;
  select o.default_currency, coalesce(o.timezone, 'UTC') into v_cur, v_tz from public.organizations o where o.id = v_org;
  return (
    with
    -- the average issue cost of each item on each sales order (issue moves carry a negative quantity)
    issued as (
      select so.id as order_id, m.item_id,
             sum(-m.qty * coalesce(m.unit_cost_minor, it.avg_cost_minor)) / nullif(sum(-m.qty), 0) as unit_cost
        from public.sal_orders so
        join public.inv_stock_moves m on m.org_id = so.org_id and m.request_id = so.request_id and m.kind = 'issue'
        join public.inv_items it on it.org_id = m.org_id and it.id = m.item_id
       where so.org_id = v_org and so.request_id is not null
       group by so.id, m.item_id
    ),
    f as (
      -- invoice lines
      select ol.item_id, i.customer_id, i.currency, l.qty,
             round(l.qty * l.unit_price_minor)::bigint as rev,
             round(l.qty * coalesce(s.unit_cost, it.avg_cost_minor, 0))::bigint as cost
        from public.sal_invoices i
        join public.sal_invoice_lines l on l.org_id = i.org_id and l.invoice_id = i.id
        join public.sal_order_lines ol on ol.org_id = l.org_id and ol.id = l.order_line_id
        join public.inv_items it on it.org_id = ol.org_id and it.id = ol.item_id
        left join issued s on s.order_id = ol.order_id and s.item_id = ol.item_id
       where i.org_id = v_org and i.status = 'issued' and i.invoice_date between p_from and p_to
      union all
      -- approved credit notes lower revenue, debit notes raise it (goods coming back are counted below, from the stock moves)
      select ol.item_id, n.customer_id, n.currency, 0,
             (case when n.kind = 'credit' then -1 else 1 end) * round(nl.qty * nl.unit_price_minor)::bigint, 0
        from public.sal_notes n
        join public.sal_note_lines nl on nl.org_id = n.org_id and nl.note_id = n.id
        join public.sal_invoice_lines l on l.org_id = nl.org_id and l.id = nl.invoice_line_id
        join public.sal_order_lines ol on ol.org_id = l.org_id and ol.id = l.order_line_id
       where n.org_id = v_org and n.status = 'approved' and (n.decided_at at time zone v_tz)::date between p_from and p_to
      union all
      -- customer returns: the quantity and its original cost come off
      select m.item_id, n.customer_id, n.currency, -m.qty, 0,
             -round(m.qty * coalesce(m.unit_cost_minor, it.avg_cost_minor, 0))::bigint
        from public.inv_stock_moves m
        join public.sal_notes n on n.org_id = m.org_id and n.id = m.note_id
        join public.inv_items it on it.org_id = m.org_id and it.id = m.item_id
       where m.org_id = v_org and m.kind = 'return_in' and (m.posted_at at time zone v_tz)::date between p_from and p_to
    ),
    by_item as (
      select f.item_id, f.currency, sum(f.qty) as qty, sum(f.rev)::bigint as rev, sum(f.cost)::bigint as cost from f group by f.item_id, f.currency
    ),
    by_customer as (
      select f.customer_id, f.currency, sum(f.rev)::bigint as rev, sum(f.cost)::bigint as cost from f group by f.customer_id, f.currency
    )
    select jsonb_build_object(
      'from', p_from, 'to', p_to, 'currency', v_cur,
      'items', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'itemId', b.item_id, 'sku', it.sku, 'name', it.name, 'currency', b.currency, 'qty', round(b.qty, 3), 'revenueMinor', b.rev,
                 'costMinor', case when b.currency = v_cur then b.cost end,
                 'marginMinor', case when b.currency = v_cur then b.rev - b.cost end)
               order by b.rev desc, it.sku)
          from by_item b join public.inv_items it on it.org_id = v_org and it.id = b.item_id), '[]'::jsonb),
      'customers', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'customerId', b.customer_id, 'name', c.name, 'currency', b.currency, 'revenueMinor', b.rev,
                 'costMinor', case when b.currency = v_cur then b.cost end,
                 'marginMinor', case when b.currency = v_cur then b.rev - b.cost end)
               order by b.rev desc, c.name)
          from by_customer b join public.sal_customers c on c.org_id = v_org and c.id = b.customer_id), '[]'::jsonb))
  );
end $$;
revoke all on function public.fin_gross_margin(date, date) from public, anon;
grant execute on function public.fin_gross_margin(date, date) to authenticated;

commit;

-- read-only checks
select 'fin_gross_margin present' as check, count(*) = 1 as ok
  from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname = 'fin_gross_margin'
union all
select 'anon cannot run it', not has_function_privilege('anon', 'public.fin_gross_margin(date, date)', 'execute')
union all
select 'signed-in users can run it', has_function_privilege('authenticated', 'public.fin_gross_margin(date, date)', 'execute');
