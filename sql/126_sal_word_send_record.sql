-- sql/126_sal_word_send_record.sql
-- A Word download goes into the send records (Word templates follow-up; Ben's queue, 2 Dec 2026, via erp-master).
-- sql/122 gave core_doc_sends a template_id and the layout "word"; sal_record_doc_send did not take a template yet.
-- 1. sal_record_doc_send(..., p_template_id): the same as sql/107 (live body checked identical by md5 on 2 Dec 2026), and also:
--    a template must be one of the company's own, not removed, for the same kind of document (invoice or note), and only for a
--    download; the record then has layout "word" and the template. "word" without a template is refused. The audit row says
--    "downloaded from the Word template <name>".
-- 2. The 7-argument function stays (the API before this change calls it) and now calls the new one with no template.
-- Rerun-safe (create or replace only; nothing is dropped). Needs sql/001-125 (core_doc_sends: 103, 107, 122). Ends with read-only
-- checks. Run the whole file, then sql/tests/123_sal_word_send_record.sql.

begin;

-- ---------------------------------------------------------------- 1. the record, with the Word template

create or replace function public.sal_record_doc_send(p_doc_type text, p_doc_id uuid, p_channel text, p_mode text, p_recipient text,
                                                      p_layout text, p_language text, p_template_id uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_org    uuid := public.sal__guard(array['owner', 'admin', 'member']);
  v_lbl    text;
  v_id     uuid;
  v_to     text := nullif(trim(coalesce(p_recipient, '')), '');
  v_layout text := p_layout;
  v_tpl    text;
begin
  if p_doc_type is null or p_doc_type not in ('invoice', 'note') or p_doc_id is null then raise exception 'INVALID_INPUT'; end if;
  -- sql/107: a 'queue' record is written only by sal_queue_doc_send, with its message.
  if coalesce(p_mode, 'device') <> 'device' then raise exception 'INVALID_INPUT' using detail = 'only a send from the device is recorded here'; end if;
  -- sql/126: a Word download names its template; "word" never comes without one.
  if p_template_id is not null then
    if p_channel is distinct from 'download' then
      raise exception 'INVALID_INPUT' using detail = 'a Word template is recorded only for a download';
    end if;
    select t.name into v_tpl from public.core_doc_templates t
     where t.org_id = v_org and t.id = p_template_id and t.deleted_at is null and t.doc_type = p_doc_type;
    if v_tpl is null then raise exception 'NOT_FOUND' using detail = 'no such Word template for this kind of document'; end if;
    v_layout := 'word';
  elsif p_layout = 'word' then
    raise exception 'INVALID_INPUT' using detail = 'a Word download names its template';
  end if;
  v_lbl := public.sal__doc_label(v_org, p_doc_type, p_doc_id);
  if v_lbl is null then raise exception 'NOT_FOUND'; end if;
  if not public.sal__doc_sendable(v_org, p_doc_type, p_doc_id) then
    raise exception 'INVALID_STATE' using detail = 'only an issued invoice or an approved note can be sent';
  end if;
  begin
    insert into public.core_doc_sends (org_id, doc_type, doc_id, channel, mode, recipient, layout, language, sent_by, template_id)
    values (v_org, p_doc_type, p_doc_id, p_channel, 'device', v_to, v_layout, p_language, auth.uid(), p_template_id) returning id into v_id;
  exception when check_violation or not_null_violation then raise exception 'INVALID_INPUT';
  end;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
  values (v_org, auth.uid(), 'sales.document.sent', case p_doc_type when 'invoice' then 'sales_invoice' else 'sales_note' end, p_doc_id::text,
          format('%s: %s%s', v_lbl,
                 case when v_tpl is not null then format('downloaded from the Word template %s', v_tpl)
                      else case p_channel when 'whatsapp' then 'sent by WhatsApp' when 'email' then 'sent by email' when 'download' then 'PDF downloaded'
                                          when 'print' then 'printed' else 'link copied' end end,
                 case when v_to is null then '' else ' to ' || v_to end));
  return v_id;
end $$;
revoke all on function public.sal_record_doc_send(text, uuid, text, text, text, text, text, uuid) from public, anon;
grant execute on function public.sal_record_doc_send(text, uuid, text, text, text, text, text, uuid) to authenticated;

-- ---------------------------------------------------------------- 2. the 7-argument call stays and records no template

create or replace function public.sal_record_doc_send(p_doc_type text, p_doc_id uuid, p_channel text, p_mode text, p_recipient text,
                                                      p_layout text, p_language text) returns uuid
language plpgsql security definer set search_path = public as $$
begin
  return public.sal_record_doc_send(p_doc_type, p_doc_id, p_channel, p_mode, p_recipient, p_layout, p_language, null::uuid);
end $$;
revoke all on function public.sal_record_doc_send(text, uuid, text, text, text, text, text) from public, anon;
grant execute on function public.sal_record_doc_send(text, uuid, text, text, text, text, text) to authenticated;

commit;

-- ---------------------------------------------------------------- read-only checks

select 'both sal_record_doc_send forms exist' as check, count(*) = 2 as ok
  from pg_proc where proname = 'sal_record_doc_send' and pronamespace = 'public'::regnamespace;
select 'anon cannot run either' as check,
       not has_function_privilege('anon', 'public.sal_record_doc_send(text, uuid, text, text, text, text, text, uuid)', 'execute')
       and not has_function_privilege('anon', 'public.sal_record_doc_send(text, uuid, text, text, text, text, text)', 'execute') as ok;
select 'authenticated can run both' as check,
       has_function_privilege('authenticated', 'public.sal_record_doc_send(text, uuid, text, text, text, text, text, uuid)', 'execute')
       and has_function_privilege('authenticated', 'public.sal_record_doc_send(text, uuid, text, text, text, text, text)', 'execute') as ok;
