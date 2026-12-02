-- sql/tests/124_acc_chart_additions.sql
-- Chart additions (sql/127). Always rolls back. Needs sql/001-127.
-- Covers: a new chart gets the 18 accounts and group 35 under the right parents and kinds, and the three roles (sales_discounts 413,
-- wht_payable 2873, wht_receivable 1813); the provisions are reducing assets that land in the inventory and receivables lines; a rerun
-- adds nothing; an older chart gets them too, except a code the company already used (skipped, named, no role set), and a role the
-- company already pointed elsewhere is left alone; a skipped code's sub-accounts are skipped too; users cannot run the add; another
-- company sees none of it. (The audit row is written by the migration's own loop and checked by its read-only checks on live.)

do $$
declare
  u uuid := gen_random_uuid();  -- owner, org A
  x uuid := gen_random_uuid();  -- owner, org B
  o uuid; ob uuid; oc uuid; v jsonb; n bigint; ok boolean; v_own uuid; v_283 uuid; v_seed int;
begin
  insert into auth.users (id, aud, role, email) values
    (u, 'authenticated', 'authenticated', 'chart-o@tests.invalid'), (x, 'authenticated', 'authenticated', 'chart-x@tests.invalid');
  o := public.bootstrap_organization('Chart Add A', 'chart-add-a', 'chart-o@tests.invalid');
  ob := public.bootstrap_organization('Chart Add B', 'chart-add-b', 'chart-x@tests.invalid');
  perform public.core_enable_all_modules(o); perform public.core_enable_all_modules(ob);

  -- ---- C1: a new chart has them all
  v_seed := public.acc__seed_chart(o);
  if v_seed <> 60 then raise exception 'FAIL C1a: a new chart has % accounts, expected 60', v_seed; end if;
  select count(*) into n
    from (values ('162', '16', 'asset'), ('163', '16', 'asset'), ('164', '16', 'asset'), ('165', '16', 'asset'), ('166', '16', 'asset'),
                 ('167', '16', 'asset'), ('168', '16', 'asset'), ('169', '16', 'asset'), ('173', '17', 'asset'), ('179', '17', 'asset'),
                 ('1812', '18', 'asset'), ('1813', '18', 'asset'), ('2873', '28', 'liability'), ('2874', '28', 'liability'),
                 ('2881', '28', 'liability'), ('2882', '28', 'liability'), ('35', '3', 'expense'), ('351', '35', 'expense'),
                 ('413', '41', 'revenue')) as t(code, parent_code, kind)
    join public.acc_accounts a on a.org_id = o and a.code = t.code and a.deleted_at is null and a.kind = t.kind and a.active
    join public.acc_accounts p on p.id = a.parent_id and p.code = t.parent_code
   where a.name_ar is not null;
  if n <> 19 then raise exception 'FAIL C1b: % of 19 accounts in place with parent, kind and Arabic name', n; end if;
  select count(*) into n from public.acc_account_roles r join public.acc_accounts a on a.id = r.account_id
   where r.org_id = o and (r.role_key, a.code) in (('sales_discounts', '413'), ('wht_payable', '2873'), ('wht_receivable', '1813'));
  if n <> 3 then raise exception 'FAIL C1c: % of the 3 new roles point at their accounts', n; end if;
  if exists (select 1 from public.acc_account_roles ar where ar.org_id = o
              and exists (select 1 from public.acc_accounts c where c.org_id = o and c.parent_id = ar.account_id)) then
    raise exception 'FAIL C1d: a role points at an account with sub-accounts';
  end if;
  if not exists (select 1 from public.acc_accounts c join public.acc_accounts p on p.id = c.parent_id
                  where c.org_id = o and c.code = '351' and p.code = '35') then
    raise exception 'FAIL C1e: 351 is not under the new group 35';
  end if;

  -- ---- C2: where they land on the statements (sql/085)
  if public.acc__default_statement_line('169', 'asset') <> 'inventory' then raise exception 'FAIL C2a: 169 is not in the inventory line'; end if;
  if public.acc__default_statement_line('179', 'asset') <> 'receivables' then raise exception 'FAIL C2b: 179 is not in the receivables line'; end if;
  if public.acc__default_statement_line('2873', 'liability') <> 'current_liabilities' then raise exception 'FAIL C2c: 2873 is not a current liability'; end if;
  if public.acc__default_statement_line('413', 'revenue') <> 'revenue' then raise exception 'FAIL C2d: 413 is not in the revenue line'; end if;

  -- ---- C3: a rerun adds nothing and reports nothing
  v := public.acc__ensure_more_accounts(o);
  if (v ->> 'added')::int <> 0 or jsonb_array_length(v -> 'skipped') <> 0 then raise exception 'FAIL C3: a rerun gave %', v; end if;

  -- ---- C4: an older chart (as before sql/127), where the company used 413 itself and pointed wht_payable at 283
  perform public.acc__seed_chart_base(ob);
  perform public.acc__ensure_vat_accounts(ob);
  perform public.acc__ensure_vat_settlement(ob);
  if exists (select 1 from public.acc_accounts where org_id = ob and code = '2873') then raise exception 'FAIL C4a: the base chart already had 2873'; end if;
  insert into public.acc_accounts (org_id, code, name, parent_id, kind)
  select ob, '413', 'Commission income', id, 'revenue' from public.acc_accounts where org_id = ob and code = '41' returning id into v_own;
  select id into v_283 from public.acc_accounts where org_id = ob and code = '283';
  insert into public.acc_account_roles (org_id, role_key, account_id) values (ob, 'wht_payable', v_283);
  v := public.acc__ensure_more_accounts(ob);
  if (v ->> 'added')::int <> 18 then raise exception 'FAIL C4b: % accounts added to the older chart, expected 18', v ->> 'added'; end if;
  if jsonb_array_length(v -> 'skipped') <> 1 or v -> 'skipped' -> 0 ->> 'code' <> '413'
     or v -> 'skipped' -> 0 ->> 'reason' not like '%Commission income%' then
    raise exception 'FAIL C4c: skipped list is %', v -> 'skipped';
  end if;
  if exists (select 1 from public.acc_account_roles where org_id = ob and role_key = 'sales_discounts') then
    raise exception 'FAIL C4d: sales_discounts was pointed at the company''s own 413';
  end if;
  if (select name from public.acc_accounts where id = v_own) <> 'Commission income' then raise exception 'FAIL C4e: the company''s own 413 was changed'; end if;
  if (select account_id from public.acc_account_roles where org_id = ob and role_key = 'wht_payable') <> v_283 then
    raise exception 'FAIL C4f: the company''s own wht_payable choice was changed';
  end if;
  if not exists (select 1 from public.acc_accounts where org_id = ob and code = '2873' and deleted_at is null) then
    raise exception 'FAIL C4g: 2873 was not added';
  end if;
  if not exists (select 1 from public.acc_account_roles r join public.acc_accounts a on a.id = r.account_id
                  where r.org_id = ob and r.role_key = 'wht_receivable' and a.code = '1813') then
    raise exception 'FAIL C4h: wht_receivable is not on 1813';
  end if;

  -- ---- C5: the company's own 35: it is skipped, and 351 is not put under it
  oc := public.bootstrap_organization('Chart Add C', 'chart-add-c', 'chart-o@tests.invalid');
  perform public.acc__seed_chart_base(oc);
  perform public.acc__ensure_vat_accounts(oc);
  perform public.acc__ensure_vat_settlement(oc);
  insert into public.acc_accounts (org_id, code, name, parent_id, kind)
  select oc, '35', 'Other costs', id, 'expense' from public.acc_accounts where org_id = oc and code = '3';
  v := public.acc__ensure_more_accounts(oc);
  if (v ->> 'added')::int <> 17 or jsonb_array_length(v -> 'skipped') <> 2
     or not (v -> 'skipped' @> '[{"code": "35"}]'::jsonb) or not (v -> 'skipped' @> '[{"code": "351", "reason": "35 was skipped"}]'::jsonb) then
    raise exception 'FAIL C5a: the company''s own 35 gave %', v;
  end if;
  if exists (select 1 from public.acc_accounts where org_id = oc and code = '351') then raise exception 'FAIL C5b: 351 was put under the company''s 35'; end if;

  -- ---- C6: users cannot run the add; another company sees none of it
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-org-id', ob)::text, true);
  set local role authenticated;
  ok := false; begin perform public.acc__ensure_more_accounts(ob); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL C6a: a signed-in user ran the add'; end if;
  select count(*) into n from public.acc_accounts where org_id = o;
  if n <> 0 then raise exception 'FAIL C6b: company B sees % of company A''s accounts', n; end if;
  select count(*) into n from public.acc_account_roles where org_id = o;
  if n <> 0 then raise exception 'FAIL C6c: company B sees company A''s roles'; end if;
  reset role;

  raise exception 'ALL TESTS PASSED (everything rolled back)';
end $$;
