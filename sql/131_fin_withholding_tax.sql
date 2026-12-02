-- sql/131_fin_withholding_tax.sql
-- Withholding tax (WHT; accounting plan job 2; Ben's answers of 2 Dec 2026: Q5 each payment deducts its share, Q6 the category on the
-- supplier and the bill can override it). Grant's numbers are seed data and settings, never code.
--  1. Settings: organizations.settings wht_on and wht_threshold_minor (default 30000 = EGP 300). WHT rates are tax_rates of type T4
--     (ETA sub-types W001-W016); switching WHT on adds 1% contracting, 1% supplies, 3% services and 5% commissions when the company
--     has none. fin_set_wht, fin_wht_settings, fin_save_wht_rate, fin_remove_wht_rate.
--  2. pur_suppliers.wht_rate_id (null = not subject) and pur_set_supplier_wht; pur_supplier_invoices.wht_override / wht_rate_id and
--     pur_set_bill_wht (only before the bill's first payment). pur__bill_wht: the bill's WHT = net (with approved notes) x rate, when the
--     net is over the threshold.
--  3. fin_payments: wht_minor, wht_base_minor, wht_rate, wht_rate_id, wht_certificate. amount_minor stays what the payment settles on
--     its document (cash + WHT), so every "amount owed" stays as it is; the cash is amount_minor - wht_minor. fin_record_payment keeps
--     its signature and calls fin__record_payment (sql/094's body): a supplier-bill payment keeps back its share of the WHT, worked out
--     by the database. fin_record_receipt_wht: a customer receipt with the tax the customer withheld and its certificate number.
--  4. acc__post_payment (from sql/051): Cr WHT payable (2873) on a supplier payment; Dr WHT deducted by customers (1813) on a receipt.
--  5. fin_wht_remittances: WHT paid to the Tax Authority for a quarter (append-only, RLS, audited, posted Dr 2873 / Cr cash or bank);
--     fin_pay_wht.
--  6. fin_wht_report: the quarter's report (per supplier and per rate; what customers withheld, with certificates; paid; still owed).
-- Depends on sql/001-130. Rerun-safe. Then run sql/tests/128_fin_withholding_tax.sql.

begin;

-- ---------------------------------------------------------------- columns

alter table public.pur_suppliers add column if not exists wht_rate_id uuid;
alter table public.pur_supplier_invoices add column if not exists wht_override boolean not null default false;
alter table public.pur_supplier_invoices add column if not exists wht_rate_id uuid;
alter table public.fin_payments add column if not exists wht_minor bigint not null default 0;
alter table public.fin_payments add column if not exists wht_base_minor bigint not null default 0;
alter table public.fin_payments add column if not exists wht_rate numeric(8, 5);
alter table public.fin_payments add column if not exists wht_rate_id uuid;
alter table public.fin_payments add column if not exists wht_certificate text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'pur_suppliers_wht_rate_fk') then
    alter table public.pur_suppliers add constraint pur_suppliers_wht_rate_fk foreign key (org_id, wht_rate_id) references public.tax_rates (org_id, id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'pur_supplier_invoices_wht_rate_fk') then
    alter table public.pur_supplier_invoices add constraint pur_supplier_invoices_wht_rate_fk foreign key (org_id, wht_rate_id) references public.tax_rates (org_id, id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'pur_supplier_invoices_wht_chk') then
    alter table public.pur_supplier_invoices add constraint pur_supplier_invoices_wht_chk check (wht_override or wht_rate_id is null);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'fin_payments_wht_rate_fk') then
    alter table public.fin_payments add constraint fin_payments_wht_rate_fk foreign key (org_id, wht_rate_id) references public.tax_rates (org_id, id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'fin_payments_wht_chk') then
    alter table public.fin_payments add constraint fin_payments_wht_chk
      check (wht_minor >= 0 and wht_minor <= amount_minor and wht_base_minor >= 0
             and (wht_certificate is null or length(wht_certificate) between 1 and 100)
             and (wht_certificate is null or (direction = 'in' and wht_minor > 0)));
  end if;
end $$;
-- These tables are granted whole (no column grants), so the new columns are readable as the rest; checked at the end.

-- ---------------------------------------------------------------- 1. settings and rates

create or replace function public.fin__wht_on(p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((o.settings ->> 'wht_on')::boolean, false) from public.organizations o where o.id = p_org;
$$;
revoke all on function public.fin__wht_on(uuid) from public, anon, authenticated;

create or replace function public.fin__wht_threshold(p_org uuid) returns bigint
language sql stable security definer set search_path = public as $$
  select coalesce((o.settings ->> 'wht_threshold_minor')::bigint, 30000) from public.organizations o where o.id = p_org;
$$;
revoke all on function public.fin__wht_threshold(uuid) from public, anon, authenticated;

-- What the WHT screens need: read by any member (the supplier form shows the rates).
create or replace function public.fin_wht_settings() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_org uuid := public.require_org_role(array['owner', 'admin', 'member']);
begin
  return jsonb_build_object('on', public.fin__wht_on(v_org), 'thresholdMinor', public.fin__wht_threshold(v_org),
    'rates', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'subType', r.sub_type, 'rate', r.rate, 'label', r.label, 'name', s.description) order by r.rate, r.label)
                         from public.tax_rates r join public.eta_tax_subtypes s on s.tax_type = r.tax_type and s.sub_type = r.sub_type
                        where r.org_id = v_org and r.tax_type = 'T4' and r.deleted_at is null), '[]'::jsonb),
    'subTypes', coalesce((select jsonb_agg(jsonb_build_object('subType', s.sub_type, 'name', s.description) order by s.sub_type)
                            from public.eta_tax_subtypes s where s.tax_type = 'T4'), '[]'::jsonb));
end $$;
revoke all on function public.fin_wht_settings() from public, anon;
grant execute on function public.fin_wht_settings() to authenticated;

-- Switch WHT on or off and set the threshold. On, with no WHT rates yet: Grant's four rates are added (the company can change them).
create or replace function public.fin_set_wht(p_on boolean, p_threshold_minor bigint default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_org uuid := public.fin__guard(); v_before jsonb; v_added int := 0; r record;
begin
  if p_on is null or (p_threshold_minor is not null and (p_threshold_minor < 0 or p_threshold_minor > 1000000000000)) then
    raise exception 'INVALID_INPUT' using detail = 'on or off, and a threshold that is not negative';
  end if;
  select jsonb_build_object('on', public.fin__wht_on(v_org), 'thresholdMinor', public.fin__wht_threshold(v_org)) into v_before;
  update public.organizations o
     set settings = coalesce(o.settings, '{}'::jsonb) || jsonb_build_object('wht_on', p_on,
                      'wht_threshold_minor', coalesce(p_threshold_minor, public.fin__wht_threshold(v_org)))
   where o.id = v_org;
  if p_on and not exists (select 1 from public.tax_rates t where t.org_id = v_org and t.tax_type = 'T4' and t.deleted_at is null) then
    for r in select * from (values ('W001', 1::numeric, 'WHT 1% contracting'), ('W002', 1, 'WHT 1% supplies'), ('W004', 3, 'WHT 3% services'),
                                   ('W006', 5, 'WHT 5% commissions')) v(sub, rate, label) loop
      continue when exists (select 1 from public.tax_rates t where t.org_id = v_org and lower(t.label) = lower(r.label) and t.deleted_at is null);
      insert into public.tax_rates (org_id, tax_type, sub_type, rate, label) values (v_org, 'T4', r.sub, r.rate, r.label);
      v_added := v_added + 1;
    end loop;
  end if;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, before, after)
  values (v_org, auth.uid(), 'finance.wht.settings', 'organization', v_org::text,
          format('Withholding tax %s, threshold %s minor units%s', case when p_on then 'on' else 'off' end,
                 coalesce(p_threshold_minor, public.fin__wht_threshold(v_org)), case when v_added > 0 then format('; %s standard rates added', v_added) else '' end),
          v_before, jsonb_build_object('on', p_on, 'thresholdMinor', public.fin__wht_threshold(v_org)));
  return public.fin_wht_settings();
end $$;
revoke all on function public.fin_set_wht(boolean, bigint) from public, anon;
grant execute on function public.fin_set_wht(boolean, bigint) to authenticated;

create or replace function public.fin_save_wht_rate(p_id uuid, p_sub_type text, p_rate numeric, p_label text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_org uuid := public.fin__guard(); v_id uuid; v_before public.tax_rates;
begin
  if not exists (select 1 from public.eta_tax_subtypes s where s.tax_type = 'T4' and s.sub_type = p_sub_type) then
    raise exception 'INVALID_INPUT' using detail = 'choose an ETA withholding sub-type (W001-W016)';
  end if;
  if p_rate is null or p_rate <= 0 or p_rate > 100 or length(trim(coalesce(p_label, ''))) not between 1 and 100 then
    raise exception 'INVALID_INPUT' using detail = 'a rate above 0 and up to 100, and a name, are required';
  end if;
  if p_id is not null then
    select * into v_before from public.tax_rates r where r.org_id = v_org and r.id = p_id and r.deleted_at is null for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    if v_before.tax_type <> 'T4' then raise exception 'INVALID_INPUT' using detail = 'only withholding tax rates are changed here'; end if;
  end if;
  if exists (select 1 from public.tax_rates r where r.org_id = v_org and lower(r.label) = lower(trim(p_label)) and r.deleted_at is null and r.id is distinct from p_id) then
    raise exception 'INVALID_INPUT' using detail = 'another rate already has that name';
  end if;
  if p_id is null then
    insert into public.tax_rates (org_id, tax_type, sub_type, rate, label) values (v_org, 'T4', p_sub_type, p_rate, trim(p_label)) returning id into v_id;
  else
    update public.tax_rates r set sub_type = p_sub_type, rate = p_rate, label = trim(p_label) where r.id = p_id returning r.id into v_id;
  end if;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, before, after)
  values (v_org, auth.uid(), case when p_id is null then 'tax.wht_rate.created' else 'tax.wht_rate.updated' end, 'tax_rate', v_id::text,
          format('%s: withholding %s at %s%% (payments already made keep their own rate)', trim(p_label), p_sub_type, trim_scale(p_rate)),
          case when p_id is null then null else jsonb_build_object('sub_type', v_before.sub_type, 'rate', v_before.rate, 'label', v_before.label) end,
          jsonb_build_object('sub_type', p_sub_type, 'rate', p_rate, 'label', trim(p_label)));
  return v_id;
end $$;
revoke all on function public.fin_save_wht_rate(uuid, text, numeric, text) from public, anon;
grant execute on function public.fin_save_wht_rate(uuid, text, numeric, text) to authenticated;

create or replace function public.fin_remove_wht_rate(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_org uuid := public.fin__guard(); r public.tax_rates;
begin
  select * into r from public.tax_rates x where x.org_id = v_org and x.id = p_id and x.deleted_at is null for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if r.tax_type <> 'T4' then raise exception 'INVALID_INPUT' using detail = 'only withholding tax rates are removed here'; end if;
  if exists (select 1 from public.pur_suppliers s where s.org_id = v_org and s.wht_rate_id = r.id and s.deleted_at is null) then
    raise exception 'IN_USE' using detail = 'suppliers still use this rate: give them another rate first';
  end if;
  update public.tax_rates set deleted_at = now() where id = r.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
  values (v_org, auth.uid(), 'tax.wht_rate.removed', 'tax_rate', r.id::text, format('%s removed (payments already made keep their own rate)', r.label));
end $$;
revoke all on function public.fin_remove_wht_rate(uuid) from public, anon;
grant execute on function public.fin_remove_wht_rate(uuid) to authenticated;

-- ---------------------------------------------------------------- 2. supplier and bill

create or replace function public.fin__wht_rate_ok(p_org uuid, p_rate_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p_rate_id is null or exists (select 1 from public.tax_rates t where t.org_id = p_org and t.id = p_rate_id and t.tax_type = 'T4' and t.deleted_at is null);
$$;
revoke all on function public.fin__wht_rate_ok(uuid, uuid) from public, anon, authenticated;

-- The supplier's WHT rate (Q6); null = not subject.
create or replace function public.pur_set_supplier_wht(p_supplier_id uuid, p_rate_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_org uuid := public.pur__guard(array['owner', 'admin']); s public.pur_suppliers;
begin
  select * into s from public.pur_suppliers x where x.org_id = v_org and x.id = p_supplier_id and x.deleted_at is null for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if not public.fin__wht_rate_ok(v_org, p_rate_id) then raise exception 'INVALID_INPUT' using detail = 'choose a withholding tax rate of this company'; end if;
  update public.pur_suppliers set wht_rate_id = p_rate_id where id = s.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, before, after)
  values (v_org, auth.uid(), 'purchasing.supplier.wht', 'supplier', s.id::text,
          format('%s: withholding tax %s', s.name, coalesce((select label from public.tax_rates where id = p_rate_id), 'not subject')),
          jsonb_build_object('wht_rate_id', s.wht_rate_id), jsonb_build_object('wht_rate_id', p_rate_id));
end $$;
revoke all on function public.pur_set_supplier_wht(uuid, uuid) from public, anon;
grant execute on function public.pur_set_supplier_wht(uuid, uuid) to authenticated;

-- A bill's own WHT (Q6): p_choice 'supplier' (the supplier's rate), 'none', or a rate id. Only before the bill's first payment.
create or replace function public.pur_set_bill_wht(p_bill_id uuid, p_choice text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_org uuid := public.pur__guard(array['owner', 'admin']); b public.pur_supplier_invoices; v_rate uuid; v_over boolean;
begin
  select * into b from public.pur_supplier_invoices x where x.org_id = v_org and x.id = p_bill_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if exists (select 1 from public.fin_payments p where p.org_id = v_org and p.supplier_invoice_id = b.id and p.status = 'recorded') then
    raise exception 'INVALID_STATE' using detail = 'the bill already has a payment: its withholding tax can no longer change';
  end if;
  if p_choice = 'supplier' then v_over := false; v_rate := null;
  elsif p_choice = 'none' then v_over := true; v_rate := null;
  else
    begin v_rate := p_choice::uuid; exception when others then raise exception 'INVALID_INPUT' using detail = 'supplier, none or a rate id'; end;
    if v_rate is null or not public.fin__wht_rate_ok(v_org, v_rate) then raise exception 'INVALID_INPUT' using detail = 'choose a withholding tax rate of this company'; end if;
    v_over := true;
  end if;
  update public.pur_supplier_invoices set wht_override = v_over, wht_rate_id = v_rate where id = b.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, before, after)
  values (v_org, auth.uid(), 'purchasing.supplier_invoice.wht', 'supplier_invoice', b.id::text,
          format('Bill %s: withholding tax %s', b.number, case when not v_over then 'as the supplier' when v_rate is null then 'none' else (select label from public.tax_rates where id = v_rate) end),
          jsonb_build_object('wht_override', b.wht_override, 'wht_rate_id', b.wht_rate_id), jsonb_build_object('wht_override', v_over, 'wht_rate_id', v_rate));
  return public.pur__bill_wht(v_org, b.id);
end $$;

-- A bill's WHT: the rate (the bill's own, else the supplier's), the base (net before VAT, with approved supplier notes) and the WHT
-- when WHT is on and the base is over the threshold.
create or replace function public.pur__bill_wht(p_org uuid, p_bill_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare b public.pur_supplier_invoices; v_rate_id uuid; t public.tax_rates; v_base bigint; v_thr bigint := public.fin__wht_threshold(p_org); v_on boolean := public.fin__wht_on(p_org);
begin
  select * into b from public.pur_supplier_invoices where org_id = p_org and id = p_bill_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  v_rate_id := case when b.wht_override then b.wht_rate_id else (select s.wht_rate_id from public.pur_suppliers s where s.org_id = p_org and s.id = b.supplier_id) end;
  select * into t from public.tax_rates where org_id = p_org and id = v_rate_id;
  v_base := b.net_minor + coalesce((select sum(case when n.kind = 'debit' then n.net_minor else -n.net_minor end) from public.pur_notes n
                                     where n.org_id = p_org and n.bill_id = b.id and n.status = 'approved'), 0);
  return jsonb_build_object('on', v_on, 'source', case when b.wht_override then 'bill' else 'supplier' end,
    'rateId', t.id, 'rate', t.rate, 'label', t.label, 'baseMinor', v_base, 'thresholdMinor', v_thr,
    'whtMinor', case when v_on and t.id is not null and v_base > v_thr then round(v_base * t.rate / 100)::bigint else 0 end,
    'paidWhtMinor', (select coalesce(sum(p.wht_minor), 0) from public.fin_payments p where p.org_id = p_org and p.supplier_invoice_id = b.id and p.status = 'recorded'));
end $$;
revoke all on function public.pur__bill_wht(uuid, uuid) from public, anon, authenticated;
revoke all on function public.pur_set_bill_wht(uuid, text) from public, anon;
grant execute on function public.pur_set_bill_wht(uuid, text) to authenticated;

create or replace function public.pur_bill_wht(p_bill_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_org uuid := public.pur__guard(array['owner', 'admin', 'member']);
begin
  return public.pur__bill_wht(v_org, p_bill_id);
end $$;
revoke all on function public.pur_bill_wht(uuid) from public, anon;
grant execute on function public.pur_bill_wht(uuid) to authenticated;

-- ---------------------------------------------------------------- 3. payments (sql/094's fin_record_payment, as an internal function)

create or replace function public.fin__record_payment(p_direction text, p_amount_minor bigint, p_paid_on date, p_method text,
  p_customer_invoice_id uuid, p_supplier_invoice_id uuid, p_expense_id uuid, p_note text, p_treasury_account_id uuid,
  p_wht_in bigint, p_certificate text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_org uuid := public.fin__guard();
  v_cur char(3); v_total bigint; v_paid bigint; v_id uuid; v_no text; v_via text;
  -- sql/131: withholding tax. p_amount_minor is the cash; the payment stores what it settles (cash + WHT) in amount_minor.
  v_wht bigint := 0; v_base bigint := 0; v_rate numeric; v_rate_id uuid; w jsonb; v_w bigint; v_wht_done bigint; v_left bigint; v_cash_left bigint;
  v_cert text := nullif(trim(coalesce(p_certificate, '')), '');
begin
  if p_amount_minor is null or p_amount_minor < 0 or (p_amount_minor = 0 and coalesce(p_wht_in, 0) = 0) or p_paid_on is null
     or p_method not in ('cash', 'bank', 'card', 'cheque', 'other') then raise exception 'INVALID_INPUT'; end if;
  if coalesce(p_wht_in, 0) < 0 or (coalesce(p_wht_in, 0) > 0 and (p_direction <> 'in' or v_cert is null)) or length(coalesce(v_cert, '')) > 100 then
    raise exception 'INVALID_INPUT' using detail = 'tax withheld by a customer needs the certificate number (up to 100 characters)';
  end if;

  if p_direction = 'in' then
    if p_customer_invoice_id is null or p_supplier_invoice_id is not null or p_expense_id is not null then raise exception 'INVALID_INPUT'; end if;
    select i.currency into v_cur from public.sal_invoices i where i.org_id = v_org and i.id = p_customer_invoice_id and i.status = 'issued' for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    v_total := public.sal__invoice_due(v_org, p_customer_invoice_id);   -- gross, net of approved notes (sql/086)
    select coalesce(sum(amount_minor), 0) into v_paid from public.fin_payments where org_id = v_org and customer_invoice_id = p_customer_invoice_id and status = 'recorded';
  elsif p_direction = 'out' then
    if ((p_supplier_invoice_id is not null)::int + (p_expense_id is not null)::int) <> 1 or p_customer_invoice_id is not null then raise exception 'INVALID_INPUT'; end if;
    if p_supplier_invoice_id is not null then
      select i.currency into v_cur from public.pur_supplier_invoices i where i.org_id = v_org and i.id = p_supplier_invoice_id for update;
      if not found then raise exception 'NOT_FOUND'; end if;
      v_total := public.pur__bill_due(v_org, p_supplier_invoice_id);   -- gross net of approved supplier notes (sql/094)
      select coalesce(sum(amount_minor), 0) into v_paid from public.fin_payments where org_id = v_org and supplier_invoice_id = p_supplier_invoice_id and status = 'recorded';
    else
      select e.currency, e.amount_minor into v_cur, v_total from public.fin_expenses e where e.org_id = v_org and e.id = p_expense_id and e.status = 'recorded' for update;
      if not found then raise exception 'NOT_FOUND'; end if;
      select coalesce(sum(amount_minor), 0) into v_paid from public.fin_payments where org_id = v_org and expense_id = p_expense_id and status = 'recorded';
    end if;
  else
    raise exception 'INVALID_INPUT';
  end if;

  -- sql/131: the WHT on a supplier bill, deducted pro rata on each payment (Q5); the payment that clears the bill takes the rest
  if p_supplier_invoice_id is not null then
    w := public.pur__bill_wht(v_org, p_supplier_invoice_id);
    v_w := (w ->> 'whtMinor')::bigint;
    if v_w > 0 then
      select coalesce(sum(wht_minor), 0) into v_wht_done from public.fin_payments where org_id = v_org and supplier_invoice_id = p_supplier_invoice_id and status = 'recorded';
      v_left := v_total - v_paid;
      v_cash_left := v_left - greatest(v_w - v_wht_done, 0);
      if p_amount_minor > v_cash_left then
        raise exception 'OVERPAYMENT' using detail = format('%s is left to pay in cash after %s withholding tax', greatest(v_cash_left, 0), greatest(v_w - v_wht_done, 0));
      end if;
      v_wht := case when p_amount_minor = v_cash_left then greatest(v_w - v_wht_done, 0)
                    else least(round(greatest(v_w - v_wht_done, 0)::numeric * p_amount_minor / v_cash_left)::bigint, greatest(v_w - v_wht_done, 0)) end;
      v_base := round((w ->> 'baseMinor')::numeric * v_wht / v_w)::bigint;
      v_rate := (w ->> 'rate')::numeric; v_rate_id := (w ->> 'rateId')::uuid;
    end if;
  elsif coalesce(p_wht_in, 0) > 0 then
    v_wht := p_wht_in;
  end if;

  if v_paid + p_amount_minor + v_wht > v_total then raise exception 'OVERPAYMENT'; end if;

  v_no := public.fin__next(v_org, 'payment', 'PAY-');
  insert into public.fin_payments (org_id, number, direction, amount_minor, currency, paid_on, method, customer_invoice_id, supplier_invoice_id, expense_id, note, created_by, treasury_account_id,
                                   wht_minor, wht_base_minor, wht_rate, wht_rate_id, wht_certificate)
  values (v_org, v_no, p_direction, p_amount_minor + v_wht, v_cur, p_paid_on, p_method, p_customer_invoice_id, p_supplier_invoice_id, p_expense_id, nullif(trim(p_note), ''), auth.uid(), p_treasury_account_id,
          v_wht, v_base, v_rate, v_rate_id, case when p_direction = 'in' then v_cert end)
  returning id into v_id;
  select ' via ' || code into v_via from public.trs_accounts where org_id = v_org and id = p_treasury_account_id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
  values (v_org, auth.uid(), 'finance.payment.recorded', 'finance_payment', v_id::text,
          format('%s %s: %s minor units %s by %s%s%s', v_no, case p_direction when 'in' then 'received' else 'paid' end, p_amount_minor, v_cur, p_method, coalesce(v_via, ''),
                 case when v_wht = 0 then '' when p_direction = 'out' then format('; %s withholding tax kept back (settles %s)', v_wht, p_amount_minor + v_wht)
                      else format('; %s withholding tax deducted by the customer, certificate %s (settles %s)', v_wht, v_cert, p_amount_minor + v_wht) end));
  return jsonb_build_object('id', v_id, 'number', v_no, 'cashMinor', p_amount_minor, 'whtMinor', v_wht, 'amountMinor', p_amount_minor + v_wht);
end $$;
revoke all on function public.fin__record_payment(text, bigint, date, text, uuid, uuid, uuid, text, uuid, bigint, text) from public, anon, authenticated;

-- Same signature as before (the API and older callers): no customer WHT; a supplier-bill payment keeps back its WHT share.
create or replace function public.fin_record_payment(p_direction text, p_amount_minor bigint, p_paid_on date, p_method text,
  p_customer_invoice_id uuid default null, p_supplier_invoice_id uuid default null, p_expense_id uuid default null, p_note text default null,
  p_treasury_account_id uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  return public.fin__record_payment(p_direction, p_amount_minor, p_paid_on, p_method, p_customer_invoice_id, p_supplier_invoice_id, p_expense_id,
                                    p_note, p_treasury_account_id, 0, null);
end $$;
revoke all on function public.fin_record_payment(text, bigint, date, text, uuid, uuid, uuid, text, uuid) from public, anon;
grant execute on function public.fin_record_payment(text, bigint, date, text, uuid, uuid, uuid, text, uuid) to authenticated;

-- A customer receipt where the customer kept back withholding tax and sent a certificate. p_cash_minor may be 0 (the certificate alone).
create or replace function public.fin_record_receipt_wht(p_invoice_id uuid, p_cash_minor bigint, p_wht_minor bigint, p_certificate text,
  p_paid_on date, p_method text, p_note text default null, p_treasury_account_id uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if p_wht_minor is null or p_wht_minor <= 0 then raise exception 'INVALID_INPUT' using detail = 'the tax withheld must be above zero'; end if;
  return public.fin__record_payment('in', p_cash_minor, p_paid_on, p_method, p_invoice_id, null, null, p_note, p_treasury_account_id, p_wht_minor, p_certificate);
end $$;
revoke all on function public.fin_record_receipt_wht(uuid, bigint, bigint, text, date, text, text, uuid) from public, anon;
grant execute on function public.fin_record_receipt_wht(uuid, bigint, bigint, text, date, text, text, uuid) to authenticated;

-- ---------------------------------------------------------------- 4. posting (sql/051's acc__post_payment)

create or replace function public.acc__post_payment(p_org uuid, p_id uuid, p_backfill boolean default false) returns uuid
language plpgsql security definer set search_path = public as $$
declare p public.fin_payments; v_money jsonb; v_other jsonb; v_party uuid; e public.fin_expenses; v_ledger uuid;
begin
  select * into p from public.fin_payments where org_id = p_org and id = p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p.method = 'other' and length(trim(coalesce(p.note, ''))) = 0 and not p_backfill then
    raise exception 'NOTE_REQUIRED' using detail = 'a payment by "other" needs a note saying what it was';
  end if;
  if p.treasury_account_id is not null then
    select ledger_account_id into v_ledger from public.trs_accounts where org_id = p_org and id = p.treasury_account_id;
    v_money := jsonb_build_object('account', v_ledger);
  else
    v_money := jsonb_build_object('role', public.acc__method_role(p.method, p.direction));
  end if;
  if p.direction = 'in' then
    select i.customer_id into v_party from public.sal_invoices i where i.org_id = p_org and i.id = p.customer_invoice_id;
    v_other := jsonb_build_object('role', 'receivables', 'partyType', 'customer', 'partyId', v_party);
    return public.acc__post(p_org, p.paid_on, p.currency, 'payment', p.id::text, 'paid_in', 'Payment ' || p.number,
      jsonb_build_array(v_money || jsonb_build_object('debit', p.amount_minor - p.wht_minor),
                        jsonb_build_object('role', 'wht_receivable', 'debit', p.wht_minor, 'partyType', 'customer', 'partyId', v_party, 'memo', 'Tax withheld by the customer, certificate ' || coalesce(p.wht_certificate, '')),
                        v_other || jsonb_build_object('credit', p.amount_minor)), p_backfill);
  end if;
  if p.supplier_invoice_id is not null then
    select si.supplier_id into v_party from public.pur_supplier_invoices si where si.org_id = p_org and si.id = p.supplier_invoice_id;
    v_other := jsonb_build_object('role', 'payables', 'partyType', 'supplier', 'partyId', v_party);
  else
    select * into e from public.fin_expenses where org_id = p_org and id = p.expense_id;
    v_other := case when e.supplier_id is not null then jsonb_build_object('role', 'payables', 'partyType', 'supplier', 'partyId', e.supplier_id)
                    else jsonb_build_object('role', 'expense_payables') end;
  end if;
  return public.acc__post(p_org, p.paid_on, p.currency, 'payment', p.id::text, 'paid_out', 'Payment ' || p.number,
    jsonb_build_array(v_other || jsonb_build_object('debit', p.amount_minor), v_money || jsonb_build_object('credit', p.amount_minor - p.wht_minor),
                      jsonb_build_object('role', 'wht_payable', 'credit', p.wht_minor, 'partyType', 'supplier', 'partyId', v_party, 'memo', 'Withholding tax kept back')), p_backfill);
end $$;
revoke all on function public.acc__post_payment(uuid, uuid, boolean) from public, anon, authenticated;

-- ---------------------------------------------------------------- 5. paying the Tax Authority

create table if not exists public.fin_wht_remittances (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references public.organizations(id),
  number              text not null,
  period_start        date not null check (extract(day from period_start) = 1 and extract(month from period_start) in (1, 4, 7, 10)),
  amount_minor        bigint not null check (amount_minor > 0 and amount_minor <= 1000000000000),
  currency            char(3) not null,
  paid_on             date not null,
  method              text not null check (method in ('cash', 'bank', 'cheque', 'other')),
  treasury_account_id uuid,
  reference           text check (reference is null or length(reference) between 1 and 100),
  note                text check (note is null or length(note) <= 500),
  created_by          uuid references auth.users(id),
  created_at          timestamptz not null default now(),
  unique (org_id, id),
  unique (org_id, number),
  foreign key (org_id, treasury_account_id) references public.trs_accounts (org_id, id)
);
create index if not exists fin_wht_remittances_org_period_idx on public.fin_wht_remittances (org_id, period_start);
alter table public.fin_wht_remittances enable row level security;
revoke all on public.fin_wht_remittances from anon, authenticated;
grant select on public.fin_wht_remittances to authenticated;
drop policy if exists fin_wht_remittances_finance_read on public.fin_wht_remittances;
create policy fin_wht_remittances_finance_read on public.fin_wht_remittances for select to authenticated
  using (exists (select 1 from public.memberships m where m.org_id = fin_wht_remittances.org_id and m.user_id = (select auth.uid()) and m.disabled_at is null and m.role in ('owner', 'admin')));
drop trigger if exists fin_wht_remittances_append_only on public.fin_wht_remittances;
create trigger fin_wht_remittances_append_only before update or delete on public.fin_wht_remittances for each statement execute function public.inv_append_only();
drop trigger if exists fin_wht_remittances_no_truncate on public.fin_wht_remittances;
create trigger fin_wht_remittances_no_truncate before truncate on public.fin_wht_remittances for each statement execute function public.inv_append_only();
drop trigger if exists fin_wht_remittances_lock_date on public.fin_wht_remittances;
create trigger fin_wht_remittances_lock_date before insert on public.fin_wht_remittances for each row execute function public.core__lock_date_guard('paid_on');
-- the same cash box / bank account rules as a payment (sql/051)
drop trigger if exists fin_wht_remittances_treasury on public.fin_wht_remittances;
create trigger fin_wht_remittances_treasury before insert on public.fin_wht_remittances for each row execute function public.trs__trg_payment();

-- WHT kept back from suppliers in a quarter (company currency), and what was paid for it.
create or replace function public.fin__wht_quarter(p_org uuid, p_start date) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'withheldMinor', (select coalesce(sum(p.wht_minor), 0) from public.fin_payments p join public.organizations o on o.id = p.org_id
                       where p.org_id = p_org and p.direction = 'out' and p.status = 'recorded' and p.wht_minor > 0 and p.currency = o.default_currency
                         and p.paid_on >= p_start and p.paid_on < (p_start + interval '3 months')::date),
    'paidMinor', (select coalesce(sum(r.amount_minor), 0) from public.fin_wht_remittances r where r.org_id = p_org and r.period_start = p_start));
$$;
revoke all on function public.fin__wht_quarter(uuid, date) from public, anon, authenticated;

create or replace function public.fin_pay_wht(p_period_start date, p_amount_minor bigint, p_paid_on date, p_method text,
  p_treasury_account_id uuid default null, p_reference text default null, p_note text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_org uuid := public.fin__guard(); q jsonb; v_left bigint; v_id uuid; v_no text; v_cur char(3);
begin
  if p_period_start is null or extract(day from p_period_start) <> 1 or extract(month from p_period_start) not in (1, 4, 7, 10) then
    raise exception 'INVALID_INPUT' using detail = 'the quarter starts on 1 January, April, July or October';
  end if;
  if p_amount_minor is null or p_amount_minor <= 0 or p_paid_on is null or p_method is null or p_method not in ('cash', 'bank', 'cheque', 'other') then
    raise exception 'INVALID_INPUT' using detail = 'an amount above zero, a date and a method are required';
  end if;
  q := public.fin__wht_quarter(v_org, p_period_start);
  v_left := (q ->> 'withheldMinor')::bigint - (q ->> 'paidMinor')::bigint;
  if p_amount_minor > v_left then
    raise exception 'OVERPAYMENT' using detail = format('%s withholding tax is still owed for that quarter', greatest(v_left, 0));
  end if;
  select o.default_currency into v_cur from public.organizations o where o.id = v_org;
  v_no := public.fin__next(v_org, 'wht_remittance', 'WHT-');
  insert into public.fin_wht_remittances (org_id, number, period_start, amount_minor, currency, paid_on, method, treasury_account_id, reference, note, created_by)
  values (v_org, v_no, p_period_start, p_amount_minor, v_cur, p_paid_on, p_method, p_treasury_account_id,
          nullif(trim(coalesce(p_reference, '')), ''), nullif(trim(coalesce(p_note, '')), ''), auth.uid())
  returning id into v_id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
  values (v_org, auth.uid(), 'finance.wht.paid', 'wht_remittance', v_id::text,
          format('%s: %s minor units %s withholding tax paid to the Tax Authority for the quarter from %s, by %s', v_no, p_amount_minor, v_cur, p_period_start, p_method));
  return jsonb_build_object('id', v_id, 'number', v_no);
end $$;
revoke all on function public.fin_pay_wht(date, bigint, date, text, uuid, text, text) from public, anon;
grant execute on function public.fin_pay_wht(date, bigint, date, text, uuid, text, text) to authenticated;

create or replace function public.acc__post_wht_remittance(p_org uuid, p_id uuid, p_backfill boolean default false) returns uuid
language plpgsql security definer set search_path = public as $$
declare r public.fin_wht_remittances; v_money jsonb; v_ledger uuid;
begin
  select * into r from public.fin_wht_remittances where org_id = p_org and id = p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  if r.treasury_account_id is not null then
    select ledger_account_id into v_ledger from public.trs_accounts where org_id = p_org and id = r.treasury_account_id;
    v_money := jsonb_build_object('account', v_ledger);
  else
    v_money := jsonb_build_object('role', public.acc__method_role(r.method, 'out'));
  end if;
  return public.acc__post(p_org, r.paid_on, r.currency, 'wht_remittance', r.id::text, 'paid', 'Withholding tax paid ' || r.number,
    jsonb_build_array(jsonb_build_object('role', 'wht_payable', 'debit', r.amount_minor), v_money || jsonb_build_object('credit', r.amount_minor)), p_backfill);
end $$;
revoke all on function public.acc__post_wht_remittance(uuid, uuid, boolean) from public, anon, authenticated;

create or replace function public.acc__trg_wht_remittance() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.acc__enabled(new.org_id) then perform public.acc__post_wht_remittance(new.org_id, new.id); end if;
  return null;
end $$;
revoke all on function public.acc__trg_wht_remittance() from public, anon, authenticated;
drop trigger if exists acc_post_wht_remittance on public.fin_wht_remittances;
create trigger acc_post_wht_remittance after insert on public.fin_wht_remittances for each row execute function public.acc__trg_wht_remittance();

-- ---------------------------------------------------------------- 6. the quarterly report

create or replace function public.fin_wht_report(p_period_start date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_org uuid := public.fin__guard(); v_end date; q jsonb;
begin
  if p_period_start is null or extract(day from p_period_start) <> 1 or extract(month from p_period_start) not in (1, 4, 7, 10) then
    raise exception 'INVALID_INPUT' using detail = 'the quarter starts on 1 January, April, July or October';
  end if;
  v_end := (p_period_start + interval '3 months')::date;
  q := public.fin__wht_quarter(v_org, p_period_start);
  return jsonb_build_object(
    'periodStart', p_period_start, 'periodEnd', v_end - 1,
    'currency', (select default_currency from public.organizations where id = v_org),
    'withheld', coalesce((select jsonb_agg(jsonb_build_object('paymentId', p.id, 'payment', p.number, 'paidOn', p.paid_on, 'supplierId', s.id, 'supplier', s.name,
                                 'taxNumber', s.tax_number, 'bill', b.number, 'baseMinor', p.wht_base_minor, 'rate', p.wht_rate, 'rateLabel', t.label,
                                 'subType', t.sub_type, 'whtMinor', p.wht_minor, 'currency', p.currency) order by p.paid_on, p.number)
                            from public.fin_payments p
                            join public.pur_supplier_invoices b on b.org_id = p.org_id and b.id = p.supplier_invoice_id
                            join public.pur_suppliers s on s.org_id = b.org_id and s.id = b.supplier_id
                            left join public.tax_rates t on t.org_id = p.org_id and t.id = p.wht_rate_id
                           where p.org_id = v_org and p.direction = 'out' and p.status = 'recorded' and p.wht_minor > 0
                             and p.paid_on >= p_period_start and p.paid_on < v_end), '[]'::jsonb),
    'byRate', coalesce((select jsonb_agg(x order by x ->> 'rate') from (
                          select jsonb_build_object('rate', p.wht_rate, 'subType', max(t.sub_type), 'currency', p.currency, 'payments', count(*),
                                                    'baseMinor', sum(p.wht_base_minor), 'whtMinor', sum(p.wht_minor)) as x
                            from public.fin_payments p left join public.tax_rates t on t.org_id = p.org_id and t.id = p.wht_rate_id
                           where p.org_id = v_org and p.direction = 'out' and p.status = 'recorded' and p.wht_minor > 0
                             and p.paid_on >= p_period_start and p.paid_on < v_end
                           group by p.wht_rate, p.currency) y), '[]'::jsonb),
    'deducted', coalesce((select jsonb_agg(jsonb_build_object('paymentId', p.id, 'payment', p.number, 'paidOn', p.paid_on, 'customerId', c.id, 'customer', c.name,
                                 'taxNumber', c.tax_number, 'invoice', i.number, 'certificate', p.wht_certificate, 'whtMinor', p.wht_minor, 'currency', p.currency)
                                 order by p.paid_on, p.number)
                            from public.fin_payments p
                            join public.sal_invoices i on i.org_id = p.org_id and i.id = p.customer_invoice_id
                            join public.sal_customers c on c.org_id = i.org_id and c.id = i.customer_id
                           where p.org_id = v_org and p.direction = 'in' and p.status = 'recorded' and p.wht_minor > 0
                             and p.paid_on >= p_period_start and p.paid_on < v_end), '[]'::jsonb),
    'paid', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'number', r.number, 'paidOn', r.paid_on, 'amountMinor', r.amount_minor,
                             'method', r.method, 'reference', r.reference) order by r.paid_on, r.number)
                        from public.fin_wht_remittances r where r.org_id = v_org and r.period_start = p_period_start), '[]'::jsonb),
    'withheldMinor', (q ->> 'withheldMinor')::bigint, 'paidMinor', (q ->> 'paidMinor')::bigint,
    'owedMinor', greatest((q ->> 'withheldMinor')::bigint - (q ->> 'paidMinor')::bigint, 0));
end $$;
revoke all on function public.fin_wht_report(date) from public, anon;
grant execute on function public.fin_wht_report(date) to authenticated;

commit;

-- ---------------------------------------------------------------- read-only checks
select
  (select count(*) from information_schema.columns where table_name = 'fin_payments' and column_name like 'wht\_%') = 5 as payment_columns,
  exists (select 1 from information_schema.columns where table_name = 'pur_suppliers' and column_name = 'wht_rate_id') as supplier_column,
  (select relrowsecurity from pg_class where oid = 'public.fin_wht_remittances'::regclass) as remittances_rls,
  not has_table_privilege('authenticated', 'public.fin_wht_remittances', 'insert') as remittances_read_only,
  not has_function_privilege('authenticated', 'public.fin__record_payment(text, bigint, date, text, uuid, uuid, uuid, text, uuid, bigint, text)', 'execute') as inner_closed,
  has_function_privilege('authenticated', 'public.fin_record_payment(text, bigint, date, text, uuid, uuid, uuid, text, uuid)', 'execute') as payment_callable,
  (select count(*) from public.fin_payments where wht_minor > 0) as payments_with_wht;
