-- sql/tests/133_core_home_tiles.sql
-- sql/136: home page tiles, a company default and each person's own. Always rolls back. Needs sql/001-136.
-- Covers: H1 the owner saves the company default (audited), the same tile twice, order kept; H2 a member saves their own and reads
-- the company default and their own only; H3 members cannot save the company default; H4 shape checks (not a list, duplicate ids,
-- bad kind, settings not an object, too many); H5 reset goes back to the company default; H6 another company sees nothing; anonymous
-- refused; no direct writes.

do $$
declare
  u uuid := gen_random_uuid(); m uuid := gen_random_uuid(); m2 uuid := gen_random_uuid(); x uuid := gen_random_uuid();
  o uuid; ob uuid; t jsonb; ok boolean; n int;
begin
  insert into auth.users (id, aud, role, email) values
    (u, 'authenticated', 'authenticated', 'ht-o@tests.invalid'), (m, 'authenticated', 'authenticated', 'ht-m@tests.invalid'),
    (m2, 'authenticated', 'authenticated', 'ht-m2@tests.invalid'), (x, 'authenticated', 'authenticated', 'ht-x@tests.invalid');
  o := public.bootstrap_organization('Tiles Test A', 'tiles-test-a', 'ht-o@tests.invalid');
  ob := public.bootstrap_organization('Tiles Test B', 'tiles-test-b', 'ht-x@tests.invalid');
  insert into public.memberships (org_id, user_id, role) values (o, m, 'member'), (o, m2, 'viewer');
  perform set_config('request.headers', json_build_object('x-org-id', o)::text, true);

  -- H1: the owner's company default: top products twice (by value and by quantity), sales hidden
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;
  t := public.core_save_home_layout('company', '[
    {"id": "a", "kind": "top_products", "settings": {"by": "value", "period": "this_month"}},
    {"id": "b", "kind": "top_products", "settings": {"by": "qty"}},
    {"id": "c", "kind": "sales", "hidden": true, "extra": 1}]'::jsonb);
  reset role;
  if jsonb_array_length(t) <> 3 or t -> 0 ->> 'id' <> 'a' or t -> 1 -> 'settings' ->> 'by' <> 'qty' or (t -> 2 ->> 'hidden')::boolean is not true
     or (t -> 0 ->> 'hidden')::boolean is not false or t -> 2 ? 'extra' then
    raise exception 'FAIL H1a: saved %', t;
  end if;
  if not exists (select 1 from public.audit_log where org_id = o and action = 'core.home_layout.company_saved') then
    raise exception 'FAIL H1b: the company default was not audited';
  end if;

  -- H2: a member's own layout; they read the company default and their own, not another person's
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.core_save_home_layout('mine', '[{"id": "z", "kind": "expiry"}]'::jsonb);
  select count(*) into n from public.core_home_layouts;
  reset role;
  if n <> 2 then raise exception 'FAIL H2a: the member sees % layouts (expected the company default and their own)', n; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', m2, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.core_save_home_layout('mine', '[]'::jsonb); -- a viewer may keep their own (an empty page)
  select count(*) into n from public.core_home_layouts where user_id = m;
  reset role;
  if n <> 0 then raise exception 'FAIL H2b: a person read someone else''s layout'; end if;

  -- H3: members cannot save the company default
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := false; begin perform public.core_save_home_layout('company', '[]'::jsonb); exception when others then ok := (sqlerrm = 'FORBIDDEN'); end;
  if not ok then raise exception 'FAIL H3: a member saved the company default'; end if;

  -- H4: shape checks
  ok := false; begin perform public.core_save_home_layout('mine', '{"id": "a"}'::jsonb); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL H4a: not a list was accepted'; end if;
  ok := false; begin perform public.core_save_home_layout('mine', '[{"id": "a", "kind": "sales"}, {"id": "a", "kind": "expiry"}]'::jsonb); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL H4b: two tiles with the same id were accepted'; end if;
  ok := false; begin perform public.core_save_home_layout('mine', '[{"id": "a", "kind": "Sales Tile"}]'::jsonb); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL H4c: a bad kind was accepted'; end if;
  ok := false; begin perform public.core_save_home_layout('mine', '[{"id": "a", "kind": "sales", "settings": [1]}]'::jsonb); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL H4d: settings that are not an object were accepted'; end if;
  ok := false;
  begin perform public.core_save_home_layout('mine', (select jsonb_agg(jsonb_build_object('id', g::text, 'kind', 'sales')) from generate_series(1, 41) g));
  exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL H4e: 41 tiles were accepted'; end if;
  ok := false; begin perform public.core_save_home_layout('everyone', '[]'::jsonb); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL H4f: an unknown scope was accepted'; end if;

  -- H5: reset
  perform public.core_reset_my_home_layout();
  select count(*) into n from public.core_home_layouts;
  reset role;
  if n <> 1 then raise exception 'FAIL H5: after reset the member sees % layouts (expected the company default only)', n; end if;

  -- H6: another company; anonymous; no direct writes
  set local role authenticated;
  ok := false; begin insert into public.core_home_layouts (org_id, user_id, tiles) values (o, m, '[]'); exception when insufficient_privilege then ok := true; end;
  reset role;
  if not ok then raise exception 'FAIL H6a: a signed-in user wrote the table directly'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-org-id', ob)::text, true);
  set local role authenticated;
  select count(*) into n from public.core_home_layouts;
  reset role;
  if n <> 0 then raise exception 'FAIL H6b: another company sees % layouts', n; end if;
  ok := false; begin set local role anon; perform public.core_save_home_layout('mine', '[]'::jsonb); exception when insufficient_privilege then ok := true; end; reset role;
  if not ok then raise exception 'FAIL H6c: anonymous could save a layout'; end if;

  raise exception 'ALL TESTS PASSED (everything rolled back)';
end $$;
