-- sql/135_sal_salespeople.sql
-- Sales and collections by salesperson and region (Grant's report list, report 7). Ben's decisions, 3 Dec 2026:
--   * a salesperson is a member of the company with a "salesperson" mark (until editable roles exist; then the mark becomes the
--     sales.salesperson permission, documentation/plans/ROLES_PERMISSIONS_APPROVALS_PLAN.md, Q1 = A);
--   * by default the salesperson of an order is the person who made it (when that person is marked as a salesperson);
--   * choosing someone else needs a manager: owners and admins may change it; members may change it only when the company switches
--     the setting `salesperson_change_needs_manager` off (on by default). The full request-and-approve step comes with the roles plan,
--     Phase 4.
--   * region = the customer's governorate, else its city or region (the e-invoicing address fields, sql/036); else "no region".
-- Old orders keep working with no salesperson: the report shows them as "no salesperson".
--
-- 1. sal_salespeople: who is marked. org_id, RLS (members read), revoke all + grant select, writes through functions, audited.
-- 2. sal_orders.salesperson_id (nullable). sal_orders is read through a TABLE grant (sql/019), so the new column needs no column grant
--    (checked at the end).
-- 3. A BEFORE INSERT trigger fills salesperson_id with the person making the order, only when that person is signed in, is the
--    order's creator and is an active salesperson. Orders made by a background job (Shopify, sql/059) have no signed-in person and
--    stay without one. sal_create_order itself is not changed.
-- 4. sal_set_salesperson(user, on): owners and admins mark or unmark a member. Audited.
-- 5. sal_set_order_salesperson(order, user or null): change an order's salesperson (rules above). Audited with the old and the new.
-- 6. sal_set_salesperson_rule(needs_manager): owners only. Audited.
-- 7. sal_salesperson_report(from, to): owners and admins. Per salesperson and per region, in each currency:
--      sales     = issued invoices' net (without VAT) by invoice date
--                  - approved credit notes' net + approved debit notes' net (by the day the note was approved, company time zone)
--      collected = recorded money in for those customers' invoices (amount received), by the day paid
--    The salesperson and region of a note or payment are those of its invoice's order and customer.
-- Depends on sql/001-133. Rerun-safe. Then run sql/tests/132_sal_salespeople.sql.

begin;

-- ---------------------------------------------------------------- 1. who is a salesperson
create table if not exists public.sal_salespeople (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.organizations(id),
  user_id    uuid not null references auth.users(id),
  active     boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, user_id)
);
create index if not exists sal_salespeople_org_idx on public.sal_salespeople (org_id, active);
drop trigger if exists sal_salespeople_updated_at on public.sal_salespeople;
create trigger sal_salespeople_updated_at before update on public.sal_salespeople for each row execute function public.set_updated_at();
alter table public.sal_salespeople enable row level security;
revoke all on public.sal_salespeople from anon, authenticated;
grant select on public.sal_salespeople to authenticated;
drop policy if exists sal_salespeople_member_read on public.sal_salespeople;
create policy sal_salespeople_member_read on public.sal_salespeople for select to authenticated using (public.is_org_member(org_id));

-- ---------------------------------------------------------------- 2. the order's salesperson
alter table public.sal_orders add column if not exists salesperson_id uuid references auth.users(id);
create index if not exists sal_orders_salesperson_idx on public.sal_orders (org_id, salesperson_id) where salesperson_id is not null;

create or replace function public.sal__is_salesperson(p_org uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.sal_salespeople s
      join public.memberships m on m.org_id = s.org_id and m.user_id = s.user_id and m.disabled_at is null
     where s.org_id = p_org and s.user_id = p_user and s.active)
$$;
revoke all on function public.sal__is_salesperson(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- 3. default: the person who makes the order
create or replace function public.sal__order_default_salesperson() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.salesperson_id is null and auth.uid() is not null and new.created_by = auth.uid()
     and public.sal__is_salesperson(new.org_id, auth.uid()) then
    new.salesperson_id := auth.uid();
  end if;
  return new;
end $$;
revoke all on function public.sal__order_default_salesperson() from public, anon, authenticated;
drop trigger if exists sal_orders_default_salesperson on public.sal_orders;
create trigger sal_orders_default_salesperson before insert on public.sal_orders
  for each row execute function public.sal__order_default_salesperson();

-- ---------------------------------------------------------------- 4. mark or unmark a member
create or replace function public.sal_set_salesperson(p_user_id uuid, p_on boolean) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_org uuid := public.sal__guard(array['owner', 'admin']);
  v_before boolean;
begin
  if p_user_id is null or p_on is null then raise exception 'INVALID_INPUT'; end if;
  if not exists (select 1 from public.memberships m where m.org_id = v_org and m.user_id = p_user_id and m.disabled_at is null) then
    raise exception 'NOT_FOUND';
  end if;
  select s.active into v_before from public.sal_salespeople s where s.org_id = v_org and s.user_id = p_user_id;
  if coalesce(v_before, false) = p_on then return p_on; end if;
  insert into public.sal_salespeople (org_id, user_id, active, created_by) values (v_org, p_user_id, p_on, auth.uid())
  on conflict (org_id, user_id) do update set active = excluded.active;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, before, after)
  values (v_org, auth.uid(), case when p_on then 'sales.salesperson.marked' else 'sales.salesperson.unmarked' end, 'membership', p_user_id::text,
          case when p_on then 'Marked as a salesperson' else 'No longer a salesperson' end,
          jsonb_build_object('salesperson', coalesce(v_before, false)), jsonb_build_object('salesperson', p_on));
  return p_on;
end $$;

-- ---------------------------------------------------------------- 5. change an order's salesperson
create or replace function public.sal_set_order_salesperson(p_order_id uuid, p_user_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_org  uuid := public.sal__guard(array['owner', 'admin', 'member']);
  v_role text;
  o      public.sal_orders%rowtype;
begin
  select m.role into v_role from public.memberships m where m.org_id = v_org and m.user_id = auth.uid() and m.disabled_at is null;
  if v_role = 'member'
     and coalesce((select (s.settings ->> 'salesperson_change_needs_manager')::boolean from public.organizations s where s.id = v_org), true) then
    raise exception 'FORBIDDEN' using detail = 'only an owner or admin can change the salesperson (company setting)';
  end if;
  select * into o from public.sal_orders where org_id = v_org and id = p_order_id and deleted_at is null for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if o.status = 'cancelled' then raise exception 'INVALID_STATE' using detail = 'the order is cancelled'; end if;
  if p_user_id is not null and not public.sal__is_salesperson(v_org, p_user_id) then
    raise exception 'INVALID_INPUT' using detail = 'that person is not marked as a salesperson';
  end if;
  if o.salesperson_id is not distinct from p_user_id then return; end if;
  update public.sal_orders set salesperson_id = p_user_id where id = o.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, before, after)
  values (v_org, auth.uid(), 'sales.order.salesperson_changed', 'sales_order', o.id::text, format('%s: salesperson changed', o.number),
          jsonb_build_object('salesperson_id', o.salesperson_id), jsonb_build_object('salesperson_id', p_user_id));
end $$;

-- ---------------------------------------------------------------- 6. the company rule
create or replace function public.sal_set_salesperson_rule(p_needs_manager boolean) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_org uuid := public.require_org_role(array['owner']); v_before boolean;
begin
  if p_needs_manager is null then raise exception 'INVALID_INPUT'; end if;
  select coalesce((o.settings ->> 'salesperson_change_needs_manager')::boolean, true) into v_before from public.organizations o where o.id = v_org;
  if v_before = p_needs_manager then return p_needs_manager; end if;
  update public.organizations o set settings = coalesce(o.settings, '{}'::jsonb) || jsonb_build_object('salesperson_change_needs_manager', p_needs_manager)
   where o.id = v_org;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, before, after)
  values (v_org, auth.uid(), 'organization.salesperson_rule_changed', 'organization', v_org::text,
          case when p_needs_manager then 'Only owners and admins may change an order''s salesperson'
               else 'Members may also change an order''s salesperson' end,
          jsonb_build_object('salesperson_change_needs_manager', v_before), jsonb_build_object('salesperson_change_needs_manager', p_needs_manager));
  return p_needs_manager;
end $$;

-- ---------------------------------------------------------------- 7. the report
create or replace function public.sal_salesperson_report(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_org uuid := public.require_org_role(array['owner', 'admin']);
  v_tz  text;
begin
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 3660 then
    raise exception 'INVALID_INPUT' using detail = 'from and to, at most ten years apart';
  end if;
  select coalesce(o.timezone, 'UTC') into v_tz from public.organizations o where o.id = v_org;
  return (
    with
    inv as (
      select i.id, i.currency, so.salesperson_id as sp,
             coalesce(nullif(btrim(c.governate), ''), nullif(btrim(c.region_city), '')) as region
        from public.sal_invoices i
        join public.sal_orders so on so.org_id = i.org_id and so.id = i.order_id
        join public.sal_customers c on c.org_id = i.org_id and c.id = i.customer_id
       where i.org_id = v_org
    ),
    f as (
      select v.sp, v.region, v.currency, i.net_minor as sales, 0::bigint as collected, 1 as invoices
        from public.sal_invoices i join inv v on v.id = i.id
       where i.status = 'issued' and i.invoice_date between p_from and p_to
      union all
      select v.sp, v.region, v.currency,
             (case when n.kind = 'credit' then -1 else 1 end) * coalesce(n.net_minor, n.total_minor), 0, 0
        from public.sal_notes n join inv v on v.id = n.invoice_id
       where n.org_id = v_org and n.status = 'approved' and (n.decided_at at time zone v_tz)::date between p_from and p_to
      union all
      select v.sp, v.region, p.currency, 0, p.amount_minor, 0
        from public.fin_payments p join inv v on v.id = p.customer_invoice_id
       where p.org_id = v_org and p.direction = 'in' and p.status = 'recorded' and p.paid_on between p_from and p_to
    ),
    by_sp as (select sp, currency, sum(sales)::bigint s, sum(collected)::bigint c, sum(invoices)::int n from f group by sp, currency),
    by_region as (select region, currency, sum(sales)::bigint s, sum(collected)::bigint c, sum(invoices)::int n from f group by region, currency)
    select jsonb_build_object(
      'from', p_from, 'to', p_to,
      'salespeople', coalesce((select jsonb_agg(jsonb_build_object('userId', b.sp, 'currency', b.currency, 'salesMinor', b.s,
                                                                    'collectedMinor', b.c, 'invoices', b.n)
                                                order by b.s desc, b.sp nulls last) from by_sp b), '[]'::jsonb),
      'regions', coalesce((select jsonb_agg(jsonb_build_object('region', b.region, 'currency', b.currency, 'salesMinor', b.s,
                                                                'collectedMinor', b.c, 'invoices', b.n)
                                            order by b.s desc, b.region nulls last) from by_region b), '[]'::jsonb))
  );
end $$;

revoke all on function public.sal_set_salesperson(uuid, boolean), public.sal_set_order_salesperson(uuid, uuid),
  public.sal_set_salesperson_rule(boolean), public.sal_salesperson_report(date, date) from public, anon;
grant execute on function public.sal_set_salesperson(uuid, boolean), public.sal_set_order_salesperson(uuid, uuid),
  public.sal_set_salesperson_rule(boolean), public.sal_salesperson_report(date, date) to authenticated;

commit;

-- read-only checks
select 'sal_salespeople has row level security' as check, relrowsecurity as ok from pg_class where oid = 'public.sal_salespeople'::regclass
union all
select 'signed-in users cannot write sal_salespeople', not has_table_privilege('authenticated', 'public.sal_salespeople', 'insert, update, delete, truncate, references, trigger')
union all
select 'signed-in users can read sal_orders.salesperson_id', has_column_privilege('authenticated', 'public.sal_orders', 'salesperson_id', 'select')
union all
select 'default-salesperson trigger present', exists (select 1 from pg_trigger where tgname = 'sal_orders_default_salesperson' and not tgisinternal)
union all
select 'anon cannot run the report', not has_function_privilege('anon', 'public.sal_salesperson_report(date, date)', 'execute')
union all
select 'signed-in users can run the report', has_function_privilege('authenticated', 'public.sal_salesperson_report(date, date)', 'execute')
union all
select 'signed-in users cannot call the helper', not has_function_privilege('authenticated', 'public.sal__is_salesperson(uuid, uuid)', 'execute');
