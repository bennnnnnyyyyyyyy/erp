-- sql/136_core_home_tiles.sql
-- Home page tiles (20 Nov meeting, "Date ranges and front-page tiles"; Batch 1, 4 Dec 2026). Decisions:
--   * the owner sets a company default; each person can change it for themselves;
--   * show, hide and reorder tiles; change each tile's settings; the same tile may be added twice; no resizing.
-- One table, core_home_layouts: one row per company (user_id null, the default) and at most one row per person. `tiles` is an ordered
-- JSON array of {id, kind, hidden, settings}: `id` names this copy of the tile (so the same kind can appear twice), `kind` is the tile
-- type (the list of kinds is in packages/shared/src/homeTiles.ts; the database checks only the shape), `settings` is that tile's own
-- choices (for example {"period": "this_month", "by": "value"}).
-- What a person sees: their own layout, else the company default, else the built-in default (the screen's own).
-- Writes only through functions: core_save_home_layout('company' | 'mine', tiles) and core_reset_my_home_layout().
-- The company default is for owners and admins and is audited; a person's own layout changes nothing for anyone else and is not
-- audited (the same rule as saved views in documentation/plans/CUSTOMISATION_PLAN.md).
-- Depends on sql/001-133. Rerun-safe. Then run sql/tests/133_core_home_tiles.sql.

begin;

create table if not exists public.core_home_layouts (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.organizations(id),
  user_id    uuid references auth.users(id),
  tiles      jsonb not null,
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (jsonb_typeof(tiles) = 'array' and jsonb_array_length(tiles) <= 40)
);
create unique index if not exists core_home_layouts_company_uidx on public.core_home_layouts (org_id) where user_id is null;
create unique index if not exists core_home_layouts_person_uidx on public.core_home_layouts (org_id, user_id) where user_id is not null;
drop trigger if exists core_home_layouts_updated_at on public.core_home_layouts;
create trigger core_home_layouts_updated_at before update on public.core_home_layouts for each row execute function public.set_updated_at();
alter table public.core_home_layouts enable row level security;
revoke all on public.core_home_layouts from anon, authenticated;
grant select on public.core_home_layouts to authenticated;
-- a member reads the company default and only their own layout
drop policy if exists core_home_layouts_read on public.core_home_layouts;
create policy core_home_layouts_read on public.core_home_layouts for select to authenticated
  using (public.is_org_member(org_id) and (user_id is null or user_id = auth.uid()));

-- The shape check: an array of at most 40 tiles; each an object with an id (1-40 characters, unique in the layout), a kind (a lower-case
-- key), hidden (true or false) and settings (an object, at most 2,000 characters). Returns the tiles as stored (unknown keys dropped).
create or replace function public.core__clean_tiles(p_tiles jsonb) returns jsonb
language plpgsql immutable set search_path = public as $$
declare t jsonb; v_out jsonb := '[]'::jsonb; v_ids text[] := '{}';
begin
  if p_tiles is null or jsonb_typeof(p_tiles) <> 'array' or jsonb_array_length(p_tiles) > 40 then
    raise exception 'INVALID_INPUT' using detail = 'tiles: a list of at most 40';
  end if;
  for t in select value from jsonb_array_elements(p_tiles) loop
    if jsonb_typeof(t) <> 'object'
       or jsonb_typeof(t -> 'id') <> 'string' or length(t ->> 'id') not between 1 and 40
       or jsonb_typeof(t -> 'kind') <> 'string' or (t ->> 'kind') !~ '^[a-z][a-z0-9_]{0,39}$'
       or coalesce(jsonb_typeof(t -> 'hidden'), 'boolean') <> 'boolean'
       or coalesce(jsonb_typeof(t -> 'settings'), 'object') <> 'object'
       or length(coalesce(t -> 'settings', '{}'::jsonb)::text) > 2000 then
      raise exception 'INVALID_INPUT' using detail = 'each tile: id, kind, hidden (true or false), settings (an object)';
    end if;
    if (t ->> 'id') = any (v_ids) then raise exception 'INVALID_INPUT' using detail = 'two tiles have the same id'; end if;
    v_ids := v_ids || (t ->> 'id');
    v_out := v_out || jsonb_build_array(jsonb_build_object('id', t ->> 'id', 'kind', t ->> 'kind',
               'hidden', coalesce((t ->> 'hidden')::boolean, false), 'settings', coalesce(t -> 'settings', '{}'::jsonb)));
  end loop;
  return v_out;
end $$;
revoke all on function public.core__clean_tiles(jsonb) from public, anon, authenticated;

create or replace function public.core_save_home_layout(p_scope text, p_tiles jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_org    uuid;
  v_tiles  jsonb;
  v_before jsonb;
begin
  if p_scope is null or p_scope not in ('company', 'mine') then raise exception 'INVALID_INPUT' using detail = 'scope: company or mine'; end if;
  if p_scope = 'company' then
    v_org := public.require_org_role(array['owner', 'admin']);
  else
    v_org := public.require_org_role(array['owner', 'admin', 'member', 'viewer']);
  end if;
  v_tiles := public.core__clean_tiles(p_tiles);
  if p_scope = 'company' then
    select l.tiles into v_before from public.core_home_layouts l where l.org_id = v_org and l.user_id is null;
    insert into public.core_home_layouts (org_id, user_id, tiles, updated_by) values (v_org, null, v_tiles, auth.uid())
    on conflict (org_id) where user_id is null do update set tiles = excluded.tiles, updated_by = excluded.updated_by;
    insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id, summary, before, after)
    values (v_org, auth.uid(), 'core.home_layout.company_saved', 'organization', v_org::text,
            format('Company home page saved (%s tiles)', jsonb_array_length(v_tiles)),
            case when v_before is null then null else jsonb_build_object('tiles', v_before) end, jsonb_build_object('tiles', v_tiles));
  else
    insert into public.core_home_layouts (org_id, user_id, tiles, updated_by) values (v_org, auth.uid(), v_tiles, auth.uid())
    on conflict (org_id, user_id) where user_id is not null do update set tiles = excluded.tiles, updated_by = excluded.updated_by;
  end if;
  return v_tiles;
end $$;

-- A person goes back to the company default.
create or replace function public.core_reset_my_home_layout() returns void
language plpgsql security definer set search_path = public as $$
declare v_org uuid := public.require_org_role(array['owner', 'admin', 'member', 'viewer']);
begin
  delete from public.core_home_layouts where org_id = v_org and user_id = auth.uid();
end $$;

revoke all on function public.core_save_home_layout(text, jsonb), public.core_reset_my_home_layout() from public, anon;
grant execute on function public.core_save_home_layout(text, jsonb), public.core_reset_my_home_layout() to authenticated;

commit;

-- read-only checks
select 'core_home_layouts has row level security' as check, relrowsecurity as ok from pg_class where oid = 'public.core_home_layouts'::regclass
union all
select 'signed-in users cannot write it directly',
       not has_table_privilege('authenticated', 'public.core_home_layouts', 'insert, update, delete, truncate, references, trigger')
union all
select 'anon cannot save a layout', not has_function_privilege('anon', 'public.core_save_home_layout(text, jsonb)', 'execute')
union all
select 'signed-in users cannot call the shape check', not has_function_privilege('authenticated', 'public.core__clean_tiles(jsonb)', 'execute');
