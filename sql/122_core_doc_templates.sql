-- sql/122_core_doc_templates.sql
-- Word templates for invoices and credit/debit notes (phase 1e; plan .temp/2026-11-30-word-templates-plan.md, Ben's answers 1 Dec 2026:
-- Q4 invoices and notes, Q5 owners and admins, Q6 several per document type with one default, Q7 one per language or "both",
-- Q10 kept in the database, at most 2 MB).
-- 1. core_doc_templates: the company's .docx files (base64), with the placeholders found when it was uploaded. The database works out the
--    size and the SHA-256 fingerprint itself. Members read the list (every column but the file); the file comes only through
--    core_doc_template_file(). Soft delete. One default per document type and language.
-- 2. Owners and admins add, rename, set the default and remove, each audited (the audit row never holds the file).
-- 3. core_doc_sends: template_id, and "word" as a layout, so a send record says which template made the document.
-- Rerun-safe. Needs sql/001-121 (core_doc_sends: 103, 107). Ends with read-only checks. Run the whole file, then
-- sql/tests/119_core_doc_templates.sql and sql/tests/092_column_grants.sql.

begin;

-- ---------------------------------------------------------------- 1. the templates

create table if not exists public.core_doc_templates (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references public.organizations(id),
  doc_type     text not null check (doc_type in ('invoice', 'note')),
  name         text not null check (length(trim(name)) between 1 and 100),
  language     text not null check (language in ('ar', 'en', 'both')),
  file         text not null check (file ~ '^[A-Za-z0-9+/]+=*$' and length(file) <= 2796204),   -- base64 of at most 2 MB
  file_size    int not null check (file_size between 1 and 2097152),
  sha256       text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  placeholders text[] not null default '{}' check (cardinality(placeholders) <= 300),
  is_default   boolean not null default false,
  created_by   uuid not null references auth.users(id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz,
  deleted_by   uuid references auth.users(id),
  unique (org_id, id)
);
create unique index if not exists core_doc_templates_one_default
  on public.core_doc_templates (org_id, doc_type, language) where is_default and deleted_at is null;
create index if not exists core_doc_templates_org_idx on public.core_doc_templates (org_id, doc_type) where deleted_at is null;

alter table public.core_doc_templates enable row level security;
revoke all on public.core_doc_templates from anon, authenticated;
-- every column but the file (tests/092 lists core_doc_templates.file as hidden on purpose)
grant select (id, org_id, doc_type, name, language, file_size, sha256, placeholders, is_default, created_by, created_at, updated_at,
              deleted_at, deleted_by) on public.core_doc_templates to authenticated;
drop policy if exists core_doc_templates_member_read on public.core_doc_templates;
create policy core_doc_templates_member_read on public.core_doc_templates for select to authenticated using (public.is_org_member(org_id));

-- The file of one template of the caller's company (for filling it in). Any member: printing an invoice is open to members; the API
-- checks the print permission first.
create or replace function public.core_doc_template_file(p_id uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare
  v_org  uuid := public.require_org_role(array['owner', 'admin', 'member', 'viewer']);
  v_file text;
begin
  select t.file into v_file from public.core_doc_templates t where t.org_id = v_org and t.id = p_id and t.deleted_at is null;
  if v_file is null then raise exception 'NOT_FOUND'; end if;
  return v_file;
end $$;
revoke all on function public.core_doc_template_file(uuid) from public, anon;
grant execute on function public.core_doc_template_file(uuid) to authenticated;

-- ---------------------------------------------------------------- 2. add, change, remove (owners and admins, audited)

-- Adds a template. p_file: the .docx as base64 (the API checked it is a real Word file without macros and read its placeholders).
-- p_default: make it the default for its document type and language (the old default stops being one).
create or replace function public.core_add_doc_template(p_doc_type text, p_name text, p_language text, p_file text, p_placeholders text[],
                                                        p_default boolean) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_org   uuid := public.require_org_role(array['owner', 'admin']);
  v_bytes bytea;
  v_id    uuid;
begin
  if p_doc_type is null or p_doc_type not in ('invoice', 'note') or p_language is null or p_language not in ('ar', 'en', 'both') then
    raise exception 'INVALID_INPUT' using detail = 'choose the document type and the language';
  end if;
  if length(trim(coalesce(p_name, ''))) not between 1 and 100 then raise exception 'INVALID_INPUT' using detail = 'give the template a name'; end if;
  if coalesce(p_file, '') !~ '^[A-Za-z0-9+/]+=*$' or length(p_file) > 2796204 then
    raise exception 'INVALID_INPUT' using detail = 'the file is not valid or is larger than 2 MB';
  end if;
  v_bytes := decode(p_file, 'base64');
  -- a .docx is a zip file: it starts with "PK"
  if octet_length(v_bytes) > 2097152 or get_byte(v_bytes, 0) <> 80 or get_byte(v_bytes, 1) <> 75 then
    raise exception 'INVALID_INPUT' using detail = 'the file is not a Word file or is larger than 2 MB';
  end if;
  if cardinality(coalesce(p_placeholders, '{}')) > 300
     or exists (select 1 from unnest(coalesce(p_placeholders, '{}')) x where x !~ '^[a-z][a-z0-9_.]{0,59}$') then
    raise exception 'INVALID_INPUT' using detail = 'a placeholder name is not valid';
  end if;
  if (select count(*) from public.core_doc_templates t where t.org_id = v_org and t.deleted_at is null) >= 50 then
    raise exception 'INVALID_INPUT' using detail = 'a company keeps at most 50 templates: remove one first';
  end if;
  if coalesce(p_default, false) then
    update public.core_doc_templates t set is_default = false, updated_at = now()
     where t.org_id = v_org and t.doc_type = p_doc_type and t.language = p_language and t.is_default and t.deleted_at is null;
  end if;
  insert into public.core_doc_templates (org_id, doc_type, name, language, file, file_size, sha256, placeholders, is_default, created_by)
  values (v_org, p_doc_type, trim(p_name), p_language, p_file, octet_length(v_bytes), encode(digest(v_bytes, 'sha256'), 'hex'),
          coalesce(p_placeholders, '{}'), coalesce(p_default, false), auth.uid())
  returning id into v_id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, after)
  values (v_org, auth.uid(), 'core.doc_template.added', 'doc_template', v_id::text,
          format('Word template "%s" added (%s, %s)%s', trim(p_name), p_doc_type, p_language, case when p_default then ', default' else '' end),
          jsonb_build_object('name', trim(p_name), 'docType', p_doc_type, 'language', p_language, 'size', octet_length(v_bytes),
                             'sha256', encode(digest(v_bytes, 'sha256'), 'hex'), 'default', coalesce(p_default, false)));
  return v_id;
end $$;
revoke all on function public.core_add_doc_template(text, text, text, text, text[], boolean) from public, anon;
grant execute on function public.core_add_doc_template(text, text, text, text, text[], boolean) to authenticated;

-- Renames a template and/or makes it the default (null leaves a value as it is; p_default false only clears this one's default).
create or replace function public.core_update_doc_template(p_id uuid, p_name text, p_default boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_org uuid := public.require_org_role(array['owner', 'admin']);
  t     public.core_doc_templates%rowtype;
begin
  select * into t from public.core_doc_templates x where x.org_id = v_org and x.id = p_id and x.deleted_at is null for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_name is not null and length(trim(p_name)) not between 1 and 100 then raise exception 'INVALID_INPUT' using detail = 'give the template a name'; end if;
  if p_default then
    update public.core_doc_templates x set is_default = false, updated_at = now()
     where x.org_id = v_org and x.doc_type = t.doc_type and x.language = t.language and x.is_default and x.deleted_at is null and x.id <> t.id;
  end if;
  update public.core_doc_templates x
     set name = coalesce(trim(p_name), x.name), is_default = coalesce(p_default, x.is_default), updated_at = now()
   where x.id = t.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, before, after)
  values (v_org, auth.uid(), 'core.doc_template.changed', 'doc_template', t.id::text, format('Word template "%s" changed', t.name),
          jsonb_build_object('name', t.name, 'default', t.is_default),
          jsonb_build_object('name', coalesce(trim(p_name), t.name), 'default', coalesce(p_default, t.is_default)));
end $$;
revoke all on function public.core_update_doc_template(uuid, text, boolean) from public, anon;
grant execute on function public.core_update_doc_template(uuid, text, boolean) to authenticated;

-- Removes a template (soft delete; send records keep naming it).
create or replace function public.core_remove_doc_template(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_org uuid := public.require_org_role(array['owner', 'admin']);
  t     public.core_doc_templates%rowtype;
begin
  select * into t from public.core_doc_templates x where x.org_id = v_org and x.id = p_id and x.deleted_at is null for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  update public.core_doc_templates x set deleted_at = now(), deleted_by = auth.uid(), is_default = false, updated_at = now() where x.id = t.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, before)
  values (v_org, auth.uid(), 'core.doc_template.removed', 'doc_template', t.id::text, format('Word template "%s" removed', t.name),
          jsonb_build_object('name', t.name, 'docType', t.doc_type, 'language', t.language, 'default', t.is_default));
end $$;
revoke all on function public.core_remove_doc_template(uuid) from public, anon;
grant execute on function public.core_remove_doc_template(uuid) to authenticated;

-- ---------------------------------------------------------------- 3. send records name the template

alter table public.core_doc_sends add column if not exists template_id uuid;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'core_doc_sends_template_fk') then
    alter table public.core_doc_sends add constraint core_doc_sends_template_fk
      foreign key (org_id, template_id) references public.core_doc_templates (org_id, id);
  end if;
end $$;
alter table public.core_doc_sends drop constraint if exists core_doc_sends_layout_check;
alter table public.core_doc_sends add constraint core_doc_sends_layout_check
  check (layout is null or layout in ('simple', 'detailed', 'eta', 'word'));

commit;

-- ---------------------------------------------------------------- verification (read-only)

select 'templates table has row level security' as check, relrowsecurity as ok from pg_class where oid = 'public.core_doc_templates'::regclass
union all
select 'the file is not readable through the table', not has_column_privilege('authenticated', 'public.core_doc_templates', 'file', 'select')
union all
select 'no direct writes for app roles',
       not (has_table_privilege('authenticated', 'public.core_doc_templates', 'insert')
            or has_table_privilege('authenticated', 'public.core_doc_templates', 'update')
            or has_table_privilege('authenticated', 'public.core_doc_templates', 'delete')
            or has_table_privilege('authenticated', 'public.core_doc_templates', 'truncate'))
union all
select 'four functions', count(*) = 4 from pg_proc
 where proname in ('core_doc_template_file', 'core_add_doc_template', 'core_update_doc_template', 'core_remove_doc_template')
union all
select 'send records have template_id', exists (select 1 from information_schema.columns
                                                where table_schema = 'public' and table_name = 'core_doc_sends' and column_name = 'template_id');
