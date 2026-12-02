-- sql/tests/129_core_cbe_rates.sql
-- sql/132: typed Central Bank of Egypt rates, the "rates from" and "CBE rate used" settings, and core_fx_rate's order. Always rolls
-- back. Needs sql/001-132. Reference rates are saved in 2001 under the source 'test-ref', so the live rates cannot interfere.
-- Covers: C1 defaults (EGP company: cbe and mid; others: reference); C2 no typed rate: the reference rate marked ':fallback';
-- C3 a typed rate wins, mid by default, both directions; C4 the setting picks sell, audited; C5 a typed rate older than the reference
-- rate is not used; C6 typing the same day again replaces it, audited with the old figures; C7 only the owner or a head accountant;
-- C8 another company sees none of it and cannot remove it, direct writes are refused; C9 bad figures are refused; C10 a removed rate
-- is no longer used; C11 without a company (the jobs) the answer is the reference rate as before.

do $$
declare
  u uuid := gen_random_uuid(); m uuid := gen_random_uuid(); a uuid := gen_random_uuid(); h uuid := gen_random_uuid(); x uuid := gen_random_uuid();
  o uuid; ob uuid; oc uuid; r1 uuid; r2 uuid; j jsonb; r record; ok boolean; n int;
begin
  insert into auth.users (id, aud, role, email) values
    (u, 'authenticated', 'authenticated', 'cbe-o@tests.invalid'), (m, 'authenticated', 'authenticated', 'cbe-m@tests.invalid'),
    (a, 'authenticated', 'authenticated', 'cbe-a@tests.invalid'), (h, 'authenticated', 'authenticated', 'cbe-h@tests.invalid'),
    (x, 'authenticated', 'authenticated', 'cbe-x@tests.invalid');
  o := public.bootstrap_organization('CBE rates A', 'cbe-rates-a', 'cbe-o@tests.invalid');
  ob := public.bootstrap_organization('CBE rates B', 'cbe-rates-b', 'cbe-x@tests.invalid');
  oc := public.bootstrap_organization('CBE rates C', 'cbe-rates-c', 'cbe-x@tests.invalid');
  update public.organizations set default_currency = 'EGP' where id in (o, ob);
  update public.organizations set default_currency = 'USD' where id = oc;
  insert into public.memberships (org_id, user_id, role) values (o, m, 'member'), (o, a, 'admin');
  insert into public.memberships (org_id, user_id, role, is_head_accountant) values (o, h, 'admin', true);
  -- reference rates (as the scheduled job would save them): USD/EGP 50 on 10 Jan, 52 on 20 Jan; USD/EUR 0.9 on 10 Jan
  perform public.core__save_fx_rates(date '2001-01-10', 'USD', '{"EGP": 50, "EUR": 0.9}'::jsonb, 'test-ref');
  perform public.core__save_fx_rates(date '2001-01-20', 'USD', '{"EGP": 52}'::jsonb, 'test-ref');

  -- ---- C1: defaults
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-org-id', o)::text, true);
  set local role authenticated;
  j := public.core_get_fx_settings();
  if j ->> 'ratesFrom' <> 'cbe' or j ->> 'cbeRate' <> 'mid' or not (j ->> 'canEdit')::boolean then raise exception 'FAIL C1a: EGP company defaults %', j; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-org-id', oc)::text, true);
  set local role authenticated;
  j := public.core_get_fx_settings();
  if j ->> 'ratesFrom' <> 'reference' then raise exception 'FAIL C1b: USD company defaults %', j; end if;
  select * into r from public.core_fx_rate(date '2001-01-15', 'USD', 'EUR');
  if r.rate <> 0.9 or r.source <> 'test-ref' then raise exception 'FAIL C1c: USD/EUR % %', r.rate, r.source; end if;
  reset role;

  -- ---- C2: no typed rate yet: the reference rate, marked as a fallback
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-org-id', o)::text, true);
  set local role authenticated;
  select * into r from public.core_fx_rate(date '2001-01-15', 'USD', 'EGP');
  if r.rate <> 50 or r.rate_date <> date '2001-01-10' or r.source <> 'test-ref:fallback' then raise exception 'FAIL C2: % % %', r.rate, r.rate_date, r.source; end if;

  -- ---- C3: a typed rate on 12 Jan wins (newer than the reference's 10 Jan); mid by default; both directions
  r1 := public.core_save_cbe_rate(date '2001-01-12', 'usd', 48, 49);
  select * into r from public.core_fx_rate(date '2001-01-15', 'USD', 'EGP');
  if r.rate <> 48.5 or r.rate_date <> date '2001-01-12' or r.source <> 'cbe:mid' then raise exception 'FAIL C3a: % % %', r.rate, r.rate_date, r.source; end if;
  select * into r from public.core_fx_rate(date '2001-01-15', 'EGP', 'USD');
  if r.rate <> round(1 / 48.5, 10) or r.source <> 'cbe:mid' then raise exception 'FAIL C3b: % %', r.rate, r.source; end if;
  select * into r from public.core_fx_rate(date '2001-01-11', 'USD', 'EGP');   -- before the typed day: the reference again
  if r.source <> 'test-ref:fallback' then raise exception 'FAIL C3c: %', r.source; end if;

  -- ---- C4: the setting picks sell; audited once
  j := public.core_save_fx_settings('{"cbeRate": "sell"}'::jsonb);
  select * into r from public.core_fx_rate(date '2001-01-15', 'USD', 'EGP');
  if r.rate <> 49 or r.source <> 'cbe:sell' then raise exception 'FAIL C4a: % %', r.rate, r.source; end if;
  j := public.core_save_fx_settings('{"cbeRate": "sell"}'::jsonb);
  reset role;
  select count(*) into n from public.audit_log where org_id = o and action = 'core.fx_settings.changed';
  if n <> 1 then raise exception 'FAIL C4b: % settings audit rows (expected 1)', n; end if;
  set local role authenticated;

  -- ---- C5: on 20 Jan the reference (52, 20 Jan) is newer than the typed 12 Jan: the reference, as a fallback
  select * into r from public.core_fx_rate(date '2001-01-25', 'USD', 'EGP');
  if r.rate <> 52 or r.source <> 'test-ref:fallback' then raise exception 'FAIL C5: % %', r.rate, r.source; end if;

  -- ---- C6: the same day again replaces it
  r2 := public.core_save_cbe_rate(date '2001-01-12', 'USD', 47, 48);
  if r2 <> r1 then raise exception 'FAIL C6a: a second row for the same day'; end if;
  select * into r from public.core_fx_rate(date '2001-01-15', 'USD', 'EGP');
  if r.rate <> 48 then raise exception 'FAIL C6b: % (expected the new sell 48)', r.rate; end if;
  reset role;
  if not exists (select 1 from public.audit_log where org_id = o and action = 'core.cbe_rate.saved' and entity_id = r1::text
                  and (before ->> 'buy')::numeric = 48 and (after ->> 'buy')::numeric = 47) then
    raise exception 'FAIL C6c: no audit row with the old figures';
  end if;

  -- ---- C7: a member and an admin who is not head accountant cannot; a head accountant can
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := false; begin perform public.core_save_cbe_rate(date '2001-01-13', 'EUR', 55, 56); exception when others then ok := (sqlerrm = 'FORBIDDEN'); end;
  if not ok then raise exception 'FAIL C7a: a member typed a rate'; end if;
  if (public.core_get_fx_settings() ->> 'canEdit')::boolean then raise exception 'FAIL C7b: a member may edit'; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := false; begin perform public.core_save_fx_settings('{"ratesFrom": "reference"}'::jsonb); exception when others then ok := (sqlerrm = 'FORBIDDEN'); end;
  if not ok then raise exception 'FAIL C7c: an admin (not head accountant) changed the settings'; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.core_save_cbe_rate(date '2001-01-13', 'EUR', 55, 56);
  if not (public.core_get_fx_settings() ->> 'canEdit')::boolean then raise exception 'FAIL C7d: the head accountant may not edit'; end if;
  reset role;

  -- ---- C8: company B sees none of A's rates, cannot remove one, gets the reference rate; nobody writes the tables directly
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-org-id', ob)::text, true);
  set local role authenticated;
  select count(*) into n from public.core_fx_cbe_rates;
  if n <> 0 then raise exception 'FAIL C8a: B sees % of A''s typed rates', n; end if;
  select count(*) into n from public.core_fx_settings;
  if n <> 0 then raise exception 'FAIL C8b: B sees A''s settings'; end if;
  select * into r from public.core_fx_rate(date '2001-01-15', 'USD', 'EGP');
  if r.rate <> 50 or r.source <> 'test-ref:fallback' then raise exception 'FAIL C8c: B got % %', r.rate, r.source; end if;
  ok := false; begin perform public.core_remove_cbe_rate(r1); exception when others then ok := (sqlerrm = 'NOT_FOUND'); end;
  if not ok then raise exception 'FAIL C8d: B removed A''s rate'; end if;
  ok := false; begin insert into public.core_fx_cbe_rates (org_id, rate_date, currency, buy, sell) values (ob, date '2001-01-12', 'USD', 1, 1);
  exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL C8e: a direct insert worked'; end if;
  ok := false; begin update public.core_fx_settings set cbe_rate = 'buy'; exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL C8f: a direct update worked'; end if;
  -- a header naming A, from a user who is not a member of A: no typed rate, no settings
  perform set_config('request.headers', json_build_object('x-org-id', o)::text, true);
  select * into r from public.core_fx_rate(date '2001-01-15', 'USD', 'EGP');
  if r.rate <> 50 or r.source <> 'test-ref' then raise exception 'FAIL C8g: a non-member got % %', r.rate, r.source; end if;
  reset role;

  -- ---- C9: bad figures
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := false; begin perform public.core_save_cbe_rate(date '2001-01-14', 'USD', 49, 48); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL C9a: sell below buy accepted'; end if;
  ok := false; begin perform public.core_save_cbe_rate(date '2001-01-14', 'EGP', 1, 1); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL C9b: EGP accepted'; end if;
  ok := false; begin perform public.core_save_cbe_rate(current_date + 5, 'USD', 48, 49); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL C9c: a future day accepted'; end if;
  ok := false; begin perform public.core_save_fx_settings('{"cbeRate": "average"}'::jsonb); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL C9d: an unknown choice accepted'; end if;

  -- ---- C10: removed: the reference again, audited
  perform public.core_remove_cbe_rate(r1);
  select * into r from public.core_fx_rate(date '2001-01-15', 'USD', 'EGP');
  if r.source <> 'test-ref:fallback' then raise exception 'FAIL C10a: %', r.source; end if;
  reset role;
  if not exists (select 1 from public.audit_log where org_id = o and action = 'core.cbe_rate.removed' and entity_id = r1::text) then
    raise exception 'FAIL C10b: no audit row for the removal';
  end if;

  -- ---- C11: no company (the scheduled jobs): the reference rate as before
  perform set_config('request.headers', '{}', true);
  select * into r from public.core_fx_rate(date '2001-01-15', 'USD', 'EGP');
  if r.rate <> 50 or r.source <> 'test-ref' then raise exception 'FAIL C11: % %', r.rate, r.source; end if;

  raise exception 'ALL TESTS PASSED (everything rolled back)';
end $$;
