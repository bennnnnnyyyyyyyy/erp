-- sql/tests/114_phone_region.sql
-- The phone rule by company region (sql/117). Always rolls back (it ends by raising its pass message). Needs sql/001-117.
-- Covers: R1 the rule (10-15 digits with + / 00 / 0; Egypt's shapes and Alexandria's 9 digits; another region; no region);
-- R2 an Egyptian company by default (no setting); R3 a member cannot set the region, an owner can, audited, a bad value refused;
-- (sql/118 lets a company of another country use 9-digit local numbers, so the refused local numbers here have 8 digits.)
-- R4 a company of another country reads 0-numbers as its own; R5 an unchanged phone does not block other changes; R6 "none": + or
-- 00 only; R7 isolation: one company's region does not change another's rule; R8 the region helper is closed to users.

do $$
declare
  ua uuid := gen_random_uuid(); um uuid := gen_random_uuid(); ub uuid := gen_random_uuid();
  oa uuid; ob uuid; c1 uuid; c2 uuid; s1 uuid; ok boolean; j jsonb; n int; v text;
begin
  -- R1
  foreach j in array array[
    '["01001234567", "EG", true]', '["+20 100 123 4567", "EG", true]', '["0227912345", "EG", true]', '["034871234", "EG", true]',
    '["0403123456", "EG", true]', '["+971 4 555 0102", "EG", true]', '["00966501234567", "EG", true]', '["+123456789012345", "EG", true]',
    '["+2015556487744", "EG", false]', '["1001234567", "EG", false]', '["+971 12", "EG", false]', '["+1234567890123456", "EG", false]',
    '["0591234567", "EG", false]', '["phone", "EG", false]',
    '["050 123 4567", "AE", true]', '["0591234567", "SA", true]', '["04 555 010", "AE", false]', '["03487123", "AE", false]',
    '["0123456789012345", "AE", false]',
    '["01001234567", "none", false]', '["+20 100 123 4567", "none", true]',
    '[null, "EG", true]', '["", "none", true]']::jsonb[] loop
    if public.core__phone_ok(j ->> 0, j ->> 1) <> (j ->> 2)::boolean then
      raise exception 'FAIL R1: % in % gave the wrong answer', j ->> 0, j ->> 1;
    end if;
  end loop;
  if not public.core__phone_ok('٠١٠٠١٢٣٤٥٦٧', 'EG') then raise exception 'FAIL R1b: Arabic digits refused'; end if;
  if public.core__phone_ok('1001234567') or not public.core__phone_ok('034871234') then raise exception 'FAIL R1c: the one-argument form is not Egypt'; end if;

  insert into auth.users (id, aud, role, email) values (ua, 'authenticated', 'authenticated', 'pr-a@tests.invalid'),
    (um, 'authenticated', 'authenticated', 'pr-m@tests.invalid'), (ub, 'authenticated', 'authenticated', 'pr-b@tests.invalid');
  oa := public.bootstrap_organization('Phone region A', 'phone-region-a', 'pr-a@tests.invalid');
  ob := public.bootstrap_organization('Phone region B', 'phone-region-b', 'pr-b@tests.invalid');
  perform public.core_enable_all_modules(oa);
  perform public.core_enable_all_modules(ob);
  insert into public.memberships (org_id, user_id, role) values (oa, um, 'member');

  -- R2: no setting = Egypt
  perform set_config('request.headers', json_build_object('x-org-id', oa)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  set local role authenticated;
  c1 := public.sal_create_customer('Alex Shop', null, 'Alexandria', '03 487 1234');
  s1 := public.pur_create_supplier('Glass Co', null, null, '+20 100 555 0141');
  ok := false; begin perform public.sal_create_customer('No prefix', null, null, '1001234567'); exception when check_violation then ok := true; end;
  if not ok then raise exception 'FAIL R2a: a phone without +, 00 or 0 was saved'; end if;
  ok := false; begin perform public.pur_create_supplier('Gulf local', null, null, '0591234567'); exception when check_violation then ok := true; end;
  if not ok then raise exception 'FAIL R2b: a Saudi local number was saved in an Egyptian company'; end if;

  -- R3: a member cannot set it; a bad value is refused; the owner sets it, audited
  perform set_config('request.jwt.claims', json_build_object('sub', um, 'role', 'authenticated')::text, true);
  ok := false; begin perform public.core_set_phone_region('AE'); exception when others then ok := (sqlerrm = 'FORBIDDEN'); end;
  if not ok then raise exception 'FAIL R3a: a member set the phone region'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  ok := false; begin perform public.core_set_phone_region('Egypt'); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL R3b: a region that is not a country code was saved'; end if;
  v := public.core_set_phone_region('ae');
  if v <> 'AE' then raise exception 'FAIL R3c: the region was saved as %', v; end if;
  reset role;
  select count(*) into n from public.audit_log a
   where a.org_id = oa and a.action = 'organization.phone_region_changed' and a.before ->> 'phone_region' = 'EG' and a.after ->> 'phone_region' = 'AE';
  if n <> 1 then raise exception 'FAIL R3d: the change was not audited (%)', n; end if;

  -- R4: a UAE company reads 0-numbers as UAE numbers
  set local role authenticated;
  c2 := public.sal_create_customer('Dubai Mall Shop', null, 'Dubai', '050 123 4567');
  ok := false; begin perform public.sal_create_customer('Alex again', null, null, '03487123'); exception when check_violation then ok := true; end;
  if not ok then raise exception 'FAIL R4: an 8-digit local number was saved in a UAE company (sql/118: 9 digits are fine)'; end if;

  -- R5: the Alexandria customer saved under Egypt keeps working when its phone is not changed; a new bad phone is refused
  perform public.sal_update_customer(c1, 'Alex Shop (renamed)', null, 'Alexandria', '03 487 1234', null, null, null, null, null, null, 'EGP', null);
  ok := false;
  begin perform public.sal_update_customer(c1, 'Alex Shop (renamed)', null, 'Alexandria', '03 487 123', null, null, null, null, null, null, 'EGP', null);
  exception when check_violation then ok := true; end;
  if not ok then raise exception 'FAIL R5: a changed phone was not checked'; end if;

  -- R6: several countries: + or 00 only
  perform public.core_set_phone_region('none');
  ok := false; begin perform public.pur_update_supplier(s1, 'Glass Co', null, null, '01001234567'); exception when check_violation then ok := true; end;
  if not ok then raise exception 'FAIL R6a: a 0-number was saved without a region'; end if;
  perform public.pur_update_supplier(s1, 'Glass Co', null, null, '+20 100 555 0142');

  -- R7: company B is still Egyptian
  perform set_config('request.headers', json_build_object('x-org-id', ob)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', ub, 'role', 'authenticated')::text, true);
  perform public.sal_create_customer('Alex B', null, null, '034871234');
  reset role;
  if public.core__phone_region(ob) <> 'EG' or public.core__phone_region(oa) <> 'none' then raise exception 'FAIL R7: the regions mixed'; end if;
  if (select o.settings ? 'phone_region' from public.organizations o where o.id = ob) then raise exception 'FAIL R7b: B got a setting'; end if;

  -- R8
  if has_function_privilege('authenticated', 'public.core__phone_region(uuid)', 'execute')
     or has_function_privilege('authenticated', 'public.core__party_phone_guard()', 'execute') then
    raise exception 'FAIL R8: an internal helper is open to users';
  end if;

  raise exception 'ALL TESTS PASSED (everything rolled back)';
end $$;
