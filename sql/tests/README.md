# SQL tests

Scripts you paste into the Supabase SQL Editor (run as the default `postgres` role) to prove database rules on a real
database. They create their own throwaway users and organizations and **always roll back**: they finish by raising an
error on purpose, so nothing is left behind and your real data is never changed.

How to read the result:

- `ERROR: ... ALL TESTS PASSED (everything rolled back)` means **pass**.
- `ERROR: ... FAIL T<n>: <what went wrong>` means that check failed. Paste the full text to Claude.
- Any other error (for example about `auth.users`) means the script itself could not set up; paste it too.

Run the whole file at once with nothing else in the editor.

| File | Proves |
|---|---|
| `001_core_isolation_and_audit.sql` | Organization isolation (RLS), the `X-Org-Id` header check, role checks, no direct writes, admin-only functions, append-only and chained audit log, TRUNCATE refused |
| `002_inventory_approval.sql` | Inventory slice: approval blocks stock (even for direct inserts), no self-approval, reservation, ledger append-only, audit per step, isolation, module switch |
| `003_tasks_and_outbox.sql` | Slice 2: outbox in the same transaction, idempotency, retry with backoff, expiry, reminders and escalation once, task rules, who sees what, no direct writes, a channel cannot change stock, isolation |
| `004_identity_binding.sql` | S2: codes hashed and unreadable, 10 minutes, 5 tries, secret text wiped, isolation |
| `005_decision_tokens.sql` | S3: single-use hashed tokens, expiry, wrong sender refused, refusals audited, no direct stock change |
| `006_task_replies.sql` | S4: reply acknowledges/completes only the sender's own task, refusals audited |
| `007_approval_policies.sql` | I5: N approvals, no double approval by one person, policy changes audited |
| `008_stock_adjustments.sql` | I3: adjustments need approval, stale count refused, ledger append-only |
| `009_reorder_levels.sql` | I6: low-stock messages once, reorder level rules |
| `010_audit_check.sql` | O3: chain check runs, hourly skip, alert on a broken chain |
| `011_outbox_retention.sql` | O9: dry run default, only old finished rows, audit kept, minimum 7 days, closed to users |
| `012_org_people.sql` | X7: names of own organization's active members only |
| `013_purchasing_receiving.sql` | suppliers and purchase orders, receiving adds stock through the ledger, roles, isolation |
| `014_supplier_invoices.sql` | supplier bills against received orders, billed quantity capped at received, duplicate invoice number refused, isolation |
| `015_sales_orders.sql` | sales orders raise stock requests through the approval, cancel rules, isolation |
| `016_sales_retry.sql` | Sales: retry after rejection, no second live request, delivered order not cancellable |
| `017_enable_all_modules.sql` | all apps on, audited, repeat no-op, closed to users |
| `018_customer_invoices.sql` | delivered-only, no over-invoicing, price from order line, void, isolation, audit |
| `019_item_cost.sql` | average cost, issue cost snapshot, cost hidden from members, owner/admin only |
| `020_finance_expenses_payments.sql` | expenses, payments, no overpayment, void rules, owner/admin only, isolation |
| `022_batches_expiry_storage.sql` | FEFO, quarantine, expiry, storage mismatch (including a warehouse with no condition set, which needs 035), batch total equals ledger, roles, isolation |
| `023_owner_insights.sql` | known-answer test for the owner numbers (revenue, cost, expenses, net, owed), roles, isolation |
| `024_alert_rules.sql` | rules fire only for the right people (team, role, person), no repeat inside the interval, repeat after it, new items fire on their own, isolation |
| `025_stock_forecast.sql` | known-answer forecast (usage per day, days of cover, run-out date), thin-history label, isolation |
| `026_forecast_alert_rule.sql` | the forecast alert rule fires and repeats as configured |
| `027_org_language.sql` | company language set only by owner or admin, validated, audited |
| `028_signup.sql` | sign-up creates a company for a confirmed email, caller becomes owner, at most 3 owned companies, validated inputs |
| `029_inventory_transfers.sql` | transfers: approval blocks the ledger (direct inserts refused), no self-approval, roles, in-transit, reserve and release, batches and expiry carried across, quarantined batch never moved, storage conditions (cold to ambient, **cold to a warehouse with no condition (needs 034)**, cold to cold, plain item to a conditioned warehouse), another organization sees nothing, append-only records, two-approval policy, audit chain |
| `030_einvoicing_tax_data.sql` | module switch, roles, ETA mode (default simulated, production refused), ETA code pairs, EGS code format, default-rate uniqueness, soft delete and in-use guard, customer and item fields, column grants, audit, no direct writes, other organization (needs 036) |
| `031_credit_debit_notes.sql` | who requests and decides, credit cap per line and cumulative, debit notes, self-approval blocked in function and data, reject and cancel free the quantity, void blocked with active notes, immutability, other organization (needs 037) |
| `032_user_language.sql` | save, change and clear a person's language, validation, each person sees only their own row, no direct writes, no anonymous use, no save without sign-in (needs 038) |
| `033_org_tour.sql` | the tour switch is off by default, owner/admin only, audited, a no-op writes no audit row, leaves the tutorial flag alone, never affects another company, no anonymous use (needs 039) |
| `021_security_audit_fixes.sql` | existing accounts must accept an invitation, invitations isolated, member role rules and audit in the database, sign-in link refused across organizations, no user-claimed 'whatsapp' channel, per-org delivery closed to users |
| `034_isolation_gaps.sql` | System audit finding 2: the 7 business tables no test named yet (warehouses, counters, request lines, suppliers, storage conditions, team members, rule recipients): org B sees none of org A's rows and cannot write to them directly |
| `035_lock_date.sql` | S1: owner only, no future date, audit, dated rows on or before the lock refused (create and void), removal reopens, isolation (needs 040) |
| `036_due_dates.sql` | S2: due date from customer terms, company default or 0; who may set terms; due before invoice refused; overdue alert counts from the due date; isolation (needs 041) |
| `037_stock_counts.sql` | S3: snapshot, uncounted lines block submit, starter/submitter cannot approve, counted − snapshot applied after a receipt during the count, ledger guard, reserved stock protected, rejection, cancel, isolation (needs 042) |
| `038_customer_returns.sql` | S4: no stock move before approval, requester cannot approve, return at the original issue cost, average cost recomputed and logged, limit = delivered − returned or waiting, rejection, append-only, isolation (needs 043) |
| `039_item_units.sql` | S5a: owner/admin only, base unit refused, case-insensitive conversion, unknown unit refused, removal keeps history, audit, isolation (needs 044) |
| `040_accounting_core.sql` | Accounting slice 1: chart seed and edits by owner or head accountant only, head-accountant flag owner-only, account code and role rules, balanced at commit, idempotent posting, leaf and active accounts only, missing role named, append-only even for the database owner, lock date (backfill allowed), reversal, accounting module on only via switch-on and never off, fiscal years, isolation, no anonymous use (needs 045) |
| `041_accounting_posting.sql` | Accounting slice 2, through the real document functions: receipts need a cost with accounting on; purchase receipt, sale issue (COGS), internal issue by reason, count difference, customer and supplier invoices, payments by method ("other" needs a note), voids reverse, credit note; the books balance and customers, GRNI and inventory tie out; a company without accounting posts nothing (needs 046) |
| `042_accounting_switch_on.sql` | Accounting slice 3: switch-on of a company with history: preview; owner only; refused while a receipt is uncosted or a role is missing; entering a receipt cost; backfill of every document kind, marked backfill, allowed before the lock date; the books balance and customers, GRNI, card clearing and inventory tie out; cannot run twice or be switched off; new documents post normally; a cost changed by hand revalues the stock on hand (P17) (needs 047) |
| `043_accounting_manual_journals.sql` | Accounting slice 4: accounting must be on; members cannot draft; line validation; a plain admin cannot post directly or approve their own (function and check constraint); owner approval posts with `approved_by`; owner and head accountant post directly; author-only edit and withdrawal; rejection final; reversal once, owner/head only; opening balances on a fiscal year's first day; lock date; accounts used by categories or reasons protected; isolation; audit (needs 048) |
| `044_accounting_reports.sql` | Accounting slice 5: trial balance opening, period and closing per account; parents roll up; leaf totals balance; one currency at a time; account lines with a running balance (groups include sub-accounts); bad periods refused; members and other companies see nothing (needs 048 and 049) |
| `045_branches_codes.sql` | Phase 2 slice 1: a new company gets MAIN, a new warehouse lands in it; owner/admin only; branch code rules and uniqueness; no deactivating a branch with warehouses or the last one; moving a warehouse; automatic and typed customer and supplier codes, prefix setting, case-insensitive uniqueness, automatic codes skip typed ones; changing a code; isolation (each company its own counter); audit; no anonymous use (needs 050) |
| `046_treasury.sql` | Phase 2 slice 2: treasury needs accounting; defaults on the role accounts, safe to repeat; a new box gets its own ledger account under 19; ledger account rules (asset, leaf, one box each); before treasury a cash payment posts to the role, after it cash and bank need a fitting treasury account (kind, currency) and post to it, card takes none; transfers post, same account and cross-currency refused, void once; balances from the ledger; no deactivation with money in it; lock date; members and other companies see nothing; audit; books balance (needs 051) |
| `047_statements.sql` | Phase 2 slice 3: customer statement (opening, only their receivable lines, running and closing balance equal to the ledger), supplier statement, wrong party type and bad period refused; item statement (running quantity and value, a move without cost flagged, next period opens with the closing); members and other companies refused; no anonymous use (needs 052) |
| `048_integrations.sql` | Integrations wave 1: owner/admin only; live Slack needs a URL; URL rules; the secret is unreadable to users (column and function) and never in the audit log; routing copies only chosen kinds, email per person, one channel post per subject; the job finds a recipient's email only while they are active; delivery result recorded; clearing removes the secret from Vault and switches off; test message; isolation; exchange rates cross through USD, latest on or before a date, none when unknown; no anonymous use (needs 053) |
| `049_telegram.sql` | Telegram: link codes single-use, hashed, expiring, newest only; linking records a verified chat; one chat per person per company; relinking replaces; disabled members cannot link; routing only to linked people and chosen kinds; the job finds the chat only while the person is active; the test needs your own link; users cannot read codes or complete links; isolation; no anonymous use (needs 054) |
| `050_stock_revaluation.sql` | Stock revaluation: the check shows books vs quantity × average cost; revaluing posts one balanced entry (write-down and write-up) that leaves no difference; a second run does nothing; the item statement shows the correction; owner or head accountant only; accounting must be on; reason required; lock date; isolation; audit; no anonymous use (needs 055) |
| `051_provider_connections.sql` | Provider connections and AI rules: fields saved per provider, unknown provider or field refused, secrets unreadable by users and absent from settings and audit, live refused until required fields exist, OpenAI/ElevenLabs refused without the owner's consent, only the owner consents, withdrawal switches them off (not Ollama), usage logged and summed for the caps, isolation, no anonymous use (needs 056) |
| `052_payment_links.sql` | Payment links: needs the provider switched on and an open invoice; amount limits; one open link per invoice and provider; simulated payment records one card payment marked simulated; callbacks (settle): wrong amount, wrong currency, simulated-on-live, failed then retried, replay, second payment on a paid link, overpayment, unknown reference; keys served only for a new live link; members and other companies see nothing; no anonymous use (needs 056 and 057) |
| `053_bosta_shipments.sql` | Bosta shipments: needs Bosta on and an open order; one open shipment per order; simulated shipments step to delivered; status updates are idempotent, mode-checked, ignore late updates after delivery, allow returned; stock and money untouched; keys served only for a new real shipment; members cannot step simulations; other companies see nothing; no anonymous use (needs 058) |
| `054_shopify_orders.sql` | Shopify orders in: nothing created while off or in the wrong mode; a good order becomes one open sales order (SKU match, minor-unit prices, customer by phone, warehouse by code); replay creates nothing; unknown SKU, other currency, two prices, no lines hold the whole order; stock and money untouched; test order for owners and admins only; secret found by shop domain for the server only; isolation; no anonymous use (needs 059) |
| `055_ai_state.sql` | AI state: nothing on by default; Ollama needs no consent; OpenAI shows on only while the notice is accepted (withdrawal hides it even if a row stayed on); saved keys reach the server only; users cannot call it (needs 060) |

## Additional tests added after the original index

The earlier table covers tests through 055. These later scripts are also part of the current suite; the migration register in [sql/README.md](../README.md) records paired migrations and live status.

| File | Proves |
|---|---|
| 056_ai_notice_version.sql | AI notice versions and safe Ollama address rules |
| 057_edit_records.sql | Audited edits to customer, supplier and item details |
| 058_sole_approver.sql | Sole-owner self-approval exception for stock requests |
| 059_partial_receipts.sql | Partial purchase-order receipts |
| 060_sole_approver_more.sql | Sole-approver exceptions for adjustments, transfers, counts and credit notes |
| 061_mvp_business_cycle.sql | One end-to-end business day with accounting and treasury |
| 062_blind_counts.sql | Blind stock-count setting, roles and audit |
| 063_bank_statements.sql | Bank statement import and reconciliation, part 1 |
| 064_bank_statements_2.sql | Bank statement import and reconciliation, part 2 |
| 065_po_approval.sql | Purchase-order approval and receiving gates |
| 066_report_links.sql | Private report-link token access |
| 067_google_chat_channel.sql | Google Chat channel URL and delivery restrictions |
| 068_delivery_notes.sql | Supplier delivery-note number and receipt audit |
| 069_order_confirmation.sql | Supplier confirmation and promised dates |
| 070_update_warehouse.sql | Audited warehouse edits |
| 071_sku_format.sql | Company item-code format and next-code generation |
| 072_supplier_details.sql | Supplier details validation and compatibility |
| 073_owner_self_approval.sql | Owner self-approval company setting and audit |
| 075_customer_details.sql | Customer details validation and compatibility |
| 076_integrations_live.sql | Integration live-only mode and defaults |
| 077_integration_hardening.sql | Integration URL, webhook and secret hardening |
| 078_paymob_order_binding.sql | Paymob callback binding to the original order |
| 079_child_table_isolation.sql | Organization isolation for child business tables |
| 080_audit_atomicity.sql | Failure-injection proof that data and audit writes are atomic |
| 081_financial_statements.sql | Income statement and balance sheet known-answer checks |
| 082_vat_on_documents.sql | VAT settings, calculations and sales documents |
| 083_vat_on_purchases.sql | Supplier bills, expenses and input VAT |
| 084_vat_rates_and_owner.sql | VAT rate administration and owner-only settings |
| 085_vat_summary.sql | VAT summary known-answer checks |
| 086_vat_settlement.sql | VAT month close, payment and carry-forward |
| 087_item_vat_rate.sql | Per-item VAT-rate assignment and roles |
| 088_vat_prices_include.sql | VAT-inclusive sales prices |
| 089_pur_supplier_notes.sql | Supplier credit/debit notes, posting and isolation |
| 090_inv_item_groups.sql | Item groups, codes, hierarchy and isolation |
| 091_inv_item_group_read.sql | Regression guard for reading inv_items.group_id |
| 092_column_grants.sql | Guard for column-level grants on signed-in reads |
| 093_sal_prices.sql | Supplier costs, sales prices, price lists, roles and isolation |
| 124_acc_chart_additions.sql | Grant's 19 chart additions (sql/127): new and older charts, three roles, skipped codes, statement lines, users cannot run it, isolation |
| 129_core_cbe_rates.sql | Typed Central Bank of Egypt rates (sql/132): defaults, fallback to the reference rate, mid/sell setting, newer reference wins, retyping and removal audited, owner or head accountant only, isolation, direct writes refused, jobs unchanged |

Not covered here: the real-login path through PostgREST. That is checked by [`scripts/real-login-check.mjs`](../../scripts/real-login-check.mjs) (needs a real user; see its header).

## Execution and current status

This index describes test coverage, not recent pass status. The SQL workflow runs all numbered tests on a fresh local database when a pull request changes SQL. The migration register and dated worklog record individual live applies and test runs. Run one script with `supabase db query --linked -f sql/tests/FILE.sql` only after checking the migration register and target; each script is intended to roll back its changes. Current CI behavior is in `scripts/check-migrations.mjs`, `.github/workflows/sql-tests.yml`, and `scripts/ci-sql-tests.sh`.
