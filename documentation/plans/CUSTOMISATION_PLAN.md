# Customisation Plan: menu, labels, custom fields, columns and saved views

**Module key:** `core` (no new module)
**Status:** `[📝 Draft / RFC]`, waiting for Ben's decisions (section 11)
**Owner:** Ben · **Reviewers:** erp-master, track-c (new UI)
**Source:** [20 Nov meeting](../planning/2026-11-20-bellvox-meeting-discussion.md), "Customisation" items 1, 2, 3 and 6; Batch 2 of
the meeting items (3 Dec). Roles and approval rules are in [their own plan](ROLES_PERMISSIONS_APPROVALS_PLAN.md).
**Depends on:** roles plan Phase 1 (who may change these settings), the new UI (`apps/web/src/bx`).

> **In short.**
> - Chris: "as customisable as possible". This plan lets a company make the ERP fit its own words and work.
> - **Menu per company:** hide, reorder and rename menu entries. A person never sees what their role cannot use.
> - **Rename labels:** the company changes a word on the screens (for example "Customer" becomes "Client"), in Arabic and English.
> - **Custom fields:** extra fields on items, customers, suppliers, orders and invoices. All kinds (text, number, date, yes/no, list,
>   link, file). The owner can make one required. Word templates can print them.
> - **Columns and saved views:** each list shows the columns a person picks. A person saves a view (filters + columns + sort).
>   The owner can share a view with the whole company.
> - New UI only. The database side is shared. Each part goes to the Design Lab first.
> - Nothing is built until Ben decides section 11.

---

## 1. Goal

A company changes words, fields and lists to match how it works, without asking us. A person sees only what is useful to them.

## 2. Scope

**In (this version):**
- C1. Menu per company: hide, reorder, rename entries of the new menu. Hidden entries stay reachable by link for people who have the
  permission (a menu is not a permission).
- C2. Label overrides: a list of the words a company may change (about 40: Customer, Supplier, Item, Warehouse, Order, Invoice …), each
  in Arabic and English. Words not on the list stay fixed (legal and tax words such as "Tax invoice" never change).
- C3. Custom fields on: items, customers, suppliers, sales orders, sales invoices, purchase orders, supplier bills. Kinds: text,
  long text, number, money, date, yes/no, list (one choice), link, file. Options: required, shown in lists, printed.
- C4. Word templates: custom fields become placeholders, for example `{custom.colour}`. The upload, default and download already
  work (sql/122, Done); only the custom placeholders are new.
- C5. Columns and saved views on every main list: pick and order the columns, filters, sort; save as "my view"; owners and admins can
  share a view with everyone and set a company default per list.

**Out (later):**
- Custom fields on lines (order lines, invoice lines). Lines have tax and totals rules; that needs its own care.
- Formulas in custom fields ("price × 2").
- Custom fields in the report builder (after C3 is used for a while).

**Won't:**
- No change to legal or tax wording (ETA layout, VAT words).
- Custom fields never change stock, money or approvals. They are information only.

## 3. Data model

| Table | Main columns | Rules |
|---|---|---|
| `core_menu_settings` | `org_id`, `entry_key`, `hidden`, `position`, `label_en`, `label_ar` | one row per changed entry |
| `core_label_overrides` | `org_id`, `label_key`, `text_en`, `text_ar` | `label_key` from the shared list only |
| `core_custom_fields` | `org_id`, `entity` (`item`, `customer`, …), `key`, `name_en`, `name_ar`, `kind`, `options` (jsonb: list choices), `required`, `in_lists`, `printed`, `position`, `deleted_at` | `key` unique per company and entity; at most 30 fields per entity |
| `core_custom_values` | `org_id`, `entity`, `record_id`, `field_id`, `value` (jsonb) | one row per record and field; checked against the kind |
| `core_saved_views` | `org_id`, `list_key`, `owner_user_id` (null = shared), `name`, `columns`, `filters`, `sort`, `is_default` | at most 20 per person per list |

All tables: `org_id`, row level security, `revoke all` then `grant select`, writes through database functions, audit rows for
company-wide changes (menu, labels, fields, shared views). A person's own views are not audited (they change nothing for others).
Each gets an isolation test.

**Required custom fields:** checked by the database function that saves the record (create and update), so an import or an API
call cannot skip them. A field made required later does not block old records until they are next edited.

## 4. Permissions

| Key | Granted to by default | Allows |
|---|---|---|
| `core.customise.menu` | Owner, Admin | Change the menu and labels |
| `core.customise.fields` | Owner, Admin | Make, change and remove custom fields |
| `core.views.share` | Owner, Admin | Share a view with everyone; set a list's default |
| (none) | everyone | Save their own views; fill custom fields where they can edit the record |

## 5. API

| Method | Path | Permission |
|---|---|---|
| GET / PUT | `/v1/core/menu` | read: signed in; write: `core.customise.menu` |
| GET / PUT | `/v1/core/labels` | read: signed in; write: `core.customise.menu` |
| GET / POST / PATCH / DELETE | `/v1/core/custom-fields` | read: signed in; write: `core.customise.fields` |
| GET / PUT | `/v1/core/custom-values/:entity/:id` | the record's own read / edit permission |
| GET / POST / PATCH / DELETE | `/v1/core/views` | own views: signed in; shared: `core.views.share` |

The session answer (`GET /v1/core/session`) carries the menu, labels and field list, so screens need no extra request.

## 6. Screens (new UI)

| Screen | Where |
|---|---|
| Settings → Menu and words | entries with show/hide, drag to reorder, rename; the label list with Arabic and English |
| Settings → Custom fields | one tab per record type; add, edit, reorder, remove |
| Record pages | a "More details" box with the custom fields |
| Every main list | a "Columns" button and a "Views" menu (Save view, Share, Set as default) |

Lab first: two versions of Settings → Custom fields, two versions of the Columns/Views control.

## 7. Business rules

1. A label override changes the words on screens and in the menu, never in printed legal documents.
2. Removing a custom field hides it and its values; the values stay (soft delete), so it can be brought back.
3. A shared view never shows columns a person may not see (for example cost for a role without it).
4. Values are checked by kind: a number field takes only numbers; a list field only its choices.

## 8. Org settings this plan adds

The menu, the label overrides, the custom fields and the shared views. Nothing is hardcoded per customer.

## 9. Tests

Isolation tests for every table; required fields refused by the database; kind checks; shared view column limits; Word placeholders
fill custom values; Arabic and English labels.

## 10. Rollout

Lab designs → Ben's vote → migrations (numbers from erp-master), dry run on live, erp-master applies → API → new UI → worklog.
Order: C5 (views) and C1-C2 (menu, labels) first (small), then C3-C4 (custom fields).

## 11. Open questions (recommended first)

**Q1. Which records get custom fields first?**
- A (recommended): items, customers, suppliers, sales orders, sales invoices, purchase orders, supplier bills.
- B: only items, customers and suppliers first.

**Q2. Rename labels:**
- A (recommended): a fixed list of about 40 words a company may change.
- B: any word on any screen.

**Q3. Saved views:**
- A (recommended): each person has their own views; owners and admins can share one and set a company default.
- B: only company-wide views, set by owners and admins.

**Q4. Order of work:**
- A (recommended): views and menu/labels first, custom fields second.
- B: custom fields first.
