-- sql/117_core_phone_region.sql
-- Ben, 25 Nov 2026 (via erp-master): "10-15 with either + or 00 or 0 if the company set a region (if company is local only ask them in
-- the intro as well)". The phone rule of sql/114 becomes:
-- - a phone is 10 to 15 digits and starts with + or 00 (international: country code and number) or 0 (a number in the company's
--   country). Spaces, dashes, dots, brackets and Arabic digits are fine and do not count;
-- - +20 / 0020 numbers, and 0-numbers in an Egyptian company, keep the Egyptian shapes (mobile 01x + 8; Cairo/Giza 02 + 8; other
--   areas 0xx + 7; Alexandria 03 + 7 = 9 digits, the one exception to the 10-digit minimum, Ben's yes, 25 Nov);
-- - a 0-number in a company of another country: 10 to 15 digits; a company that works in several countries ("none") has no local
--   numbers, so they start with + or 00.
-- New company setting organizations.settings.phone_region: an ISO country code or 'none'; missing = Egypt (EG). Owners and admins
-- set it (core_set_phone_region, audited); the screens ask it in Settings and in the setup intro.
-- The rule needs the row's company, so the two CHECKs of sql/114 (sal_customers_phone_chk, pur_suppliers_phone_chk) become a BEFORE
-- INSERT / UPDATE OF phone trigger (a CHECK cannot read the company's setting). A row is checked when it is added or its phone
-- changes; existing phones are left alone until changed (as NOT VALID did; the dry run counts them). It raises check_violation, as the
-- CHECKs did. Shipments keep the Egyptian mobile rule (sal_shipments_phone_chk: Bosta is Egypt).
-- The same rule as packages/shared/src/phone.ts (checkPhone(v, region)), used by the screens, the API and the sample build.
-- Rerun-safe. Needs sql/001-116. Then run sql/tests/114_phone_region.sql, sql/tests/111_input_speed_rules.sql and
-- sql/tests/092_column_grants.sql. Ends with read-only checks.

begin;

-- ---------------------------------------------------------------- the rule

-- p_region: an ISO country code ('EG', 'AE'...) or 'none'. Null or empty phone is "no phone" (true).
create or replace function public.core__phone_ok(p text, p_region text) returns boolean
language plpgsql immutable set search_path = public as $$
declare
  v text := translate(coalesce(p, ''), '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789');
  n text;
begin
  v := regexp_replace(trim(v), '[[:space:]().-]', '', 'g');
  if v = '' then return true; end if;
  if v !~ '^(\+|00)?[0-9]+$' then return false; end if;
  if v like '+%' or v like '00%' then
    n := case when v like '+%' then substr(v, 2) else substr(v, 3) end;
    if n like '20%' then return public.core__eg_national_ok(substr(n, 3)); end if;
    return n ~ '^[1-9][0-9]{9,14}$';
  end if;
  -- A local number: it starts with 0 and is read with the company's region. Without a region it needs + or 00.
  if v not like '0%' or coalesce(p_region, 'EG') = 'none' then return false; end if;
  if coalesce(p_region, 'EG') = 'EG' then return public.core__eg_national_ok(substr(v, 2)); end if;
  return v ~ '^0[1-9][0-9]{8,13}$';
end $$;

-- The one-argument form (sql/114) reads as an Egyptian company, so nothing that still calls it changes meaning silently.
create or replace function public.core__phone_ok(p text) returns boolean
language sql immutable as $$ select public.core__phone_ok(p, 'EG') $$;

-- A company's phone region: settings.phone_region when it is a country code or 'none', else Egypt.
create or replace function public.core__phone_region(p_org uuid) returns text
language sql stable security definer set search_path = public as $$
  select case when s ->> 'phone_region' = 'none' or coalesce(s ->> 'phone_region', '') ~ '^[A-Z]{2}$' then s ->> 'phone_region' else 'EG' end
    from (select coalesce((select o.settings from public.organizations o where o.id = p_org), '{}'::jsonb) as s) x
$$;
revoke all on function public.core__phone_region(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- customers and suppliers: a trigger instead of the CHECKs

create or replace function public.core__party_phone_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.phone is not distinct from old.phone then return new; end if;
  if not public.core__phone_ok(new.phone, public.core__phone_region(new.org_id)) then
    raise exception using errcode = 'check_violation', message = 'INVALID_INPUT',
      detail = 'a phone number is 10 to 15 digits and starts with + or 00 and the country code, or with 0 for a number in your company''s country';
  end if;
  return new;
end $$;
revoke all on function public.core__party_phone_guard() from public, anon, authenticated;

alter table public.sal_customers drop constraint if exists sal_customers_phone_chk;
alter table public.pur_suppliers drop constraint if exists pur_suppliers_phone_chk;
drop trigger if exists sal_customers_phone_guard on public.sal_customers;
create trigger sal_customers_phone_guard before insert or update of phone on public.sal_customers
  for each row execute function public.core__party_phone_guard();
drop trigger if exists pur_suppliers_phone_guard on public.pur_suppliers;
create trigger pur_suppliers_phone_guard before insert or update of phone on public.pur_suppliers
  for each row execute function public.core__party_phone_guard();

-- ---------------------------------------------------------------- the setting

-- Owners and admins set the company's phone region. Audited with before and after. Returns the saved value.
create or replace function public.core_set_phone_region(p_region text) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_org    uuid := public.require_org_role(array['owner', 'admin']);
  v_before text;
  v_after  text := upper(btrim(coalesce(p_region, '')));
begin
  if v_after = 'NONE' then v_after := 'none'; end if;
  if v_after <> 'none' and v_after !~ '^[A-Z]{2}$' then
    raise exception 'INVALID_INPUT' using detail = 'the phone region is a two-letter country code, or none for several countries';
  end if;
  v_before := public.core__phone_region(v_org);
  update public.organizations o set settings = coalesce(o.settings, '{}'::jsonb) || jsonb_build_object('phone_region', v_after)
   where o.id = v_org;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, before, after)
  values (v_org, auth.uid(), 'organization.phone_region_changed', 'organization', v_org::text,
          case when v_after = 'none' then 'Phone region: several countries (numbers start with + or 00)'
               else format('Phone region: %s (numbers starting with 0 are read as %s numbers)', v_after, v_after) end,
          jsonb_build_object('phone_region', v_before), jsonb_build_object('phone_region', v_after));
  return v_after;
end $$;
revoke all on function public.core_set_phone_region(text) from public, anon;
grant execute on function public.core_set_phone_region(text) to authenticated;

commit;

-- ---------------------------------------------------------------- verification (read-only)
-- Expect: true, true, true, false, true, false, true, false, false, true, true, true, false, false.
select public.core__phone_ok('01001234567', 'EG') as eg_mobile, public.core__phone_ok('034871234', 'EG') as alexandria,
       public.core__phone_ok('+971 4 555 0102', 'EG') as uae_international, public.core__phone_ok('+2015556487744', 'EG') as ben_case,
       public.core__phone_ok('050 123 4567', 'AE') as uae_local, public.core__phone_ok('01001234567', 'none') as local_without_region,
       public.core__phone_ok('+20 100 123 4567', 'none') as international_without_region, public.core__phone_ok('1001234567', 'EG') as no_prefix,
       public.core__phone_ok('+971 12', 'EG') as too_short,
       exists (select 1 from pg_trigger where tgname = 'sal_customers_phone_guard') as customers_guard,
       exists (select 1 from pg_trigger where tgname = 'pur_suppliers_phone_guard') as suppliers_guard,
       has_function_privilege('authenticated', 'public.core_set_phone_region(text)', 'execute') as users_set_region,
       has_function_privilege('authenticated', 'public.core__phone_region(uuid)', 'execute') as users_read_region_helper,
       exists (select 1 from pg_constraint where conname in ('sal_customers_phone_chk', 'pur_suppliers_phone_chk')) as old_checks_left;
