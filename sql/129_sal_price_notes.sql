-- sql/129_sal_price_notes.sql
-- Price-only credit notes and a discount on the whole invoice (accounting plan job 5; Ben, 2 Dec 2026: Q8 a new account 413 Sales
-- discounts, from sql/127).
--  1. sal_notes.adjusts: 'goods' (as before) or 'price' (credit notes only). A price-only note takes value off invoice lines without
--     counting as goods credited: the goods-quantity limit counts goods notes only, and every credit note on a line together never
--     takes more than the line was worth. sal__submit_note is sql/125's sal_submit_note with this type; sal_submit_note (4 arguments,
--     used by the API and sal_submit_return_note) now calls it for goods, so nothing else changes and nothing is dropped.
--  2. sal_submit_price_note: a price-only credit note, line by line (the amount taken off each unit).
--  3. sal_submit_invoice_discount: an amount or a percent off the whole invoice, spread over its lines in proportion to their value
--     (exact to the piaster), each line with its own VAT. An ETA credit note must use the lines of its invoice, so this keeps it valid.
--  4. acc__post_note (from sql/086): a price-only note posts to sales_discounts (413), or to sales_returns where that role is not set.
--  5. rpt_sales_forecast (from sql/114): a price-only note takes value off the sales history, not quantity.
-- Depends on sql/001-128. Rerun-safe. Then run sql/tests/126_sal_price_notes.sql.

begin;

-- ---------------------------------------------------------------- 1. the type of credit note

alter table public.sal_notes add column if not exists adjusts text not null default 'goods';
alter table public.sal_notes drop constraint if exists sal_notes_adjusts_check;
alter table public.sal_notes add constraint sal_notes_adjusts_check check (adjusts in ('goods', 'price') and (adjusts = 'goods' or kind = 'credit'));

-- sql/125's sal_submit_note with the type (only the lines marked sql/129 changed).
create or replace function public.sal__submit_note(p_invoice_id uuid, p_kind text, p_reason text, p_lines jsonb, p_adjusts text) returns jsonb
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
  v_used    bigint;
begin
  if p_kind is null or p_kind not in ('credit', 'debit') then raise exception 'INVALID_INPUT' using detail = 'kind must be credit or debit'; end if;
  if p_adjusts is null or p_adjusts not in ('goods', 'price') or (p_adjusts = 'price' and p_kind <> 'credit') then
    raise exception 'INVALID_INPUT' using detail = 'only a credit note can be price only';
  end if;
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
      if p_adjusts = 'goods' then
        if v_price > il.unit_price_minor then raise exception 'NOTE_EXCEEDS_INVOICE' using detail = 'a credit note cannot credit more per unit than was invoiced'; end if;
        -- sql/129: only notes for goods count against the quantity; a price-only note takes value, not goods
        select coalesce(sum(nl.qty), 0) into v_taken
          from public.sal_note_lines nl join public.sal_notes n on n.org_id = nl.org_id and n.id = nl.note_id
         where nl.org_id = v_org and nl.invoice_line_id = il.id and n.kind = 'credit' and n.adjusts = 'goods' and n.status in ('submitted', 'approved');
        if v_taken + r.qty > il.qty then
          raise exception 'NOTE_EXCEEDS_INVOICE' using detail = format('%s invoiced, %s already credited or waiting, %s requested', il.qty, v_taken, r.qty);
        end if;
      elsif r.price is null or r.price = 0 then
        raise exception 'INVALID_INPUT' using detail = 'a price-only line needs the amount taken off';
      elsif r.qty > il.qty then
        raise exception 'INVALID_INPUT' using detail = 'a price-only line cannot have more than the invoiced quantity';
      end if;
      -- sql/129: all credit notes on a line together never take more than the line was worth (as priced on the invoice)
      select coalesce(sum(round(nl.qty * nl.unit_price_minor)), 0)::bigint into v_used
        from public.sal_note_lines nl join public.sal_notes n on n.org_id = nl.org_id and n.id = nl.note_id
       where nl.org_id = v_org and nl.invoice_line_id = il.id and n.kind = 'credit' and n.status in ('submitted', 'approved');
      if v_used + round(r.qty * v_price) > round(il.qty * il.unit_price_minor) then
        raise exception 'NOTE_EXCEEDS_INVOICE' using detail = format('the line is worth %s; %s already credited or waiting, %s requested',
          round(il.qty * il.unit_price_minor)::bigint, v_used, round(r.qty * v_price)::bigint);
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

  insert into public.sal_notes (id, org_id, number, kind, adjusts, invoice_id, customer_id, currency, reason, total_minor, net_minor, tax_minor, gross_minor, requester_id)
  values (v_id, v_org, v_number, p_kind, p_adjusts, inv.id, inv.customer_id, inv.currency, trim(p_reason), v_net + v_tax, v_net, v_tax, v_net + v_tax, auth.uid());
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
          format('%s %s note for invoice %s: %s minor units (%s before VAT, %s VAT) across %s line(s)', v_number,
                 case when p_adjusts = 'price' then 'price-only credit' else p_kind end, inv.number, v_net + v_tax, v_net, v_tax, jsonb_array_length(v_valid)),
          jsonb_build_object('net_minor', v_net, 'tax_minor', v_tax, 'gross_minor', v_net + v_tax, 'adjusts', p_adjusts));
  return jsonb_build_object('id', v_id, 'number', v_number);
end $$;

revoke all on function public.sal__submit_note(uuid, text, text, jsonb, text) from public, anon, authenticated;

-- The 4-argument function keeps its signature: a note for goods.
create or replace function public.sal_submit_note(p_invoice_id uuid, p_kind text, p_reason text, p_lines jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  return public.sal__submit_note(p_invoice_id, p_kind, p_reason, p_lines, 'goods');
end $$;

-- ---------------------------------------------------------------- 2. a price-only credit note

-- p_lines: [{invoiceLineId, qty, unitPriceMinor}]: unitPriceMinor is the amount taken off each unit (as priced on the invoice: before
-- VAT, or with VAT where the invoice price included it). Same people and approval as any note.
create or replace function public.sal_submit_price_note(p_invoice_id uuid, p_reason text, p_lines jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  return public.sal__submit_note(p_invoice_id, 'credit', p_reason, p_lines, 'price');
end $$;
revoke all on function public.sal_submit_price_note(uuid, text, jsonb) from public, anon;
grant execute on function public.sal_submit_price_note(uuid, text, jsonb) to authenticated;

-- ---------------------------------------------------------------- 3. a discount on the whole invoice

-- An amount (in the invoice's prices: before VAT, or with VAT where its prices included it) or a percent, spread over the lines in
-- proportion to their value; the largest remainders get the leftover piasters, so the parts add up exactly. Each part is stored as the
-- line's own quantity at a lower price when that divides exactly, otherwise as one unit at the whole amount.
create or replace function public.sal_submit_invoice_discount(p_invoice_id uuid, p_reason text, p_amount_minor bigint default null,
  p_percent numeric default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_org   uuid := public.sal__guard(array['owner', 'admin', 'member']);
  inv     public.sal_invoices;
  v_total bigint;
  v_amt   bigint;
  v_lines jsonb := '[]'::jsonb;
  r       record;
begin
  if (p_amount_minor is null) = (p_percent is null) then raise exception 'INVALID_INPUT' using detail = 'give an amount or a percent'; end if;
  if p_amount_minor is not null and p_amount_minor <= 0 then raise exception 'INVALID_INPUT' using detail = 'the amount must be above zero'; end if;
  if p_percent is not null and (p_percent <= 0 or p_percent > 100) then raise exception 'INVALID_INPUT' using detail = 'the percent must be above 0 and at most 100'; end if;
  select * into inv from public.sal_invoices i where i.org_id = v_org and i.id = p_invoice_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  select coalesce(sum(round(l.qty * l.unit_price_minor)), 0)::bigint into v_total from public.sal_invoice_lines l where l.org_id = v_org and l.invoice_id = inv.id;
  if v_total <= 0 then raise exception 'INVALID_STATE' using detail = 'the invoice has no value to discount'; end if;
  v_amt := coalesce(p_amount_minor, round(v_total * p_percent / 100)::bigint);
  if v_amt <= 0 then raise exception 'INVALID_INPUT' using detail = 'the discount rounds to nothing'; end if;
  if v_amt > v_total then raise exception 'NOTE_EXCEEDS_INVOICE' using detail = format('the invoice is worth %s, the discount is %s', v_total, v_amt); end if;

  for r in
    with l as (
      select l.id, l.qty, round(l.qty * l.unit_price_minor)::bigint as v, l.created_at
        from public.sal_invoice_lines l where l.org_id = v_org and l.invoice_id = inv.id),
    b as (select l.*, (v_amt::numeric * l.v / v_total) as exact from l),
    c as (select b.*, floor(b.exact)::bigint as base, b.exact - floor(b.exact) as frac from b),
    d as (select c.*, row_number() over (order by c.frac desc, c.created_at, c.id) as rn, v_amt - sum(c.base) over () as rest from c)
    select d.id, d.qty, d.base + case when d.rn <= d.rest then 1 else 0 end as part from d
  loop
    continue when r.part <= 0;
    if r.qty = trunc(r.qty) and r.part % r.qty::bigint = 0 then
      v_lines := v_lines || jsonb_build_array(jsonb_build_object('invoiceLineId', r.id, 'qty', r.qty, 'unitPriceMinor', r.part / r.qty::bigint));
    elsif r.qty >= 1 then
      v_lines := v_lines || jsonb_build_array(jsonb_build_object('invoiceLineId', r.id, 'qty', 1, 'unitPriceMinor', r.part));
    else
      v_lines := v_lines || jsonb_build_array(jsonb_build_object('invoiceLineId', r.id, 'qty', r.qty, 'unitPriceMinor', greatest(round(r.part / r.qty)::bigint, 1)));
    end if;
  end loop;
  return public.sal__submit_note(inv.id, 'credit', p_reason, v_lines, 'price');
end $$;
revoke all on function public.sal_submit_invoice_discount(uuid, text, bigint, numeric) from public, anon;
grant execute on function public.sal_submit_invoice_discount(uuid, text, bigint, numeric) to authenticated;

-- ---------------------------------------------------------------- 4. posting a price-only note (sql/086's acc__post_note)

create or replace function public.acc__post_note(p_org uuid, p_id uuid, p_backfill boolean default false) returns uuid
language plpgsql security definer set search_path = public as $$
declare n public.sal_notes; v_lines jsonb; v_role text;
begin
  select * into n from public.sal_notes where org_id = p_org and id = p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  if n.status <> 'approved' or n.gross_minor = 0 then return null; end if;
  if n.kind = 'credit' then
    -- sql/129: a price-only note is a discount (413, role sales_discounts); a company whose chart has no such account keeps 412
    v_role := case when n.adjusts = 'price' and exists (select 1 from public.acc_account_roles r where r.org_id = p_org and r.role_key = 'sales_discounts' and r.account_id is not null)
                   then 'sales_discounts' else 'sales_returns' end;
    v_lines := jsonb_build_array(
      jsonb_build_object('role', v_role, 'debit', n.net_minor, 'partyType', 'customer', 'partyId', n.customer_id),
      jsonb_build_object('role', 'output_vat', 'debit', n.tax_minor),
      jsonb_build_object('role', 'receivables', 'credit', n.gross_minor, 'partyType', 'customer', 'partyId', n.customer_id));
  else
    v_lines := jsonb_build_array(
      jsonb_build_object('role', 'receivables', 'debit', n.gross_minor, 'partyType', 'customer', 'partyId', n.customer_id),
      jsonb_build_object('role', 'sales_revenue', 'credit', n.net_minor, 'partyType', 'customer', 'partyId', n.customer_id),
      jsonb_build_object('role', 'output_vat', 'credit', n.tax_minor));
  end if;
  return public.acc__post(p_org, public.acc__local_date(p_org, coalesce(n.decided_at, now())), n.currency, 'sales_note', n.id::text,
    case when n.kind = 'credit' then 'credited' else 'debited' end, initcap(n.kind) || ' note ' || n.number, v_lines, p_backfill);
end $$;
revoke all on function public.acc__post_note(uuid, uuid, boolean) from public, anon, authenticated;

-- ---------------------------------------------------------------- 5. the sales forecast (sql/114's rpt_sales_forecast)

create or replace function public.rpt_sales_forecast(p_by text default 'item', p_horizon int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  c       record;
  v_tz    text;
  v_today date;
begin
  select * into c from public.rpt__caller();
  if p_by is null or p_by not in ('item', 'customer') then raise exception 'INVALID_INPUT' using detail = 'by item or by customer'; end if;
  if p_horizon is null or p_horizon not in (30, 60, 90) then raise exception 'INVALID_INPUT' using detail = 'the next 30, 60 or 90 days'; end if;
  if not exists (select 1 from public.org_modules m where m.org_id = c.org and m.module_key = 'sales' and m.disabled_at is null) then
    raise exception 'MODULE_DISABLED';
  end if;
  v_tz := coalesce((select o.timezone from public.organizations o where o.id = c.org), 'UTC');
  v_today := (now() at time zone v_tz)::date;

  return (
    with lines as (
      -- issued invoices in the last 90 days
      select case when p_by = 'item' then ol.item_id else i.customer_id end as subj, i.currency::text as cur, i.invoice_date as d,
             i.id as inv, l.qty, l.net_minor
        from public.sal_invoice_lines l
        join public.sal_invoices i on i.org_id = l.org_id and i.id = l.invoice_id
        join public.sal_order_lines ol on ol.org_id = l.org_id and ol.id = l.order_line_id
       where l.org_id = c.org and i.status = 'issued' and i.invoice_date > v_today - 90 and i.invoice_date <= v_today
      union all
      -- approved credit notes decided in the last 90 days: taken off
      select case when p_by = 'item' then ol.item_id else i.customer_id end, n.currency::text, (n.decided_at at time zone v_tz)::date,
             null::uuid, case when n.adjusts = 'price' then 0 else -nl.qty end, -nl.net_minor
        from public.sal_note_lines nl
        join public.sal_notes n on n.org_id = nl.org_id and n.id = nl.note_id
        join public.sal_invoice_lines l on l.org_id = nl.org_id and l.id = nl.invoice_line_id
        join public.sal_invoices i on i.org_id = l.org_id and i.id = l.invoice_id
        join public.sal_order_lines ol on ol.org_id = l.org_id and ol.id = l.order_line_id
       where nl.org_id = c.org and n.kind = 'credit' and n.status = 'approved' and n.decided_at is not null
         and (n.decided_at at time zone v_tz)::date > v_today - 90 and (n.decided_at at time zone v_tz)::date <= v_today
    ), banded as (
      select l.*, case when l.d > v_today - 30 then 1 when l.d > v_today - 60 then 2 else 3 end as band from lines l
    ), per_subject as (
      select b.subj,
             sum(b.qty) filter (where b.band = 1) as q1, sum(b.qty) filter (where b.band = 2) as q2, sum(b.qty) filter (where b.band = 3) as q3,
             count(distinct b.inv) as invoices,
             v_today - min(b.d) filter (where b.inv is not null) as history_days
        from banded b group by b.subj
      having count(b.inv) > 0
    ), per_cur as (
      select b.subj, b.cur,
             coalesce(sum(b.net_minor) filter (where b.band = 1), 0) as v1, coalesce(sum(b.net_minor) filter (where b.band = 2), 0) as v2,
             coalesce(sum(b.net_minor) filter (where b.band = 3), 0) as v3, coalesce(sum(b.net_minor), 0) as vt
        from banded b group by b.subj, b.cur
    ), main_cur as (
      select distinct on (pc.subj) pc.subj, pc.v1, pc.v3 from per_cur pc order by pc.subj, pc.vt desc, pc.cur
    ), calc as (
      select s.subj, coalesce(s.q1, 0) as q1, coalesce(s.q2, 0) as q2, coalesce(s.q3, 0) as q3, s.invoices, coalesce(s.history_days, 0) as history_days,
             (0.5 * coalesce(s.q1, 0) + 0.3 * coalesce(s.q2, 0) + 0.2 * coalesce(s.q3, 0)) / 30.0 as qrate,
             case when p_by = 'item' then coalesce(s.q1, 0) else mc.v1 end as t1,
             case when p_by = 'item' then coalesce(s.q3, 0) else mc.v3 end as t3
        from per_subject s left join main_cur mc on mc.subj = s.subj
    ), rows as (
      select k.*,
             case when k.t1 > 0 and k.t3 <= 0 then 'up'
                  when k.t1 > k.t3 * 1.1 then 'up'
                  when k.t1 < k.t3 * 0.9 then 'down'
                  else 'flat' end as trend,
             case when k.invoices >= 8 and k.history_days >= 60 then 'good' else 'thin' end as confidence
        from calc k
       -- sql/114: at most the 500 subjects with the most sales
       order by (select max(pc.vt) from per_cur pc where pc.subj = k.subj) desc nulls last, k.subj
       limit 500
    )
    select jsonb_build_object(
      'asOf', v_today, 'by', p_by, 'horizon', p_horizon, 'limited', (select count(*) from calc) > 500,
      'rows', coalesce(jsonb_agg(jsonb_build_object(
        'id', r.subj,
        'code', case when p_by = 'item' then it.sku else cu.code end,
        'name', case when p_by = 'item' then it.name else cu.name end,
        'nameAr', case when p_by = 'item' then it.name_ar end,
        'uom', case when p_by = 'item' then it.uom end,
        'qtyLast30', case when p_by = 'item' then r.q1 end,
        'qtyPrev30', case when p_by = 'item' then r.q2 end,
        'qtyOldest30', case when p_by = 'item' then r.q3 end,
        'dailyQty', case when p_by = 'item' then round(r.qrate, 4) end,
        'forecastQty', case when p_by = 'item' then round(greatest(r.qrate, 0) * p_horizon, 3) end,
        'invoices', r.invoices, 'historyDays', r.history_days, 'trend', r.trend, 'confidence', r.confidence,
        'values', (select jsonb_agg(jsonb_build_object(
                            'currency', pc.cur, 'last30Minor', pc.v1, 'prev30Minor', pc.v2, 'oldest30Minor', pc.v3,
                            'dailyMinor', round((0.5 * pc.v1 + 0.3 * pc.v2 + 0.2 * pc.v3) / 30.0),
                            'forecastMinor', greatest(round((0.5 * pc.v1 + 0.3 * pc.v2 + 0.2 * pc.v3) / 30.0 * p_horizon), 0))
                          order by pc.vt desc, pc.cur)
                     from per_cur pc where pc.subj = r.subj))
        order by (select max(pc.vt) from per_cur pc where pc.subj = r.subj) desc nulls last, r.subj), '[]'::jsonb))
      from rows r
      left join public.inv_items it on p_by = 'item' and it.org_id = c.org and it.id = r.subj
      left join public.sal_customers cu on p_by = 'customer' and cu.org_id = c.org and cu.id = r.subj
  );
end $$;

commit;

-- ---------------------------------------------------------------- read-only checks
select
  exists (select 1 from information_schema.columns where table_name = 'sal_notes' and column_name = 'adjusts') as adjusts_column,
  (select count(*) from public.sal_notes where adjusts <> 'goods') as price_notes,
  has_function_privilege('authenticated', 'public.sal_submit_invoice_discount(uuid, text, bigint, numeric)', 'execute') as discount_callable,
  not has_function_privilege('authenticated', 'public.sal__submit_note(uuid, text, text, jsonb, text)', 'execute') as inner_closed;
