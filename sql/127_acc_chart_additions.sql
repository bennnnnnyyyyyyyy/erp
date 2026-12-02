-- sql/127_acc_chart_additions.sql
-- Chart of accounts: the accounts Grant asked for in his answers to part 6 of the accounting review (2 Dec 2026; plan
-- .temp/2026-12-02-accounting-plan.md, Job 3; Ben, 2 Dec: "yes, take Grant's word", build with the proposed codes now, Grant checks them).
--   * 18 detail accounts and 1 group, added to every company that already has a chart (one audit row each) and to new charts:
--       16 Inventory:      162 Raw materials, 163 Packaging materials, 164 Spare parts and supplies, 165 Work in progress,
--                          166 Finished goods, 167 Goods in transit, 168 Letters of credit for purchases,
--                          169 Provision for slow-moving stock (a reducing asset: it nets against inventory on the balance sheet)
--       17 Customers:      173 Notes receivable (post-dated cheques received),
--                          179 Provision for doubtful debts (a reducing asset: it nets against customers)
--       18 Other debit:    1812 Advances to suppliers, 1813 Withholding tax deducted by customers
--       28 Payables:       2873 Withholding tax payable, 2874 Social insurance payable, 2881 Salaries and wages payable,
--                          2882 Advances from customers
--       3 Costs:           35 Indirect manufacturing costs (group), 351 Factory overhead
--       41 Operating rev.: 413 Sales discounts allowed
--   * Three posting roles: sales_discounts (413, price-only credit notes, Job 5), wht_payable (2873) and wht_receivable (1813)
--     (withholding tax, Job 2). They are not needed to switch accounting on (sql/047's list is unchanged). The other new accounts get
--     roles when their feature is built (cheques, manufacturing, payroll, year end).
--   * A company that already uses one of these codes keeps its own account: the code is skipped (and named in the audit row), and no
--     role is set on it; the company points the role in Accounting setup. A skipped code's sub-accounts are skipped too (351 when the
--     company's own 35 is there). A parent that has entries or is in use, or of another kind, gets no sub-account either (the same
--     rules as acc_create_account, sql/048).
-- Rerun-safe (constraint re-added, create or replace, the add skips what is there). Needs sql/001-126 (chart: 045, 048, 085, 086, 091).
-- Ends with read-only checks. Run the whole file, then sql/tests/124_acc_chart_additions.sql and sql/tests/040_accounting_core.sql.

begin;

-- ---------------------------------------------------------------- roles

alter table public.acc_account_roles drop constraint if exists acc_account_roles_role_key_check;
alter table public.acc_account_roles add constraint acc_account_roles_role_key_check check (role_key in (
  'inventory', 'receivables', 'cash', 'bank', 'card_clearing', 'cheque_in_clearing', 'cheque_out_clearing', 'other_clearing',
  'opening_balance', 'payables', 'grni', 'expense_payables', 'expense_default', 'stock_adjustment', 'internal_use',
  'price_variance', 'cogs', 'sales_revenue', 'sales_returns', 'output_vat', 'input_vat', 'vat_settlement',
  'sales_discounts', 'wht_payable', 'wht_receivable'));

-- ---------------------------------------------------------------- the accounts

-- Adds the accounts above to a company that has a chart. Groups come before their sub-accounts. Returns
-- {"added": n, "skipped": [{"code": "...", "reason": "..."}]}. An account already there with the same English name is ours (a rerun,
-- or a chart seeded after this file) and is not reported.
create or replace function public.acc__ensure_more_accounts(p_org uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r record; p public.acc_accounts; v_have public.acc_accounts; v_id uuid; v_n int := 0; v_skip jsonb := '[]'::jsonb;
begin
  if not exists (select 1 from public.acc_accounts where org_id = p_org and deleted_at is null) then
    return jsonb_build_object('added', 0, 'skipped', v_skip);
  end if;
  for r in select * from (values
      (1,  '162',  '16', 'asset',     null,             'Raw materials',                                   'خامات'),
      (2,  '163',  '16', 'asset',     null,             'Packaging materials',                             'مواد تعبئة وتغليف'),
      (3,  '164',  '16', 'asset',     null,             'Spare parts and supplies',                        'قطع غيار ومهمات'),
      (4,  '165',  '16', 'asset',     null,             'Work in progress',                                'إنتاج تحت التشغيل'),
      (5,  '166',  '16', 'asset',     null,             'Finished goods',                                  'إنتاج تام'),
      (6,  '167',  '16', 'asset',     null,             'Goods in transit',                                'بضاعة بالطريق'),
      (7,  '168',  '16', 'asset',     null,             'Letters of credit for purchases',                 'اعتمادات مستندية لشراء بضائع'),
      (8,  '169',  '16', 'asset',     null,             'Provision for slow-moving stock',                 'مخصص المخزون الراكد وبطيء الحركة'),
      (9,  '173',  '17', 'asset',     null,             'Notes receivable (post-dated cheques received)',  'أوراق قبض (شيكات آجلة)'),
      (10, '179',  '17', 'asset',     null,             'Provision for doubtful debts',                    'مخصص الديون المشكوك في تحصيلها'),
      (11, '1812', '18', 'asset',     null,             'Advances to suppliers',                           'دفعات مقدمة للموردين'),
      (12, '1813', '18', 'asset',     'wht_receivable', 'Withholding tax deducted by customers',           'ضريبة الخصم والإضافة المخصومة بمعرفة العملاء'),
      (13, '2873', '28', 'liability', 'wht_payable',    'Withholding tax payable',                         'ضريبة الخصم والإضافة المستحقة'),
      (14, '2874', '28', 'liability', null,             'Social insurance payable',                        'التأمينات الاجتماعية المستحقة'),
      (15, '2881', '28', 'liability', null,             'Salaries and wages payable',                      'أجور ومرتبات مستحقة'),
      (16, '2882', '28', 'liability', null,             'Advances from customers',                         'دفعات مقدمة من العملاء'),
      (17, '35',   '3',  'expense',   null,             'Indirect manufacturing costs',                    'تكاليف صناعية غير مباشرة'),
      (18, '351',  '35', 'expense',   null,             'Factory overhead',                                'مصروفات صناعية غير مباشرة'),
      (19, '413',  '41', 'revenue',   'sales_discounts', 'Sales discounts allowed',                        'خصم مسموح به')
    ) as t(seq, code, parent_code, kind, role_key, name, name_ar)
    order by seq
  loop
    select * into v_have from public.acc_accounts where org_id = p_org and code = r.code and deleted_at is null;
    if found then
      if v_have.name <> r.name then
        v_skip := v_skip || jsonb_build_object('code', r.code, 'reason', format('code already used by "%s"', v_have.name));
      end if;
      continue;
    end if;
    if v_skip @> jsonb_build_array(jsonb_build_object('code', r.parent_code)) then
      v_skip := v_skip || jsonb_build_object('code', r.code, 'reason', format('%s was skipped', r.parent_code));
      continue;
    end if;
    select * into p from public.acc_accounts where org_id = p_org and code = r.parent_code and deleted_at is null;
    if not found then
      v_skip := v_skip || jsonb_build_object('code', r.code, 'reason', format('no account %s to put it under', r.parent_code));
      continue;
    end if;
    if p.kind <> r.kind and not (p.kind in ('equity', 'liability') and r.kind in ('equity', 'liability')) then
      v_skip := v_skip || jsonb_build_object('code', r.code, 'reason', format('%s is %s, not %s', p.code, p.kind, r.kind));
      continue;
    end if;
    if exists (select 1 from public.acc_entry_lines where org_id = p_org and account_id = p.id)
       or exists (select 1 from public.acc_manual_journal_lines l join public.acc_manual_journals j on j.id = l.journal_id
                   where l.org_id = p_org and l.account_id = p.id and j.status = 'draft')
       or public.acc__account_in_use(p_org, p.id) is not null then
      v_skip := v_skip || jsonb_build_object('code', r.code, 'reason', format('%s has entries or is in use, so it cannot get sub-accounts', p.code));
      continue;
    end if;
    insert into public.acc_accounts (org_id, code, name, name_ar, parent_id, kind, created_by)
    values (p_org, r.code, r.name, r.name_ar, p.id, r.kind, auth.uid()) returning id into v_id;
    v_n := v_n + 1;
    if r.role_key is not null then
      insert into public.acc_account_roles (org_id, role_key, account_id) values (p_org, r.role_key, v_id) on conflict (org_id, role_key) do nothing;
    end if;
  end loop;
  return jsonb_build_object('added', v_n, 'skipped', v_skip);
end $$;
revoke all on function public.acc__ensure_more_accounts(uuid) from public, anon, authenticated;

-- sql/091's wrapper, plus these accounts for new charts.
create or replace function public.acc__seed_chart(p_org uuid) returns int
language plpgsql security definer set search_path = public as $$
declare v_n int;
begin
  v_n := public.acc__seed_chart_base(p_org);
  if v_n = 0 then return 0; end if;
  return v_n + public.acc__ensure_vat_accounts(p_org) + public.acc__ensure_vat_settlement(p_org)
             + (public.acc__ensure_more_accounts(p_org) ->> 'added')::int;
end $$;
revoke all on function public.acc__seed_chart(uuid) from public, anon, authenticated;

-- Every company that already has a chart, audited per company that gained or skipped something.
do $$
declare o record; v jsonb;
begin
  for o in select distinct a.org_id from public.acc_accounts a where a.deleted_at is null loop
    v := public.acc__ensure_more_accounts(o.org_id);
    if (v ->> 'added')::int > 0 or jsonb_array_length(v -> 'skipped') > 0 then
      insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, after)
      values (o.org_id, null, 'accounting.chart.accounts_added', 'organization', o.org_id::text,
              format('Accounts added to the chart (%s account(s)): inventory kinds, provisions, notes receivable, advances, withholding tax, payroll payables, factory overhead, sales discounts%s',
                     v ->> 'added',
                     case when jsonb_array_length(v -> 'skipped') > 0
                          then format('; %s code(s) skipped: %s', jsonb_array_length(v -> 'skipped'),
                                      (select string_agg(x ->> 'code', ', ') from jsonb_array_elements(v -> 'skipped') x))
                          else '' end),
              v);
    end if;
  end loop;
end $$;

commit;

-- ---------------------------------------------------------------- read-only checks

select 'role check takes the three new roles' as check,
       pg_get_constraintdef(oid) like '%sales_discounts%' and pg_get_constraintdef(oid) like '%wht_payable%'
       and pg_get_constraintdef(oid) like '%wht_receivable%' as ok
  from pg_constraint where conname = 'acc_account_roles_role_key_check';
select 'charts without 413 Sales discounts allowed (0 unless a company used the code)' as check, count(*) as n
  from (select distinct org_id from public.acc_accounts where deleted_at is null) c
 where not exists (select 1 from public.acc_accounts a where a.org_id = c.org_id and a.code = '413' and a.deleted_at is null);
select 'charts with all three new roles' as check, count(*) as n
  from (select org_id from public.acc_account_roles where role_key in ('sales_discounts', 'wht_payable', 'wht_receivable')
        group by org_id having count(*) = 3) x;
select 'users cannot run the add' as check,
       not has_function_privilege('authenticated', 'public.acc__ensure_more_accounts(uuid)', 'execute')
       and not has_function_privilege('anon', 'public.acc__ensure_more_accounts(uuid)', 'execute') as ok;
