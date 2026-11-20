# M0 — scope and evidence: the reconciliation, the blocker classification, and the three owner decisions

**Date:** 2026-11-14
**Branch:** `feature/port-16-boards` @ `2e1e8bec37`
**Milestone:** M0 of the M0–M4 roadmap — *"Reconcile current registers with the older MVP plan; classify each open blocker as MVP, later release, or external dependency; obtain decisions on MVP screens, native apps, and provider substitutions."*

**Done when:** one accepted journey and screen scope, with named owners and no conflicting counts.

This document is the part of M0 that can be written without the owner. The three
decisions in **Part 3** are drafted with evidence and a recommendation; they are
not yet accepted, and nothing here assumes they are.

Every number below was measured on the tree named above, in this session, with
the command or file that produced it. Where a figure comes from the 2026-11-14
audit rather than from a measurement here, it says so.

---

## Part 1 — The reconciliation: what the registers say, and where they disagree

### 1.1 The two generations of register

| Register | Generated | Screens | Endpoints | What it is |
|---|---|---:|---:|---|
| `project-control/STATUS.json` | 2026-11-14 | **466** | — | The current position: ladder, surfaces, totals |
| `project-control/MASTER_REGISTRY.json` | 2026-11-14 | **466** | — | The same numbers, entry by entry (466 entries) |
| `project-control/API_REGISTRY.json` | — | — | **1,518** | 750 generated + 768 explicit; 35 unauthenticated; 1,423 with a permission guard; 1,326 with a matched test |
| `project-control/mvp/MVP_CAPABILITY_MATRIX_COUNTS.json` | 2026-11-13 | **464** | **1,518** | The MVP plan's view of the same tree |
| `project-control/mvp/MVP_SCREEN_CLASSIFICATION.json` | 2026-11-13 | **464** | **1,518** | Every screen's delivery class and scope class |
| `project-control/mvp/MVP_JOURNEY_MANIFEST.json` | 2026-11-13 | **464** in the scope ledger | **1,518** | 3 journeys, 33 steps, 51 screens on the journeys, 105 screen calls |

*Measured:* `node -e` over each JSON (`totals`, `entries.length`, `reconciliation`).
The two generations agree on endpoints and disagree on screens by **two**.

### 1.2 The conflicting counts, named

**C-1 — the screen count: 464 against 466.**
The MVP plan artefacts are one registry regeneration behind the current
registers. The plan's own reconciliation block still reads "screens 464 /
attributed 464 / ok", so it is internally consistent — it is simply describing
the tree as it was on 2026-11-13. **The current registers win**: 466
(407 product, 28 reference-only, 31 external-dependency). The plan's figures
must be regenerated from the current registry before the scope can be signed,
or the signed scope will name screens that no longer exist.

**C-2 — the endpoint count: three numbers in one week.**
The API registry and the MVP plan both say **1,518** today. The 2026-11-14
audit measured **1,511** in the registry and **1,516** at runtime on the same
day. The registry has moved since; the runtime figure was not re-measured here,
so it is carried as **NOT VERIFIED** in this session. One number must be
declared authoritative and the other two retired — the release gate reads the
registry.

**C-3 — the ladder measures configuration, not runs.**
`STATUS.json` today reads IMPLEMENTED 79 · DATA_BACKED 226 · TESTED 67 ·
VISUAL_VERIFIED 0 · PRODUCTION_READY 35 · BLOCKED 31 · REFERENCE_ONLY 28
(466 total, and the parts sum to 466). The audit's finding (lane 01, L01-02)
stands: Arabic/RTL/tablet/axe/e2e "verified" are inferred from the presence of
a CI job name and a test file, not from a stored run. **Every rung count in
every register is a statement about the tree, not about proof.** This is the
reason "no conflicting counts" cannot be satisfied by making the numbers agree
— it can only be satisfied by making them mean the same thing.

**C-4 — `MVP_GAPS.json` contradicts itself.**
Its header says `open: 2, closed: 8`; all ten of its entries are `CLOSED`
(`GAP-001…GAP-010`). The header is stale. (Measured: status breakdown over
`gaps[].status` = `{CLOSED: 10}`.)

**C-5 — 143 of 226 DATA_BACKED screens have no named owner.**
Owner values in the registry are a wave number, a range (`08–17`, 131
entries), a dash (12 entries) or a person. 143 of the 226 DATA_BACKED entries
carry a range or a dash, so nobody owns them. M0's done-condition — "named
owners" — is **not met**, and cannot be met by an agent: naming a person is
the owner's act. (Measured: owner distribution over `MASTER_REGISTRY.entries`
where `status === 'DATA_BACKED'`.)

### 1.3 What the scope actually is, from the plan's own rule

The MVP plan's scope classes are explicit, and they are the basis for
Decision 1:

| Scope class | Screens | Meaning |
|---|---:|---|
| MVP | **296** | On the three journeys, or supporting them |
| FULL | 140 | Built, not needed by a journey — the full backlog |
| REFERENCE | 28 | The design system; reference only, never routed |

By surface: app 338 · public 43 · reference 28 · auth 30 · portal 9 ·
customer-app 11 · call-center 2 · native 2 · kiosk 1.

Delivery class (the other axis, 464 screens as of the plan): DONE 159 ·
NEEDS OWNERSHIP FIX 234 · MVP GAP 12 · POST-MVP 28 · EXTERNAL DEPENDENCY 7 ·
FUTURE 24. The 12 MVP GAP screens are the ones the plan itself says are
missing from the MVP.

---

## Part 2 — Every open blocker, classified

Sources: `project-control/BLOCKERS.json` (6 open),
`project-control/mvp/MVP_BLOCKERS.json` (2 open, 1 closed),
`project-control/DEFECTS.json` (5 open of 18).

### 2.1 MVP — blocks the pilot

| ID | Sev | Finding | Why it is MVP |
|---|---|---|---|
| `BLK-006` | HIGH | One built screen owes its designed mobile layout (`D-Appointments`, `MOBILE_MISSING`, `DESKTOP_ONLY`) | A screen the pilot shows on a phone that is not laid out for one |
| `BLK-009` | MEDIUM | One design is not in the registry (`PublicPortal.Marketplace`): the file exists, the screen is unrouted, and it holds a hard-coded priced catalogue | A screen that shows invented prices is worse than a missing screen |
| `DEF-013` | P3 | Four Arabic labels wrong (`Welcome`, `Decline`, job-title `Title`, `Auto Financing`); the fix landed, the **Arabic-speaking owner's review sheet is unsigned** | The product is bilingual; the last step is a human reading Arabic |
| `DEF-094` | P2 | Migration journal timestamps non-monotonic — **the fact is now false**: 160 journal entries, **0 inversions** (`_journal.json` measured); `check-migrations` passes with the tip snapshot present | It gated the deploy path; the fact is resolved, the *record* is not |

### 2.2 Registry artefacts — not product work, and two of them are false

| ID | Sev | Finding | Disposition |
|---|---|---|---|
| `BLK-004` | CRITICAL | "5 rendered capabilities are mock-only" | **False.** The five screens read real APIs (`finance/DailyClose.tsx:102`, `settings/NotificationSettings.tsx:77-88`, `admin/SystemStatus.tsx:76,81`, `accounting/AccountingConfig.tsx`, `finance/ReportExport.tsx:111`) — verified by the audit against the code. The *detector* is wrong, not the screens |
| `BLK-013` | HIGH | "2 rendered capabilities have no backend collection" | **False.** `F-146 /general-ledger` and `F-148 /trial-balance` read `GET /accounting/reports/*` (`accounting/GeneralLedger.tsx:17,82`) |
| `BLK-012` | HIGH | "3 rendering capabilities assert nothing" | **Overstated.** All three have tests (`tests/component/public-estimate-approval.test.tsx`, `tests/component/shared-vehicle-history.test.tsx`, `e2e/live/estimate-approval.spec.ts`) |

A CRITICAL blocker that misdirects work is worse than no blocker. The fix is
to the registry's detectors (`app/scripts/build-registry.mjs`), which is
registry work, not product work — and it is MVP work, because until it is
fixed the register cannot be read as the scope.

### 2.3 Later release — real, not on the pilot's path

| ID | Sev | Finding | Why it is later |
|---|---|---|---|
| `BLK-010` | MEDIUM | 57 screen files unreachable from any route (35 unreferenced, 21 imported only by other orphans, 1 test-only) | No journey step names them |
| `DEF-093` | P2 | `zod ^3.25` carries GHSA-mrhx-c7xc-m3w5; the fix is the zod 4 major, in three packages at once | The exposure is bounded and structural (Fastify's 1 MiB body limit, rate-limited credential routes), and the advisory is allow-listed until 2027-01-25 |
| `BLK-M02` | P1 | `main` and `feat/rbac-matrix` diverged in both directions | **Changed.** The 2026-11-12 merge reconciled the trees; the branch is 61 ahead / 2 behind `origin/main`, so what remains is the owner's call to take the last two upstream commits |
| `BLK-M03` | P1 | A second writer was active in this worktree | **Mitigated.** The owner stopped it on 2026-11-14; the run log records it |
| `BLK-M01` | P0 | The golden-paths gate could not start Playwright on Windows | **Closed** |

### 2.4 External dependency — needs a credential, an authority, or a decision

| ID | Sev | Finding | Needed |
|---|---|---|---|
| `DEF-091` | P2 | Every GitHub Actions workflow fails to start (`startup_failure`); nothing has run since 2026-10-19 | GitHub-side. The release gate is the local `release-gates.mjs`, which does not read Actions |
| `DEF-092` | P2 | `STAGING_DATABASE_ADMIN_URL` / `STAGING_DATABASE_URL` hold a truncated connection string | The owner re-sets two repository secrets; no staging workflow can reach the database until then |
| `EXT-004` | — | Moyasar (payments) — live checkout, webhook and refund need merchant credentials | Decision 3, then a merchant account and a live transaction |
| `EXT-005` | — | Unifonic (SMS/OTP) | Decision 3, then credentials |
| ZATCA | — | The statutory e-invoicing authority; no alternative exists | `ZATCA_MODE=off` today; the pilot cannot certify CAP-BILLING without it |
| `EXT-001…003, 006` | — | Najm, Taqdeer, Mooroor, SASO, telephony, telematics | Ports that do not exist yet; the manual path is the fallback |

---

## Part 3 — The three decisions

Each is drafted with what the tree says, what changes if it is accepted, and a
recommendation. **None is accepted yet.**

### Decision 1 — the MVP screen scope

**The question:** which screens is the MVP?

| Option | Scope | What it means |
|---|---|---|
| **(a) Recommended** | The journey scope as the plan already defines it: **296 MVP screens** — the 51 on the three journeys (33 steps) plus the 245 supporting them — with 140 FULL (later release) and 28 REFERENCE (never routed) | The scope has a rule behind it, and the numbers already exist in three registers |
| (b) | The 51 journey screens only | Drops the 245 screens the journey steps depend on — the supporting screens are, by construction, the ones those steps need |
| (c) | All 466 registered screens | Every screen built is in the MVP, which is what "built" and "shipped" have meant to each other so far |

**Recommendation: (a).** The 33 steps are the product's own definition of done,
and the scope classes are already computed from the registry by a rule that is
recorded in `MVP_CAPABILITY_MATRIX_COUNTS.json`. Option (b) is not smaller in
work, only in name — the journey screens cannot be delivered without the
supporting ones. Option (c) re-imports the problem this milestone exists to
close.

**What acceptance needs from the owner:** sign `SA-MVP-SCOPE-001`
(`project-control/mvp/MVP_SCOPE_AND_ACCEPTANCE.md`, currently PROPOSED —
PENDING OWNER APPROVAL) against scope (a), with the 466-screen count, and name
the owners for the 143 unowned DATA_BACKED screens (C-5). The plan artefacts
are regenerated from the current registry so the signed scope and the register
carry the same number (C-1).

### Decision 2 — the native apps

**The question:** is the Capacitor customer app inside the pilot?

| Option | Scope | What it means |
|---|---|---|
| (a) | In, and wired | The native build must reach the API before the pilot |
| **(b) Recommended** | The customer journey stays in the MVP, served by the **responsive web app**; the two native shells (`D-Native.Android`, `D-Native.iOS`, the `native` surface) move to later release | The customer's journey is in the MVP and provable on a phone viewport; nothing is bet on an unwired native build |
| (c) | Out | The customer journey leaves the MVP — a different product |

**Recommendation: (b).** The facts: the `customer-app` surface is **11
screens**, of which **7 are MVP_REQUIRED** (`CAP-CUSTOMERAPP` slice `JOURNEY`)
and 4 are `NOT_FROZEN`; the native surface is **2 screens**, both
`NOT_FROZEN`. The audit found the native builds are fixture builds whose only
API address is a relative path — and with the demo logins removed, the mobile
build shows a sign-in that cannot succeed. Option (a) therefore makes the
pilot depend on an unwired build; option (c) drops a journey the MVP needs.
Under (b) the customer keeps its journey, and M3 measures it on a mobile
viewport — which is the evidence the pilot needs and the only one that can be
produced before a native build is signed.

**What acceptance needs from the owner:** choose (a), (b) or (c). Under (a),
the native build's API address and the mobile sign-in path become MVP work
items; under (b), the two native screens are recorded as later release.

### Decision 3 — the provider substitutions

**The question:** which payment and messaging providers is the MVP built
against?

| Option | Providers | What it means |
|---|---|---|
| **(a) Recommended** | **Moyasar** for card payments, **Unifonic** for SMS/OTP — the ones the code already ships the boundaries for — and ZATCA, which is statutory and has no alternative | The requirements baseline is corrected to name them; the pilot runs without credentials because the screens refuse honestly rather than faking |
| (b) | **Stripe** and **Twilio**, the providers the approved PRD names | Two new adapters to write, against a baseline that says they are the plan |
| (c) | Neither yet | The pilot has no live payments and no OTP; the steps that need them become manual |

**Recommendation: (a).** The code names Moyasar and Unifonic; the
requirements baseline names Stripe and Twilio — a documented contradiction the
audit recorded (lane 01, R-12). All four providers in the journey manifest are
`NOT_ASSESSED`, so nothing is decided yet. Option (b) is new integration work
against no requirement of the pilot, and option (c) takes away two steps of
journeys the MVP has. Option (a) is the smallest honest choice: the boundaries
exist, the refusals are explicit (`external_dependency_unavailable`, 503, in
both languages), and the pilot does not depend on a credential that does not
exist.

**What acceptance needs from the owner:** accept Moyasar and Unifonic as the
MVP providers, so `REQUIREMENTS_BASELINE.json` and `MVP_JOURNEY_MANIFEST.json`
say the same thing, and the manifest's `NOT_ASSESSED` becomes an accepted
provider with an open credential task (EXT-004, EXT-005). ZATCA needs no
decision — it is the authority — only credentials and a decision about when
the pilot depends on it.

---

## Part 4 — What this document does not decide

- **Who owns the 143 unowned DATA_BACKED screens.** That is the owner's list
  to make; the register can only hold it.
- **Whether the ladder counts runs.** C-3 is a design decision about what
  "verified" means, and it decides how much of the release evidence has to be
  regenerated. It is raised here because M0's done-condition ("no conflicting
  counts") cannot be met while the ladder measures one thing and the release
  proof measures another.
- **The pilot's date, and the staging environment.** DEF-092 (two repository
  secrets) and DEF-091 (Actions never starts) are both the owner's to fix and
  both sit on the path to M4's staging smoke test.
- **Anything about the 2026-11-14 audit's own findings.** This document
  re-measured what it states; where it repeats an audit finding it says so, and
  the audit's lane reports carry the detail.

## Commands used for the numbers in Part 1

```
node -e "…project-control/STATUS.json…MASTER_REGISTRY.json…API_REGISTRY.json…
         mvp/MVP_CAPABILITY_MATRIX_COUNTS.json…mvp/MVP_SCREEN_CLASSIFICATION.json…
         mvp/MVP_JOURNEY_MANIFEST.json…mvp/MVP_GAPS.json…BLOCKERS.json…
         mvp/MVP_BLOCKERS.json…DEFECTS.json…"
node -e "…server/drizzle/meta/_journal.json (160 entries, 0 inversions)…"
npm run check-migrations      # server/  → OK — 160 migrations, tip snapshot 0159 present
npm run audit:rls-coverage    # server/  → 306 tenant tables, 306 covered, 0 failing
npm run typecheck             # server/  → exit 0
```
