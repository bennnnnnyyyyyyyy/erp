-- sql/123_core_changes_since.sql
-- Live updates in the old UI (plan .temp/2026-12-01-live-updates-plan.md; Ben, 1 Dec 2026: a delay of about 10 s is fine).
-- One read-only question the app asks about every 10 seconds: "has anything in my company changed since change number N?".
-- Every change already writes an audit row in the same transaction, and each company's audit rows are numbered (audit_log.seq,
-- sql/003, unique per company). The answer is the newest number and the kinds of record that changed (entity_type, such as
-- stock_request or sales_order); never the rows, names or values. Any member of the company may ask, for their own company only.
-- No table, no index (audit_log_org_seq_uidx covers it), nothing written. Rerun-safe. Needs sql/001-122. Ends with read-only checks.
-- Run the whole file, then sql/tests/120_core_changes_since.sql.

begin;

-- p_since null: only the newest number (the app's starting point). More than 500 changes since p_since: "all": true, and the app
-- reloads every open screen instead of naming them.
create or replace function public.core_changes_since(p_since bigint) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_org   uuid := public.require_org_role(array['owner', 'admin', 'member', 'viewer']);
  v_max   bigint;
  v_types text[];
begin
  select a.seq into v_max from public.audit_log a where a.org_id = v_org and a.seq is not null order by a.seq desc limit 1;
  v_max := coalesce(v_max, 0);
  if p_since is null or p_since >= v_max then
    return jsonb_build_object('seq', v_max, 'types', '[]'::jsonb, 'all', false);
  end if;
  if v_max - p_since > 500 or p_since < 0 then
    return jsonb_build_object('seq', v_max, 'types', '[]'::jsonb, 'all', true);
  end if;
  select array_agg(distinct a.entity_type order by a.entity_type) into v_types
    from public.audit_log a where a.org_id = v_org and a.seq > p_since and a.seq <= v_max;
  return jsonb_build_object('seq', v_max, 'types', to_jsonb(coalesce(v_types, '{}')), 'all', false);
end $$;
revoke all on function public.core_changes_since(bigint) from public, anon;
grant execute on function public.core_changes_since(bigint) to authenticated;

commit;

-- ---------------------------------------------------------------- verification (read-only)

select 'core_changes_since exists' as check, count(*) = 1 as ok from pg_proc where proname = 'core_changes_since'
union all
select 'not callable without sign-in', not has_function_privilege('anon', 'public.core_changes_since(bigint)', 'execute')
union all
select 'the audit seq index is there', exists (select 1 from pg_indexes where indexname = 'audit_log_org_seq_uidx');
