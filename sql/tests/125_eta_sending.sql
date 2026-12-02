-- sql/tests/125_eta_sending.sql
-- sql/128: Tax Authority (ETA) sending, part 1a. Always rolls back. Needs sql/001-128.
-- Covers: E1 the 'eta' provider (client ID checked, switching on needs the tax details); E2 the callback key (owners and admins,
-- shown once, only its hash kept, a new key replaces the old, the connection id stays); E3 queueing (an issued invoice when sending is
-- on, nothing when it is off); E4 the job's view (what is due, the document's data, with the one tax number); E5 answers (accepted,
-- refused with an alert, statuses only move forward, a note waits for its invoice); E6 the callback (company by connection id, each
-- deliveryId once, unknown documents ignored); E7 failures (retry with a wait, final with an alert); E8 voiding (refused once ETA has
-- the invoice, withdrawn while waiting); E9 send again (owners and admins, refused and failed only); E10 one tax number; E11 isolation
-- and no direct writes or service functions for users; E12 audit rows.

do $$
declare
  u uuid := gen_random_uuid();  -- owner of A
  m uuid := gen_random_uuid();  -- member of A
  x uuid := gen_random_uuid();  -- owner of B
  o uuid; ob uuid; w uuid; i uuid; c uuid; cf uuid; so uuid; rq uuid; ol uuid; d1 uuid; d2 uuid; inv1 uuid; inv2 uuid; il1 uuid;
  nt uuid; e1 uuid; e2 uuid; en uuid; j jsonb; k jsonb; k2 jsonb; n bigint; ok boolean; code text; r record; t text;
begin
  insert into auth.users (id, aud, role, email) values
    (u, 'authenticated', 'authenticated', 'eta-o@tests.invalid'), (m, 'authenticated', 'authenticated', 'eta-m@tests.invalid'),
    (x, 'authenticated', 'authenticated', 'eta-x@tests.invalid');
  o := public.bootstrap_organization('ETA send A', 'eta-send-a', 'eta-o@tests.invalid');
  ob := public.bootstrap_organization('ETA send B', 'eta-send-b', 'eta-x@tests.invalid');
  insert into public.memberships (org_id, user_id, role) values (o, m, 'member');
  perform public.core_enable_all_modules(o); perform public.core_enable_all_modules(ob);
  -- E-invoicing is not in "all modules"; A sends to ETA, B has the app but does not send
  insert into public.org_modules (org_id, module_key) select v, 'einvoicing' from unnest(array[o, ob]) v
   where not exists (select 1 from public.org_modules z where z.org_id = v and z.module_key = 'einvoicing');

  -- ---- E1: the provider
  perform set_config('request.headers', json_build_object('x-org-id', o)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := false; begin perform public.core_save_provider_fields('eta', '{"client_id":"bad id!"}'); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL E1a: a client ID with spaces was saved'; end if;
  j := public.core_save_provider_fields('eta', '{"client_id":"4b6c1e2a-test-client","client_secret":"eta_secret_for_the_test_123"}');
  if not (j -> 'savedFields') ? 'client_secret' then raise exception 'FAIL E1b: saved fields %', j; end if;
  ok := false; begin perform public.core_save_integration('eta', true, 'live', '{}'); exception when others then ok := (sqlerrm = 'INVALID_STATE'); end;
  if not ok then raise exception 'FAIL E1c: ETA switched on without the tax details'; end if;
  perform public.eta_save_profile('100200300', 'ETA Seller LLC', '4620', 'preprod');
  perform public.eta_save_branch(null, '0', 'Head office', 'Cairo', 'Nasr City', '1 Test St', '1');
  perform public.core_save_integration('eta', true, 'live', '{}');
  reset role;
  if public.core__provider_credentials(o, 'eta') ->> 'client_secret' is distinct from 'eta_secret_for_the_test_123'
     or public.core__provider_credentials(o, 'eta') ->> 'client_id' is distinct from '4b6c1e2a-test-client' then
    raise exception 'FAIL E1d: the job cannot read the saved ETA login';
  end if;

  -- ---- E2: the callback key
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := false; begin perform public.eta_new_callback_key(); exception when others then ok := (sqlerrm = 'FORBIDDEN'); end;
  reset role;
  if not ok then raise exception 'FAIL E2a: a member made a callback key'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated; k := public.eta_new_callback_key(); k2 := public.eta_new_callback_key(); reset role;
  if k ->> 'connectionId' !~ '^etc_[A-Za-z0-9]{24}$' or length(k ->> 'key') < 40 then raise exception 'FAIL E2b: %', k; end if;
  if k2 ->> 'connectionId' <> k ->> 'connectionId' or k2 ->> 'key' = k ->> 'key' then raise exception 'FAIL E2c: a new key changed the address or kept the key'; end if;
  j := public.eta__accept_callback(k ->> 'connectionId');
  if (j ->> 'orgId')::uuid <> o or j ->> 'keyHash' <> encode(extensions.digest(k2 ->> 'key', 'sha256'), 'hex') then raise exception 'FAIL E2d: %', j; end if;
  if exists (select 1 from public.core_integrations where org_id = o and kind = 'eta' and settings::text like '%' || (k2 ->> 'key') || '%') then
    raise exception 'FAIL E2e: the callback key itself is stored';
  end if;
  if public.eta__accept_callback('etc_000000000000000000000000') is not null then raise exception 'FAIL E2f: an unknown connection id was accepted'; end if;

  -- an issued invoice in A (the member asks for stock, the owner approves)
  set local role authenticated;
  w := public.inv_create_warehouse('MAIN', 'Main');
  i := public.inv_create_item('ETA-1', 'ETA item', null, 'piece', 50, w);
  perform public.eta_set_item_codes(i, 'EGS', 'EG-100200300-1', 'EA', null);
  c := public.sal_create_customer('ETA customer', null, 'Cairo', '01000000000', null, null, null, 'buyer@example.com');
  cf := public.sal_create_customer('Foreign customer', null, 'Berlin', null, null, null, null, null);
  so := (public.sal_create_order(c, w, jsonb_build_array(jsonb_build_object('itemId', i, 'qty', 10, 'unitPriceMinor', 1000))) ->> 'id')::uuid;
  reset role;
  select id into ol from public.sal_order_lines where order_id = so;
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  set local role authenticated; rq := (public.sal_request_stock(so) ->> 'id')::uuid; reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated; perform public.inv_decide_request(rq, 'approved'); reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  set local role authenticated; perform public.inv_post_issue(rq); reset role;

  -- ---- E10: one tax number
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.eta_set_customer_tax(c, 'B', '200-300-400', 'EG', 'Giza', 'Dokki', '2 Test St', '2');
  ok := false; begin perform public.eta_set_customer_tax(c, 'B', '12345', 'EG', 'Giza', 'Dokki', '2 Test St', '2'); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL E10a: a 5-digit business number was accepted'; end if;
  ok := false; begin perform public.eta_set_customer_tax(c, 'P', '12345678901234', 'EG', null, null, null, null); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL E10b: a national ID starting with 1 was accepted'; end if;
  ok := false; begin perform public.eta_set_customer_tax(c, 'B', 'AB12345', 'EG', 'Giza', 'Dokki', '2 Test St', '2'); exception when others then ok := (sqlerrm = 'INVALID_INPUT'); end;
  if not ok then raise exception 'FAIL E10c: letters in a business number were accepted'; end if;
  perform public.eta_set_customer_tax(cf, 'F', 'DE811569869X', 'DE', 'Berlin', 'Mitte', 'Hauptstr', '9');
  reset role;
  select * into r from public.sal_customers where id = c;
  if r.tax_number is distinct from '200-300-400' or r.tax_id is not null or r.tax_id_type <> 'B' then raise exception 'FAIL E10d: % / %', r.tax_number, r.tax_id; end if;
  select * into r from public.sal_customers where id = cf;
  if r.tax_id is distinct from 'DE811569869X' or r.tax_number is not null then raise exception 'FAIL E10e: a foreign id went to % / %', r.tax_number, r.tax_id; end if;

  -- ---- E3: queueing
  set local role authenticated;
  d1 := (public.sal_save_invoice_draft(null, so, current_date, jsonb_build_array(jsonb_build_object('orderLineId', ol, 'qty', 4))) ->> 'id')::uuid;
  inv1 := (public.sal_issue_invoice_draft(d1) ->> 'id')::uuid;
  d2 := (public.sal_save_invoice_draft(null, so, current_date, jsonb_build_array(jsonb_build_object('orderLineId', ol, 'qty', 3))) ->> 'id')::uuid;
  inv2 := (public.sal_issue_invoice_draft(d2) ->> 'id')::uuid;
  reset role;
  select id into e1 from public.eta_documents where org_id = o and invoice_id = inv1 and status = 'queued' and doc_type = 'invoice';
  select id into e2 from public.eta_documents where org_id = o and invoice_id = inv2 and status = 'queued';
  if e1 is null or e2 is null then raise exception 'FAIL E3a: issued invoices were not queued'; end if;
  if (select internal_id from public.eta_documents where id = e1) <> (select number from public.sal_invoices where id = inv1) then raise exception 'FAIL E3b: internal id'; end if;
  select id into il1 from public.sal_invoice_lines where invoice_id = inv1;

  -- ---- E4: the job's view
  j := public.eta__due(50);
  select x2 into k from jsonb_array_elements(j) x2 where (x2 ->> 'orgId')::uuid = o;
  if k is null or k ->> 'environment' <> 'preprod' or not (k -> 'send') @> to_jsonb(array[e1, e2]) or k -> 'credentials' ->> 'client_id' <> '4b6c1e2a-test-client' then
    raise exception 'FAIL E4a: due list %', k;
  end if;
  if exists (select 1 from jsonb_array_elements(j) x2 where (x2 ->> 'orgId')::uuid = ob) then raise exception 'FAIL E4b: company B (not sending) is due'; end if;
  j := public.eta__document_source(o, e1);
  if j ->> 'kind' <> 'invoice' or j -> 'company' ->> 'registrationNumber' <> '100200300' or j -> 'company' -> 'branch' ->> 'code' <> '0'
     or j -> 'customer' ->> 'taxId' <> '200300400' or j -> 'customer' ->> 'taxIdType' <> 'B'
     or jsonb_array_length(j -> 'lines') <> 1 or (j -> 'lines' -> 0 ->> 'qty')::numeric <> 4 or (j -> 'lines' -> 0 ->> 'unitPriceMinor')::bigint <> 1000
     or j -> 'lines' -> 0 -> 'item' ->> 'etaItemCode' <> 'EG-100200300-1' or j ->> 'issuedAt' !~ '^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$' then
    raise exception 'FAIL E4c: document source %', j;
  end if;
  if public.eta__document_source(ob, e1) is not null then raise exception 'FAIL E4d: company B read A''s document'; end if;

  -- ---- E5: answers
  n := public.eta__record_submitted(o, 'SUB-1', 'preprod', '1.0', repeat('a', 64), jsonb_build_array(
         jsonb_build_object('id', e1, 'accepted', true, 'uuid', 'ETAUUID1', 'longId', 'LONG1'),
         jsonb_build_object('id', e2, 'accepted', false, 'error', jsonb_build_object('code', 'BadStructure', 'message', 'Item code unknown'))));
  if n <> 2 then raise exception 'FAIL E5a: % recorded', n; end if;
  select * into r from public.eta_documents where id = e1;
  if r.status <> 'submitted' or r.eta_uuid <> 'ETAUUID1' or r.submission_uuid <> 'SUB-1' or r.attempts <> 1 or r.environment <> 'preprod' then raise exception 'FAIL E5b: %', to_jsonb(r); end if;
  select * into r from public.eta_documents where id = e2;
  if r.status <> 'invalid' or r.last_error <> 'Item code unknown' or r.alerted_at is null then raise exception 'FAIL E5c: %', to_jsonb(r); end if;
  if not exists (select 1 from public.msg_outbox where org_id = o and recipient_id = u and entity_id = e2) then raise exception 'FAIL E5d: no alert to the owner'; end if;
  if exists (select 1 from public.msg_outbox where org_id = o and recipient_id = m and entity_id = e2) then raise exception 'FAIL E5e: a member was alerted'; end if;
  -- recording the same document again does nothing (only queued ones are taken)
  if public.eta__record_submitted(o, 'SUB-2', 'preprod', '1.0', repeat('b', 64), jsonb_build_array(jsonb_build_object('id', e1, 'accepted', true, 'uuid', 'OTHER'))) <> 0 then
    raise exception 'FAIL E5f: a submitted document was recorded twice';
  end if;
  -- a credit note on inv1 waits while inv1 is only submitted
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  set local role authenticated;
  nt := (public.sal_submit_note(inv1, 'credit', 'Damaged', jsonb_build_array(jsonb_build_object('invoiceLineId', il1, 'qty', 1))) ->> 'id')::uuid;
  reset role;
  if exists (select 1 from public.eta_documents where note_id = nt) then raise exception 'FAIL E5g: a note waiting for approval was queued'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated; perform public.sal_decide_note(nt, 'approved', null, 'app'); reset role;
  select id into en from public.eta_documents where note_id = nt and doc_type = 'credit' and status = 'queued';
  if en is null then raise exception 'FAIL E5h: an approved credit note was not queued'; end if;
  if public.eta__document_source(o, en) ->> 'wait' is null then raise exception 'FAIL E5i: the note does not wait for its invoice'; end if;
  -- statuses: valid, then never back to submitted
  if public.eta__record_statuses(o, jsonb_build_array(jsonb_build_object('id', e1, 'status', 'Valid', 'longId', 'LONG1B'))) <> 1 then raise exception 'FAIL E5j'; end if;
  perform public.eta__record_statuses(o, jsonb_build_array(jsonb_build_object('id', e1, 'status', 'Submitted')));
  select * into r from public.eta_documents where id = e1;
  if r.status <> 'valid' or r.long_id <> 'LONG1B' or r.decided_at is null then raise exception 'FAIL E5k: %', to_jsonb(r); end if;
  j := public.eta__document_source(o, en);
  if j ->> 'wait' is not null or j -> 'references' <> '["ETAUUID1"]'::jsonb then raise exception 'FAIL E5l: note references %', j; end if;

  -- ---- E6: the callback
  if public.eta__record_callback(o, 'DLV-1', jsonb_build_array(jsonb_build_object('uuid', 'ETAUUID1', 'status', 'Cancelled'), jsonb_build_object('uuid', 'NOT-OURS', 'status', 'Valid'))) <> 'ok' then
    raise exception 'FAIL E6a';
  end if;
  if (select status from public.eta_documents where id = e1) <> 'cancelled' then raise exception 'FAIL E6b: the callback did not cancel'; end if;
  if public.eta__record_callback(o, 'DLV-1', '[]'::jsonb) <> 'duplicate' then raise exception 'FAIL E6c: a repeated delivery was applied again'; end if;
  -- company B cannot move A's document even with its uuid
  perform public.eta__record_callback(ob, 'DLV-B', jsonb_build_array(jsonb_build_object('uuid', 'ETAUUID1', 'status', 'Valid')));
  if (select status from public.eta_documents where id = e1) <> 'cancelled' then raise exception 'FAIL E6d: company B moved A''s document'; end if;
  ok := false; begin update public.eta_events set message_count = 9 where org_id = o; exception when others then ok := true; end;
  if not ok then raise exception 'FAIL E6e: an event row was changed'; end if;

  -- ---- E7: failures
  perform public.eta__record_failure(o, array[en], 'ETA did not answer', null, false);
  select * into r from public.eta_documents where id = en;
  if r.status <> 'queued' or r.attempts <> 1 or r.next_attempt_at < now() + interval '4 minutes' or r.alerted_at is not null then raise exception 'FAIL E7a: %', to_jsonb(r); end if;
  perform public.eta__record_failure(o, array[en], 'Too many requests', 3600, false);
  select * into r from public.eta_documents where id = en;
  if r.next_attempt_at < now() + interval '59 minutes' then raise exception 'FAIL E7b: Retry-After was ignored'; end if;
  perform public.eta__record_failure(o, array[en], 'The item has no ETA unit', null, true, '[{"field":"unit"}]'::jsonb);
  select * into r from public.eta_documents where id = en;
  if r.status <> 'failed' or r.alerted_at is null or r.errors <> '[{"field":"unit"}]'::jsonb then raise exception 'FAIL E7c: %', to_jsonb(r); end if;

  -- ---- E8: voiding
  update public.eta_documents set status = 'queued', errors = '[]', eta_uuid = null where id = e2;   -- as if sent again
  perform public.eta__record_submitted(o, 'SUB-3', 'preprod', '1.0', repeat('c', 64), jsonb_build_array(jsonb_build_object('id', e2, 'accepted', true, 'uuid', 'ETAUUID2')));
  set local role authenticated;
  ok := false; begin perform public.sal_void_invoice(inv2); exception when others then ok := (sqlerrm = 'ETA_SENT'); end;
  reset role;
  if not ok then raise exception 'FAIL E8a: an invoice the Tax Authority has was voided'; end if;
  update public.eta_documents set status = 'queued', eta_uuid = null, submission_uuid = null where id = e2;  -- back to waiting
  set local role authenticated; perform public.sal_void_invoice(inv2); reset role;
  if (select status from public.eta_documents where id = e2) <> 'withdrawn' then raise exception 'FAIL E8b: a waiting invoice was not withdrawn on void'; end if;

  -- ---- E9: send again
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := false; begin perform public.eta_send_again(en); exception when others then ok := (sqlerrm = 'FORBIDDEN'); end;
  reset role;
  if not ok then raise exception 'FAIL E9a: a member sent again'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.eta_send_again(en);
  ok := false; begin perform public.eta_send_again(e1); exception when others then ok := (sqlerrm = 'INVALID_STATE'); end;
  reset role;
  if not ok then raise exception 'FAIL E9b: a cancelled document was sent again'; end if;
  select * into r from public.eta_documents where id = en;
  if r.status <> 'queued' or r.attempts <> 0 or r.alerted_at is not null then raise exception 'FAIL E9c: %', to_jsonb(r); end if;

  -- ---- E11: isolation, no direct writes, no service functions
  perform set_config('request.headers', json_build_object('x-org-id', ob)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.eta_documents where org_id = o;
  if n <> 0 then raise exception 'FAIL E11a: company B sees % of A''s documents', n; end if;
  select count(*) into n from public.eta_events where org_id = o;
  if n <> 0 then raise exception 'FAIL E11b: company B sees A''s events'; end if;
  select count(*) into n from public.eta_events;
  if n <> 1 then raise exception 'FAIL E11b: company B sees % events, expected its own 1', n; end if;
  ok := false; begin perform public.eta_send_again(en); exception when others then ok := (sqlerrm in ('NOT_FOUND', 'MODULE_DISABLED')); end;
  if not ok then raise exception 'FAIL E11c: company B sent A''s document again'; end if;
  ok := false; begin insert into public.eta_documents (org_id, doc_type, invoice_id, internal_id) values (ob, 'invoice', inv1, 'X'); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL E11d: a user inserted a document'; end if;
  ok := false; begin perform public.eta__due(5); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL E11e: a user ran the job''s list'; end if;
  ok := false; begin perform public.eta__record_statuses(o, '[]'); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL E11f: a user recorded a status'; end if;
  ok := false; begin perform public.eta__accept_callback(k ->> 'connectionId'); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL E11g: a user looked up a callback key'; end if;
  reset role;
  perform set_config('request.headers', json_build_object('x-org-id', o)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.eta_documents;
  if n <> 3 then raise exception 'FAIL E11h: a member of A sees % documents, expected 3', n; end if;
  ok := false; begin update public.eta_documents set status = 'valid' where id = en; exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL E11i: a member changed a document'; end if;
  reset role;

  -- ---- E12: audit rows
  foreach t in array array['einvoicing.document.queued', 'einvoicing.document.submitted', 'einvoicing.document.invalid', 'einvoicing.document.valid',
                           'einvoicing.document.cancelled', 'einvoicing.document.failed', 'einvoicing.document.withdrawn', 'einvoicing.document.send_again',
                           'einvoicing.notification.received', 'einvoicing.callback_key.issued', 'einvoicing.customer.tax_set'] loop
    if not exists (select 1 from public.audit_log where org_id = o and action = t) then raise exception 'FAIL E12: no % audit row', t; end if;
  end loop;
  if exists (select 1 from public.audit_log where org_id = o and summary like '%' || (k2 ->> 'key') || '%') then raise exception 'FAIL E12b: the callback key is in the audit log'; end if;

  raise exception 'ALL TESTS PASSED (everything rolled back)';
end $$;
