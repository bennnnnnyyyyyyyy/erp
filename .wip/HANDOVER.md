# Hand-over: accounting chat, Job 2 (withholding tax) — delete .wip/ before shipping

Branch feat/acc-wht (from feat/acc-price-differences = PR #154). Worktree .claude/worktrees/accounting.
Report to erp-master (SendMessage). Claude commits; Ben pushes. Never apply to live; erp-master applies after "safe to apply".

## State
- sql/131_fin_withholding_tax.sql: draft, NOT yet run. Built by .wip/build131.py from .wip/131.sql.in (paths inside the
  builder point at the job tmp folder; copy them back or edit sql/131 directly from now on).
- Design (Ben's Q5 pro rata, Q6 supplier default + bill override; Grant's rates 1/1/3/5%, threshold EGP 300 = 30000, base = net):
  - settings: organizations.settings wht_on, wht_threshold_minor; rates = tax_rates T4; fin_set_wht seeds 4 rates when on.
  - pur_suppliers.wht_rate_id (null = not subject); pur_supplier_invoices.wht_override/wht_rate_id; pur_set_bill_wht (before
    the first payment); pur__bill_wht / pur_bill_wht (base = net + approved notes; WHT when on and base > threshold).
  - fin_payments.amount_minor = what is SETTLED (cash + WHT); wht_minor etc. new columns; cash = amount_minor - wht_minor.
    fin_record_payment (same signature) -> fin__record_payment (from sql/094); fin_record_receipt_wht (customer certificate).
  - acc__post_payment (from 051): Cr wht_payable / Dr wht_receivable (roles from 127).
  - fin_wht_remittances (append-only, RLS owner/admin, lock date, treasury trigger) + fin_pay_wht + posting.
  - fin_wht_report(quarter start).

## To do
1. Test sql/tests/128_fin_withholding_tax.sql (fixture pattern: tests/127 / 089: accounting on, VAT on, PO received, bill).
2. Dry run on live: tmp dry.py pattern (begin + body + test + rollback) via
   npx --prefix C:/Users/ben.arthur/Desktop/ERP supabase db query --linked --yes --workdir C:/Users/ben.arthur/Desktop/ERP -f <file>
   Older tests to rerun: those touching fin_payments / fin_record_payment (grep sql/tests).
3. Treasury cash: apps/api/src/modules/treasury/statements.ts reads fin_payments amount: use amount_minor - wht_minor.
4. API: finance routes (settings, rates, receipt with WHT, pay WHT, report), purchasing (supplier WHT, bill WHT).
   Every route needs requirePermission (route_permissions.test.ts).
5. Old UI: WHT settings card, supplier field, bill WHT, payment shows WHT, receipt WHT fields, quarterly report + pay.
6. Arabic in apps/web/src/lib/i18nAccounting.ts (its test checks keys appear in listed screens: add new screen files there).
7. Docs: sql/README row 131, WORKLOG entry. Checks: tsc, vitest, biome, check-migrations, doc links. Merge origin/main after
   #154 merges. Delete .wip/. Then tell erp-master "safe to apply".
8. Then Job 6 (CBE rates): plan .temp/2026-12-02-accounting-plan.md section 7.
