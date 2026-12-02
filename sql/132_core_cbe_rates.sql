-- sql/132_core_cbe_rates.sql
-- Central Bank of Egypt (CBE) exchange rates (accounting plan job 6; Ben, 2 Dec 2026: Q9 = A; erp-master: buy, sell or mid is a
-- company setting, default mid, until Grant answers).
--  1. core_fx_cbe_rates: the CBE buy and sell rate of a currency on a day, typed by the company (EGP for 1 unit of the currency).
--     The CBE website refuses automatic reading (2 Dec 2026: "Request Rejected" to any program), so for now the company types it.
--     Owner or head accountant. Typing the same day and currency again replaces it; a typed rate can be removed (soft). Audited.
--  2. core_fx_settings: "rates from" (cbe, or the reference service) and "CBE rate used" (buy, sell or mid). Without a row:
--     cbe for a company whose currency is EGP, else the reference service; mid. Owner or head accountant. Audited.
--  3. core_fx_rate (from sql/053), same signature and answer shape. For a signed-in company whose setting is cbe, a pair with EGP
--     uses the company's typed CBE rate when it is at least as recent as the reference rate; otherwise the reference rate, with
--     the source marked ':fallback'. Sources: 'cbe:buy' | 'cbe:sell' | 'cbe:mid', 'frankfurter', 'frankfurter:fallback'.
--     Without a company (the scheduled jobs) it answers as before. A document that uses a rate copies the rate and its source.
--  4. core_get_fx_settings: the settings in force for the caller's company, and whether the caller may change them.
-- Depends on sql/001-130 (053 rates, 045 head accountant). Rerun-safe. Then run sql/tests/129_core_cbe_rates.sql.

begin;

-- ---------------------------------------------------------------- 1. typed CBE rates

create table if not exists public.core_fx_cbe_rates (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organizations(id),
  rate_date   date not null check (rate_date >= date '2000-01-01'),
  currency    char(3) not null check (currency ~ '^[A-Z]{3}$' and currency <> 'EGP'),
  buy         numeric(24, 10) not null check (buy > 0),
  sell        numeric(24, 10) not null check (sell > 0),
  entered_by  uuid references auth.users(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz,
  check (sell >= buy)
);
create unique index if not exists core_fx_cbe_rates_day_uq on public.core_fx_cbe_rates (org_id, currency, rate_date) where deleted_at is null;
drop trigger if exists core_fx_cbe_rates_updated_at on public.core_fx_cbe_rates;
create trigger core_fx_cbe_rates_updated_at before update on public.core_fx_cbe_rates for each row execute function public.set_updated_at();

alter table public.core_fx_cbe_rates enable row level security;
revoke all on public.core_fx_cbe_rates from anon, authenticated;
grant select on public.core_fx_cbe_rates to authenticated;
drop policy if exists core_fx_cbe_rates_member_read on public.core_fx_cbe_rates;
create policy core_fx_cbe_rates_member_read on public.core_fx_cbe_rates for select to authenticated using (public.is_org_member(org_id));

-- ---------------------------------------------------------------- 2. settings

create table if not exists public.core_fx_settings (
  org_id      uuid primary key references public.organizations(id),
  rates_from  text not null check (rates_from in ('cbe', 'reference')),
  cbe_rate    text not null default 'mid' check (cbe_rate in ('buy', 'sell', 'mid')),
  updated_by  uuid references auth.users(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
drop trigger if exists core_fx_settings_updated_at on public.core_fx_settings;
create trigger core_fx_settings_updated_at before update on public.core_fx_settings for each row execute function public.set_updated_at();

alter table public.core_fx_settings enable row level security;
revoke all on public.core_fx_settings from anon, authenticated;
grant select on public.core_fx_settings to authenticated;
drop policy if exists core_fx_settings_member_read on public.core_fx_settings;
create policy core_fx_settings_member_read on public.core_fx_settings for select to authenticated using (public.is_org_member(org_id));

-- The settings in force for a company (internal).
create or replace function public.core__fx_settings(p_org uuid, out rates_from text, out cbe_rate text)
language sql stable security definer set search_path = public as $$
  select coalesce(s.rates_from, case when o.default_currency = 'EGP' then 'cbe' else 'reference' end), coalesce(s.cbe_rate, 'mid')
  from public.organizations o left join public.core_fx_settings s on s.org_id = o.id
  where o.id = p_org;
$$;
revoke all on function public.core__fx_settings(uuid) from public, anon, authenticated;

-- Whether the caller is the owner or a head accountant of the company (internal; no error).
create or replace function public.core__fx_can_edit(p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.memberships m
    where m.org_id = p_org and m.user_id = auth.uid() and m.disabled_at is null
      and (m.role = 'owner' or (m.role = 'admin' and m.is_head_accountant)));
$$;
revoke all on function public.core__fx_can_edit(uuid) from public, anon, authenticated;

create or replace function public.core_get_fx_settings() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_org uuid := public.current_org_id(); s record;
begin
  select * into s from public.core__fx_settings(v_org);
  return jsonb_build_object('ratesFrom', s.rates_from, 'cbeRate', s.cbe_rate, 'canEdit', public.core__fx_can_edit(v_org));
end $$;

-- Owner or head accountant. Only the keys given change.
create or replace function public.core_save_fx_settings(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_org uuid := public.acc__guard('chart'); b record; v_from text; v_rate text; k text;
begin
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'INVALID_INPUT'; end if;
  for k in select jsonb_object_keys(p) loop
    if k not in ('ratesFrom', 'cbeRate') then raise exception 'INVALID_INPUT' using detail = format('unknown setting %s', k); end if;
  end loop;
  select * into b from public.core__fx_settings(v_org);
  v_from := coalesce(p ->> 'ratesFrom', b.rates_from);
  v_rate := coalesce(p ->> 'cbeRate', b.cbe_rate);
  if v_from not in ('cbe', 'reference') or v_rate not in ('buy', 'sell', 'mid') then
    raise exception 'INVALID_INPUT' using detail = 'ratesFrom is cbe or reference; cbeRate is buy, sell or mid';
  end if;
  insert into public.core_fx_settings (org_id, rates_from, cbe_rate, updated_by) values (v_org, v_from, v_rate, auth.uid())
  on conflict (org_id) do update set rates_from = excluded.rates_from, cbe_rate = excluded.cbe_rate, updated_by = excluded.updated_by;
  if v_from is distinct from b.rates_from or v_rate is distinct from b.cbe_rate then
    insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, before, after)
    values (v_org, auth.uid(), 'core.fx_settings.changed', 'organization', v_org::text, 'Exchange rate settings changed',
            jsonb_build_object('ratesFrom', b.rates_from, 'cbeRate', b.cbe_rate), jsonb_build_object('ratesFrom', v_from, 'cbeRate', v_rate));
  end if;
  return jsonb_build_object('ratesFrom', v_from, 'cbeRate', v_rate, 'canEdit', true);
end $$;

-- Owner or head accountant: the CBE buy and sell rate of a currency on a day (EGP for 1 unit). Replaces that day's rate.
create or replace function public.core_save_cbe_rate(p_date date, p_currency text, p_buy numeric, p_sell numeric) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_org uuid := public.acc__guard('chart'); v_cur text := upper(trim(coalesce(p_currency, ''))); r public.core_fx_cbe_rates; v_id uuid;
begin
  if p_date is null or p_date < date '2000-01-01' or p_date > current_date + 1 or v_cur !~ '^[A-Z]{3}$' or v_cur = 'EGP'
     or p_buy is null or p_sell is null or p_buy <= 0 or p_sell < p_buy or p_sell > 1e9 then
    raise exception 'INVALID_INPUT' using detail = 'a day not in the future, a currency other than EGP, and buy > 0 with sell >= buy';
  end if;
  select * into r from public.core_fx_cbe_rates where org_id = v_org and currency = v_cur and rate_date = p_date and deleted_at is null for update;
  if found then
    if r.buy = p_buy and r.sell = p_sell then return r.id; end if;
    update public.core_fx_cbe_rates set buy = p_buy, sell = p_sell, entered_by = auth.uid() where id = r.id;
    v_id := r.id;
  else
    insert into public.core_fx_cbe_rates (org_id, rate_date, currency, buy, sell, entered_by) values (v_org, p_date, v_cur, p_buy, p_sell, auth.uid())
    returning id into v_id;
  end if;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, before, after)
  values (v_org, auth.uid(), 'core.cbe_rate.saved', 'fx_cbe_rate', v_id::text, format('CBE rate %s on %s typed', v_cur, p_date),
          case when r.id is null then null else jsonb_build_object('buy', r.buy, 'sell', r.sell) end,
          jsonb_build_object('date', p_date, 'currency', v_cur, 'buy', p_buy, 'sell', p_sell));
  return v_id;
end $$;

create or replace function public.core_remove_cbe_rate(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_org uuid := public.acc__guard('chart'); r public.core_fx_cbe_rates;
begin
  select * into r from public.core_fx_cbe_rates where id = p_id and org_id = v_org and deleted_at is null for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  update public.core_fx_cbe_rates set deleted_at = now() where id = r.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, before)
  values (v_org, auth.uid(), 'core.cbe_rate.removed', 'fx_cbe_rate', r.id::text, format('CBE rate %s on %s removed', r.currency, r.rate_date),
          jsonb_build_object('date', r.rate_date, 'currency', r.currency, 'buy', r.buy, 'sell', r.sell));
end $$;

-- ---------------------------------------------------------------- 3. core_fx_rate: the company's order

create or replace function public.core_fx_rate(p_on date, p_from text, p_to text)
returns table (rate numeric, rate_date date, source text)
language plpgsql stable security definer set search_path = public as $$
declare v_from text := upper(trim(coalesce(p_from, ''))); v_to text := upper(trim(coalesce(p_to, '')));
  f public.core_fx_rates; t public.core_fx_rates; rf numeric := 1; rt numeric := 1; v_ok boolean := true;
  v_ref numeric; v_ref_date date; v_ref_source text;
  v_org uuid; s record; c public.core_fx_cbe_rates; v_cbe numeric;
begin
  if p_on is null or v_from !~ '^[A-Z]{3}$' or v_to !~ '^[A-Z]{3}$' then raise exception 'INVALID_INPUT'; end if;
  if v_from = v_to then return query select 1::numeric, p_on, 'same currency'::text; return; end if;

  -- the reference rate (sql/053): through USD, the stored base
  if v_from <> 'USD' then
    select * into f from public.core_fx_rates x where x.base = 'USD' and x.quote = v_from and x.rate_date <= p_on order by x.rate_date desc, x.source limit 1;
    if found then rf := f.rate; else v_ok := false; end if;
  end if;
  if v_ok and v_to <> 'USD' then
    select * into t from public.core_fx_rates x where x.base = 'USD' and x.quote = v_to and x.rate_date <= p_on order by x.rate_date desc, x.source limit 1;
    if found then rt := t.rate; else v_ok := false; end if;
  end if;
  if v_ok then
    -- the older of the two dates is the date the cross rate is good for
    v_ref := round(rt / rf, 10);
    v_ref_date := least(coalesce(f.rate_date, t.rate_date), coalesce(t.rate_date, f.rate_date));
    v_ref_source := coalesce(t.source, f.source);
  end if;

  -- the signed-in company's typed CBE rate, for a pair with EGP (none for the scheduled jobs, which have no company)
  if v_from = 'EGP' or v_to = 'EGP' then
    begin v_org := public.current_org_id(); exception when others then v_org := null; end;
  end if;
  if v_org is not null then
    select * into s from public.core__fx_settings(v_org);
    if s.rates_from = 'cbe' then
      select * into c from public.core_fx_cbe_rates x
       where x.org_id = v_org and x.currency = case when v_from = 'EGP' then v_to else v_from end and x.deleted_at is null and x.rate_date <= p_on
       order by x.rate_date desc limit 1;
      if found and (v_ref_date is null or c.rate_date >= v_ref_date) then
        v_cbe := case s.cbe_rate when 'buy' then c.buy when 'sell' then c.sell else round((c.buy + c.sell) / 2, 10) end;
        return query select case when v_to = 'EGP' then v_cbe else round(1 / v_cbe, 10) end, c.rate_date, 'cbe:' || s.cbe_rate;
        return;
      end if;
      if v_ref is not null then return query select v_ref, v_ref_date, v_ref_source || ':fallback'; end if;
      return;
    end if;
  end if;
  if v_ref is not null then return query select v_ref, v_ref_date, v_ref_source; end if;   -- no rate known: an empty answer, never a guess
end $$;

-- ---------------------------------------------------------------- privileges

revoke all on function public.core_get_fx_settings(), public.core_save_fx_settings(jsonb), public.core_save_cbe_rate(date, text, numeric, numeric),
  public.core_remove_cbe_rate(uuid), public.core_fx_rate(date, text, text) from public, anon;
grant execute on function public.core_get_fx_settings(), public.core_save_fx_settings(jsonb), public.core_save_cbe_rate(date, text, numeric, numeric),
  public.core_remove_cbe_rate(uuid), public.core_fx_rate(date, text, text) to authenticated;

commit;

-- ---------------------------------------------------------------- read-only checks
select
  (select count(*) from pg_class where relname in ('core_fx_cbe_rates', 'core_fx_settings') and relrowsecurity) = 2 as rls_on,
  not has_table_privilege('authenticated', 'public.core_fx_cbe_rates', 'insert') and not has_table_privilege('authenticated', 'public.core_fx_settings', 'update') as writes_closed,
  not has_table_privilege('authenticated', 'public.core_fx_cbe_rates', 'truncate') as truncate_closed,
  not has_function_privilege('authenticated', 'public.core__fx_settings(uuid)', 'execute') as internal_closed,
  has_function_privilege('authenticated', 'public.core_save_cbe_rate(date, text, numeric, numeric)', 'execute') as users_type_rates,
  not has_function_privilege('anon', 'public.core_fx_rate(date, text, text)', 'execute') as anon_closed;
