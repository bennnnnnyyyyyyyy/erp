W = 'C:/Users/ben.arthur/Desktop/ERP/.claude/worktrees/accounting/'


def fn(path, start):
    s = open(W + path, encoding='utf-8').read()
    a = s.index(start)
    e = s.index('end $$;', a) + len('end $$;')
    return s[a:e]


def rep(s, o, n):
    assert s.count(o) == 1, o[:80]
    return s.replace(o, n)


# ---------------------------------------------------------------- payments (sql/094's fin_record_payment, made internal)
pay = fn('sql/094_pur_supplier_notes.sql', 'create or replace function public.fin_record_payment(')
pay = rep(pay, """create or replace function public.fin_record_payment(p_direction text, p_amount_minor bigint, p_paid_on date, p_method text,
  p_customer_invoice_id uuid default null, p_supplier_invoice_id uuid default null, p_expense_id uuid default null, p_note text default null,
  p_treasury_account_id uuid default null) returns jsonb""",
"""create or replace function public.fin__record_payment(p_direction text, p_amount_minor bigint, p_paid_on date, p_method text,
  p_customer_invoice_id uuid, p_supplier_invoice_id uuid, p_expense_id uuid, p_note text, p_treasury_account_id uuid,
  p_wht_in bigint, p_certificate text) returns jsonb""")
pay = rep(pay, "  v_cur char(3); v_total bigint; v_paid bigint; v_id uuid; v_no text; v_via text;",
"""  v_cur char(3); v_total bigint; v_paid bigint; v_id uuid; v_no text; v_via text;
  -- sql/131: withholding tax. p_amount_minor is the cash; the payment stores what it settles (cash + WHT) in amount_minor.
  v_wht bigint := 0; v_base bigint := 0; v_rate numeric; v_rate_id uuid; w jsonb; v_w bigint; v_wht_done bigint; v_left bigint; v_cash_left bigint;
  v_cert text := nullif(trim(coalesce(p_certificate, '')), '');""")
pay = rep(pay, "  if p_amount_minor is null or p_amount_minor <= 0 or p_paid_on is null or p_method not in ('cash', 'bank', 'card', 'cheque', 'other') then raise exception 'INVALID_INPUT'; end if;",
"""  if p_amount_minor is null or p_amount_minor < 0 or (p_amount_minor = 0 and coalesce(p_wht_in, 0) = 0) or p_paid_on is null
     or p_method not in ('cash', 'bank', 'card', 'cheque', 'other') then raise exception 'INVALID_INPUT'; end if;
  if coalesce(p_wht_in, 0) < 0 or (coalesce(p_wht_in, 0) > 0 and (p_direction <> 'in' or v_cert is null)) or length(coalesce(v_cert, '')) > 100 then
    raise exception 'INVALID_INPUT' using detail = 'tax withheld by a customer needs the certificate number (up to 100 characters)';
  end if;""")
pay = rep(pay, """  if v_paid + p_amount_minor > v_total then raise exception 'OVERPAYMENT'; end if;
""", """  -- sql/131: the WHT on a supplier bill, deducted pro rata on each payment (Q5); the payment that clears the bill takes the rest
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
""")
pay = rep(pay, """  insert into public.fin_payments (org_id, number, direction, amount_minor, currency, paid_on, method, customer_invoice_id, supplier_invoice_id, expense_id, note, created_by, treasury_account_id)
  values (v_org, v_no, p_direction, p_amount_minor, v_cur, p_paid_on, p_method, p_customer_invoice_id, p_supplier_invoice_id, p_expense_id, nullif(trim(p_note), ''), auth.uid(), p_treasury_account_id)
  returning id into v_id;""", """  insert into public.fin_payments (org_id, number, direction, amount_minor, currency, paid_on, method, customer_invoice_id, supplier_invoice_id, expense_id, note, created_by, treasury_account_id,
                                   wht_minor, wht_base_minor, wht_rate, wht_rate_id, wht_certificate)
  values (v_org, v_no, p_direction, p_amount_minor + v_wht, v_cur, p_paid_on, p_method, p_customer_invoice_id, p_supplier_invoice_id, p_expense_id, nullif(trim(p_note), ''), auth.uid(), p_treasury_account_id,
          v_wht, v_base, v_rate, v_rate_id, case when p_direction = 'in' then v_cert end)
  returning id into v_id;""")
pay = rep(pay, """          format('%s %s: %s minor units %s by %s%s', v_no, case p_direction when 'in' then 'received' else 'paid' end, p_amount_minor, v_cur, p_method, coalesce(v_via, '')));
  return jsonb_build_object('id', v_id, 'number', v_no);""", """          format('%s %s: %s minor units %s by %s%s%s', v_no, case p_direction when 'in' then 'received' else 'paid' end, p_amount_minor, v_cur, p_method, coalesce(v_via, ''),
                 case when v_wht = 0 then '' when p_direction = 'out' then format('; %s withholding tax kept back (settles %s)', v_wht, p_amount_minor + v_wht)
                      else format('; %s withholding tax deducted by the customer, certificate %s (settles %s)', v_wht, v_cert, p_amount_minor + v_wht) end));
  return jsonb_build_object('id', v_id, 'number', v_no, 'cashMinor', p_amount_minor, 'whtMinor', v_wht, 'amountMinor', p_amount_minor + v_wht);""")

# ---------------------------------------------------------------- posting (sql/051's acc__post_payment)
post = fn('sql/051_treasury.sql', 'create or replace function public.acc__post_payment(')
post = rep(post, """      jsonb_build_array(v_money || jsonb_build_object('debit', p.amount_minor), v_other || jsonb_build_object('credit', p.amount_minor)), p_backfill);""",
"""      jsonb_build_array(v_money || jsonb_build_object('debit', p.amount_minor - p.wht_minor),
                        jsonb_build_object('role', 'wht_receivable', 'debit', p.wht_minor, 'partyType', 'customer', 'partyId', v_party, 'memo', 'Tax withheld by the customer, certificate ' || coalesce(p.wht_certificate, '')),
                        v_other || jsonb_build_object('credit', p.amount_minor)), p_backfill);""")
post = rep(post, """    jsonb_build_array(v_other || jsonb_build_object('debit', p.amount_minor), v_money || jsonb_build_object('credit', p.amount_minor)), p_backfill);""",
"""    jsonb_build_array(v_other || jsonb_build_object('debit', p.amount_minor), v_money || jsonb_build_object('credit', p.amount_minor - p.wht_minor),
                      jsonb_build_object('role', 'wht_payable', 'credit', p.wht_minor, 'partyType', 'supplier', 'partyId', v_party, 'memo', 'Withholding tax kept back')), p_backfill);""")

sql = open('C:/Users/ben.arthur/.claude/jobs/d9e19754/tmp/131.sql.in', encoding='utf-8').read()
sql = sql.replace('@@PAYMENT@@', pay).replace('@@POSTING@@', post)
open(W + 'sql/131_fin_withholding_tax.sql', 'w', encoding='utf-8', newline='\n').write(sql)
print(len(sql.splitlines()))
