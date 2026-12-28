**Status:** DRAFT — written for review, not executed. Owner: P1-2 (inventory valuation and SKU integrity). Nothing in this runbook has been run against staging or production; no cost, journal entry or part record has been changed by the package that wrote it.

# Inventory valuation reconciliation and existing-data corrections

This runbook covers the four data-correction questions left by the MVP gap list of 25 December 2026:

1. why the inventory screen values stock at cost (3,079.89 SAR on staging) while the ledger's inventory account (1200) holds 580 SAR (PP3);
2. how to correct the approved part request JPR-01KW5E, whose description says "Air filter" while its SKU is the brake-pad code AUDIT-BP-01, and its siblings (RP10);
3. what to do with the existing duplicate SKU pair `AUDIT-BP-01` / `audit-bp-01` (PP2);
4. the order of work for PR #559's parts-cost backfill and NOT NULL migration, whose file must be renumbered from 0217 to 0218 because main's 0217 is `0217_customer_records_at_every_branch`.

The code side of P1-2 is separate: new part requests bind their wording to the catalogue part, issuing refuses a mismatch in the API and the UI, new case-insensitive SKU duplicates are refused by the database index, the goods-receipt screen opens without an order, and the parts-network dashboard reports open incoming requests as their own figure. None of those changes fixes history; the steps below are how a person corrects what already exists, after review.

## 1. The two figures and why they differ

### 1.1 The valuation figure (what the screen shows)

`GET /inventory/reports/valuation` reads `valuationTotals()` in `server/src/modules/inventory/inventory.repository.ts`:

```sql
select coalesce(sum(coalesce(p.cost_halalas, 0) * p.on_hand), 0) as cost_value
from parts p
where p.deleted_at is null
```

It is a **live-parts, current-cost, on-hand quantity** figure. It is not derived from the general ledger, and a part without a cost contributes zero while still being counted in `without_cost` (the report exposes that as a lower bound). The sell-side `retail_value` uses `price_halalas` in the same way.

### 1.2 The ledger figure (1200 Inventory)

Stock reaches the general ledger through two posting paths only:

- **Goods receipt** — `receivePurchaseOrder()` in `server/src/modules/procurement/procurement.service.ts` posts one entry per receipt, source `goods_receipt`, journal `BILL`: debit Inventory (the account mapped to role `inventory`, code 1200 by default) for `qty × unitPriceHalalas` of lines whose SKU resolves to a part; debit Expense for lines that do not resolve to a part; credit Payable for the receipt total. It also inserts an `inventory_movements` row of type `in`, which is **not** posted individually (no double posting).
- **Stock movement** — `postStockMovement()` in `server/src/accounting/stock-posting.ts` posts each non-transfer movement with a known positive unit cost, source `inventory_movement`, journal `MISC`, at `unitCostHalalas` (from `bookMovement`: the cost stated on the movement or the part's current `cost_halalas`). `stockMovementPosting()` in `packages/contract/src/rules/inventory.ts` returns no posting for a transfer, or when the unit cost is null or zero — the movement is still recorded as a quantity.

### 1.3 Why the two drift apart

The two figures are only equal when every unit of stock entered through a posted receipt or movement **and** every change to a part's cost was accompanied by a ledger entry at the same value. Several ordinary product paths break that condition. These are the reconciliation classes; the queries in section 2 measure each one.

| Class | What happens | Where it comes from |
| --- | --- | --- |
| R1 Opening stock typed or imported on a part | Creating or importing a part with `openingStock` sets `parts.on_hand` directly with no `inventory_movements` row and no journal entry. The valuation counts it; 1200 never saw it. | `server/src/writers/writers.ts` (parts columns), import templates; `server/tests/stock-posting.test.ts` creates parts with `openingStock: 10` and asserts only the movements' deltas, proving opening stock sits in valuation, not in 1200. |
| R2 Cost set or edited later | Typing a cost on the part form, Inventory's "Set cost", a part update, or `scripts/backfill-part-costs.ts` changes `cost_halalas` and therefore the valuation, with no revaluation entry. | `parts` update path; PR #591 (3.3.1 and 3.3.3) merged 24 December 2026. |
| R3 Receipt into a part whose cost is still unknown | The receipt debits 1200 at the line price, but `nextMovingAverageCost()` deliberately keeps `null` when the part already holds stock with no cost ("does not invent a cost for existing stock whose value is unknown"). The valuation treats those units as zero; 1200 carries their value. | `packages/contract/src/rules/inventory.ts`, `receivePurchaseOrder()`. |
| R4 Zero-priced lines and non-catalogue lines | A receipt line at zero price posts nothing to 1200; a line whose SKU is not a catalogue part goes to Expense, not Inventory, while the quantity may sit on a part if one is created later. | `receivePurchaseOrder()`. |
| R5 Moving-average rounding | Each receipt/issue posts at the rounded moving average at that moment; the valuation multiplies the latest rounded cost by `on_hand`. A residue of at most a halala or two per part is normal and not an error by itself. | `nextMovingAverageCost()`, `stockMovementPosting()`. |
| R6 Soft-deleted parts | `valuationTotals()` excludes `deleted_at` rows; the ledger keeps whatever 1200 received while the part was live. | Soft delete of a part with stock or history. |
| R7 Movements before stock posting existed, and intentionally unposted movements | Stock posting arrived on 10 November 2026 (`5f8076987`) and the MISC journal on 13 November 2026 (`1f32e0070`). Transfers and movements with no known cost (including issues before a cost was set) post nothing by design. | `stock-posting.ts`. |
| R8 Negative on-hand or over-issue | `nextMovingAverageCost()` leaves the basis unchanged on a negative-stock receipt; an issue that drives stock negative removes quantity from the valuation but posts out at the cost at the time. | `inventory.service.ts`, contract rule. |
| R9 Manual journals touching the inventory account | Any entry posted by hand against 1200 without a matching stock movement moves the ledger alone. | Manual journal activity. |

The staging difference reported by the gap list is 3,079.89 − 580.00 = **2,499.89 SAR**. It cannot be attributed from the repository alone: the staging database is not reachable from the package's environment, and the work order forbids guessing. Section 2 is the read-only worksheet that attributes the 2,499.89 SAR to the classes above (or shows that one class, most likely R1 or R2, accounts for it), and section 3 is the correction proposal to review before anyone writes anything.

## 2. Read-only diagnostics

Run these as a read-only role (or inside `begin transaction read only`) against the staging database, one organization at a time, replacing `:org_id` with the organization's id. None of them writes. Keep the output with the change request.

### 2.1 Staging reconciliation requirements (what the owner must provide)

The 2,499.89 SAR difference (valuation 3,079.89 SAR / 307,989 halalas against ledger 1200 of 580 SAR / 58,000 halalas) stays **unattributed** until the following is done on staging. Nothing here has been executed by P1-2, and none of it may be run against production.

**Access needed**

- A **read-only** connection to the staging PostgreSQL database: a role holding SELECT on `parts`, `inventory_movements`, `journal_entries`, `journal_lines`, `chart_of_accounts` and `company_accounting_settings`, or the existing application role used inside `BEGIN TRANSACTION READ ONLY`. No owner/write/migration role, no service-account write key, no production credentials.
- The staging **organization id** (`:org_id`) whose inventory screen shows 3,079.89 SAR, and confirmation of which account is mapped as the inventory account (role `inventory` in `ACCOUNT_ROLES`; `company_accounting_settings.inventory_account_id`, fallback code `1200`).
- A named person to run the queries (owner, accountant or operator) and a change/request reference to attach the output to. The connection secret is entered by that person in their own environment; it is never pasted into this repository, a report, or a chat.
- The organization's `fiscal_lock_date` (read with a small `SELECT org_id, fiscal_lock_date FROM company_accounting_settings WHERE org_id = :org_id`) so any later correction is posted in an open period.

**Queries to run, in this order (all from section 2, read-only, one organization at a time)**

1. **Q1** — the baseline: valuation, ledger 1200, the difference in halalas and the unpriced-stock part count. Confirm the staging figure reconciles to 307,989 − 58,000 = 249,989 halalas (2,499.89 SAR); if it differs, record the actual figures and date/time.
2. **Q2** — parts with `on_hand` not explained by `inventory_movements` (`opening_stock_implied`, class R1) and unpriced stock (class R2/R3).
3. **Q3** — `goods_receipt` entries that debited the inventory account, cross-checked to the part's `cost_halalas` (class R3/R4).
4. **Q4** — non-transfer `inventory_movements` with no `inventory_movement` journal entry; separate before and after 10 November 2026 (class R7).
5. **Q5** — soft-deleted parts that still carry movement or ledger history (class R6).
6. **Q6** — flagged duplicate SKUs for the organization (class / PP2 pair `AUDIT-BP-01` / `audit-bp-01`); also run `npm run db:identity-collisions -- --json` (read-only) and keep its output for the organization.
7. **JPR-01KW5E read** — `SELECT id, code, status, description, part_sku, qty, decided_by, decided_at, decision_note FROM job_part_requests WHERE code = 'JPR-01KW5E' AND org_id = :org_id;` (and the catalogue name for its SKU) so section 4's Option A/B decision is made on the live row, not on this report's summary.

**Output that must be recorded with the change request**

- Date/time in UTC, staging environment name, `:org_id`, database migration version (`SELECT * FROM schema_migrations ORDER BY id DESC LIMIT 1` or the deployment/commit shown by staging), and the queries as run.
- Full result sets of Q1–Q6 (CSV/JSON; no customer/staff personal data is in these results — parts, stock, ledger and SKU/request rows only). Do not export broader tables.
- A filled **attribution worksheet** (section 3.1) whose R-class rows add up to Q1's difference; any unexplained remainder is written as "unattributed" and blocks any correction.
- The **owner decisions** recorded against that worksheet: (a) valuation policy — reconciliation-only or automatic revaluation (section 3.3); (b) the specific correction entries and the open period/accountant directing them; (c) JPR-01KW5E Option A or B (section 4); (d) the duplicate keeper and merge approval (section 5.2). None of these has been decided or executed yet.
- Afterwards (only after owner approval), the correction transaction's audit record and a re-run of Q1 showing the remaining difference is explained by documented classes.

**Not part of this reconciliation**: no database write, no migration, no cost backfill (PR #559 stays separate, section 6), no edit to a part's cost or historical journal entry, no change to `AUDIT-BP-01` / `audit-bp-01` or JPR-01KW5E, and no use of the shared PostgreSQL on 127.0.0.1:55432 that another session runs.

### Q1 — valuation against the ledger inventory account

```sql
with inv_account as (
  select coalesce(
    (select inventory_account_id from company_accounting_settings
      where org_id = :org_id and deleted_at is null),
    (select id from chart_of_accounts
      where org_id = :org_id and code = '1200' and deleted_at is null)
  ) as account_id
), parts_value as (
  select coalesce(sum(coalesce(cost_halalas, 0) * on_hand), 0)::bigint as valuation_halalas,
         count(*) filter (where cost_halalas is null and on_hand <> 0) as unpriced_stock_parts
  from parts
  where org_id = :org_id and deleted_at is null
), ledger as (
  select coalesce(sum(jl.debit_halalas - jl.credit_halalas), 0)::bigint as ledger_halalas
  from journal_lines jl
  join journal_entries je on je.org_id = jl.org_id and je.id = jl.journal_entry_id
  cross join inv_account a
  where je.org_id = :org_id
    and je.status = 'posted'
    and je.deleted_at is null
    and jl.deleted_at is null
    and jl.account_id = a.account_id
)
select v.valuation_halalas, l.ledger_halalas,
       v.valuation_halalas - l.ledger_halalas as difference_halalas,
       v.unpriced_stock_parts
from parts_value v cross join ledger l;
```

### Q2 — parts carrying value with no cost, or stock with no movement history

```sql
select p.id, p.sku, p.name, p.on_hand, p.reserved, p.cost_halalas, p.price_halalas,
       coalesce(sum(m.delta), 0)::bigint as movement_delta,
       p.on_hand - coalesce(sum(m.delta), 0)::bigint as opening_stock_implied,
       coalesce(p.cost_halalas, 0) * p.on_hand as valued_halalas
from parts p
left join inventory_movements m on m.org_id = p.org_id and m.part_id = p.id
where p.org_id = :org_id and p.deleted_at is null
group by p.id
having p.on_hand - coalesce(sum(m.delta), 0)::bigint <> 0
    or (p.cost_halalas is null and p.on_hand <> 0)
order by abs(p.on_hand - coalesce(sum(m.delta), 0)::bigint) desc, p.sku;
```

`opening_stock_implied` is the quantity that never passed through `inventory_movements` — stock typed at creation or imported (class R1), or a movement deleted by hand. It is the first place to look for the staging difference.

### Q3 — goods receipts that debited inventory without pricing the part

```sql
select je.code, je.entry_date, je.source_id, je.narration,
       jl.account_code, jl.debit_halalas, jl.credit_halalas
from journal_entries je
join journal_lines jl on jl.org_id = je.org_id and jl.journal_entry_id = je.id
where je.org_id = :org_id
  and je.status = 'posted' and je.deleted_at is null and jl.deleted_at is null
  and je.source = 'goods_receipt'
  and jl.debit_halalas > 0
  and jl.account_id = (
    select coalesce(
      (select inventory_account_id from company_accounting_settings
        where org_id = :org_id and deleted_at is null),
      (select id from chart_of_accounts where org_id = :org_id and code = '1200')
    )
  )
order by je.entry_date, je.code;
```

Cross-check each line against the part's `cost_halalas`: a receipt into a part still at `null` cost is class R3 (ledger debited, valuation zero).

### Q4 — movements with no ledger entry

```sql
select m.created_at, p.sku, m.type, m.qty, m.delta, m.ref
from inventory_movements m
join parts p on p.org_id = m.org_id and p.id = m.part_id
where m.org_id = :org_id
  and m.type <> 'transfer'
  and not exists (
    select 1 from journal_entries je
    where je.org_id = m.org_id
      and je.source = 'inventory_movement'
      and je.source_id = m.id
      and je.deleted_at is null
  )
order by m.created_at;
```

Movements dated before 10 November 2026 are class R7. Later ones are either unknown-cost movements (class R3/R7 — check whether the part had a cost at the time) or a posting that failed to run and should be investigated.

### Q5 — soft-deleted parts that still have ledger history

```sql
select p.id, p.sku, p.name, p.on_hand, p.cost_halalas, p.deleted_at
from parts p
where p.org_id = :org_id
  and p.deleted_at is not null
  and (
    exists (select 1 from inventory_movements m where m.org_id = p.org_id and m.part_id = p.id)
    or exists (select 1 from journal_lines jl where jl.org_id = p.org_id and jl.part_id = p.id)
  )
order by p.deleted_at;
```

Class R6: the valuation no longer counts them; the ledger still does.

### Q6 — flagged duplicate SKUs in the organization

```sql
select d.id as duplicate_id, d.sku as duplicate_sku, d.on_hand as duplicate_on_hand,
       d.cost_halalas as duplicate_cost, d.deleted_at as duplicate_deleted_at,
       k.id as keeper_id, k.sku as keeper_sku, k.on_hand as keeper_on_hand,
       k.cost_halalas as keeper_cost, d.sku_key
from parts d
join parts k on k.org_id = d.org_id and k.id = d.duplicate_of_id
where d.org_id = :org_id
order by d.sku_key;
```

This is the SQL form of `npm run db:identity-collisions -- --json`, restricted to one organization. The pair `AUDIT-BP-01` / `audit-bp-01` was written before migration 0185; the later row should carry `duplicate_of_id` pointing at the older one, but confirm rather than assume.

## 3. Attribution worksheet and correction proposal (not executed)

### 3.1 Attribution

Fill this table from Q1–Q6 before proposing an entry. The rows must add to the difference from Q1; if they do not, do not post anything and investigate the remainder first.

| Class | Amount (SAR) | Evidence query | Proposed treatment |
| --- | --- | --- | --- |
| R1 opening stock never in 1200 | | Q2 `opening_stock_implied × cost` | Set the part's cost from a real invoice or supplier price if it has none (never invent one), then post one reviewed value-adjustment entry for the opening stock that truly existed before books were kept: Dr Inventory (role `inventory`) / Cr the organization's opening-equity or prior-period adjustment account, as the accountant directs. |
| R2 cost typed or backfilled after stock existed | | Q2 parts with cost and on-hand but no receipt at that cost; audit log of part edits | If the cost is right, post the revaluation difference Dr/Cr Inventory against the same equity/adjustment account (or cost of sales if the stock was already consumed). If the cost is wrong, correct the cost to the real value first and recompute. |
| R3 receipt into a null-cost part | | Q3 joined to parts with `cost_halalas is null` | Establish the part's cost from the receipts (typed by a person — backfill tool), then post the revaluation for the stock already received: Dr Inventory / Cr equity adjustment (or reverse and re-receipt if the receipt itself was wrong). Do **not** backdate a cost change into a closed period. |
| R4 zero-priced or non-catalogue lines | | Q3 lines whose unit price is 0 or whose part did not exist | Correct the purchase order or supplier invoice through the normal credit-note/re-issue path; do not hand-write a stock journal. |
| R5 rounding residue | | per-part comparison from Q2 against posted movement values | Document as immaterial if each part is within a halala or two and the total is immaterial; otherwise post one rounding adjustment through the accountant. |
| R6 soft-deleted parts | | Q5 | If the stock is truly gone, write the remaining ledger balance to cost of sales/expense through a reviewed entry; soft delete alone never changes 1200. If it was deleted by mistake, restore it rather than posting an entry. |
| R7 pre-posting and unknown-cost movements | | Q4 | Treat as R1/R3 for value; known cost movements before 10 November 2026 can be back-valued in one reviewed entry if the accountant decides the prior period is open, otherwise adjust the opening equity in the current period. |
| R9 manual journals on 1200 | | list posted entries on the inventory account with sources other than `goods_receipt` and `inventory_movement` | Review each with the accountant; reverse only by a new reversing entry. |

### 3.2 Rules that apply to every correction

- Posted journal entries and their lines are append-only in the database (the OC-01 triggers refuse UPDATE, DELETE and TRUNCATE once posted). **Never alter or delete a historical ledger entry.** A correction is a new entry, or a reversal plus a new posting.
- **Never invent a cost.** A part's cost comes from a person typing a real supplier or invoice price (Inventory "Set cost" or the backfill tool), never from a screenshot, the selling price, or this package.
- **No correction without attribution.** Q1's difference must be explained by the worksheet before posting; if it is not, stop and report.
- **One reviewed transaction, with audit.** Take a backup first, run the correction in a change window as the database owner with the read-only evidence attached, and record the operator, reason, before/after figures and entry ids in the audit log. Run Q1 again afterwards: the valuation and 1200 must then differ only by the remaining documented class.
- **Periods.** Do not post into a locked fiscal period; if the cause falls in a closed month, the accountant chooses the open adjustment period.

### 3.3 Why this is not implemented in the application

Two options exist and both are owner decisions, not code this package may take unilaterally:

1. **Reconciliation only** (what this package proposes): keep the valuation as the live-parts figure with a visible unpriced-stock count, and reconcile to 1200 through this runbook and the accountant's entries.
2. **Automatic revaluation posting**: make part cost changes and opening stock post journal entries so the two never drift. That changes accounting policy, touches posted-history behaviour and requires an owner decision and a migration plan; it is out of scope here.

The work order also forbids making the NOT NULL cost migration the fix: adding `NOT NULL` to `parts.cost_halalas` does not move either figure by itself.

## 4. Existing part request JPR-01KW5E (and the same shape on any tenant)

What the staging record is: an approved part request whose description reads "Air filter" while its `part_sku` is the brake-pad code `AUDIT-BP-01`. Under the code merged with P1-2:

- new requests created with a `partSku` take the catalogue part's own name as their description, so this shape cannot be created again;
- issuing any request whose description does not name the catalogue part its SKU carries is refused with 422 `rule_violated` (field `partId`) — in the API and, with the button disabled and an alert, in the Inventory issue dialog;
- issuing with a different part or SKU is refused both when the chosen id and when the chosen SKU text resolve to another part.

So JPR-01KW5E is now blocked at issue rather than issued wrongly. It is still an approved row that needs a person to resolve it. The lifecycle has no `approved → declined` move (`requested → approved|declined`, `approved → issued`), and no screen edits a request, so the correction is a reviewed data action. Owner decision required:

- **Option A — the technician meant the part whose SKU is on the row (the brake pads).** Correct only the description to the catalogue part's name with a reviewed update, audited: `update job_part_requests set description = <catalogue name>, updated_at = now(), updated_by = <operator>, version = version + 1 where id = <request id> and status = 'approved';` (write the catalogue name from `parts.name` for that SKU, not from memory). The request then passes the new check and can be issued normally. If the true stock is the duplicate SKU's row, resolve section 5 first so the issue hits the keeper.
- **Option B — the technician meant an air filter.** Leave the row blocked (do not issue it) and have the technician raise a new request for the air filter's correct SKU; a second approved request would be issued in its place. Because there is no `approved → declined` transition, recording the old row as declined with a decision note is an owner-approved data correction with the same audit trail, not a screen action: `update job_part_requests set status = 'declined', decision_note = <why>, decided_by = <approver who is not the requester>, decided_at = now(), updated_at = now(), updated_by = <operator>, version = version + 1 where id = <request id> and status = 'approved';` — the row's CHECK still requires the decision be independent and any status trigger in the database must accept it; verify the constraints on the target database before running. If the constraints refuse it, leave the row approved and blocked and record the decision in the audit log only.

Do not issue the row to "clear" it; that would book stock for a part the request's words do not support.

## 5. Existing duplicate SKU pair AUDIT-BP-01 / audit-bp-01

### 5.1 What already prevents new duplicates

- `public.salis_sku_key(sku)` (migration 0185) is a generated key: upper case, ASCII digits, no spaces.
- The partial unique index `parts_org_sku_idx` on `(org_id, sku_key)` where `deleted_at is null and duplicate_of_id is null` refuses a second live part with the same key, whatever its case or spacing, with a unique conflict (409, field `sku`).
- Rows that already shared a key when 0185 ran were not merged or deleted: the later row got `duplicate_of_id` pointing at the oldest. `npm run db:identity-collisions` lists them per organization (read-only, platform scope, masked phones).

### 5.2 Proposal for the existing pair

Neither row used to be removed automatically, because job cards, invoices, movements and stock may reference either. The proposal is a reviewed merge into the keeper:

1. Run `npm run db:identity-collisions -- --json` on the target database and find the `part` rows for the organization; run Q6 for the detail (ids, on-hand, cost, soft-delete state of both rows).
2. Choose the **keeper**: the row with the stock actually on the shelf, the movement/PO/invoice history, and a cost a person has confirmed. If each row holds some stock, the keeper is the one with the real shelf quantity; the other's stock is moved into it (step 4), not simply relabelled.
3. Freeze the pair during the change window: no receipts, issues or catalogue edits on either SKU.
4. Consolidate stock with documented movements — never by editing `on_hand` directly: move the duplicate's stock to the keeper through the inventory transfer adjustment path (two paired `inventory_movements` rows with a shared `transfer_id`/`ref` naming the ticket, so quantities and any valuation effect are explainable), or, for a duplicate row with no stock and no open references, no stock step is needed. Settle the cost difference the same way section 3 requires (a missing or differing cost is corrected before or with the merge).
5. Re-point any open documents (open part requests, draft POs, requisitions) that name the duplicate row to the keeper, and check no live job or invoice still needs it.
6. Retire the duplicate row with one of:
   - **soft-delete it** (`deleted_at = now()`, audited) once it has no stock and no open references; the unique index skips soft-deleted rows, and its history stays readable; or
   - keep it as a flagged historical row (`duplicate_of_id` stays pointing at the keeper) if history must remain visible; it stays excluded from the unique index and from new duplicates.
   **Do not clear `duplicate_of_id` while both rows are live** — the unique index would reject the second row, which is the point.
7. Re-run `npm run db:identity-collisions`; the pair should disappear (soft-deleted rows with `duplicate_of_id` cleared or deleted are no longer flagged only if the duplicate row no longer carries the pointer — if it stays flagged it is intentional and documented). Re-run Q1/Q2 to confirm valuation and stock moved as recorded.

No product screen currently writes `duplicate_of_id`; step 6 is a reviewed data-admin action, not a feature in this package.

## 6. Parts cost backfill and migration (PR #559 dependency)

- PR #559 (`minimax/mvp-ws3-parts-purchasing`, head `f006aa217`) adds `server/drizzle/0217_parts_cost_not_null.sql`. Main already has `server/drizzle/0217_customer_records_at_every_branch.sql` (commit `5eb0f323c`, 26 December 2026) and journal tag `0217_customer_records_at_every_branch`. **#559's migration must be renumbered to 0218** (file name, journal entry and snapshot), by its owner, before it can apply. It is not applied anywhere today and must not be applied by this package.
- Order of work, only after the owner merges #559's renumbering onto main: (1) dry-run `npm run db:backfill-part-costs`; (2) a person prices the remaining parts in Inventory ("Set cost") from real supplier/invoice prices — never guessed; (3) `npm run db:backfill-part-costs -- --write`; (4) dry-run again (expect 0/0/0); (5) apply the migration with the normal deploy path and re-run Q1. No backfill has been run on staging or production.
- That backfill changes `cost_halalas` and therefore the valuation (class R2); it does not post to 1200. Any resulting difference from the ledger is handled by section 3, not by the migration.

## 7. Verification checklist after any correction

- Q1 shows valuation and 1200 differing only by classes documented in the worksheet, or agreeing.
- Q2 lists no unexplained `opening_stock_implied` on any part that carries value.
- Q4 lists no post-10-November movement missing its entry except documented unknown-cost ones.
- The duplicate-SKU query (or `npm run db:identity-collisions`) shows no remaining flagged part for the organization, or only ones documented as kept history.
- JPR-01KW5E is either corrected and issued through the normal path, or declined with a note and its replacement raised for the right SKU — never issued while its wording and SKU disagree.
- The audit log records operator, reason, timestamp and before/after values for every change.
