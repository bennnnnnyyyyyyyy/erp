-- sql/128_eta_sending.sql
-- Tax Authority (ETA) sending, part 1a: everything that needs no outside access (documentation/plans/ETA_EINVOICING_PLAN.md;
-- accounting plan job 1a, Ben's answers of 2 Dec 2026).
--  1. 'eta' is a provider in core_integrations: the company's ETA client ID and client secret (the secret in Vault, as for every
--     provider). core_integrations kind check, core__provider_fields (from sql/108), core_save_provider_fields (from sql/102) and
--     core_save_integration (from sql/108) are recreated from their latest versions with only the ETA additions.
--  2. The callback address and key: our own connection id ('etc_' + 24 characters) and a key shown once; only its SHA-256 is kept.
--  3. eta_documents (one row for each invoice or note sent, with ETA's answer) and eta_events (each notification batch, append-only).
--  4. Queueing: an issued invoice and an approved credit or debit note are queued when the company sends to ETA. Voiding an invoice
--     ETA has is refused (cancel it there, or issue a credit note); one still waiting here is withdrawn.
--  5. eta_send_again: an owner or admin queues a refused or failed document again.
--  6. The send job's functions (service role only): what is due, the document's data, and recording the answers, with retries
--     (5 min, 15 min, 1 h, then daily) and one alert to owners and admins after 3 days or a refusal.
--  7. ETA's callback (service role only): the company is found only by our own connection id; each deliveryId is kept once.
--  8. One customer tax number (Ben, 2 Dec 2026, Q10): eta_set_customer_tax writes the customer's tax number; existing ETA ids move.
--  9. sal__doc_print_data (from sql/112): printed documents show that tax number.
-- Nothing here talks to ETA. Depends on sql/001-127. Rerun-safe. Then run sql/tests/125_eta_sending.sql.

begin;

-- ---------------------------------------------------------------- 1. the 'eta' provider

alter table public.core_integrations drop constraint if exists core_integrations_kind_check;
alter table public.core_integrations add constraint core_integrations_kind_check check (kind in
  ('email', 'slack', 'teams', 'telegram', 'google_chat', 'paymob', 'fawry', 'bosta', 'shopify', 'openai', 'elevenlabs', 'ollama', 'hr_app',
   'gemini', 'anthropic', 'grok', 'openrouter', 'eta'));

-- sql/108's list plus the ETA client ID (plain) and client secret (in Vault). Both are required.
create or replace function public.core__provider_fields(p_kind text)
returns table (field text, is_secret boolean, required boolean)
language sql immutable as $$
  select v.field, v.is_secret, v.required from (values
    ('paymob', 'secret_key', true, true), ('paymob', 'public_key', true, true), ('paymob', 'hmac_secret', true, true),
    ('paymob', 'integration_ids', false, true),
    ('fawry', 'merchant_code', false, true), ('fawry', 'secure_key', true, true),
    ('bosta', 'api_key', true, true), ('bosta', 'webhook_secret', true, true),
    ('shopify', 'shop_domain', false, true), ('shopify', 'client_id', false, true), ('shopify', 'webhook_secret', true, true),
    ('shopify', 'access_token', true, false), ('shopify', 'warehouse_code', false, false),
    ('openai', 'api_key', true, false), ('openai', 'model', false, false),
    ('elevenlabs', 'api_key', true, false),
    ('ollama', 'base_url', false, true), ('ollama', 'model', false, true), ('ollama', 'api_key', true, false),
    ('hr_app', 'base_url', false, true), ('hr_app', 'api_key', true, true),
    ('gemini', 'api_key', true, true), ('gemini', 'model', false, false),
    ('anthropic', 'api_key', true, true), ('anthropic', 'model', false, false),
    ('grok', 'api_key', true, true), ('grok', 'model', false, true),
    ('openrouter', 'api_key', true, true), ('openrouter', 'model', false, true),
    ('eta', 'client_id', false, true), ('eta', 'client_secret', true, true)
  ) v(kind, field, is_secret, required) where v.kind = p_kind;
$$;
revoke all on function public.core__provider_fields(text) from public, anon, authenticated;

-- sql/102's function with a check on the ETA client ID; nothing else changes.
create or replace function public.core_save_provider_fields(p_kind text, p_values jsonb) returns jsonb
language plpgsql security definer set search_path = public, vault, extensions as $$
declare
  v_org uuid := public.require_org_role(array['owner', 'admin']); r public.core_integrations; f record; k text; v text;
  v_bundle jsonb := '{}'::jsonb; v_config jsonb; v_saved text[]; v_sid uuid; v_settings jsonb;
begin
  if not exists (select 1 from public.core__provider_fields(p_kind)) or jsonb_typeof(p_values) <> 'object' then
    raise exception 'INVALID_INPUT' using detail = 'unknown provider';
  end if;
  for k in select jsonb_object_keys(p_values) loop
    if not exists (select 1 from public.core__provider_fields(p_kind) x where x.field = k) then raise exception 'INVALID_INPUT' using detail = format('unknown field %s', k); end if;
    if jsonb_typeof(p_values -> k) <> 'string' or length(p_values ->> k) > 4000 then raise exception 'INVALID_INPUT' using detail = format('%s must be text', k); end if;
  end loop;
  if p_kind = 'ollama' and coalesce(p_values ->> 'base_url', 'https://x') !~ '^https?://[^\s]+$' then raise exception 'INVALID_INPUT' using detail = 'base_url must start with http:// or https://'; end if;
  if p_kind = 'shopify' and p_values ? 'shop_domain' and p_values ->> 'shop_domain' !~ '^[a-z0-9][a-z0-9-]*\.myshopify\.com$' then
    raise exception 'INVALID_INPUT' using detail = 'shop_domain looks like your-store.myshopify.com';
  end if;
  if p_kind = 'hr_app' and coalesce(trim(p_values ->> 'base_url'), '') <> ''
     and trim(p_values ->> 'base_url') !~ '^https://[A-Za-z0-9.-]+(:[0-9]{1,5})?(/[A-Za-z0-9._~/-]*)?$' then
    raise exception 'INVALID_INPUT' using detail = 'the HR app address starts with https:// (no user name, password or query)';
  end if;

  if p_kind = 'eta' and coalesce(trim(p_values ->> 'client_id'), '') <> '' and trim(p_values ->> 'client_id') !~ '^[A-Za-z0-9._-]{8,100}$' then
    raise exception 'INVALID_INPUT' using detail = 'the client ID is the one the Tax Authority portal shows for your ERP system (letters, digits and dashes)';
  end if;
  insert into public.core_integrations (org_id, kind, updated_by) values (v_org, p_kind, auth.uid()) on conflict (org_id, kind) do nothing;
  select * into r from public.core_integrations where org_id = v_org and kind = p_kind for update;
  if r.secret_id is not null then
    select coalesce(nullif(d.decrypted_secret, '')::jsonb, '{}'::jsonb) into v_bundle from vault.decrypted_secrets d where d.id = r.secret_id;
  end if;
  v_config := coalesce(r.settings -> 'config', '{}'::jsonb);
  for f in select * from public.core__provider_fields(p_kind) loop
    continue when not (p_values ? f.field);
    v := trim(p_values ->> f.field);
    if f.is_secret then
      v_bundle := case when v = '' then v_bundle - f.field else v_bundle || jsonb_build_object(f.field, v) end;
    else
      v_config := case when v = '' then v_config - f.field else v_config || jsonb_build_object(f.field, case when p_kind = 'hr_app' and f.field = 'base_url' then rtrim(v, '/') else v end) end;
    end if;
  end loop;
  v_settings := r.settings;
  if p_kind = 'hr_app' then
    if coalesce(v_settings ->> 'hr_connection_id', '') = '' then
      v_settings := v_settings || jsonb_build_object('hr_connection_id',
        'hrc_' || substr(translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/=', ''), 1, 24));
    end if;
    if (p_values ? 'base_url' and (v_config ->> 'base_url') is distinct from (r.settings -> 'config' ->> 'base_url')) or p_values ? 'api_key' then
      v_settings := v_settings - 'hr_subscription_id';
      v_bundle := v_bundle - 'signing_secret';
    end if;
  end if;
  if r.secret_id is null then
    if v_bundle <> '{}'::jsonb then
      v_sid := vault.create_secret(v_bundle::text, format('erp-%s-%s', p_kind, v_org), format('%s credentials for organization %s', p_kind, v_org));
    end if;
  else
    perform vault.update_secret(r.secret_id, v_bundle::text);
    v_sid := r.secret_id;
  end if;
  -- saved_fields: the provider's own fields only (hr_app's signing secret is ours, not a field the person saves)
  select coalesce(array_agg(x order by x), '{}') into v_saved
    from (select jsonb_object_keys(v_bundle) x union select jsonb_object_keys(v_config)) s
   where exists (select 1 from public.core__provider_fields(p_kind) pf where pf.field = s.x);
  update public.core_integrations
     set secret_id = v_sid, secret_hint = case when v_bundle = '{}'::jsonb then null else 'saved' end,
         settings = jsonb_set(jsonb_set(v_settings, '{config}', v_config), '{saved_fields}', to_jsonb(v_saved)),
         updated_by = auth.uid(), last_status = null, last_error = null
   where id = r.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, after)
  values (v_org, auth.uid(), 'core.integration.fields_saved', 'integration', r.id::text, format('%s settings saved (%s)', p_kind, array_to_string(v_saved, ', ')),
          jsonb_build_object('saved_fields', to_jsonb(v_saved)));   -- field names only, never values
  return jsonb_build_object('kind', p_kind, 'savedFields', to_jsonb(v_saved));
end $$;
revoke all on function public.core_save_provider_fields(text, jsonb) from public, anon;
grant execute on function public.core_save_provider_fields(text, jsonb) to authenticated;

-- sql/108's function with 'eta' in the list of kinds; switching ETA on needs the E-invoicing app and the saved tax details.
create or replace function public.core_save_integration(p_kind text, p_enabled boolean, p_mode text, p_kinds text[]) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_org uuid := public.require_org_role(array['owner', 'admin']); r public.core_integrations; v_id uuid; v_kinds text[]; v_missing text[];
begin
  if p_kind not in ('email', 'slack', 'teams', 'telegram', 'google_chat', 'paymob', 'fawry', 'bosta', 'shopify', 'openai', 'elevenlabs', 'ollama', 'hr_app',
                    'gemini', 'anthropic', 'grok', 'openrouter', 'eta')
     or p_enabled is null then raise exception 'INVALID_INPUT'; end if;
  if coalesce(p_mode, 'live') <> 'live' then raise exception 'INVALID_INPUT' using detail = 'test mode was removed; an integration is either off or on'; end if;
  v_kinds := coalesce(p_kinds, '{}');
  if not (v_kinds <@ public.core__integration_kinds()) then raise exception 'INVALID_INPUT' using detail = 'unknown message kind'; end if;
  select * into r from public.core_integrations where org_id = v_org and kind = p_kind for update;
  if p_enabled and p_kind in ('slack', 'teams', 'google_chat') and (r.id is null or r.secret_id is null) then
    raise exception 'INVALID_STATE' using detail = 'save the webhook URL before switching it on';
  end if;
  if p_enabled then
    select array_agg(f.field) into v_missing from public.core__provider_fields(p_kind) f
     where f.required and not coalesce((r.settings -> 'saved_fields') ? f.field, false);
    if v_missing is not null then raise exception 'INVALID_STATE' using detail = format('save %s before switching it on', array_to_string(v_missing, ', ')); end if;
  end if;
  if p_kind = 'eta' and p_enabled then
    if not exists (select 1 from public.org_modules m where m.org_id = v_org and m.module_key = 'einvoicing' and m.disabled_at is null) then
      raise exception 'INVALID_STATE' using detail = 'switch the E-invoicing app on first';
    end if;
    if not exists (select 1 from public.tax_profiles t where t.org_id = v_org)
       or not exists (select 1 from public.tax_branches b where b.org_id = v_org and b.deleted_at is null) then
      raise exception 'INVALID_STATE' using detail = 'save the tax registration and the branch address in Settings, E-invoicing first';
    end if;
  end if;
  if p_kind in ('openai', 'elevenlabs', 'ollama', 'gemini', 'anthropic', 'grok', 'openrouter') and p_enabled and not public.core__ai_consent_current(v_org) then
    raise exception 'INVALID_STATE' using detail = 'the owner must accept the current AI data notice first';
  end if;
  insert into public.core_integrations (org_id, kind, mode, enabled, settings, updated_by)
  values (v_org, p_kind, 'live', p_enabled, jsonb_build_object('kinds', to_jsonb(v_kinds)), auth.uid())
  on conflict (org_id, kind) do update set mode = 'live', enabled = excluded.enabled,
    settings = public.core_integrations.settings || jsonb_build_object('kinds', to_jsonb(v_kinds)), updated_by = auth.uid()
  returning id into v_id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, before, after)
  values (v_org, auth.uid(), 'core.integration.changed', 'integration', v_id::text,
          format('%s: %s', p_kind, case when p_enabled then 'on' else 'off' end),
          case when r.id is null then null else jsonb_build_object('enabled', r.enabled, 'kinds', r.settings -> 'kinds') end,
          jsonb_build_object('enabled', p_enabled, 'kinds', to_jsonb(v_kinds)));
  return v_id;
end $$;
revoke all on function public.core_save_integration(text, boolean, text, text[]) from public, anon;
grant execute on function public.core_save_integration(text, boolean, text, text[]) to authenticated;

-- ---------------------------------------------------------------- 2. the callback address and key

-- Our own reference for the callback address (unique across companies), as sql/102 did for the HR app.
create unique index if not exists core_integrations_eta_connection_once
  on public.core_integrations ((settings ->> 'eta_connection_id'))
  where kind = 'eta' and coalesce(settings ->> 'eta_connection_id', '') <> '';

-- Owner or admin, E-invoicing on. Makes the company's callback address once (kept afterwards) and a NEW key each time (the old one
-- stops working). The key is returned this once and only its SHA-256 is kept. Audited without the key.
create or replace function public.eta_new_callback_key() returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_org uuid := public.eta__guard(array['owner', 'admin']); r public.core_integrations; v_conn text; v_key text;
begin
  insert into public.core_integrations (org_id, kind, updated_by) values (v_org, 'eta', auth.uid()) on conflict (org_id, kind) do nothing;
  select * into r from public.core_integrations where org_id = v_org and kind = 'eta' for update;
  v_conn := nullif(r.settings ->> 'eta_connection_id', '');
  if v_conn is null then
    v_conn := 'etc_' || substr(translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/=', ''), 1, 24);
  end if;
  v_key := translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/=', '-_');
  update public.core_integrations
     set settings = settings || jsonb_build_object('eta_connection_id', v_conn,
                                                   'eta_callback_key_hash', encode(extensions.digest(v_key, 'sha256'), 'hex'),
                                                   'eta_callback_key_at', now()),
         updated_by = auth.uid()
   where id = r.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
  values (v_org, auth.uid(), 'einvoicing.callback_key.issued', 'integration', r.id::text,
          case when r.settings ? 'eta_callback_key_hash' then 'New Tax Authority callback key made (the old one no longer works)'
               else 'Tax Authority callback address and key made' end);
  return jsonb_build_object('connectionId', v_conn, 'key', v_key);
end $$;
revoke all on function public.eta_new_callback_key() from public, anon;
grant execute on function public.eta_new_callback_key() to authenticated;

-- ---------------------------------------------------------------- 3. what was sent and what ETA said

create table if not exists public.eta_documents (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references public.organizations(id),
  doc_type         text not null check (doc_type in ('invoice', 'credit', 'debit')),
  invoice_id       uuid,
  note_id          uuid,
  internal_id      text not null check (length(internal_id) between 1 and 50),
  status           text not null default 'queued'
                     check (status in ('queued', 'submitted', 'valid', 'invalid', 'rejected', 'cancelled', 'withdrawn', 'failed')),
  environment      text check (environment in ('preprod', 'production')),
  version          text check (version in ('0.9', '1.0')),
  eta_uuid         text check (eta_uuid is null or length(eta_uuid) between 1 and 100),
  long_id          text check (long_id is null or length(long_id) <= 100),
  submission_uuid  text check (submission_uuid is null or length(submission_uuid) <= 100),
  payload_sha256   text check (payload_sha256 is null or payload_sha256 ~ '^[0-9a-f]{64}$'),
  attempts         int not null default 0 check (attempts >= 0),
  next_attempt_at  timestamptz not null default now(),
  last_checked_at  timestamptz,
  last_error       text check (last_error is null or length(last_error) <= 1000),
  errors           jsonb not null default '[]'::jsonb check (jsonb_typeof(errors) = 'array'),
  alerted_at       timestamptz,
  submitted_at     timestamptz,
  decided_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (org_id, id),
  constraint eta_documents_source check ((doc_type = 'invoice') = (invoice_id is not null) and (doc_type <> 'invoice') = (note_id is not null)),
  constraint eta_documents_sent_has_reference check (status not in ('submitted', 'valid') or (eta_uuid is not null and submission_uuid is not null)),
  foreign key (org_id, invoice_id) references public.sal_invoices (org_id, id),
  foreign key (org_id, note_id) references public.sal_notes (org_id, id)
);
create unique index if not exists eta_documents_invoice_once on public.eta_documents (org_id, invoice_id) where invoice_id is not null;
create unique index if not exists eta_documents_note_once on public.eta_documents (org_id, note_id) where note_id is not null;
create unique index if not exists eta_documents_uuid_once on public.eta_documents (org_id, eta_uuid) where eta_uuid is not null;
create index if not exists eta_documents_due_idx on public.eta_documents (status, next_attempt_at) where status in ('queued', 'submitted');
create index if not exists eta_documents_org_created_idx on public.eta_documents (org_id, created_at desc);
drop trigger if exists eta_documents_updated_at on public.eta_documents;
create trigger eta_documents_updated_at before update on public.eta_documents for each row execute function public.set_updated_at();

-- One row for each notification batch ETA sent us (deliveryId is ETA's dedupe key). Append-only; never the body.
create table if not exists public.eta_events (
  id            bigint generated always as identity primary key,
  org_id        uuid not null references public.organizations(id),
  delivery_id   text not null check (length(delivery_id) between 1 and 200),
  message_count int not null default 0 check (message_count >= 0),
  applied       int not null default 0 check (applied >= 0),
  received_at   timestamptz not null default now(),
  unique (org_id, delivery_id)
);

alter table public.eta_documents enable row level security;
alter table public.eta_events enable row level security;
revoke all on public.eta_documents, public.eta_events from anon, authenticated;
grant select on public.eta_documents, public.eta_events to authenticated;
drop policy if exists eta_documents_member_read on public.eta_documents;
create policy eta_documents_member_read on public.eta_documents for select to authenticated using (public.is_org_member(org_id));
drop policy if exists eta_events_member_read on public.eta_events;
create policy eta_events_member_read on public.eta_events for select to authenticated using (public.is_org_member(org_id));
drop trigger if exists eta_events_append_only on public.eta_events;
create trigger eta_events_append_only before update or delete on public.eta_events for each statement execute function public.inv_append_only();
drop trigger if exists eta_events_no_truncate on public.eta_events;
create trigger eta_events_no_truncate before truncate on public.eta_events for each statement execute function public.inv_append_only();
drop trigger if exists eta_documents_no_truncate on public.eta_documents;
create trigger eta_documents_no_truncate before truncate on public.eta_documents for each statement execute function public.inv_append_only();

-- ---------------------------------------------------------------- 4. queueing: an issued invoice, an approved note

-- True when the company sends to ETA: the app is on, the Tax Authority connection is on, and the tax details are saved.
create or replace function public.eta__sending_on(p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.org_modules m where m.org_id = p_org and m.module_key = 'einvoicing' and m.disabled_at is null)
     and exists (select 1 from public.core_integrations i where i.org_id = p_org and i.kind = 'eta' and i.enabled)
     and exists (select 1 from public.tax_profiles t where t.org_id = p_org);
$$;
revoke all on function public.eta__sending_on(uuid) from public, anon, authenticated;

create or replace function public.eta__queue(p_org uuid, p_type text, p_invoice uuid, p_note uuid, p_number text) returns void
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not public.eta__sending_on(p_org) then return; end if;
  insert into public.eta_documents (org_id, doc_type, invoice_id, note_id, internal_id)
  values (p_org, p_type, p_invoice, p_note, p_number)
  on conflict do nothing
  returning id into v_id;
  if v_id is not null then
    insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
    values (p_org, auth.uid(), 'einvoicing.document.queued', 'eta_document', v_id::text, format('%s %s queued for the Tax Authority', p_type, p_number));
  end if;
end $$;
revoke all on function public.eta__queue(uuid, text, uuid, uuid, text) from public, anon, authenticated;

create or replace function public.eta__queue_invoice() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'issued' then perform public.eta__queue(new.org_id, 'invoice', new.id, null, new.number); end if;
  return null;
end $$;
drop trigger if exists sal_invoices_eta_queue on public.sal_invoices;
create trigger sal_invoices_eta_queue after insert on public.sal_invoices for each row execute function public.eta__queue_invoice();

create or replace function public.eta__queue_note() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'approved' and (tg_op = 'INSERT' or old.status is distinct from 'approved') then
    perform public.eta__queue(new.org_id, new.kind, null, new.id, new.number);
  end if;
  return null;
end $$;
drop trigger if exists sal_notes_eta_queue on public.sal_notes;
create trigger sal_notes_eta_queue after insert or update of status on public.sal_notes for each row execute function public.eta__queue_note();

-- Voiding an invoice the Tax Authority has (submitted or accepted) is refused: it must be cancelled there (inside ETA's window) or
-- corrected with a credit note. An invoice still waiting here is taken out of the queue ("withdrawn").
create or replace function public.eta__guard_void() returns trigger
language plpgsql security definer set search_path = public as $$
declare d public.eta_documents;
begin
  if new.status = 'void' and old.status <> 'void' then
    select * into d from public.eta_documents where org_id = new.org_id and invoice_id = new.id for update;
    if found then
      if d.status in ('submitted', 'valid') then
        raise exception 'ETA_SENT' using detail = format('invoice %s is at the Tax Authority (%s): cancel it there or issue a credit note', new.number, d.status);
      elsif d.status in ('queued', 'failed', 'invalid') then
        update public.eta_documents set status = 'withdrawn' where id = d.id;
        insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
        values (new.org_id, auth.uid(), 'einvoicing.document.withdrawn', 'eta_document', d.id::text,
                format('invoice %s voided before the Tax Authority accepted it: not sent', new.number));
      end if;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists sal_invoices_eta_void on public.sal_invoices;
create trigger sal_invoices_eta_void before update of status on public.sal_invoices for each row execute function public.eta__guard_void();

-- ---------------------------------------------------------------- 5. people: send again

-- Owner or admin: an invalid or failed document goes back in the queue (after the company fixed what ETA or our check refused).
create or replace function public.eta_send_again(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_org uuid := public.eta__guard(array['owner', 'admin']); d public.eta_documents;
begin
  select * into d from public.eta_documents where org_id = v_org and id = p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if d.status not in ('invalid', 'failed') then
    raise exception 'INVALID_STATE' using detail = format('only a refused or failed document can be sent again; this one is %s', d.status);
  end if;
  if d.invoice_id is not null and exists (select 1 from public.sal_invoices i where i.id = d.invoice_id and i.status = 'void') then
    raise exception 'INVALID_STATE' using detail = 'the invoice is void';
  end if;
  update public.eta_documents
     set status = 'queued', attempts = 0, next_attempt_at = now(), last_error = null, alerted_at = null,
         eta_uuid = null, long_id = null, submission_uuid = null, submitted_at = null, decided_at = null
   where id = d.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, before)
  values (v_org, auth.uid(), 'einvoicing.document.send_again', 'eta_document', d.id::text,
          format('%s %s queued again for the Tax Authority (was %s)', d.doc_type, d.internal_id, d.status),
          jsonb_build_object('status', d.status, 'errors', d.errors, 'eta_uuid', d.eta_uuid));
end $$;
revoke all on function public.eta_send_again(uuid) from public, anon;
grant execute on function public.eta_send_again(uuid) to authenticated;

-- ---------------------------------------------------------------- 6. the send job (service role only)

-- Companies with work: documents due to be sent and documents waiting for ETA's verdict, with the company's ETA login and mode.
-- At most p_docs documents of each kind per company. Only companies whose sending is on.
create or replace function public.eta__due(p_docs int default 50) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'orgId', o.org_id,
           'environment', t.eta_mode,
           'credentials', public.core__provider_credentials(o.org_id, 'eta'),
           'send', (select coalesce(jsonb_agg(d.id order by d.created_at), '[]'::jsonb) from (
                      select d.id, d.created_at from public.eta_documents d
                       where d.org_id = o.org_id and d.status = 'queued' and d.next_attempt_at <= now()
                       order by d.created_at limit greatest(1, least(p_docs, 100))) d),
           'check', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'submissionUuid', d.submission_uuid, 'uuid', d.eta_uuid)), '[]'::jsonb) from (
                      select d.id, d.submission_uuid, d.eta_uuid from public.eta_documents d
                       where d.org_id = o.org_id and d.status = 'submitted' and d.submitted_at > now() - interval '30 days'
                         and (d.last_checked_at is null or d.last_checked_at < now() - interval '3 minutes')
                       order by d.last_checked_at nulls first limit greatest(1, least(p_docs, 100))) d))), '[]'::jsonb)
    from (select distinct d.org_id from public.eta_documents d
           where (d.status = 'queued' and d.next_attempt_at <= now())
              or (d.status = 'submitted' and d.submitted_at > now() - interval '30 days'
                  and (d.last_checked_at is null or d.last_checked_at < now() - interval '3 minutes'))) o
    join public.tax_profiles t on t.org_id = o.org_id
   where public.eta__sending_on(o.org_id);
$$;
revoke all on function public.eta__due(int) from public, anon, authenticated;
grant execute on function public.eta__due(int) to service_role;

-- Everything the API needs to build one document, as plain data (shapes: packages/shared einvoicing/fromInvoice.ts SourceDocument).
-- 'wait' is set when a note's invoice is queued or submitted but not yet accepted (its ETA UUID is needed for the reference).
create or replace function public.eta__document_source(p_org uuid, p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  d public.eta_documents; i public.sal_invoices; n public.sal_notes; t public.tax_profiles; b public.tax_branches; c public.sal_customers;
  v_lines jsonb; v_refs jsonb := null; v_wait text := null; v_inv_doc public.eta_documents; v_issued timestamptz; v_number text; v_currency text;
begin
  select * into d from public.eta_documents where org_id = p_org and id = p_id;
  if not found then return null; end if;
  select * into t from public.tax_profiles where org_id = p_org;
  select * into b from public.tax_branches where org_id = p_org and deleted_at is null order by (branch_code = '0') desc, created_at limit 1;
  if d.doc_type = 'invoice' then
    select * into i from public.sal_invoices where org_id = p_org and id = d.invoice_id;
    v_number := i.number; v_currency := i.currency;
    v_issued := least(((i.invoice_date + (i.created_at at time zone 'UTC')::time) at time zone 'UTC'), now());
    select * into c from public.sal_customers where org_id = p_org and id = i.customer_id;
    select coalesce(jsonb_agg(jsonb_build_object(
             'item', jsonb_build_object('name', it.name, 'etaItemType', it.eta_item_type, 'etaItemCode', it.eta_item_code,
                                        'etaUnitCode', it.eta_unit_code, 'defaultTaxRate', null),
             'qty', il.qty,
             'unitPriceMinor', il.unit_price_minor,
             'netMinor', coalesce(il.net_minor, round(il.qty * il.unit_price_minor)::bigint),
             'tax', case when tr.id is null then null
                         else jsonb_build_object('taxType', tr.tax_type, 'subType', tr.sub_type, 'rate', il.tax_rate) end)
             order by il.created_at, il.id), '[]'::jsonb)
      into v_lines
      from public.sal_invoice_lines il
      join public.sal_order_lines ol on ol.org_id = p_org and ol.id = il.order_line_id
      join public.inv_items it on it.org_id = p_org and it.id = ol.item_id
      left join public.tax_rates tr on tr.org_id = p_org and tr.id = il.tax_rate_id
     where il.org_id = p_org and il.invoice_id = i.id;
  else
    select * into n from public.sal_notes where org_id = p_org and id = d.note_id;
    v_number := n.number; v_currency := n.currency;
    v_issued := least(coalesce(n.decided_at, n.created_at), now());
    select * into c from public.sal_customers where org_id = p_org and id = n.customer_id;
    select * into v_inv_doc from public.eta_documents where org_id = p_org and invoice_id = n.invoice_id;
    if found then
      if v_inv_doc.status = 'valid' then v_refs := jsonb_build_array(v_inv_doc.eta_uuid);
      elsif v_inv_doc.status in ('queued', 'submitted') then v_wait := 'the invoice is not yet accepted by the Tax Authority';
      end if;
    end if;
    select coalesce(jsonb_agg(jsonb_build_object(
             'item', jsonb_build_object('name', it.name, 'etaItemType', it.eta_item_type, 'etaItemCode', it.eta_item_code,
                                        'etaUnitCode', it.eta_unit_code, 'defaultTaxRate', null),
             'qty', nl.qty,
             'unitPriceMinor', nl.unit_price_minor,
             'netMinor', coalesce(nl.net_minor, round(nl.qty * nl.unit_price_minor)::bigint),
             'tax', case when tr.id is null then null
                         else jsonb_build_object('taxType', tr.tax_type, 'subType', tr.sub_type, 'rate', nl.tax_rate) end)
             order by nl.created_at, nl.id), '[]'::jsonb)
      into v_lines
      from public.sal_note_lines nl
      join public.sal_invoice_lines il on il.org_id = p_org and il.id = nl.invoice_line_id
      join public.sal_order_lines ol on ol.org_id = p_org and ol.id = il.order_line_id
      join public.inv_items it on it.org_id = p_org and it.id = ol.item_id
      left join public.tax_rates tr on tr.org_id = p_org and tr.id = nl.tax_rate_id
     where nl.org_id = p_org and nl.note_id = n.id;
  end if;
  return jsonb_build_object(
    'id', d.id,
    'kind', d.doc_type,
    'status', d.status,
    'number', v_number,
    'issuedAt', to_char(v_issued at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'currency', v_currency,
    'company', case when t.org_id is null or b.id is null then null else jsonb_build_object(
      'registrationNumber', t.registration_number, 'legalName', t.legal_name, 'activityCode', t.activity_code,
      'branch', jsonb_build_object('code', b.branch_code, 'address', jsonb_strip_nulls(jsonb_build_object(
        'country', b.country, 'governate', b.governate, 'regionCity', b.region_city, 'street', b.street,
        'buildingNumber', b.building_number, 'postalCode', b.postal_code, 'floor', b.floor, 'room', b.room,
        'landmark', b.landmark, 'additionalInformation', b.additional_information)))) end,
    'customer', jsonb_build_object(
      'taxIdType', c.tax_id_type,
      -- one tax number (Ben, 2 Dec 2026, Q10): the customer's tax number, digits only; the ETA field only for a foreign id with letters
      'taxId', coalesce(nullif(regexp_replace(translate(coalesce(c.tax_number, ''), '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'), '[^0-9]', '', 'g'), ''), c.tax_id),
      'name', c.name, 'country', c.country, 'governate', c.governate, 'regionCity', c.region_city,
      'street', c.street, 'buildingNumber', c.building_number),
    'lines', v_lines,
    'references', v_refs,
    'wait', v_wait);
end $$;
revoke all on function public.eta__document_source(uuid, uuid) from public, anon, authenticated;
grant execute on function public.eta__document_source(uuid, uuid) to service_role;

-- The wait before attempt n+1: 5 minutes, 15 minutes, 1 hour, then once a day.
create or replace function public.eta__backoff(p_attempts int) returns interval
language sql immutable as $$
  select case when p_attempts <= 1 then interval '5 minutes' when p_attempts = 2 then interval '15 minutes'
              when p_attempts = 3 then interval '1 hour' else interval '1 day' end;
$$;

-- One alert to the owners and admins when a document has not reached the Tax Authority after 3 days, or was refused for good.
create or replace function public.eta__alert(p_org uuid, d public.eta_documents, p_why text) returns void
language plpgsql security definer set search_path = public as $$
declare m record;
begin
  if d.alerted_at is not null then return; end if;
  for m in select u.user_id from public.msg__managers(p_org, array['owner', 'admin']) u loop
    perform public.msg__enqueue(p_org, m.user_id, 'alert', format('%s %s: not accepted by the Tax Authority', initcap(d.doc_type), d.internal_id),
      p_why, 'eta_document', d.id, format('eta:%s:%s:%s', d.id, d.attempts, m.user_id));
  end loop;
  update public.eta_documents set alerted_at = now() where id = d.id;
end $$;
revoke all on function public.eta__alert(uuid, public.eta_documents, text) from public, anon, authenticated;

-- A status from ETA (submission check, callback, our own submit): only forward moves; audited when it changes.
create or replace function public.eta__set_status(p_org uuid, p_id uuid, p_status text, p_long_id text, p_errors jsonb, p_source text) returns boolean
language plpgsql security definer set search_path = public as $$
declare d public.eta_documents;
begin
  if p_status not in ('submitted', 'valid', 'invalid', 'rejected', 'cancelled') then return false; end if;
  select * into d from public.eta_documents where org_id = p_org and id = p_id for update;
  if not found or d.status = p_status or d.status in ('withdrawn', 'cancelled') then
    if found then update public.eta_documents set last_checked_at = now() where id = d.id; end if;
    return false;
  end if;
  -- a verdict never goes back to "submitted"; rejected / cancelled can follow valid
  if p_status = 'submitted' or (d.status in ('invalid', 'rejected') and p_status = 'valid') then
    update public.eta_documents set last_checked_at = now() where id = d.id;
    return false;
  end if;
  update public.eta_documents
     set status = p_status, long_id = coalesce(nullif(p_long_id, ''), long_id), last_checked_at = now(),
         decided_at = case when p_status in ('valid', 'invalid') then now() else decided_at end,
         errors = case when p_errors is not null and jsonb_typeof(p_errors) = 'array' then p_errors else errors end
   where id = d.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, before, after)
  values (p_org, null, 'einvoicing.document.' || p_status, 'eta_document', d.id::text,
          format('%s %s: %s at the Tax Authority (%s)', d.doc_type, d.internal_id, p_status, p_source),
          jsonb_build_object('status', d.status), jsonb_build_object('status', p_status, 'eta_uuid', d.eta_uuid));
  if p_status = 'invalid' then
    select * into d from public.eta_documents where id = d.id;
    perform public.eta__alert(p_org, d, 'The Tax Authority refused it. Open Settings, E-invoicing to see why, fix it, then send it again.');
  end if;
  return true;
end $$;
revoke all on function public.eta__set_status(uuid, uuid, text, text, jsonb, text) from public, anon, authenticated;

-- The answer to one submission. p_results: [{id, accepted: bool, uuid, longId, error: {...}}], with the submission's id, the
-- environment and version used and the SHA-256 of the exact text sent.
create or replace function public.eta__record_submitted(p_org uuid, p_submission_uuid text, p_environment text, p_version text,
  p_payload_sha256 text, p_results jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare r jsonb; d public.eta_documents; v_n int := 0;
begin
  if p_environment not in ('preprod', 'production') or p_version not in ('0.9', '1.0') or jsonb_typeof(p_results) <> 'array' then
    raise exception 'INVALID_INPUT';
  end if;
  for r in select * from jsonb_array_elements(p_results) loop
    select * into d from public.eta_documents where org_id = p_org and id = (r ->> 'id')::uuid and status = 'queued' for update;
    continue when not found;
    if coalesce((r ->> 'accepted')::boolean, false) and coalesce(r ->> 'uuid', '') <> '' then
      update public.eta_documents
         set status = 'submitted', eta_uuid = r ->> 'uuid', long_id = nullif(r ->> 'longId', ''), submission_uuid = p_submission_uuid,
             environment = p_environment, version = p_version, payload_sha256 = p_payload_sha256, attempts = d.attempts + 1,
             submitted_at = now(), last_checked_at = null, last_error = null, errors = '[]'::jsonb
       where id = d.id;
      insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, after)
      values (p_org, null, 'einvoicing.document.submitted', 'eta_document', d.id::text,
              format('%s %s sent to the Tax Authority (%s, version %s)', d.doc_type, d.internal_id, p_environment, p_version),
              jsonb_build_object('eta_uuid', r ->> 'uuid', 'submission_uuid', p_submission_uuid, 'payload_sha256', p_payload_sha256));
    else
      update public.eta_documents
         set status = 'invalid', environment = p_environment, version = p_version, payload_sha256 = p_payload_sha256,
             attempts = d.attempts + 1, decided_at = now(),
             errors = jsonb_build_array(coalesce(r -> 'error', '{}'::jsonb)),
             last_error = left(coalesce(r -> 'error' ->> 'message', 'refused by the Tax Authority'), 1000)
       where id = d.id;
      insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, after)
      values (p_org, null, 'einvoicing.document.invalid', 'eta_document', d.id::text,
              format('%s %s refused when sent: %s', d.doc_type, d.internal_id, left(coalesce(r -> 'error' ->> 'message', 'no reason given'), 200)),
              jsonb_build_object('error', r -> 'error'));
      select * into d from public.eta_documents where id = d.id;
      perform public.eta__alert(p_org, d, 'The Tax Authority refused it. Open Settings, E-invoicing to see why, fix it, then send it again.');
    end if;
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;
revoke all on function public.eta__record_submitted(uuid, text, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.eta__record_submitted(uuid, text, text, text, text, jsonb) to service_role;

-- Statuses read back from ETA (submission check): p_updates [{id, status, longId}].
create or replace function public.eta__record_statuses(p_org uuid, p_updates jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare r jsonb; v_n int := 0;
begin
  if jsonb_typeof(p_updates) <> 'array' then raise exception 'INVALID_INPUT'; end if;
  for r in select * from jsonb_array_elements(p_updates) loop
    if public.eta__set_status(p_org, (r ->> 'id')::uuid, lower(r ->> 'status'), r ->> 'longId', r -> 'errors', 'status check') then v_n := v_n + 1; end if;
  end loop;
  return v_n;
end $$;
revoke all on function public.eta__record_statuses(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.eta__record_statuses(uuid, jsonb) to service_role;

-- A send that did not reach ETA, or our own check that stopped it before sending. p_final: no retry (our check refused it, or the
-- document is older than 30 days); otherwise the next try waits (ETA's Retry-After when it gave one) and the owners hear after 3 days.
create or replace function public.eta__record_failure(p_org uuid, p_ids uuid[], p_error text, p_retry_after_seconds int,
  p_final boolean, p_errors jsonb default null) returns int
language plpgsql security definer set search_path = public as $$
declare d public.eta_documents; v_n int := 0; v_final boolean;
begin
  for d in select * from public.eta_documents where org_id = p_org and id = any (p_ids) and status = 'queued' for update loop
    v_final := coalesce(p_final, false) or d.created_at < now() - interval '30 days';
    update public.eta_documents
       set attempts = d.attempts + 1, last_error = left(coalesce(p_error, 'unknown error'), 1000),
           errors = case when p_errors is not null and jsonb_typeof(p_errors) = 'array' then p_errors else errors end,
           status = case when v_final then 'failed' else 'queued' end,
           next_attempt_at = now() + greatest(public.eta__backoff(d.attempts + 1), make_interval(secs => greatest(coalesce(p_retry_after_seconds, 0), 0) + 1))
     where id = d.id;
    if v_final then
      insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
      values (p_org, null, 'einvoicing.document.failed', 'eta_document', d.id::text,
              format('%s %s not sent: %s', d.doc_type, d.internal_id, left(coalesce(p_error, 'unknown error'), 300)));
    end if;
    select * into d from public.eta_documents where id = d.id;
    if v_final then
      perform public.eta__alert(p_org, d, format('It was not sent: %s. Fix it in Settings, E-invoicing, then send it again.', left(coalesce(p_error, 'unknown error'), 300)));
    elsif d.created_at < now() - interval '3 days' then
      perform public.eta__alert(p_org, d, format('It has not reached the Tax Authority for 3 days. Last error: %s', left(coalesce(p_error, 'unknown error'), 300)));
    end if;
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;
revoke all on function public.eta__record_failure(uuid, uuid[], text, int, boolean, jsonb) from public, anon, authenticated;
grant execute on function public.eta__record_failure(uuid, uuid[], text, int, boolean, jsonb) to service_role;

-- ---------------------------------------------------------------- 7. ETA's callback (service role only)

-- Our own connection id → the company and the SHA-256 of its callback key. Null when unknown, or the company does not send.
create or replace function public.eta__accept_callback(p_connection_id text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('orgId', i.org_id, 'keyHash', i.settings ->> 'eta_callback_key_hash')
    from public.core_integrations i
   where i.kind = 'eta' and i.settings ->> 'eta_connection_id' = p_connection_id
     and coalesce(i.settings ->> 'eta_callback_key_hash', '') <> '' and public.eta__sending_on(i.org_id);
$$;
revoke all on function public.eta__accept_callback(text) from public, anon, authenticated;
grant execute on function public.eta__accept_callback(text) to service_role;

-- One notification batch: kept once per deliveryId ('duplicate' on a repeat); each message moves the company's own document found by
-- its ETA UUID. p_messages: [{uuid, status}] with status valid, invalid, rejected or cancelled.
create or replace function public.eta__record_callback(p_org uuid, p_delivery_id text, p_messages jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare v_event bigint; r jsonb; v_id uuid; v_n int := 0;
begin
  if coalesce(p_delivery_id, '') = '' or jsonb_typeof(p_messages) <> 'array' then raise exception 'INVALID_INPUT'; end if;
  insert into public.eta_events (org_id, delivery_id, message_count) values (p_org, left(p_delivery_id, 200), jsonb_array_length(p_messages))
  on conflict (org_id, delivery_id) do nothing returning id into v_event;
  if v_event is null then return 'duplicate'; end if;
  for r in select * from jsonb_array_elements(p_messages) loop
    select id into v_id from public.eta_documents where org_id = p_org and eta_uuid = r ->> 'uuid';
    continue when v_id is null;
    if public.eta__set_status(p_org, v_id, lower(r ->> 'status'), r ->> 'longId', null, 'notification') then v_n := v_n + 1; end if;
  end loop;
  -- the event row is append-only: its count of applied messages is written in the audit row instead
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
  values (p_org, null, 'einvoicing.notification.received', 'eta_event', v_event::text,
          format('Tax Authority notification: %s message(s), %s status change(s)', jsonb_array_length(p_messages), v_n));
  return 'ok';
end $$;
revoke all on function public.eta__record_callback(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.eta__record_callback(uuid, text, jsonb) to service_role;

-- ---------------------------------------------------------------- 8. one customer tax number (Ben, 2 Dec 2026, Q10)

-- sql/036's function: a business or person number goes into the customer's tax number (the field on the customer form), so it is typed
-- once; only a foreign id with letters (which the tax number field does not take) stays in the ETA field. Existing ETA ids move over.
create or replace function public.eta_set_customer_tax(p_customer_id uuid, p_tax_id_type text, p_tax_id text, p_country text, p_governate text,
  p_region_city text, p_street text, p_building_number text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_org  uuid := public.eta__guard(array['owner', 'admin']);
  v_name text;
  v_id   text := nullif(trim(coalesce(p_tax_id, '')), '');
  v_in_number boolean;
  v_digits text;
begin
  if p_tax_id_type is null or p_tax_id_type not in ('B', 'P', 'F') then raise exception 'INVALID_INPUT' using detail = 'type must be B, P or F'; end if;
  if p_tax_id_type in ('B', 'F') and (v_id is null or length(trim(coalesce(p_governate, ''))) = 0
       or length(trim(coalesce(p_region_city, ''))) = 0 or length(trim(coalesce(p_street, ''))) = 0 or length(trim(coalesce(p_building_number, ''))) = 0) then
    raise exception 'INVALID_INPUT' using detail = 'a business or foreign customer needs a tax id and a full address';
  end if;
  if p_country is not null and p_country !~ '^[A-Z]{2}$' then raise exception 'INVALID_INPUT' using detail = 'country must be a 2-letter code'; end if;
  if v_id is not null and length(v_id) > 40 then raise exception 'INVALID_INPUT' using detail = 'the tax id is too long'; end if;
  v_in_number := v_id is not null and public.core__registry_ok(v_id);
  -- the same shapes as sql/114's rule on the ETA field: a business 9 digits, a person's national id 14 digits starting 2 or 3
  if v_in_number then
    v_digits := regexp_replace(translate(v_id, '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'), '[^0-9]', '', 'g');
    if p_tax_id_type = 'B' and v_digits !~ '^[0-9]{9}$' then raise exception 'INVALID_INPUT' using detail = 'a business tax registration number has 9 digits'; end if;
    if p_tax_id_type = 'P' and v_digits !~ '^[23][0-9]{13}$' then raise exception 'INVALID_INPUT' using detail = 'a national ID has 14 digits and starts with 2 or 3'; end if;
  elsif v_id is not null and p_tax_id_type <> 'F' then
    raise exception 'INVALID_INPUT' using detail = 'a business or person tax number has digits only';
  end if;
  update public.sal_customers c set tax_id_type = p_tax_id_type,
    tax_number = case when v_in_number then v_id else c.tax_number end,
    tax_id = case when v_id is null or v_in_number then null else v_id end,
    country = coalesce(p_country, 'EG'),
    governate = nullif(trim(p_governate), ''), region_city = nullif(trim(p_region_city), ''), street = nullif(trim(p_street), ''),
    building_number = nullif(trim(p_building_number), '')
  where c.org_id = v_org and c.id = p_customer_id and c.deleted_at is null returning c.name into v_name;
  if v_name is null then raise exception 'NOT_FOUND'; end if;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
  values (v_org, auth.uid(), 'einvoicing.customer.tax_set', 'customer', p_customer_id::text, format('%s: tax identity type %s', v_name, p_tax_id_type));
end $$;
revoke all on function public.eta_set_customer_tax(uuid, text, text, text, text, text, text, text) from public, anon;
grant execute on function public.eta_set_customer_tax(uuid, text, text, text, text, text, text, text) to authenticated;

-- Existing ETA ids that fit the tax number field move into it (only where the customer has no tax number yet). A row that an older
-- NOT VALID rule would refuse on update is left as it is (the builder still reads the ETA field). Audited per company.
do $$
declare c record; v_moved jsonb := '{}'::jsonb; k text;
begin
  for c in select id, org_id, tax_id from public.sal_customers
            where tax_id is not null and coalesce(trim(tax_number), '') = '' and public.core__registry_ok(tax_id) and length(tax_id) <= 40 loop
    begin
      update public.sal_customers set tax_number = c.tax_id, tax_id = null where id = c.id;
      v_moved := jsonb_set(v_moved, array[c.org_id::text], to_jsonb(coalesce((v_moved ->> c.org_id::text)::int, 0) + 1));
    exception when check_violation then null;
    end;
  end loop;
  for k in select jsonb_object_keys(v_moved) loop
    insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary)
    values (k::uuid, null, 'einvoicing.customer.tax_moved', 'organization', k,
            format('%s customer ETA tax id(s) moved into the customer tax number (one field)', v_moved ->> k));
  end loop;
end $$;

-- ---------------------------------------------------------------- 9. printing shows the one tax number
-- (sql/112 sal__doc_print_data, one change: the customer's tax id on a printed or Word document is the customer's tax number, or the
-- old ETA field when that is empty)

create or replace function public.sal__doc_print_data(p_org uuid, p_type text, p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_doc      jsonb;
  v_lines    jsonb;
  v_customer uuid;
  v_incl     boolean;
  v_company  jsonb;
  v_settings jsonb;
  v_cust     jsonb;
  v_net      bigint;
  v_tax      bigint;
begin
  if p_type = 'invoice' then
    select jsonb_build_object('type', 'invoice', 'kind', 'invoice', 'id', i.id, 'number', i.number, 'status', i.status, 'date', i.invoice_date,
             'dueDate', i.due_date, 'currency', i.currency, 'netMinor', i.net_minor, 'taxMinor', i.tax_minor, 'grossMinor', i.gross_minor,
             'issuedAt', i.created_at, 'orderNumber', o.number, 'invoiceNumber', null, 'reason', null),
           i.customer_id
      into v_doc, v_customer
      from public.sal_invoices i left join public.sal_orders o on o.org_id = i.org_id and o.id = i.order_id
     where i.org_id = p_org and i.id = p_id;
    if v_doc is null then return null; end if;
    select coalesce(jsonb_agg(jsonb_build_object(
             'itemId', it.id, 'sku', it.sku, 'name', it.name, 'uom', it.uom, 'qty', l.qty, 'unit', ol.unit, 'unitFactor', ol.unit_factor,
             'unitPriceMinor', l.unit_price_minor, 'priceIncludesVat', l.price_includes_vat, 'taxRate', l.tax_rate,
             'netMinor', l.net_minor, 'taxMinor', l.tax_minor, 'taxType', t.tax_type, 'taxSubType', t.sub_type,
             'etaItemType', it.eta_item_type, 'etaItemCode', it.eta_item_code, 'etaUnitCode', it.eta_unit_code) order by l.created_at, l.id), '[]'::jsonb)
      into v_lines
      from public.sal_invoice_lines l
      join public.sal_order_lines ol on ol.org_id = l.org_id and ol.id = l.order_line_id
      join public.inv_items it on it.org_id = l.org_id and it.id = ol.item_id
      left join public.tax_rates t on t.org_id = l.org_id and t.id = l.tax_rate_id
     where l.org_id = p_org and l.invoice_id = p_id;

  elsif p_type = 'note' then
    select jsonb_build_object('type', 'note', 'kind', n.kind, 'id', n.id, 'number', n.number, 'status', n.status,
             'date', public.acc__local_date(p_org, coalesce(n.decided_at, n.created_at)), 'dueDate', null, 'currency', n.currency,
             'netMinor', n.net_minor, 'taxMinor', n.tax_minor, 'grossMinor', n.gross_minor, 'issuedAt', coalesce(n.decided_at, n.created_at),
             'orderNumber', null, 'invoiceId', i.id, 'invoiceNumber', i.number, 'invoiceDate', i.invoice_date, 'reason', n.reason),
           n.customer_id
      into v_doc, v_customer
      from public.sal_notes n join public.sal_invoices i on i.org_id = n.org_id and i.id = n.invoice_id
     where n.org_id = p_org and n.id = p_id;
    if v_doc is null then return null; end if;
    select coalesce(jsonb_agg(jsonb_build_object(
             'itemId', it.id, 'sku', it.sku, 'name', it.name, 'uom', it.uom, 'qty', nl.qty, 'unit', null, 'unitFactor', null,
             'unitPriceMinor', nl.unit_price_minor, 'priceIncludesVat', nl.price_includes_vat, 'taxRate', nl.tax_rate,
             'netMinor', nl.net_minor, 'taxMinor', nl.tax_minor, 'taxType', t.tax_type, 'taxSubType', t.sub_type,
             'etaItemType', it.eta_item_type, 'etaItemCode', it.eta_item_code, 'etaUnitCode', it.eta_unit_code) order by nl.created_at, nl.id), '[]'::jsonb)
      into v_lines
      from public.sal_note_lines nl
      join public.sal_invoice_lines il on il.org_id = nl.org_id and il.id = nl.invoice_line_id
      join public.sal_order_lines ol on ol.org_id = il.org_id and ol.id = il.order_line_id
      join public.inv_items it on it.org_id = il.org_id and it.id = ol.item_id
      left join public.tax_rates t on t.org_id = nl.org_id and t.id = nl.tax_rate_id
     where nl.org_id = p_org and nl.note_id = p_id;

  elsif p_type = 'draft' then
    select jsonb_build_object('type', 'draft', 'kind', 'invoice', 'id', d.id, 'number', null, 'status', d.status, 'date', d.invoice_date,
             'dueDate', null, 'currency', d.currency, 'issuedAt', null, 'orderNumber', o.number, 'invoiceNumber', null, 'reason', null,
             'invoiceId', d.invoice_id),
           d.customer_id
      into v_doc, v_customer
      from public.sal_invoice_drafts d left join public.sal_orders o on o.org_id = d.org_id and o.id = d.order_id
     where d.org_id = p_org and d.id = p_id and d.deleted_at is null;
    if v_doc is null then return null; end if;
    -- Amounts as issue would make them (sql/093's line maths), from the order line's price and today's VAT choice.
    select coalesce((s.settings ->> 'vat_registered')::boolean, false) and coalesce((s.settings ->> 'prices_include_vat')::boolean, false)
      into v_incl from public.organizations s where s.id = p_org;
    with x as (
      select dl.created_at, dl.id, it.id as item_id, it.sku, it.name, it.uom, dl.qty, ol.unit, ol.unit_factor, ol.unit_price_minor,
             rr.rate_id, coalesce(rr.rate, 0) as rate, it.eta_item_type, it.eta_item_code, it.eta_unit_code
        from public.sal_invoice_draft_lines dl
        join public.sal_order_lines ol on ol.org_id = dl.org_id and ol.id = dl.order_line_id
        join public.inv_items it on it.org_id = dl.org_id and it.id = ol.item_id
        left join lateral public.sal__draft_line_rate(p_org, it.id, dl.tax_choice) rr on true
       where dl.org_id = p_org and dl.draft_id = p_id
    ), y as (
      select x.*,
             case when v_incl then round(round(x.qty * x.unit_price_minor) * 100 / (100 + x.rate))::bigint
                  else round(x.qty * x.unit_price_minor)::bigint end as net_minor,
             round(x.qty * x.unit_price_minor)::bigint as gross_if_incl
        from x
    ), z as (
      select y.*, case when v_incl then y.gross_if_incl - y.net_minor else round(y.net_minor * y.rate / 100)::bigint end as tax_minor from y
    )
    select coalesce(jsonb_agg(jsonb_build_object(
             'itemId', z.item_id, 'sku', z.sku, 'name', z.name, 'uom', z.uom, 'qty', z.qty, 'unit', z.unit, 'unitFactor', z.unit_factor,
             'unitPriceMinor', z.unit_price_minor, 'priceIncludesVat', v_incl, 'taxRate', z.rate, 'netMinor', z.net_minor, 'taxMinor', z.tax_minor,
             'taxType', t.tax_type, 'taxSubType', t.sub_type,
             'etaItemType', z.eta_item_type, 'etaItemCode', z.eta_item_code, 'etaUnitCode', z.eta_unit_code) order by z.created_at, z.id), '[]'::jsonb),
           coalesce(sum(z.net_minor), 0), coalesce(sum(z.tax_minor), 0)
      into v_lines, v_net, v_tax
      from z left join public.tax_rates t on t.org_id = p_org and t.id = z.rate_id;
    v_doc := v_doc || jsonb_build_object('netMinor', v_net, 'taxMinor', v_tax, 'grossMinor', v_net + v_tax);
  else
    raise exception 'INVALID_INPUT';
  end if;

  select jsonb_build_object('name', c.name, 'contact', c.contact, 'city', c.city, 'phone', c.phone, 'code', c.code,
           'taxIdType', c.tax_id_type, 'taxId', coalesce(nullif(trim(c.tax_number), ''), c.tax_id), 'country', c.country, 'governate', c.governate, 'regionCity', c.region_city,
           'street', c.street, 'buildingNumber', c.building_number)
    into v_cust from public.sal_customers c where c.org_id = p_org and c.id = v_customer;

  select jsonb_build_object('name', g.name, 'legalName', tp.legal_name, 'taxNumber', tp.registration_number, 'activityCode', tp.activity_code,
           'vatRegistered', coalesce((g.settings ->> 'vat_registered')::boolean, false),
           'branch', (select jsonb_build_object('code', b.branch_code, 'name', b.name, 'country', b.country, 'governate', b.governate,
                              'regionCity', b.region_city, 'street', b.street, 'buildingNumber', b.building_number, 'postalCode', b.postal_code)
                        from public.tax_branches b where b.org_id = g.id and b.deleted_at is null order by b.branch_code limit 1))
    into v_company from public.organizations g left join public.tax_profiles tp on tp.org_id = g.id where g.id = p_org;

  select jsonb_build_object('logo', s.logo, 'letterhead', s.letterhead, 'marginTopMm', s.margin_top_mm, 'marginBottomMm', s.margin_bottom_mm,
           'headerText', s.header_text, 'footerText', s.footer_text, 'bankDetails', s.bank_details, 'paymentTerms', s.payment_terms,
           'language', s.language, 'digits', s.digits, 'layout', s.layout)
    into v_settings from public.core_doc_settings s where s.org_id = p_org;

  return jsonb_build_object('document', v_doc, 'lines', v_lines, 'customer', v_cust, 'company', v_company,
           'settings', coalesce(v_settings, jsonb_build_object('logo', null, 'letterhead', null, 'marginTopMm', 40, 'marginBottomMm', 30,
             'headerText', null, 'footerText', null, 'bankDetails', null, 'paymentTerms', null, 'language', 'ar', 'digits', 'latn', 'layout', 'simple')));
end $$;
revoke all on function public.sal__doc_print_data(uuid, text, uuid) from public, anon, authenticated;

commit;

-- ---------------------------------------------------------------- read-only checks
select
  (select count(*) from public.core__provider_fields('eta')) = 2 as eta_fields_ok,
  exists (select 1 from pg_constraint where conname = 'core_integrations_kind_check' and pg_get_constraintdef(oid) like '%''eta''%') as kind_ok,
  (select relrowsecurity from pg_class where oid = 'public.eta_documents'::regclass) as documents_rls,
  (select relrowsecurity from pg_class where oid = 'public.eta_events'::regclass) as events_rls,
  not has_table_privilege('authenticated', 'public.eta_documents', 'insert') as documents_no_insert,
  not has_table_privilege('authenticated', 'public.eta_events', 'insert') as events_no_insert,
  not has_function_privilege('authenticated', 'public.eta__record_submitted(uuid, text, text, text, text, jsonb)', 'execute') as record_service_only,
  exists (select 1 from pg_trigger where tgname = 'sal_invoices_eta_queue') as queue_trigger,
  exists (select 1 from pg_trigger where tgname = 'sal_invoices_eta_void') as void_trigger,
  (select count(*) from public.eta_documents) as documents;
