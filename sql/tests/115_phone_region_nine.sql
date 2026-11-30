-- sql/tests/115_phone_region_nine.sql
-- 9-digit local numbers in a company of another country (sql/118). Always rolls back (it ends by raising its pass message).
-- Covers: N1 the rule (9 digits allowed abroad when the company is there, 8 refused; Egypt unchanged; + / 00 unchanged; "none"
-- unchanged); N2 a UAE company saves a customer with a 9-digit landline, refuses 8 digits; an Egyptian company still refuses a
-- 9-digit Cairo number.

do $$
declare
  ua uuid := gen_random_uuid(); ub uuid := gen_random_uuid();
  oa uuid; ob uuid; ok boolean; j jsonb;
begin
  -- N1
  foreach j in array array[
    '["04 555 0102", "AE", true]', '["04 555 010", "AE", false]', '["0123456789012345", "AE", false]', '["012345678901234", "AE", true]',
    '["034871234", "SA", true]', '["03487123", "SA", false]',
    '["034871234", "EG", true]', '["022791234", "EG", false]', '["01001234567", "EG", true]',
    '["+971 4 555 01", "EG", false]', '["+971 4 555 0102", "EG", true]',
    '["04 555 0102", "none", false]']::jsonb[] loop
    if public.core__phone_ok(j ->> 0, j ->> 1) <> (j ->> 2)::boolean then
      raise exception 'FAIL N1: % in % gave the wrong answer', j ->> 0, j ->> 1;
    end if;
  end loop;

  -- N2
  insert into auth.users (id, aud, role, email) values (ua, 'authenticated', 'authenticated', 'pn-a@tests.invalid'),
    (ub, 'authenticated', 'authenticated', 'pn-b@tests.invalid');
  oa := public.bootstrap_organization('Nine digits A', 'nine-digits-a', 'pn-a@tests.invalid');
  ob := public.bootstrap_organization('Nine digits B', 'nine-digits-b', 'pn-b@tests.invalid');
  perform public.core_enable_all_modules(oa);
  perform public.core_enable_all_modules(ob);
  perform set_config('request.headers', json_build_object('x-org-id', oa)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.core_set_phone_region('AE');
  perform public.sal_create_customer('Dubai shop', null, 'Dubai', '04 555 0102');
  ok := false; begin perform public.sal_create_customer('Too short', null, null, '04 555 010'); exception when check_violation then ok := true; end;
  if not ok then raise exception 'FAIL N2a: an 8-digit local number was saved'; end if;
  perform set_config('request.headers', json_build_object('x-org-id', ob)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', ub, 'role', 'authenticated')::text, true);
  ok := false; begin perform public.pur_create_supplier('Cairo short', null, null, '022791234'); exception when check_violation then ok := true; end;
  if not ok then raise exception 'FAIL N2b: a 9-digit Cairo number was saved in an Egyptian company'; end if;
  reset role;

  raise exception 'ALL TESTS PASSED (everything rolled back)';
end $$;
