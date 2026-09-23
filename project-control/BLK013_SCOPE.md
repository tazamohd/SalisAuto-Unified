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

Loosely clustered by theme, for whoever scopes a product wave later
(none of this has been verified against the schema item-by-item the way
the 28 above were — this is a read of the names/purposes only):

- **Accounting extensions** (9): Accounts-Payable, Bank-Account-Management,
  Budget-Management, Capital-Management, Cost-Centers,
  Liabilities-Management, Loss-Account, Partners-Current-Account,
  Profit-Analysis. `chartOfAccounts`/`journalEntries`/`journalLines`
  already exist and are wired (`accounting-reporting.test.ts`,
  `finance-reports.ts`) — some of these may be views over the existing
  ledger rather than new tables. Worth checking before assuming greenfield.
- **Technician/staff ops** (5): Staff-Scheduling, Staff-Performance-Review,
  Technician-Management, Technician-Performance, Productivity-Tracker.
  `employees`/`timesheets`/`payrollRuns` exist and are wired
  (`server/src/routes/payroll.ts`) — same caveat, some may be new views
  over existing data rather than new schema.
- **Technician portal** (8): Technician-App-Clock/-Profile,
  Technician-Portal-Attendance/-Documentation/-Guides/-Parts/-Profile/
  -Software/-Time-Clock. Likely one shared portal-session/time-entry
  concern rather than 8 separate tables.
- **Vehicle/service ops** (7): Vehicle-Checklist, Vehicle-Inspections,
  Vehicle-Health-Monitoring, Vehicle-Storage, Digital-Vehicle-Walkaround,
  Quality-Control, Service-Bay-Dashboard. `inspectionFindings`/
  `inspectionMedia`/`diagStages`/`diagFindings` exist and are wired
  (`server/src/routes/inspection.ts`) — some overlap plausible.
- **AI/predictive** (8): AI-Scheduling, Dynamic-Pricing,
  Intelligent-Price-Optimizer, Predictive-Diagnostics,
  Predictive-Maintenance, Smart-Assignment, Smart-Inventory-Forecasting,
  Smart-Parts-Recommendations/-Recommender. Genuine ML/analytics work, no
  shortcut.
- **Purchase-Agent-*** (6): Delivery, Price-Compare, Quotations, Reports,
  Tasks, Tracking. `purchaseOrders`/`requisitions` exist and are wired —
  some of these may already have partial coverage under a different
  screen name; worth checking before building fresh.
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
(tazamohd/SalisAuto-Unified#36). `AIAnalytics` and the
`Organizations`/`SuperAdmin` pair are the next tier down — the two items
left with real backing, just needing a new endpoint rather than a query
against one that already exists:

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

Everything else — the accounting/technician/vehicle-ops clusters
especially — deserves a closer table-by-table check before being written
off as greenfield, given how often that assumption has been wrong this
session (`Tasks`, `Retained-Earnings`, `System-Settings`' notifications
opt-in, and now `Subscription`, all turned out to have real backing
hiding in plain sight, or — `Subscription`'s case — no backing anywhere
until this pass gave it one). The 100 `featuremap` items are a product
roadmap, not a wiring backlog.
