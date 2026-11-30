-- sql/119_core_licence.sql
-- The licence for on-premises servers (on-prem step 2; Ben, 30 Nov 2026: "go license"; decisions in
-- documentation/planning/2026-11-19-on-prem-deployment-plan.md section 5; build plan documentation/plans/LICENCE_PLAN.md).
-- - One row for the whole server (core_licence): the licence counts users and companies across all companies, so it is the
--   installation's own setting, not business data, and has no org_id. Row level security on, no policies, no grants: users read it
--   only through core_licence_status().
-- - It only applies when the installer switched it on (required = true). The cloud never does: no limits, and an import is refused.
-- - Owners import a new licence (core_import_licence, audited). The signature (Ed25519) is checked by the API before the import and
--   whenever the stored licence changes; the database keeps the limits.
-- - Limits: active people (counted once across all companies) and companies past the licence are refused (LICENCE_LIMIT); a module the
--   licence does not list stays switched off (company set-up switches on every module, so it is not refused there).
-- - States: not_required, missing, ok, warning (30 days or less before expiry), grace (expired, up to 14 days), read_only. While
--   read-only, audit_log refuses every new row except a licence import (LICENCE_READ_ONLY): every change writes its audit row in the
--   same transaction (agents.md), so nothing new can be saved anywhere; signing in, reading, printing and exporting still work.
-- Rerun-safe. Needs sql/001-118. Then run sql/tests/116_core_licence.sql and sql/tests/092_column_grants.sql. Ends with read-only
-- checks.

begin;

create table if not exists public.core_licence (
  id            smallint primary key default 1 check (id = 1),
  required      boolean not null default false,
  licence_text  text,
  signature     text,
  licence_id    text,
  customer      text,
  issued        date,
  expires       date,
  max_users     int check (max_users is null or max_users > 0),
  max_companies int check (max_companies is null or max_companies > 0),
  modules       text[] not null default '{}',
  imported_at   timestamptz,
  imported_by   uuid references auth.users(id),
  updated_at    timestamptz not null default now()
);
insert into public.core_licence (id) values (1) on conflict (id) do nothing;
alter table public.core_licence enable row level security;
revoke all on table public.core_licence from public, anon, authenticated;

-- ---------------------------------------------------------------- state

-- The state on a given day: not_required, missing, ok, warning, grace or read_only.
create or replace function public.core__licence_state(p_today date default current_date) returns text
language sql stable security definer set search_path = public as $$
  select case
    when l.required is not true then 'not_required'
    when l.licence_text is null or l.expires is null then 'missing'
    when p_today > l.expires + 14 then 'read_only'
    when p_today > l.expires then 'grace'
    when p_today > l.expires - 30 then 'warning'
    else 'ok'
  end
  from public.core_licence l where l.id = 1
$$;
revoke all on function public.core__licence_state(date) from public, anon, authenticated;

-- People with an active membership in a company that is not deleted, each counted once.
create or replace function public.core__licence_users() returns int
language sql stable security definer set search_path = public as $$
  select count(distinct m.user_id)::int
    from public.memberships m join public.organizations o on o.id = m.org_id
   where m.disabled_at is null and o.deleted_at is null
$$;
revoke all on function public.core__licence_users() from public, anon, authenticated;

create or replace function public.core__licence_companies() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.organizations o where o.deleted_at is null
$$;
revoke all on function public.core__licence_companies() from public, anon, authenticated;

-- For any signed-in member: the state; owners and admins also get the limits and usage. The text and signature go with it so the API
-- can check the signature with the person's own sign-in.
create or replace function public.core_licence_status() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_org  uuid := public.require_org_role(array['owner', 'admin', 'member', 'viewer']);
  v_role text;
  l      public.core_licence%rowtype;
  v      jsonb;
begin
  select m.role into v_role from public.memberships m where m.org_id = v_org and m.user_id = auth.uid() and m.disabled_at is null;
  select * into l from public.core_licence where id = 1;
  v := jsonb_build_object('required', coalesce(l.required, false), 'state', public.core__licence_state(),
                          'expires', l.expires, 'graceUntil', l.expires + 14, 'licenceText', l.licence_text, 'signature', l.signature);
  if v_role in ('owner', 'admin') then
    v := v || jsonb_build_object('licenceId', l.licence_id, 'customer', l.customer, 'issued', l.issued, 'maxUsers', l.max_users,
                                 'maxCompanies', l.max_companies, 'modules', to_jsonb(l.modules), 'usedUsers', public.core__licence_users(),
                                 'usedCompanies', public.core__licence_companies(), 'importedAt', l.imported_at);
  end if;
  return v;
end $$;
revoke all on function public.core_licence_status() from public, anon;
grant execute on function public.core_licence_status() to authenticated;

-- ---------------------------------------------------------------- saving a licence

-- Reads and checks the licence text; saves it. Shared by the owner's import and the installer.
create or replace function public.core__save_licence(p_text text, p_signature text, p_actor uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  j jsonb;
  v_mods text[];
begin
  if coalesce(btrim(p_text), '') = '' or coalesce(btrim(p_signature), '') = '' or length(p_text) > 20000 or length(p_signature) > 200 then
    raise exception 'INVALID_INPUT' using detail = 'the licence file is empty or too long';
  end if;
  begin
    j := p_text::jsonb;
  exception when others then
    raise exception 'INVALID_INPUT' using detail = 'the licence file can not be read';
  end;
  if jsonb_typeof(j) <> 'object' or coalesce(j ->> 'licenceId', '') = '' or coalesce(j ->> 'customer', '') = ''
     or coalesce(j ->> 'expires', '') !~ '^\d{4}-\d{2}-\d{2}$' or coalesce(j ->> 'issued', '') !~ '^\d{4}-\d{2}-\d{2}$'
     or jsonb_typeof(j -> 'maxUsers') <> 'number' or jsonb_typeof(j -> 'maxCompanies') <> 'number' or jsonb_typeof(j -> 'modules') <> 'array' then
    raise exception 'INVALID_INPUT' using detail = 'the licence file is missing a field';
  end if;
  select coalesce(array_agg(x order by x), '{}') into v_mods from jsonb_array_elements_text(j -> 'modules') x where x <> 'core';
  update public.core_licence set
    licence_text = p_text, signature = btrim(p_signature), licence_id = j ->> 'licenceId', customer = j ->> 'customer',
    issued = (j ->> 'issued')::date, expires = (j ->> 'expires')::date, max_users = (j ->> 'maxUsers')::int,
    max_companies = (j ->> 'maxCompanies')::int, modules = v_mods, imported_at = now(), imported_by = p_actor, updated_at = now()
   where id = 1;
  return j;
end $$;
revoke all on function public.core__save_licence(text, text, uuid) from public, anon, authenticated;

-- Owners import a new licence file (Settings → Licence). Refused on a server that does not use a licence (the cloud). Audited.
create or replace function public.core_import_licence(p_text text, p_signature text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_org    uuid := public.require_org_role(array['owner']);
  v_before jsonb;
  j        jsonb;
begin
  if not coalesce((select l.required from public.core_licence l where l.id = 1), false) then
    raise exception 'INVALID_STATE' using detail = 'this server does not use a licence';
  end if;
  select jsonb_build_object('licenceId', l.licence_id, 'expires', l.expires, 'maxUsers', l.max_users, 'maxCompanies', l.max_companies,
                            'modules', to_jsonb(l.modules))
    into v_before from public.core_licence l where l.id = 1;
  j := public.core__save_licence(p_text, p_signature, auth.uid());
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, before, after)
  values (v_org, auth.uid(), 'organization.licence_imported', 'licence', j ->> 'licenceId',
          format('Licence %s for %s imported: until %s, %s users, %s companies', j ->> 'licenceId', j ->> 'customer', j ->> 'expires',
                 j ->> 'maxUsers', j ->> 'maxCompanies'),
          v_before, jsonb_build_object('licenceId', j ->> 'licenceId', 'expires', j ->> 'expires', 'maxUsers', j -> 'maxUsers',
                                       'maxCompanies', j -> 'maxCompanies', 'modules', j -> 'modules'));
  return public.core_licence_status();
end $$;
revoke all on function public.core_import_licence(text, text) from public, anon;
grant execute on function public.core_import_licence(text, text) to authenticated;

-- The installer (database owner only, never a user): switches the licence on for this server and saves the first file before the
-- first company exists. The API checks the signature at its first start.
create or replace function public.core__install_licence(p_text text, p_signature text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.core_licence set required = true where id = 1;
  perform public.core__save_licence(p_text, p_signature, null);
end $$;
revoke all on function public.core__install_licence(text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------- limits

create or replace function public.core__licence_member_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare l public.core_licence%rowtype;
begin
  if new.disabled_at is not null then return new; end if;
  if tg_op = 'UPDATE' and old.disabled_at is null then return new; end if;
  select * into l from public.core_licence where id = 1;
  if l.required is not true or l.max_users is null then return new; end if;
  -- A person already active in another company does not count again.
  if exists (select 1 from public.memberships m join public.organizations o on o.id = m.org_id
              where m.user_id = new.user_id and m.disabled_at is null and o.deleted_at is null and m.id <> new.id) then
    return new;
  end if;
  if public.core__licence_users() >= l.max_users then
    raise exception 'LICENCE_LIMIT' using detail = format('the licence allows %s people', l.max_users);
  end if;
  return new;
end $$;
revoke all on function public.core__licence_member_guard() from public, anon, authenticated;
drop trigger if exists memberships_licence_guard on public.memberships;
create trigger memberships_licence_guard before insert or update of disabled_at on public.memberships
  for each row execute function public.core__licence_member_guard();

create or replace function public.core__licence_company_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare l public.core_licence%rowtype;
begin
  select * into l from public.core_licence where id = 1;
  if l.required is not true or l.max_companies is null then return new; end if;
  if tg_op = 'UPDATE' and not (old.deleted_at is not null and new.deleted_at is null) then return new; end if;
  if public.core__licence_companies() >= l.max_companies then
    raise exception 'LICENCE_LIMIT' using detail = format('the licence allows %s companies', l.max_companies);
  end if;
  return new;
end $$;
revoke all on function public.core__licence_company_guard() from public, anon, authenticated;
drop trigger if exists organizations_licence_guard on public.organizations;
create trigger organizations_licence_guard before insert or update of deleted_at on public.organizations
  for each row execute function public.core__licence_company_guard();

-- A module the licence does not list stays off (company set-up switches on every module, so this keeps it off instead of refusing).
create or replace function public.core__licence_module_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare l public.core_licence%rowtype;
begin
  if new.disabled_at is not null or new.module_key = 'core' then return new; end if;
  select * into l from public.core_licence where id = 1;
  if l.required is not true then return new; end if;
  if not (new.module_key = any (l.modules)) then new.disabled_at := now(); end if;
  return new;
end $$;
revoke all on function public.core__licence_module_guard() from public, anon, authenticated;
drop trigger if exists org_modules_licence_guard on public.org_modules;
create trigger org_modules_licence_guard before insert or update on public.org_modules
  for each row execute function public.core__licence_module_guard();

-- ---------------------------------------------------------------- read-only

-- Named to run before audit_log_chain (triggers of the same kind run in name order).
create or replace function public.core__licence_write_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.action = 'organization.licence_imported' then return new; end if;
  if public.core__licence_state() in ('missing', 'read_only') then
    raise exception 'LICENCE_READ_ONLY' using detail = 'this server is read-only until a valid licence is uploaded';
  end if;
  return new;
end $$;
revoke all on function public.core__licence_write_guard() from public, anon, authenticated;
drop trigger if exists audit_log_a_licence_guard on public.audit_log;
create trigger audit_log_a_licence_guard before insert on public.audit_log
  for each row execute function public.core__licence_write_guard();

commit;

-- ---------------------------------------------------------------- verification (read-only)
-- Expect: false, not_required, true, false, false, true, true, true, true.
select (select required from public.core_licence where id = 1) as required, public.core__licence_state() as state,
       has_function_privilege('authenticated', 'public.core_licence_status()', 'execute') as users_read_status,
       has_function_privilege('authenticated', 'public.core__install_licence(text, text)', 'execute') as users_install,
       has_table_privilege('authenticated', 'public.core_licence', 'select') as users_read_table,
       exists (select 1 from pg_trigger where tgname = 'audit_log_a_licence_guard') as write_guard,
       exists (select 1 from pg_trigger where tgname = 'memberships_licence_guard') as member_guard,
       exists (select 1 from pg_trigger where tgname = 'organizations_licence_guard') as company_guard,
       exists (select 1 from pg_trigger where tgname = 'org_modules_licence_guard') as module_guard;
