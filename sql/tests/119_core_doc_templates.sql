-- sql/tests/119_core_doc_templates.sql
-- Word templates (sql/122). Always rolls back. Needs sql/001-122.
-- Covers: owners and admins add, rename, set the default and remove (audited, never the file in the audit row); members and viewers
-- can not; the database works out size and fingerprint; a file that is not a zip, a bad placeholder name or a bad type is refused; one
-- default per document type and language; members read the list but not the file column, and get the file through the function;
-- a removed template is gone from the function; company isolation (another company sees, reads, changes and removes nothing);
-- send records accept "word" and a template id.

do $$
declare
  u uuid := gen_random_uuid();   -- owner, company A
  m uuid := gen_random_uuid();   -- member, company A
  v uuid := gen_random_uuid();   -- viewer, company A
  x uuid := gen_random_uuid();   -- owner, company B
  o uuid; ob uuid; t1 uuid; t2 uuid; t3 uuid; code text; det text; n int; f text;
  docx text := encode(convert_to('PK fake word file for the test', 'UTF8'), 'base64');
begin
  insert into auth.users (id, aud, role, email) values
    (u, 'authenticated', 'authenticated', 'wt-o@tests.invalid'), (m, 'authenticated', 'authenticated', 'wt-m@tests.invalid'),
    (v, 'authenticated', 'authenticated', 'wt-v@tests.invalid'), (x, 'authenticated', 'authenticated', 'wt-x@tests.invalid');
  o := public.bootstrap_organization('Templates A', 'templates-a', 'wt-o@tests.invalid');
  insert into public.memberships (org_id, user_id, role) values (o, m, 'member'), (o, v, 'viewer');

  -- ---- A: owner adds
  perform set_config('request.headers', json_build_object('x-org-id', o)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;
  t1 := public.core_add_doc_template('invoice', 'Our invoice', 'en', docx, array['customer_name', 'total', 'lines'], true);
  t2 := public.core_add_doc_template('invoice', 'Second invoice', 'en', docx, array['total'], true);
  t3 := public.core_add_doc_template('note', 'فاتورة', 'ar', docx, '{}', false);
  select count(*) into n from public.core_doc_templates where is_default and doc_type = 'invoice' and language = 'en';
  if n <> 1 or not (select is_default from public.core_doc_templates where id = t2) then raise exception 'FAIL A1: % defaults', n; end if;
  if (select file_size from public.core_doc_templates where id = t1) <> octet_length(convert_to('PK fake word file for the test', 'UTF8'))
     or (select sha256 from public.core_doc_templates where id = t1) !~ '^[0-9a-f]{64}$' then
    raise exception 'FAIL A2: size or fingerprint not worked out';
  end if;
  -- refused shapes
  foreach f in array array['not-base64!', encode(convert_to('MZ not a zip', 'UTF8'), 'base64')] loop
    begin perform public.core_add_doc_template('invoice', 'Bad', 'en', f, '{}', false); code := null;
    exception when others then code := sqlerrm; end;
    if code is distinct from 'INVALID_INPUT' then raise exception 'FAIL A3: bad file gave %', code; end if;
  end loop;
  begin perform public.core_add_doc_template('invoice', 'Bad', 'en', docx, array['Customer Name'], false); code := null;
  exception when others then code := sqlerrm; end;
  if code is distinct from 'INVALID_INPUT' then raise exception 'FAIL A4: bad placeholder gave %', code; end if;
  begin perform public.core_add_doc_template('quote', 'Bad', 'en', docx, '{}', false); code := null;
  exception when others then code := sqlerrm; end;
  if code is distinct from 'INVALID_INPUT' then raise exception 'FAIL A5: unknown type gave %', code; end if;

  -- ---- C: rename and default; then remove
  perform public.core_update_doc_template(t1, 'Main invoice', true);
  if (select name from public.core_doc_templates where id = t1) <> 'Main invoice'
     or (select is_default from public.core_doc_templates where id = t2) then
    raise exception 'FAIL C1: rename or default swap';
  end if;
  perform public.core_remove_doc_template(t2);
  reset role;
  select count(*) into n from public.audit_log where org_id = o and action like 'core.doc_template.%';
  if n <> 5 then raise exception 'FAIL C2: % audit rows (want 5: three added, one changed, one removed)', n; end if;
  if exists (select 1 from public.audit_log where org_id = o and action like 'core.doc_template.%' and (coalesce(after::text, '') like '%' || docx || '%')) then
    raise exception 'FAIL C3: the file is in the audit log';
  end if;

  -- ---- M: a member reads the list, not the file column; the file through the function; can not change anything
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.core_doc_templates where deleted_at is null;
  if n <> 2 then raise exception 'FAIL M1: member sees % templates', n; end if;
  begin select file into f from public.core_doc_templates limit 1; code := null;
  exception when others then code := sqlstate; end;
  if code is distinct from '42501' then raise exception 'FAIL M2: the file column was readable (%)', code; end if;
  if public.core_doc_template_file(t1) <> docx then raise exception 'FAIL M3: file through the function'; end if;
  begin perform public.core_doc_template_file(t2); code := null;
  exception when others then code := sqlerrm; end;
  if code is distinct from 'NOT_FOUND' then raise exception 'FAIL M4: a removed template gave %', code; end if;
  begin perform public.core_add_doc_template('invoice', 'Mine', 'en', docx, '{}', false); code := null;
  exception when others then code := sqlerrm; end;
  if code is distinct from 'FORBIDDEN' then raise exception 'FAIL M5: member added (%)', code; end if;
  begin perform public.core_remove_doc_template(t1); code := null;
  exception when others then code := sqlerrm; end;
  if code is distinct from 'FORBIDDEN' then raise exception 'FAIL M6: member removed (%)', code; end if;
  begin insert into public.core_doc_templates (org_id, doc_type, name, language, file, file_size, sha256, created_by)
        values (o, 'invoice', 'x', 'en', docx, 1, repeat('a', 64), m); code := null;
  exception when others then code := sqlstate; end;
  if code is distinct from '42501' then raise exception 'FAIL M7: direct insert gave %', code; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin perform public.core_update_doc_template(t1, 'Viewer', null); code := null;
  exception when others then code := sqlerrm; end;
  if code is distinct from 'FORBIDDEN' then raise exception 'FAIL M8: viewer changed (%)', code; end if;

  -- ---- I: another company sees and changes nothing
  reset role;
  ob := public.bootstrap_organization('Templates B', 'templates-b', 'wt-x@tests.invalid');
  perform set_config('request.headers', json_build_object('x-org-id', ob)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.core_doc_templates;
  if n <> 0 then raise exception 'FAIL I1: company B sees % templates of A', n; end if;
  begin perform public.core_doc_template_file(t1); code := null;
  exception when others then code := sqlerrm; end;
  if code is distinct from 'NOT_FOUND' then raise exception 'FAIL I2: company B read A''s file (%)', code; end if;
  begin perform public.core_remove_doc_template(t1); code := null;
  exception when others then code := sqlerrm; end;
  if code is distinct from 'NOT_FOUND' then raise exception 'FAIL I3: company B removed A''s template (%)', code; end if;
  begin perform public.core_update_doc_template(t1, 'Taken', true); code := null;
  exception when others then code := sqlerrm; end;
  if code is distinct from 'NOT_FOUND' then raise exception 'FAIL I4: company B changed A''s template (%)', code; end if;
  perform set_config('request.headers', json_build_object('x-org-id', o)::text, true);
  begin perform public.core_doc_template_file(t1); code := null;
  exception when others then code := sqlerrm; end;
  if code is null or code not in ('FORBIDDEN', 'NOT_A_MEMBER') then raise exception 'FAIL I5: company B asked for A by id (%)', code; end if;

  -- ---- S: send records accept "word" and the template
  reset role;
  insert into public.core_doc_sends (org_id, doc_type, doc_id, channel, layout, language, sent_by, template_id)
  values (o, 'invoice', gen_random_uuid(), 'download', 'word', 'en', u, t1);
  begin
    insert into public.core_doc_sends (org_id, doc_type, doc_id, channel, layout, language, sent_by, template_id)
    values (o, 'invoice', gen_random_uuid(), 'download', 'word', 'en', u, gen_random_uuid());
    code := null;
  exception when others then code := sqlstate; end;
  if code is distinct from '23503' then raise exception 'FAIL S1: a template of no company was accepted (%)', code; end if;

  raise exception 'ALL TESTS PASSED (everything rolled back)';
end $$;
