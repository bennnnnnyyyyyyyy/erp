-- sql/tests/116_core_licence.sql
-- The licence for on-premises servers (sql/119). Always rolls back (it ends by raising its pass message). Needs sql/001-119.
-- Covers: K1 a server that does not use a licence (the cloud): state not_required, an owner's import refused, no limits; K2 the
-- installer switches it on; K3 companies past the licence refused; K4 people past the licence refused, a person counted once;
-- K5 a module the licence does not list stays off; K6 a member can not import, an owner can, audited, a bad file refused; K7 status:
-- members see the state, owners and admins the limits; K8 states by date; K9 read-only blocks a change and lets a licence import
-- through, which lifts it; K10 users can not read the table or call the installer.

do $$
declare
  ua uuid := gen_random_uuid(); um uuid := gen_random_uuid(); un uuid := gen_random_uuid(); ub uuid := gen_random_uuid();
  oa uuid; ob uuid; ok boolean; j jsonb; n int; c0 int; u0 int; lic text; sup uuid;
  mk text := 'L-TEST-1';
begin
  -- K1: the cloud
  if (select required from public.core_licence where id = 1) or public.core__licence_state() <> 'not_required' then
    raise exception 'FAIL K1a: a fresh server uses a licence';
  end if;
  insert into auth.users (id, aud, role, email) values (ua, 'authenticated', 'authenticated', 'lic-a@tests.invalid'),
    (um, 'authenticated', 'authenticated', 'lic-m@tests.invalid'), (un, 'authenticated', 'authenticated', 'lic-n@tests.invalid'),
    (ub, 'authenticated', 'authenticated', 'lic-b@tests.invalid');
  oa := public.bootstrap_organization('Licence A', 'licence-a', 'lic-a@tests.invalid');
  perform public.core_enable_all_modules(oa);
  perform set_config('request.headers', json_build_object('x-org-id', oa)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := false;
  begin perform public.core_import_licence('{"licenceId":"X"}', 'sig'); exception when others then ok := (sqlerrm = 'INVALID_STATE'); end;
  if not ok then raise exception 'FAIL K1b: a licence was imported on a server that does not use one'; end if;
  j := public.core_licence_status();
  if (j ->> 'state') <> 'not_required' or (j ->> 'required')::boolean then raise exception 'FAIL K1c: status %', j; end if;
  reset role;

  -- K2: the installer, with room for exactly one more company and two more people
  c0 := public.core__licence_companies();
  u0 := public.core__licence_users();
  lic := json_build_object('licenceId', mk, 'customer', 'Test customer', 'issued', current_date - 1, 'expires', current_date + 100,
                           'maxUsers', u0 + 2, 'maxCompanies', c0 + 1, 'modules', json_build_array('inventory', 'purchasing'))::text;
  perform public.core__install_licence(lic, 'c2lnbmF0dXJl');
  if public.core__licence_state() <> 'ok' or (select licence_id from public.core_licence where id = 1) <> mk then
    raise exception 'FAIL K2: the installer did not switch the licence on';
  end if;

  -- K3: one more company fits, the next is refused
  ob := public.bootstrap_organization('Licence B', 'licence-b', 'lic-b@tests.invalid');
  ok := false;
  begin perform public.bootstrap_organization('Licence C', 'licence-c', 'lic-b@tests.invalid'); exception when others then ok := (sqlerrm = 'LICENCE_LIMIT'); end;
  if not ok then raise exception 'FAIL K3: a company past the licence was created'; end if;

  -- K4: lic-b (owner of B) is one new person; um is the second; un is refused; lic-a joining B is not a new person
  if public.core__licence_users() <> u0 + 1 then raise exception 'FAIL K4a: people counted wrongly (%)', public.core__licence_users(); end if;
  insert into public.memberships (org_id, user_id, role) values (oa, um, 'member');
  ok := false;
  begin insert into public.memberships (org_id, user_id, role) values (oa, un, 'member'); exception when others then ok := (sqlerrm = 'LICENCE_LIMIT'); end;
  if not ok then raise exception 'FAIL K4b: a person past the licence was added'; end if;
  insert into public.memberships (org_id, user_id, role) values (ob, ua, 'admin');
  if public.core__licence_users() <> u0 + 2 then raise exception 'FAIL K4c: a person in two companies counted twice'; end if;

  -- K5: modules: B was set up after the licence; sales is not in it and stays off, inventory is on
  perform public.core_enable_all_modules(ob);
  if exists (select 1 from public.org_modules where org_id = ob and module_key = 'sales' and disabled_at is null)
     or not exists (select 1 from public.org_modules where org_id = ob and module_key = 'inventory' and disabled_at is null) then
    raise exception 'FAIL K5a: a module outside the licence is on, or a licensed one is off';
  end if;
  perform set_config('request.headers', json_build_object('x-org-id', ob)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', ub, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.core_set_module('sales', true);
  reset role;
  if exists (select 1 from public.org_modules where org_id = ob and module_key = 'sales' and disabled_at is null) then
    raise exception 'FAIL K5b: an owner switched on a module outside the licence';
  end if;

  -- K6: a member can not import; a bad file is refused; the owner imports, audited
  perform set_config('request.headers', json_build_object('x-org-id', oa)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', um, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := false;
  begin perform public.core_import_licence(lic, 'c2lnbmF0dXJl'); exception when others then ok := (sqlerrm = 'FORBIDDEN'); end;
  if not ok then raise exception 'FAIL K6a: a member imported a licence'; end if;
  -- K7 (member): the state only
  j := public.core_licence_status();
  if (j ->> 'state') <> 'ok' or j ? 'maxUsers' then raise exception 'FAIL K7a: a member saw the limits: %', j; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  ok := false;
  begin perform public.core_import_licence('not json', 'c2ln'); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL K6b: a broken file was accepted'; end if;
  ok := false;
  begin perform public.core_import_licence('{"licenceId":"X","customer":"Y"}', 'c2ln'); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL K6c: a file missing fields was accepted'; end if;
  j := public.core_import_licence(replace(lic, '"Test customer"', '"Test customer renewed"'), 'c2lnbmF0dXJl');
  -- K7 (owner): limits and usage
  if (j ->> 'customer') <> 'Test customer renewed' or (j ->> 'usedUsers')::int <> u0 + 2 or (j ->> 'maxCompanies')::int <> c0 + 1 then
    raise exception 'FAIL K7b: the owner status is wrong: %', j;
  end if;
  reset role;
  select count(*) into n from public.audit_log where org_id = oa and action = 'organization.licence_imported' and entity_id = mk;
  if n <> 1 then raise exception 'FAIL K6d: the import was not audited (%)', n; end if;

  -- K8: states by date
  if public.core__licence_state(current_date + 75) <> 'warning' or public.core__licence_state(current_date + 105) <> 'grace'
     or public.core__licence_state(current_date + 115) <> 'read_only' or public.core__licence_state(current_date + 50) <> 'ok' then
    raise exception 'FAIL K8: states by date';
  end if;

  -- K9: read-only: a change is refused, a licence import goes through and lifts it
  update public.core_licence set expires = current_date - 20 where id = 1;
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := false;
  begin perform public.pur_create_supplier('Read-only supplier', null, null, null); exception when others then ok := (sqlerrm = 'LICENCE_READ_ONLY'); end;
  if not ok then raise exception 'FAIL K9a: a change was saved on a read-only server'; end if;
  perform public.core_import_licence(lic, 'c2lnbmF0dXJl');
  sup := public.pur_create_supplier('After renewal', null, null, null);
  if sup is null then raise exception 'FAIL K9b: the new licence did not lift read-only'; end if;
  reset role;

  -- K10
  if has_table_privilege('authenticated', 'public.core_licence', 'select')
     or has_function_privilege('authenticated', 'public.core__install_licence(text, text)', 'execute')
     or has_function_privilege('authenticated', 'public.core__licence_state(date)', 'execute') then
    raise exception 'FAIL K10: users can reach the licence table or the installer';
  end if;

  raise exception 'ALL TESTS PASSED (everything rolled back)';
end $$;
