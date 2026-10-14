# BLK-013 scope: 128 honest no-backend gap states

`BLK-013` is a different class of item than `BLK-004` was. A `BLK-004`
screen fabricated data over nothing, or over something real it never read.
A `BLK-013` screen already tells the truth — it renders a `GapCard`/empty
state naming the collection it's missing, rather than inventing rows. None
of these are bugs. Closing one means building the thing it's honestly
waiting for.

This doc scopes what's actually in the 128, so "wire up the next one" has
a real answer instead of a guess. Investigated 2026-09-23 against the live
registry (`project-control/MASTER_REGISTRY.json`, `flags` contains
`NO_BACKEND`) and `server/src/db/schema.ts` (85 tables).

**Update, same day:** `Subscription` (below) has been wired —
`GET /subscription` / `POST /subscription/requests`
(`server/src/routes/subscription.ts`), tracked in
tazamohd/SalisAuto-Unified#36. The counts and sections below are left as
originally investigated; once that PR merges the registry will read 127,
not 128, and `Subscription` drops out of the `admin` domain's `NO_BACKEND`
dozen. The **Recommendation** section at the bottom names what's next.

## By domain

| Domain | Count | Shape |
|---|---|---|
| `featuremap` | 100 | The speculative future-feature catalog (`app/src/screens/feature/definitions.ts`) |
| `admin` | 12 | Real platform screens: Templates, AdvancedSettings, Backup, Settings, Subscription, Organizations, SuperAdmin, plus 5 AI-config panels |
| `ai` | 10 | The AI-assistant surface: chatbot, prompt library, workflow builder, automation rules, model settings |
| `customerapp` | 4 | Marketplace, Notifications, Orders, Wallet |
| `portals` | 2 | CallCenter, CallCenter.Logs |

## The 28 non-featuremap items, checked individually

Cross-referenced each against `schema.ts` and `server/src/routes/` (does a
table exist, and does any route already read it).

### Real backing exists, zero routes — closest to a same-day wire

- **`Subscription`** (`/subscription`) — `subscription_requests` is a
  complete table (`fromPlan`/`toPlan`/`direction`/`status`/review
  workflow, `server/src/db/schema.ts:1850`). `grep -rl subscriptionRequests
  server/src/routes/` returns nothing. This is the one item in the whole
  128 that matches the `BLK-004` shape exactly: real schema, no endpoint,
  no screen wiring. **Wired same day — see the update note above.**

### Real backing exists, but the fit is a summary/roster table, not full functionality

- **`ai` domain (10 items)** — `ai_agents` and `conversations` are real
  tables (`schema.ts:1794`, `:1805`): agent name/role/model/status/task
  count, conversation title/message-count/tokens-label. Also unwired
  (`grep -rl "aiAgents\|conversations" server/src/routes/` empty). These
  read as summary/metadata tables for an agent roster and a usage log —
  plausible backing for `AIAnalytics` ("AI usage & cost analytics") and an
  agent-roster view, **not** a working chatbot (`AIAssistant`,
  `AI-Chatbot`, `PromptLibrary`, `WorkflowBuilder` need an actual LLM
  integration layer this schema doesn't cover). Worth a closer look
  specifically for `AIAnalytics`, not a blanket "AI domain is easy."

### Table exists but is already owned by other, already-wired screens

- **`Organizations`/`SuperAdmin`** — the `organizations` table exists and
  is already read by `GET /organization` (singular, current tenant). The
  superadmin cross-tenant list needs a genuinely new endpoint
  (`GET /admin/organizations` or similar) with its own RBAC gate — real,
  scoped work, but building on an existing table rather than a new one.

### Confirmed no backing anywhere — a fresh schema decision, not a wiring pass

`Templates`, `AdvancedSettings`, `Backup`, `Settings` (admin/settings — no
message/document-template table, no backup-job table); `ML-Fraud-Detection`,
`Neural-Network-Prediction`, `Smart-Damage-Assessment` (admin/ai — genuine
ML infra, not a database table); `Voice-Command-Interface`/`Voice-Commands`
(already converted to honest gap state in #24 — deliberately `NO_BACKEND`
now, correctly so: no speech-recognition backend exists);
`CustomerApp.Marketplace`/`.Orders`/`.Wallet` (commerce/payments, a much
bigger surface than a CRUD collection); `CustomerApp.Notifications` (the
`notifications` table exists and is already wired for admin — the
customer-app variant would reuse the same table/endpoint shape, so this
one's cheaper than it looks, but still needs its own auth/scoping path for
customer-app callers); `CallCenter`/`CallCenter.Logs` (telephony
integration, not a schema gap).

## The 100 `featuremap` items

Not a wiring backlog — each is a standalone product idea with no data
model, sourced from `app/src/screens/feature/definitions.ts`'s generic
`FeatureScreenView` template. Closing one means deciding what it *is*
first (schema, workflow, permissions), not writing an endpoint against
something that already exists.

Loosely clustered by theme, for whoever scopes a product wave later. Four
clusters — accounting extensions, technician/staff ops, vehicle/service
ops, purchase-agent — were flagged as "worth checking before assuming
greenfield"; they've now been checked item-by-item against `schema.ts`
and `server/src/routes/`, the same way the 28 were. The rest are still a
read of the names/purposes only.

- **Accounting extensions** (9): Accounts-Payable, Bank-Account-Management,
  Budget-Management, Capital-Management, Cost-Centers,
  Liabilities-Management, Loss-Account, Partners-Current-Account,
  Profit-Analysis. **Checked — mostly not backed, despite the hope.**
  `chartOfAccounts.type` only carries five coarse buckets (`Assets`,
  `Liabilities`, `Equity`, `Revenue`, `Expense` — `finance-reports.ts`'s
  own trial-balance query), not per-vendor payables, per-project capital,
  per-partner equity or per-cost-center splits. No `budgets`,
  `cost_centers`, `capital_projects`, `bank_accounts` or payables table
  exists anywhere — `bankStatements.bankAccount` is a free-text label on a
  reconciliation line, not an accounts registry. Only
  `Liabilities-Management` has any real number behind it (the `type =
  'Liabilities'` sum), and it's too shallow to be the feature the design
  describes (no due dates, no per-instrument tracking). `Profit-Analysis`
  wants revenue/cost/margin *per service*, which needs a real join across
  job cards, parts and labour that doesn't exist yet (`GET
  /accounting/reports/net-income-by-year` — the endpoint `Retained-
  Earnings` uses — is net income by year, not by service). All 9 are a
  fresh schema decision, same as originally guessed for the ones with no
  ledger echo at all.
- **Technician/staff ops** (5): Staff-Scheduling, Staff-Performance-Review,
  Technician-Management, Technician-Performance, Productivity-Tracker.
  **Checked — mostly not backed.** `Technician-Management` is done
  (`app/src/screens/hr/TechnicianManagement.tsx`, closed same session).
  `Staff-Scheduling` (a weekly shift-assignment grid) and
  `Staff-Performance-Review` (review cycles/scores) have no backing at
  all — `timesheets` is retrospective clock-in/out, not forward
  scheduling, and no review/evaluation table exists anywhere; both are
  greenfield. `Technician-Performance`/`Productivity-Tracker` want
  efficiency/utilisation/revenue-per-technician — the raw data exists
  (`timesheets.minutes`, job cards, technicians) but the computation
  (labour vs. estimated time, revenue attribution) is real analytics
  work, not a query against a ready-made figure — same caveat as
  `Profit-Analysis`. (One adjacent screen not in this 5, `Timesheet-
  Management` at `/timesheet-management`, matches the real `timesheets`
  collection almost exactly and would have been the standout find here —
  it turns out to already be wired: the registry has it `dataBacked:
  true` with no `NO_BACKEND` flag, via `app/src/screens/hr/
  Timesheets.tsx`. Not part of the 128, so not a target; mentioned only
  so the next pass doesn't re-discover it as new.)
- **Technician portal** (8): Technician-App-Clock/-Profile,
  Technician-Portal-Attendance/-Documentation/-Guides/-Parts/-Profile/
  -Software/-Time-Clock. Not checked this pass. Likely one shared
  portal-session/time-entry concern rather than 8 separate tables.
- **Vehicle/service ops** (7): Vehicle-Checklist, Vehicle-Inspections,
  Vehicle-Health-Monitoring, Vehicle-Storage, Digital-Vehicle-Walkaround,
  Quality-Control, Service-Bay-Dashboard. **Checked — the strongest
  overlap of any cluster.** `inspectionFindings`/`inspectionMedia`
  (`schema.ts:379`, `:405`) *are* the DVHC (Digital Vehicle Health Check)
  tables by the schema's own naming — severity ladder, job-card link,
  photo/video with angle/stage — and are fully wired: `POST /job-
  cards/:id/inspection-findings`, `POST /inspection-findings/:id/media`,
  `GET /jobs/:id/health-check-report` (`server/src/routes/
  inspection.ts`). `Vehicle-Checklist` ("Job Card, Vehicle, Checked By,
  Result, When") and `Digital-Vehicle-Walkaround` ("Job Card, Vehicle,
  Recorded By, Findings, When") match that shape closely; `Vehicle-
  Inspections` is a plausible fit too. Same shape as `Diagnostics-OBD-
  Hub` below: a new aggregation *view* over data already served for the
  workshop health-check flow, not a new table — but three screens
  proposing to show the same collection three ways is worth deciding as
  one product question before wiring any of them. `Quality-Control`
  wants a distinct pass/fail sign-off by a separate inspector, which
  isn't modelled (no QC-specific field). `Vehicle-Storage` (chargeable
  days on site) and `Service-Bay-Dashboard` (a `bays` resource) have no
  backing anywhere — no bay/stall table exists, and no job-card field
  tracks a chargeable storage window.
- **AI/predictive** (8): AI-Scheduling, Dynamic-Pricing,
  Intelligent-Price-Optimizer, Predictive-Diagnostics,
  Predictive-Maintenance, Smart-Assignment, Smart-Inventory-Forecasting,
  Smart-Parts-Recommendations/-Recommender. Genuine ML/analytics work, no
  shortcut.
- **Purchase-Agent-*** (11, not 6 as first counted): Dashboard, Tasks,
  Quotations, Payments, Delivery, Orders, Suppliers, Inventory,
  Price-Compare, Tracking, Reports. **Checked — an autonomous-agent
  concept layered over the existing manual procurement flow, mostly not
  backed.** `Dashboard` and `Orders` read as plain views over
  `purchaseOrders`/`parts` (PO number, supplier, items, total, status;
  low-stock vs. threshold) — real overlap. `Delivery` partially overlaps
  `POST /procurement/purchase-orders/:id/receive` but wants carrier
  tracking that doesn't exist. `Payments` wants a payment schedule and
  supplier credit — no accounts-payable table, same gap as the accounting
  cluster above. `Tasks` wants a generic task inbox — no task-queue table
  anywhere. `Quotations` wants RFQ/multi-supplier compare, a different
  shape from the already-wired `parts-network` quotations (a supplier
  *responds* to one request there; this wants the org raising several
  requests and comparing). `Suppliers`/`Inventory`/`Price-Compare`/
  `Tracking`/`Reports` not checked in the same depth — likely a similar
  mix of "real table, wrong shape" and "no table at all."
- **Loyalty/marketing** (6): Customer-Loyalty, Loyalty-Program,
  Referral-Program, Marketing-Automation, Customer-Reviews-Ratings,
  Customer-LTV-Analysis.
- **Compliance/safety** (5): Compliance-Management,
  Environmental-Compliance, ISO-Quality-Management, Safety-Incidents,
  Equipment-Calibration.
- **Dashboards** (5): KPI-Dashboard, Business-Intelligence(-Dashboard),
  Multi-Location-Dashboard, Business-Heatmaps, Support-Chat-Dashboard.
- **Portal/client-facing** (5): Client-Portal-Profile/-Reminders/
  -Review-Chat, Portal-Communications, Portal-Dashboard.
- **Logistics** (4): Towing-Assistance, Towing-Services,
  Routing-Optimizer, Loaner-Vehicles.
- **Parts/procurement** (4): Parts-Auto-Reorder, Parts-Availability,
  Parts-Marketplace, Automated-Reordering.
- **Remaining single-purpose items** (~30): Franchise-Management,
  Globalization-Layer, NextGen-Technologies, Emerging-Technologies,
  OEM-Software-Subscriptions, Vendor-Supplier-Portal, VIN-Decoder,
  Video-Estimates, Live-Service-Tracking, Diagnostics-OBD-Hub (the
  underlying `obdDevices`/`obdDtcReadings`/`dtcCodes` tables exist and are
  wired via `server/src/routes/obd.ts` for the workshop OBD screen — this
  "hub" would be a new aggregation view over data that's already served
  elsewhere, not a new table), Document-Management, Appointment-Reminders,
  Refund-Management, Chat, Sales-Guide, and others — each its own small
  product decision.

## Recommendation

`Subscription` was the only item across all 128 with the exact `BLK-004`
shape (real schema, zero routes, zero UI wiring), and it's wired now
(tazamohd/SalisAuto-Unified#36). Three items are the next tier down —
real backing, needing a new endpoint or a product decision rather than a
query against something that already exists:

- **`AIAnalytics`** — `ai_agents`/`conversations` (`schema.ts:1794`,
  `:1805`) are real, unwired, and read as a summary/roster + usage-log
  shape that fits an analytics view: agent name/role/status/task count,
  conversation title/message-count/tokens-label. Not a chatbot backend —
  the other nine `ai` domain screens need an actual LLM integration layer
  this schema doesn't cover, so this is one screen out of ten, not the
  whole domain.
- **`Organizations`/`SuperAdmin`** — `organizations` exists and is
  already read by the single-tenant `GET /organization`. The cross-tenant
  list these two screens need is a genuinely new endpoint
  (`GET /admin/organizations` or similar) with its own platform-scope RBAC
  gate — real, scoped work on an existing table, not a new one.
- **The DVHC trio — `Vehicle-Checklist`, `Digital-Vehicle-Walkaround`,
  `Vehicle-Inspections`** (`featuremap`, found this pass) — the strongest
  backing of anything left: `inspectionFindings`/`inspectionMedia` *are*
  the DVHC tables and are already fully wired (`POST /job-cards/:id/
  inspection-findings`, `POST /inspection-findings/:id/media`, `GET
  /jobs/:id/health-check-report`). No new endpoint needed at all, unlike
  the two above — but three screens want the same collection shown three
  ways, so the product question (one screen, or three distinct views?) is
  worth answering before wiring any of them, or the second and third
  become throwaway work.

The accounting, purchase-agent and most of the technician/staff-ops
clusters, checked this pass, turned out to be genuinely closer to
greenfield than hoped — real tables exist nearby (`chartOfAccounts`,
`purchaseOrders`, `timesheets`) but at the wrong grain (coarse ledger
buckets, not per-vendor/per-shift/per-review rows), so most of those 25
items are a fresh schema decision, not a wiring pass. That corrects the
earlier hope in this doc, but the method paid off anyway: `Subscription`
had no backing until this session gave it one, and the DVHC trio above
did turn out to have real backing hiding in plain sight, the same way
`Tasks`, `Retained-Earnings` and `System-Settings`' notifications opt-in
did earlier in the session. The 100 `featuremap` items overall remain a
product roadmap, not a wiring backlog — technician portal (8), AI/
predictive (8), and everything past purchase-agent are still unchecked.
