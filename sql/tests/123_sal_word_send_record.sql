-- sql/tests/123_sal_word_send_record.sql
-- sql/126: a Word download goes into the send records. Always rolls back. Needs sql/001-126.
-- Covers: W1 a member records a Word download (layout "word", the template, the audit row names it); W2 a template for another kind of
-- document, W3 a removed template and W4 another company's template are refused; W5 a template on a print and W6 "word" without a
-- template are refused; W7 the 7-argument call still records (no template); W8 a viewer can not record; W9 another company can not
-- record on this invoice.

do $$
declare
  u uuid := gen_random_uuid();  -- owner of A
  m uuid := gen_random_uuid();  -- member of A
  v uuid := gen_random_uuid();  -- viewer of A
  x uuid := gen_random_uuid();  -- owner of B
  o uuid; ob uuid; w uuid; i uuid; c uuid; so uuid; rq uuid; ol uuid; d1 uuid; inv1 uuid;
  t1 uuid; tn uuid; tr uuid; tb uuid; s1 uuid; s2 uuid; code text; r record;
  docx text := encode(convert_to('PK fake word file for the test', 'UTF8'), 'base64');
begin
  insert into auth.users (id, aud, role, email) values
    (u, 'authenticated', 'authenticated', 'ws-o@tests.invalid'), (m, 'authenticated', 'authenticated', 'ws-m@tests.invalid'),
    (v, 'authenticated', 'authenticated', 'ws-v@tests.invalid'), (x, 'authenticated', 'authenticated', 'ws-x@tests.invalid');
  o := public.bootstrap_organization('Word Sends A', 'word-sends-a', 'ws-o@tests.invalid');
  ob := public.bootstrap_organization('Word Sends B', 'word-sends-b', 'ws-x@tests.invalid');
  insert into public.memberships (org_id, user_id, role) values (o, m, 'member'), (o, v, 'viewer');
  perform public.core_enable_all_modules(o); perform public.core_enable_all_modules(ob);

  -- company B's template
  perform set_config('request.headers', json_build_object('x-org-id', ob)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  set local role authenticated;
  tb := public.core_add_doc_template('invoice', 'B invoice', 'en', docx, '{}', true);
  reset role;

  -- an issued invoice in company A, and A's templates
  perform set_config('request.headers', json_build_object('x-org-id', o)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;
  w := public.inv_create_warehouse('MAIN', 'Main');
  i := public.inv_create_item('WS-1', 'Word item', null, 'piece', 50, w);
  c := public.sal_create_customer('Word customer', null, 'Cairo', '01000000000', null, null, null, 'buyer@example.com');
  so := (public.sal_create_order(c, w, jsonb_build_array(jsonb_build_object('itemId', i, 'qty', 10, 'unitPriceMinor', 1000))) ->> 'id')::uuid;
  t1 := public.core_add_doc_template('invoice', 'Main invoice', 'ar', docx, '{}', true);
  tn := public.core_add_doc_template('note', 'Main note', 'ar', docx, '{}', true);
  tr := public.core_add_doc_template('invoice', 'Old invoice', 'en', docx, '{}', false);
  perform public.core_remove_doc_template(tr);
  reset role;
  select id into ol from public.sal_order_lines where order_id = so;
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  set local role authenticated; rq := (public.sal_request_stock(so) ->> 'id')::uuid; reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated; perform public.inv_decide_request(rq, 'approved'); reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  set local role authenticated; perform public.inv_post_issue(rq); reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;
  d1 := (public.sal_save_invoice_draft(null, so, current_date, jsonb_build_array(jsonb_build_object('orderLineId', ol, 'qty', 4))) ->> 'id')::uuid;
  inv1 := (public.sal_issue_invoice_draft(d1) ->> 'id')::uuid;
  reset role;

  -- ---- W1: a member records a Word download
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  set local role authenticated;
  s1 := public.sal_record_doc_send('invoice', inv1, 'download', 'device', null, 'simple', 'ar', t1);
  reset role;
  select * into r from public.core_doc_sends where id = s1;
  if r.layout is distinct from 'word' or r.template_id is distinct from t1 or r.channel <> 'download' or r.language <> 'ar' or r.sent_by <> m then
    raise exception 'FAIL W1: record % / % / % / %', r.layout, r.template_id, r.channel, r.language;
  end if;
  if not exists (select 1 from public.audit_log where org_id = o and action = 'sales.document.sent' and entity_id = inv1::text
                  and actor_user_id = m and summary like '%downloaded from the Word template Main invoice%') then
    raise exception 'FAIL W1: no audit row naming the template';
  end if;

  set local role authenticated;
  -- ---- W2: a note template on an invoice
  begin perform public.sal_record_doc_send('invoice', inv1, 'download', 'device', null, null, 'ar', tn); code := null;
  exception when others then code := sqlerrm; end;
  if code is distinct from 'NOT_FOUND' then raise exception 'FAIL W2: note template on an invoice gave %', code; end if;
  -- ---- W3: a removed template
  begin perform public.sal_record_doc_send('invoice', inv1, 'download', 'device', null, null, 'en', tr); code := null;
  exception when others then code := sqlerrm; end;
  if code is distinct from 'NOT_FOUND' then raise exception 'FAIL W3: removed template gave %', code; end if;
  -- ---- W4: company B's template
  begin perform public.sal_record_doc_send('invoice', inv1, 'download', 'device', null, null, 'en', tb); code := null;
  exception when others then code := sqlerrm; end;
  if code is distinct from 'NOT_FOUND' then raise exception 'FAIL W4: another company''s template gave %', code; end if;
  -- ---- W5: a template on a print
  begin perform public.sal_record_doc_send('invoice', inv1, 'print', 'device', null, null, 'ar', t1); code := null;
  exception when others then code := sqlerrm; end;
  if code is distinct from 'INVALID_INPUT' then raise exception 'FAIL W5: a template on a print gave %', code; end if;
  -- ---- W6: "word" without a template
  begin perform public.sal_record_doc_send('invoice', inv1, 'download', 'device', null, 'word', 'ar', null); code := null;
  exception when others then code := sqlerrm; end;
  if code is distinct from 'INVALID_INPUT' then raise exception 'FAIL W6: word without a template gave %', code; end if;
  begin perform public.sal_record_doc_send('invoice', inv1, 'download', 'device', null, 'word', 'ar'); code := null;
  exception when others then code := sqlerrm; end;
  if code is distinct from 'INVALID_INPUT' then raise exception 'FAIL W6: word without a template (7 arguments) gave %', code; end if;
  -- ---- W7: the 7-argument call still records, with no template
  s2 := public.sal_record_doc_send('invoice', inv1, 'print', 'device', null, 'simple', 'ar');
  reset role;
  select * into r from public.core_doc_sends where id = s2;
  if r.layout is distinct from 'simple' or r.template_id is not null or r.channel <> 'print' then
    raise exception 'FAIL W7: 7-argument record % / %', r.layout, r.template_id;
  end if;
  if (select count(*) from public.core_doc_sends where org_id = o and doc_id = inv1) <> 2 then
    raise exception 'FAIL W7: a refused call left a record';
  end if;

  -- ---- W8: a viewer can not record
  perform set_config('request.jwt.claims', json_build_object('sub', v, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin perform public.sal_record_doc_send('invoice', inv1, 'download', 'device', null, null, 'ar', t1); code := null;
  exception when others then code := sqlerrm; end;
  if code is distinct from 'FORBIDDEN' then raise exception 'FAIL W8: viewer gave %', code; end if;
  reset role;

  -- ---- W9: company B can not record on A's invoice, with A's template or its own
  perform set_config('request.headers', json_build_object('x-org-id', ob)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin perform public.sal_record_doc_send('invoice', inv1, 'download', 'device', null, null, 'en', tb); code := null;
  exception when others then code := sqlerrm; end;
  if code is distinct from 'NOT_FOUND' then raise exception 'FAIL W9: company B recorded on A''s invoice (%)', code; end if;
  begin perform public.sal_record_doc_send('invoice', inv1, 'download', 'device', null, null, 'ar', t1); code := null;
  exception when others then code := sqlerrm; end;
  if code is distinct from 'NOT_FOUND' then raise exception 'FAIL W9: company B used A''s template (%)', code; end if;
  reset role;
  if (select count(*) from public.core_doc_sends where doc_id = inv1) <> 2 then raise exception 'FAIL W9: a record was added'; end if;

  raise exception 'ALL TESTS PASSED (everything rolled back)';
end $$;
