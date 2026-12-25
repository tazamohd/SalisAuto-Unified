# Lane briefs

One brief per lane, written to be pasted as the agent prompt. Fill in `<IDs>` with the tasks from the current wave only — never hand a lane its whole list at once.

Every brief ends with the same two sentences, and they are not optional:

> Read `docs/orchestration/AGENT-GUIDE.md` and `AGENTS.md` before starting. Report in the six-line format.

Spawn rule: **one agent per lane, all lanes of a wave in a single message** so they run concurrently. Writing agents get `isolation: "worktree"`. Reviewers and investigators are read-only and share this checkout.

Check the tools before you spawn: `typescript-reviewer`, `salis-db-guard`, `salis-gate-keeper`, `a11y-architect`, `architect`, `react-reviewer` and `code-explorer` have **no write tools**. They review and investigate; they cannot repair. A lane that needs edits goes to a writing agent (`salis`, `build-error-resolver`, `security-reviewer`, `e2e-runner`, `doc-updater`, `salis-marketing`), with the read-only specialist running afterwards on the diff.

---

## Audit reconciliation — 2026-11-14 (read before assigning any wave)

The `audit-2026-11-14/` report set has been read and reconciled against these lanes.
It names **no card in this backlog** — not one `REM-`, `UNF-`, `SAL-`, `FIX-`, `SET-`,
`BOARD-`, `API-` or `LIVE-` id. Map it by subject only. Full reconciliation, including
the nine places its own lanes contradict each other, is in
[RUN-LOG.md](RUN-LOG.md#the-audit-reconciled-against-the-backlog-2026-11-14).

**Seven findings no card covers.** Add them to the lanes shown; they are not optional
extras, two of them outrank most of what is already in Wave 1:

| Card | Finding | Severity | Lane |
|---|---|---|---|
| `N-01` | `POST /accounting/opening-balances` omits the required `journal` and always 422s "No active journal undefined" (`server/src/routes/opening-balances.ts:214`). No server test; the API registry omits the route. | **HIGH, money path** | L2 |
| `N-02` | The ladder's Arabic/RTL/tablet/axe/e2e "verified" rungs derive from the *text* of CI files and from tests merely existing, not from runs (`app/scripts/build-registry.mjs:1320-1404,1478-1517`). Every ladder number in this backlog rests on this. | **HIGH** | L14 |
| `N-03` | Mock transports (payments, messaging, email, push, OBD, ZATCA) accepted with `NODE_ENV=production` (`server/src/integrations/config.ts:38-210`) — the server-side twin of `REM-T05`. | MEDIUM | L12 |
| `N-04` | Bearer tokens in URL *paths* are logged; the serializer strips only the query string (`server/src/logger.ts`). | MEDIUM | L4 |
| `N-05` | Documents always written to local disk even when media uses S3; lost on a multi-instance deploy (`server/src/app.ts:1258-1265`, `storage/documents.ts:127`). | MEDIUM | L2 |
| `N-06` | Server errors English-only at ≥1,209 sites (33 carry `{en,ar}`); the client prints them at 385 sites. L5 owns Arabic app-side only — the server half has no owner. | MEDIUM | L2 + L5 |
| `N-07` | `CAPABILITY_REGISTRY` omits `D-Supplier-Bill-Detail` and `D-Purchase-Order-Detail` (462 against 464). | LOW | L5 |

> **CORRECTION, same day — the table above was written from unverified audit claims.**
> I then checked each card against HEAD (`e5c66b03b4`). **Three of the seven survive.**
> `N-01`'s main fix, `REM-T03` and `REM-T08` were **already closed** by `6cf772c0b6`
> ("post opening balances to MISC", an ancestor of HEAD): `opening-balances.ts:223`
> passes `journal`, `server/` typecheck prints 0 errors, and the `user-access.ts:144`
> catch **throws** rather than returning the default policy. `N-05` and `N-06` are
> **withdrawn** — both are decisions documented in the code (local-disk scope;
> bilingual deliberately reserved for gov-access refusals), so the audit broke its own
> briefing rule 6. `N-03` is overstated: no silent mock fallback exists, only a missing
> refusal when an operator explicitly sets a mock transport in production.
>
> **Still open and worth a lane:** `N-01` residual (the landed fix has no server test
> and is absent from `API_REGISTRY.json`), `N-04` (`REDACT_PATHS` has no `req.url`
> entry), `N-07` (both screen names absent from `CAPABILITY_REGISTRY.json`). `N-02` is
> being measured.
>
> **Do not assign any further card from this audit without checking it at HEAD first.**
> The audit was taken at `1f32e00705`/`805b98d384` and the branch has moved since.
> Full detail: [RUN-LOG.md](RUN-LOG.md#i-was-wrong-about-the-n-cards-the-audit-is-substantially-stale-2026-11-14).

> **Worktree setup needs three symlinks, not two.** A worktree created inside the main
> repository has no `packages/contract/node_modules`, so `zod` resolves upward to the
> root store's different major and typecheck emits ~529 bogus `ZodObject … missing
> _type, _parse` errors. Add `packages/contract/node_modules` alongside the `app/` and
> `server/` ones, and treat no first typecheck in a fresh worktree as a baseline until
> all three exist.

**Two corrections to the lane briefs as written:**

- **Do not spend any lane on a missing `react-router-dom`.** The audit's largest
  app-test cluster does not reproduce at `2e1e8bec37`: one reference under `app/`
  (`vite.config.ts:44`, a dedupe entry) and **254** files importing the declared
  `react-router`. The migration to react-router 7 landed after the audit's HEAD.
- **L3's migration range starts at 0160.** The lineage is now 160 files / 160 journal
  entries, tip `0159_opening_balance_single_entry`, idx contiguous and with zero
  timestamp inversions. The untracked `server/drizzle/drafts/0156_rls_gap_tables.sql`
  has had its number consumed and must be renumbered before promotion.

**Confirmed still open by the audit, with evidence:** `REM-T08` (access policy fails
open), `REM-T03` (one syntax error at `server/tests/ledger-invariants.test.ts:465`
hiding 14 further type errors), `UNF-019`/`UNF-020` (30 FKs + 3 CHECKs `NOT VALID`,
zero `VALIDATE`), `REM-T25` (57 dead screen files), `REM-T26`/`SAL-PARITY` (gates 18
days stale, restore drill now 81 migrations behind tip).

**Closable by re-labelling, not engineering:** `BLK-004` (CRITICAL) and `BLK-013`
(HIGH) are false — seven screens read real APIs. `D-214`..`D-221` are listed both
DECIDED and OPEN in `DECISIONS.md:68-83`.

**Wave 1's repro sweep is redundant.** Audit lane 01 already classified all 21 open
items of the 2026-11-10 position: 3 closed, 6 changed or partial, 12 open.

---

## L0 — Baseline & recovery · 6 tasks

`REM-T00`(P0) `UNF-017`(P1) `UNF-018`(P1) `UNF-025`(P1) `UNF-008`(P2) `REM-T25`(P2)

**Not delegated.** This lane is git metadata, preservation records and deletions — the orchestrator and the repo owner only. `REM-T00` names the authoritative tree that every other task edits; until it is recorded, no lane may start. A read-only agent may *inventory* branches, worktrees, stashes and root fragments and report them; it may not merge, prune, reset, `git clean`, or delete anything.

Owner: repo owner · Agent: none (read-only inventory on request, `haiku`)

---

## L1 — Tooling & CI · 4 tasks

`REM-T01`(P0) `UNF-011`(P0) `UNF-016`(P1) `REM-T24`(P2)

```
TASK <IDs> — restore CI, lockfile and docs tooling.
Lane: L1 — you own .github/workflows/, tools/ci/, tools/docs/ and the "scripts" blocks of app|server|packages/contract package.json. Nothing under src/.
Do: inventory every local module CI and the package scripts invoke, compare against files that exist, and restore the missing ones from reviewed history or rewire to an existing supported equivalent.
Never: create an empty wrapper, delete a job, or weaken a check to make startup succeed. A retired tool is recorded with its replacement.
Verify: node tools/ci/check-package-scripts.mjs; node tools/ci/check-app-gates-wired.mjs; node tools/ci/check-lockfiles.mjs; node tools/docs/check.mjs
Done when: every referenced module exists and CI reaches real assertions instead of MODULE_NOT_FOUND.
```

Agent: `build-error-resolver` · worktree · `sonnet`

---

## L2 — Server compile & suite · 6 tasks

`REM-T03`(P0) `REM-T07`(P0) `REM-T17`(P2) `REM-T23`(P2) `UNF-023`(P2) `UNF-028`(P1)

```
TASK <IDs> — classify and repair server compilation blockers.
Lane: L2 — you own server/src/** and server/tests/**. Not server/drizzle/** (L3 holds it) and not packages/contract/** beyond reading.
Do: trace imports and route registration BEFORE calling any file active. Repair intended code using the existing auth (jose/Argon2), env() access and DB entry points. Remove or exclude genuinely obsolete files through narrow reviewed edits.
Never: add jsonwebtoken or bcryptjs (or any dependency) to satisfy stray code. Never suppress an error with any, @ts-ignore or a non-null assertion.
Note: deleted files currently in the working tree (server/src/auth/jwt.ts, db/migrate.ts, db/seed.ts, routes/diagnostics.ts) are part of this task's classification — do not restore them blindly.
Verify: from server/: npm run typecheck && npm test — tests need Postgres; if none is reachable say so, never claim a pass. From packages/contract/: npm run typecheck && npm test
Done when: zero server TypeScript errors and every implicated file has an active/obsolete/misplaced disposition.
```

Agent: `salis` (writing; `architect` first for `REM-T23`) → `typescript-reviewer` (review) · worktree · `sonnet`

---

## L3 — DB, migrations & contract · 5 tasks

`REM-T02`(P0) `UNF-019`(P1) `REM-T15`(P2) `REM-T16`(P2) `UNF-020`(P2)

```
TASK <IDs> — reconcile migration journals, snapshots and upgrade lineage.
Lane: L3 — you own server/drizzle/**, server/src/db/schema.ts and packages/contract/src/**.
Do: compare SQL, journal, snapshots and git history. Classify each unjournalled file as real history, superseded, duplicate or accidental artifact. Repair lineage while PRESERVING the identity of already-applied migrations. Copy the RLS policy style of migrations 0085/0086.
Migration range: <allocated by REM-T02 — no other task may guess a number>
Never: renumber applied production history, drop data to make a constraint deploy, or add 416 foreign keys because a report listed them — each relationship gets a disposition first.
Verify: from server/: npm run check-migrations; npm run db:snapshot; npm run check-migrations again; npm test
Done when: checker passes, snapshot generation is clean, and a fresh and an upgraded database reach the same schema.
```

Agent: `salis` (writing) → `salis-db-guard` (review) · worktree · `sonnet`

---

## L4 — Security, permissions & isolation · 10 tasks

`UNF-007`(P0) `UNF-026`(P0) `REM-T08`(P1) `REM-T09`(P1) `REM-T10`(P1) `REM-T11`(P1) `REM-T12`(P1) `UNF-012`(P1) `API-010`(P1) `BOARD-062`(P2)

```
TASK <IDs> — make authorization failure behaviour safe.
Lane: L4 — you own server/src/security/**, server/src/auth/** and their tests. Schema or policy changes go through L3's migration range.
Do: distinguish an absent row from a failed read from a corrupt stored value. Make authorization read failures fail CLOSED. Add fault injection for matrix, access-policy and user-grant reads across the role, role_user and assigned models.
Never: restore broader static access on infrastructure failure. Never print, log or echo a secret value — REM-T10 is credential rotation in provider consoles and is not yours to perform.
Verify: from server/: npm run typecheck && npm test; npm run audit:rls-coverage; npm run rbac-lab
Done when: induced read failures cannot broaden access and every access model has a tested behaviour.
```

Agent: `security-reviewer` (+ `salis-db-guard` for RLS) · worktree · `sonnet`

---

## L5 — Design system, navigation & localization · 25 tasks

`SET-001`✋ `SET-002`✋ `SET-003`✋ `SET-004`✋ `REM-T04`(P0) `REM-T06`(P0) `SET-006`(P0) `SET-007`(P1) `SET-010`(P1) `REM-T13`(P1) `REM-T14`(P1) `FIX-001` `FIX-002` `FIX-003` `FIX-005` `FIX-014`(P1) `BOARD-076`(P1) `BOARD-077`(P1) `UNF-022`(P1) `UNF-024`(P1) `BOARD-039`(P2) `BOARD-065`(P2) `LIVE-D08`(P2) `UNF-021`(P3) `SAL-18`(P3)

This lane blocks 140 downstream tasks. It is the highest-value lane in the plan and the one where a wrong shared-component change is most expensive.

```
TASK <IDs> — shared UI, shell/navigation and Arabic completeness.
Lane: L5 — you own app/src/components/**, app/src/styles/**, app/src/data/ar-*.ts, app/src/routes/** and app/src/providers/**. Not app/src/screens/<domain>/** — product lanes hold those.
Do: align shared component contracts (DataTable, Column, Button, PageHeader, States, Select, KPI) with their callers as ONE coherent cluster, not 197 independent edits. Add real Arabic for every missing key including aria-labels and table captions. Replace PendingScreen markers with a real implementation or an honest not-configured state.
Never: hand-edit app/src/data/generated/** (nav.ts, rbac.ts, i18n-coverage.ts) — change the generation input and run npm run registry. Never accept an English fallback as "translated". Never fabricate data to fill a screen.
Verify: from app/: npm run check-i18n; npm run check-ux; npm run check-no-fake; npm run check-tokens; npm run lint:css; npm run lint:a11y; npm run registry; npm run typecheck && npm test
Done when: zero missing literal keys, UX ratchet back to zero missing states, registry reproducible, no new gate violation.
```

Agent: `salis` (writing) → `salis-gate-keeper` + `a11y-architect` (review) · worktree · `sonnet`
Gated: `SET-001/002/003/004` are Product decisions — see [DECISION-GATES.md](DECISION-GATES.md).

---

## L6 — Data provenance & write policy · 4 tasks

`SAL-D1`✋(P1) `REM-T05`(P0) `LIVE-D04`(P1) `REM-T18`(P2)

```
TASK <IDs> — remove fake persistence and restore repository parity.
Lane: L6 — you own app/src/data/http/**, app/src/data/repository/** and app/src/data/useCollection.ts.
Decision you do NOT have: SAL-D1 picks refusal (recommended, the existing contract) or an explicitly labelled temporary write. If it is unrecorded, STOP and report needs_human — do not pick.
Do: once decided, apply it ONCE centrally, then update every caller and every old test that contradicts it. Restore RepositoryError with unsupported semantics for mock create/update/delete/bulk. Make production configuration fail explicitly instead of silently selecting mock persistence.
Never: let a mock write report durable success. Never leave two repository policies in the tree.
Verify: from app/: npm test -- src/data/http/repository.test.ts; npm run check-no-fake; npm run check-production-delivery; npm run check-claims; npm run typecheck
Done when: unsupported mock writes reject, production cannot silently persist in memory only, and parity checks pass.
```

Agent: `salis` (skill `salis-verify`) · worktree · `sonnet`

---

## L7 — Workshop, jobs & approvals · 39 tasks

`FIX-004` `FIX-006` `FIX-007` `FIX-008` `FIX-009` `FIX-010` `FIX-011` `FIX-012`(P1) · `SAL-D2`✋ `SAL-11`(P1) `SAL-08` `SAL-12`(P2) `SAL-22` `SAL-23`(P3) · `API-002` `API-003` `API-004`(P1) `API-043` `API-044`(P2) · `BOARD-004…010` `BOARD-015` `BOARD-042` `BOARD-045` `BOARD-049` `BOARD-066`(P1) `BOARD-028` `BOARD-038` `BOARD-043` `BOARD-044` `BOARD-050` `BOARD-063` `BOARD-067`(P2) · `LIVE-D07`(P2)

```
TASK <IDs> — workshop screens and the estimate/approval lifecycle.
Lane: L7 — you own app/src/screens/workshop/**, workshop-ops/**, quality-control/** and app/e2e/ specs named for them.
Do: confirm each board's route identity against the existing screen BEFORE implementing — several cards are already satisfied. Implement only the remaining gap. One stage vocabulary and one query/selector shared by dashboard, list and detail.
SAL-D2 is decided (2026-12-19): staff may approve or decline a draft or a sent estimate; an expired one may only be declined. The rule lives in the contract's transition table — change it there, not in a screen.
Never: claim that hiding a control enforces a server lifecycle. Technician QC approval must stay disabled with its segregation-of-duties explanation. Invoice arithmetic stays SAR 1,840.00 + 276.00 = 2,116.00.
Verify: from app/: npm run gates && npm run typecheck && npm test
```

Agent: `salis` (skill `salis-frontend`, `tdd-guide` first for SAL-*) → `react-reviewer` · worktree · `sonnet`

---

## L8 — Customers, vehicles & CRM · 25 tasks

`FIX-013`(P1) `SAL-02` `SAL-03`(P1) `SAL-05` `SAL-17`(P2) `API-005` `API-009`(P1) `BOARD-001/002/003/011/012/013/014/029/030/037/048/056/057/058/059/060/074`(P2) `LIVE-D09`(P3)

```
TASK <IDs> — auth/onboarding, customer and vehicle records, leads and feedback.
Lane: L8 — you own app/src/screens/crm/**, registry/**, auth/**, customer-app/**, fleet/**, call-center/** and notifications/**.
Do: normalize lead stage/status/source at the repository boundary using the contract vocabulary, then keep display components defensive as a secondary guard with an intentional fallback, never an exception. Registration consent gets real keyboard-accessible links to /terms-conditions and /privacy-policy, and activating a link must not toggle the checkbox.
Never: show "Lead added" or "rating recorded" for a write that did not durably succeed. Never invent production ULIDs for generated fixtures to simulate persistence.
Verify: from app/: npm run gates && npm run typecheck && npm test
```

Agent: `salis` (skill `salis-frontend`) → `react-reviewer` · worktree · `sonnet`

---

## L9 — Inventory, procurement & suppliers · 11 tasks

`API-031` `API-041`(P2) `BOARD-016/017/018/019/020/051/069/070`(P2) `LIVE-D10`(P2)

```
TASK <IDs> — parts, purchase orders, receiving and supplier surfaces.
Lane: L9 — you own app/src/screens/inventory/**, parts/**, network/** and the supplier portal screens.
Do: trace every displayed supplier metric to a supporting record. A metric with no records behind it is shown as unavailable or explicitly labelled sample — never as a performance claim.
Never: leave 2.4-day delivery / 96% on-time / 98% fulfilment rendering above an empty order list.
Verify: from app/: npm run gates && npm run typecheck && npm test — purchase-order arithmetic stays SAR 100.00 + 15.00 = 115.00.
```

Agent: `salis` (skill `salis-frontend`) → `react-reviewer` · worktree · `haiku` for the inventory pass, `sonnet` for the metric tracing

---

## L10 — Finance, dashboards & reporting · 41 tasks

`BOARD-040` `BOARD-041`(P1) `SAL-07`(P1) `API-001` `API-008`(P1) `API-022/023/024/032…040/045`(P2) `BOARD-021…027` `BOARD-046/047/052/053/054/055/064/068/071/072/073/075`(P2) `LIVE-D01/D02/D03/D11`(P2)

The largest lane. Split it: one agent for invoices/payments/claims, one for dashboards/reports/exports. They do not share files.

```
TASK <IDs> — invoices, payments, claims, dashboards and report exports.
Lane: L10 — you own app/src/screens/finance/**, accounting/**, dashboard/**, bi/**, insurance/** and app/src/components/ui/Charts.tsx.
Do: define ONE lifecycle eligibility function for pay/issue/cancel driven by status and balance, and reuse it in list and detail — paid, cancelled and credited expose neither payment nor cancellation. Give Donut an explicit count formatter so job counts render as integers while financial charts keep currency. Agree one active-job definition and reuse it across executive, BI, workshop reports and the job list.
Never: strip SAR globally. Never let a rejected claim sit inside an "approved and pending" breakdown. Verify applicable ZATCA constraints on any invoice surface you touch.
Verify: from app/: npm run gates && npm run typecheck && npm test; from server/: npm test (needs Postgres)
```

Agent: `salis` (skill `salis-frontend`) → `react-reviewer`; `security-reviewer` for the direct-API refusal assertions in `SAL-07` · worktree · `sonnet`

---

## L11 — Administration, HR & templates · 16 tasks

`SAL-01`(P1) `API-006` `API-007`(P1) `API-021/025/028/029/030`(P2) `BOARD-031…036` `BOARD-061`(P2) `SAL-24`(P3)

```
TASK <IDs> — settings, staff, payroll, knowledge and document templates.
Lane: L11 — you own app/src/screens/admin/**, hr/**, settings/** and support/**.
Do: normalize rows at the repository or presenter boundary so derived arrays like `placeholders` are always valid, through one shared function, before a row reaches table or mobile rendering. Render defensively at the table as a secondary guard.
Never: hide the global error boundary or swallow an exception to make a crash disappear. Never register a placeholder route to satisfy a dead link — remove the link instead (SAL-24 /brand-identity).
Verify: from app/: npm run gates && npm run typecheck && npm test — cover desktop AND mobile render paths, including a created row with no derived fields.
```

Agent: `salis` (skill `salis-frontend`, `tdd-guide` for `SAL-01`) → `react-reviewer` · worktree · `sonnet`

---

## L12 — AI, automation & integrations · 16 tasks

`SAL-D3`✋(P1) `LIVE-D05`(P1) `API-011…020`(P1) `UNF-010`(P1) `API-027` `API-042`(P2) `LIVE-D06`(P2)

```
TASK <IDs> — AI/voice capability status, OBD/OEM/agent status and integration vocabulary.
Lane: L12 — you own app/src/screens/ai/**, integrations/**, emerging/** and the OEM/system-integration admin screens.
Decision you do NOT have: SAL-D3 defines licensed/configured vs sandbox vs runtime-connected vs health-unknown. Without it, do not relabel any status.
Do: once decided, take runtime health from ONE shared source. A configured licence is never rendered as "connected". Without API evidence, health is "unknown". Derive licence status from the expiry date with an agreed timezone boundary.
Never: present an OBD reading, agent count or OEM connection as live while another page says the API is not configured. Never fabricate a provider result; an unconfigured integration returns GovAccessNotConfigured with a localized message.
Verify: from app/: npm run gates && npm run check-claims && npm run typecheck && npm test
```

Agent: `salis` → `security-reviewer` (status-claim review) · worktree · `sonnet`

---

## L13 — Public content, legal & compliance · 13 tasks

`UNF-004`✋(P0) `UNF-006`✋(P0) `REM-T22`✋ `UNF-005`✋ `UNF-009`✋ `SAL-D4`✋(P1) `SAL-13` `SAL-14` `SAL-15` `SAL-16`(P2) `SAL-19` `SAL-20` `SAL-21`(P3)

Mostly gated. Five tasks are legal or compliance sign-off and cannot be delegated. Four are copy-and-routing fixes an agent can do **after** `SAL-D4` records the approved wording.

```
TASK <IDs> — public claims, resources, support and pricing copy.
Lane: L13 — you own app/src/screens/public/** and the matching Arabic catalog entries.
Decision you do NOT have: SAL-D4 approves the capability/audit/resource/support/pricing wording and chooses the / destination per host.
Do: make every claim map to an approved verified capability or carry an explicit qualification. Each resource card's label, href and destination heading must agree. Rename "Live Chat" to the real destination until chat exists. Add Arabic and English together, always.
Never: invent a technical limitation, a fake native download, a chat widget, a case study or a price. Exactly one <main> and one #main-content — the shell owns it (SAL-16).
Verify: from app/: npm run check-claims; npm run gates; npm run typecheck && npm test
```

Agent: `salis-marketing` (copy) + `a11y-architect` (`SAL-16`) · worktree · `sonnet`
Legal/compliance owner (human): `REM-T22`, `UNF-004`, `UNF-005`, `UNF-006`, `UNF-009`

---

## L14 — QA, operations, documentation & release · 20 tasks

`SAL-PARITY`✋(P0) `UNF-001`✋ `UNF-002` `UNF-003`✋(P0) `REM-T26`✋(P0) `QA-001…006`(P1) `REM-T20` `REM-T21`✋ `UNF-013`✋ `UNF-014`✋ `UNF-015`✋ `UNF-027`(P1) `SAL-REGRESSION`(P1) `REM-T19`(P2) `API-026`(P2)

`SAL-PARITY` runs **before each batch**, not once. It records the deployed SHA, hosting target and fixture/API mode, and classifies every finding as current+deployed, deployed-only, current-only or configuration-blocked. A deployed-only finding needs release alignment, not another code change — that distinction saves more wasted work than anything else in this plan.

```
TASK <IDs> — verification lanes and evidence.
Lane: L14 — you own app/e2e/**, project-control/** (never BASELINE.json) and the docs/ registers.
Do: run each lane against the recorded commit. Keep fixture specs separate from writable specs under app/e2e/live/. Prove persistence with a reload AND a fresh browser context, plus a direct server-state read for financial or workflow writes. Run new or changed regressions with --repeat-each=5 before closing a batch.
Never: reuse an older green record for a new commit, quarantine or skip a new regression to get green, point writable specs at the no-API deployment, or call a real government, payment, SMS, WhatsApp or email endpoint. A local pass is not a deployed-SHA pass.
Verify: from app/: npm run smoke; npm run audit-arabic; npm run audit-arabic -- --mobile; npm run golden -- --ratchet; npm run gates; the Playwright a11y/tablet/RTL projects
Done when: required lanes complete with current-commit evidence and every blocked lane is reported as blocked, not as passed.
```

Agent: `e2e-runner` (QA-*, `REM-T20`, `SAL-REGRESSION`), `doc-updater` (`REM-T19`, `UNF-027`) · worktree · `sonnet`
Release owner (human): `REM-T26` signs GO/NO-GO. Any UNCHECKABLE or FAIL gate is a NO-GO.
