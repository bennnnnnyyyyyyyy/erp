-- sql/118_core_phone_region_nine.sql
-- Ben, 30 Nov 2026 (via erp-master): 9-digit local landlines are allowed "if the company is there": "This is an Egypt-first ERP but
-- allow regionals". So in a company whose phone region is another country (not Egypt, not "none"), a number that starts with 0 may be
-- 9 to 15 digits (sql/117 said 10 to 15). Egypt keeps its own shapes (Alexandria 03 + 7); + and 00 numbers stay 10 to 15 digits;
-- "none" (several countries) still needs + or 00.
-- Only core__phone_ok(text, text) changes (the trigger of sql/117 calls it). The rule only gets wider, so no saved phone becomes
-- invalid. The same rule as packages/shared/src/phone.ts checkPhone(v, region).
-- Rerun-safe. Needs sql/001-117. Then run sql/tests/115_phone_region_nine.sql and sql/tests/114_phone_region.sql. Ends with read-only
-- checks.

begin;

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
  -- Another country: 9 to 15 digits with the 0 (sql/118).
  return v ~ '^0[1-9][0-9]{7,13}$';
end $$;

commit;

-- ---------------------------------------------------------------- verification (read-only)
-- Expect: true, false, true, false, true, false.
select public.core__phone_ok('04 555 0102', 'AE') as uae_landline_9, public.core__phone_ok('04 555 010', 'AE') as eight_digits,
       public.core__phone_ok('034871234', 'EG') as alexandria, public.core__phone_ok('022791234', 'EG') as cairo_short,
       public.core__phone_ok('+971 50 123 4567', 'none') as international, public.core__phone_ok('04 555 0102', 'none') as local_without_region;
