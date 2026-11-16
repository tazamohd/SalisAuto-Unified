# BLK-013 scope: honest no-backend gap states

`BLK-013` is a different class of item than `BLK-004` was. A `BLK-004`
screen fabricated data over nothing, or over something real it never read.
A `BLK-013` screen already tells the truth — it renders a `GapCard`/empty
state naming the collection it's missing, rather than inventing rows. None
of these are bugs. Closing one means building the thing it's honestly
waiting for.

**Status, 2026-10-14: closed.** Live registry scan
(`project-control/MASTER_REGISTRY.json`, `flags` contains `NO_BACKEND`)
against the current `main` (`92c36ac`) finds **3** capabilities left out of
the 128 this doc originally scoped — the rest, including all 100
`featuremap` items this doc's first pass called "a product roadmap, not a
wiring backlog," got wired across a wave of parallel PRs over the following
three weeks. All 3 remaining are confirmed dead ends, checked individually
below; there is no further honest wiring work available under this
blocker. `project-control/BLOCKERS.json` (generated, authoritative) agrees:
`BLK-013`, `inventoryCount: 3`.

**Status, 2026-10-27 (MVP-04): the three named below are no longer
outstanding, so the live count is 0.** Re-checked against the current tree:
`project-control/STATUS.json` reports `noBackend: 0` and `mockOnly: 0`
across 441 capabilities, and `project-control/BLOCKERS.json` holds no open
blocker at all (the `inventoryCount: 3` line above is history). Each of the
three "dead ends" has since been wired onto a collection that exists:
`workflowBuilder` (`server/src/registry.ts:3396`, table `workflowBuilder`),
`emergingTechnologies` (`:3315`) and `nextGenTechnologies` (`:3338`). The
registry agrees — `D-WorkflowBuilder`, `F-202` and `F-203` are `DATA_BACKED`
with `dataSource` set and no `NO_BACKEND` flag. The 2026-10-14 analysis
below is kept as the record of why they were believed unwirable then; the
"Remaining" section is history, not a live backlog.

This doc originally scoped what was in the 128 so "wire up the next one"
had a real answer instead of a guess (investigated 2026-09-23 against
`server/src/db/schema.ts`, 85 tables at the time). Its clusters and
per-item analysis below are kept as a historical record of what guided
each wave; the **Remaining** section at the bottom is the only part that's
still live.

## What closed, and how

Not one pass — a sequence of PRs, each wiring a handful of screens onto
either a real table that already existed (a wiring job) or a newly added
one (a schema decision, same work this doc called "greenfield" and
expected to take longer):

- **`Subscription`** → `GET /subscription` / `POST /subscription/requests`
  (`subscription_requests`, already real) — #36.
- **`AIAnalytics`** → `GET /ai/reports/usage-summary` over `ai_agents`/
  `conversations` (already real, summary-shaped) — #46.
- **`Organizations`/`SuperAdmin`** → `/platform/*` endpoints over
  `organizations`, with their own platform-scope RBAC gate — "BLK-013 pack
  Q."
- **The DVHC trio** (`Vehicle-Checklist`, `Digital-Vehicle-Walkaround`,
  `Vehicle-Inspections`) → the existing `inspectionFindings`/
  `inspectionMedia` endpoints, as three views naming what they actually
  share — "wire nine workshop-operations screens onto their real sources,"
  plus #39 for `Vehicle-Inspections` specifically.
- **`Cost-Centers`** → re-read `departments` under its own name rather
  than inventing a `cost_centers` table — #41.
- **Assets/Liabilities Management** → the same `chartOfAccounts` trial
  balance `BalanceSheet.tsx`/`EquityManagement.tsx` already read, filtered
  by account type — this session, earlier.
- **The rest of the accounting cluster** (`Accounts-Payable`,
  `Bank-Account-Management`, `Budget-Management`, `Capital-Management`,
  `Loss-Account`, `Partners-Current-Account`) and **all 11 Purchase-Agent
  screens** → "wire fifteen finance and BI screens to the derived ledger
  aggregates" and later batches; some over a genuinely new table
  (`budgets`, `server/src/db/schema.ts:1376`), most by deriving an honest
  aggregate from ledger/procurement data already on file rather than
  inventing a new collection — the same reframing this doc's first pass
  didn't anticipate finding.
- **`Profit-Analysis`** → folded into the same BI-screens wave.

The pattern that recurred across every wave: a screen this doc assumed
needed a from-scratch table usually needed either a rename (`Cost-Centers`
→ `departments`) or an honest narrower framing of what a nearby table
already supports (ledger buckets, procurement rows) — not a blank-slate
schema design. The two or three places that truly had nothing
(`budgets`) got a real new table. Fabrication — inventing a column, a
split, or a total the schema doesn't support — was never the answer
anywhere; every closure traces to a real endpoint over a real collection.

## Remaining (3) — confirmed dead ends

Checked individually against `server/src/db/schema.ts` and
`server/src/routes/` on 2026-10-14. None has a wiring path that doesn't
fabricate something.

- **`WorkflowBuilder`** (`/workflow-builder`) — wants named, multi-step
  workflows ("Job Card Lifecycle", "Invoice Approval," …) with per-workflow
  steps and run counts. `automation_rules`/`automation_runs`
  (`schema.ts:2750`) are real and already wired — but to a *different*
  screen, `AutomationRules.tsx` (`aiApi.automationRules()` /
  `.automationRuns()`), and a different shape: one trigger event, one
  condition set, one action per rule, no step sequence. Reframing
  `WorkflowBuilder` onto the same two tables would just duplicate
  `AutomationRules` under a new name — the kind of fabricated distinction
  this project's own discipline rejects. No multi-step workflow-definition
  table exists anywhere. Stays an honest gap until one does.
- **`Emerging-Technologies`** / **`NextGen-Technologies`**
  (`/emerging-technologies`, `/next-gen-technologies`) — already
  evaluated and deliberately kept this way in an earlier wave ("BLK-013
  wave 2, pack AH"; see the comments in
  `app/src/screens/emerging/{EmergingTechnologies,NextGenTechnologies}.tsx`).
  Their designs are operational consoles for subsystems that don't exist
  in this product at all — blockchain history, drone inspection, quantum
  pricing, neural diagnostics, a metaverse showroom — not roadmap copy
  that could be rendered as static content. There is no record anywhere
  for any of their figures to be read from. Wire either to
  `emergingTechnologies`/`nextGenTechnologies` if the API ever serves one;
  until then, fabricating twelve or eighteen "ACTIVE" modules would be
  exactly the `BLK-004` failure mode this blocker exists to prevent.
