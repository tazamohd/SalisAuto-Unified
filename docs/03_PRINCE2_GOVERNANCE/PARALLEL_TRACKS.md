# Parallel tracks: Batches 5–13

**Status:** NORMATIVE · **Owner:** Integrator session on `claude/wonderful-einstein-4y9u3x` · **Scope:** how the remaining batches run as simultaneous Claude Code sessions, and the exact prompt for each session.

Each track session reads this file first. **H.15** holds the common rules, the per-wave tables and the prompt for each track. **H.5–H.13** are the batch specifications those prompts point to. **H.4b** records the state of Batch 4, which is the base.

**If you start before the integrator has pushed a dependency your track needs** (Batch 4 or a Wave A track): build against the contracts described here. Then run `git fetch origin claude/wonderful-einstein-4y9u3x && git merge origin/claude/wonderful-einstein-4y9u3x` whenever the integrator posts a new base, and before your final report. Never rebase or force-push.

This covers Wave B and C sessions started early. Their dependencies arrive via those merges:
- B1, B2 and B3 need A1 and A3; B3 also needs A5.
- C1 should do UX4 and UX5 first, and leave the UX6 file splits until A and B are merged.

### H.4b Batch 4 result (workflow wf_c1edf0a4-73f finished; branches and worktrees survived the restart)
- **Approved by all reviewers:** P, Q, R, S and T.
  - P: 1 commit, migration 0035 org_settings.
  - Q: 1 commit, migration 0036 org status + /platform routes.
  - R: 2 commits, call_logs.
  - S: 5 commits, supplier bills/AP, GET /credit-notes, input VAT; **closes DEF-007**.
  - T: 2 commits, time clock/attendance.
- **Pack U: one open major finding after 2 fix rounds.** The performanceReviews draft edit path (`server/src/staff-writers.ts:232`) does not check who the reviewer is, so a second manager can rewrite another manager's draft. The integrator fixes it: in the `existing` branch, allow only `existing.reviewerId === principal.userId || hasPermission(principal,'performance','a')`, otherwise 403. Add a server test with a second manager.
- **New defect recorded by Q, DEF-010:** superadmin reads through ordinary tenant endpoints are unaudited, and its writes there are audited under its home org. Q graded it P1, which will turn **RB-02 FAIL**. That is honest; keep it and report it. It is queued for Batch 5 as a small pack, or a follow-up.
- **Integration steps**, in order, onto `ad0a37fc`:
  1. Restart Postgres.
  2. Cherry-pick P → Q → R → S → T → U in commit order.
  3. Resolve conflicts:
     - **Fenced append blocks** (`schema.ts`, `app.ts`, `entities/index.ts`, `repository.ts`, `ar-overrides.ts`, `rbac.ts`, `model.mjs`): keep both sides.
     - **Duplicate Arabic keys (TS1117):** keep one copy.
     - **Adjacent "has no data source yet" deletions:** keep both deletions.
     - **`DEFECTS.json`:** keep DEF-010 and DEF-007 closed.
     - **`_journal.json`:** rebuild programmatically for 0035–0040.
  4. Apply the U fix, with a test.
  5. Regenerate: registry → release gates (with DB) → docs generate/check.
  6. Run server vitest, the app checks and the live lane.
  7. Commit, push, and update the PR #50 description.
  8. Launch Batch 5 per H.5.
- The deferred items from packs P, Q, R, T and U are logged into the Batch 13 inputs (H.13).

### H.14 PARALLEL EXECUTION: Batches 5–13 split into simultaneous sessions (user request, 2026-09-26)
The batch definitions H.5–H.13 below remain the specification; this section changes only **how** they run. Instead of one batch after another, the work is cut into **tracks**, one Claude Code remote session per track, running at the same time. This session is the **integrator**.

**Step 0 (this session, first):**
1. Integrate Batch 4 (H.4b) and push `claude/wonderful-einstein-4y9u3x`. That head (call it `BASE-4`) is the common base for every track.
2. `_journal.json` is not pre-seeded. Each track uses only its reserved numbers (table below), and the integrator rebuilds the journal on merge.
3. Launch the six Wave A sessions with `create_session`. Each gets:
   - the same environment;
   - `source_revision` = BASE-4;
   - `outcome_branch` = its track branch;
   - a prompt containing its scope from H.x plus the rules below.

**Wave A: start together on BASE-4 (6 sessions in parallel)**
| Track / session | Scope (from H.x) | Migrations | DEF ids | Why it is independent |
|---|---|---|---|---|
| **A1 Integrations** | Batch 5: V payments, W messaging, X email + S3 storage, Y TOTP/WebAuthn/OIDC | 0041–0044 | DEF-011..019 | new `server/src/integrations/*` files, auth flows |
| **A2 ZATCA Phase 2** | Batch 6: Z1 → Z2 → Z3 → Z4. Z3 reads keys through the existing `integrations/config.ts` env pattern, so it does not wait for A1 | 0045–0047 | DEF-020..029 | new `server/src/zatca/*`; invoices only at issue hook |
| **A3 Domain screens I** | Batch 7 packs with no Batch-5 dependency: AA Finance/BI, AB Procurement, AE Portals, AF Compliance | 0050–0053, 0054–0057, 0066–0069, 0070–0073 | DEF-030..039 | ledger reads, existing collections |
| **A4 Hygiene & coverage** | Batch 11: HY1 retire legacy, HY2 sites, HY3 LFS attrs / chats move, GV1 endpoint tests (tests only) | none | DEF-040..049 | different directories; tests-only server change |
| **A5 Mobile I** | Batch 10: MB1 build + signing CI, MB3 camera/barcode/VIN with web fallback (uploads go through the current media route) | 0090–0091 | DEF-050..059 | `app/android`, `app/ios`, native plugins |
| **A6 Defects** | Batch 13 V11 now: DEF-008 server-side search registries, DEF-009 journal-source unique index, **DEF-010 superadmin cross-tenant audit (P1, clears RB-02)**, pack U/P/T minor findings | 0048–0049 | closes existing | small, surgical |

**Wave B: start when A1 and A3 are merged by the integrator (3 sessions in parallel)**
| Track | Scope | Needs | Migrations |
|---|---|---|---|
| **B1 Domain screens II** | Batch 7 AC, AD (storage), AG (messaging), AH (payments tokens, storage, backups) | A1 | 0058–0065, 0074–0079 |
| **B2 AI & automation** | Batch 8: AI1–AI4 (default triage, AI off by default) | A3 data, A1 storage | 0080–0089 |
| **B3 Mobile II** | Batch 10 MB2 push (to the AH inbox, so it starts once B1's AH lands, or builds the inbox table itself if B1 is late), MB4 store prep | A5, A1 | 0092–0094 |

**Wave C: after all of A and B are merged (2 sessions)**
| Track | Scope | Rule |
|---|---|---|
| **C1 UX quality** | Batch 9, UX1–UX6 | It touches every screen, so it runs only when no other screen work is open. UX6 file splits go last |
| **C2 Docs & governance** | Batch 11 GV2 (manifest, READMEs, broken links, `LEGAL_REVIEW_REQUIRED` sub-processors, `OWNER_ACTIONS.md` roll-up) | Runs after everything has moved |

**Wave D: sequential, this session**
- Batch 12 release certification (RC1 ‖ RC2 ‖ RC3, then RC4).
- Then Batch 13 for what is left: V12/V13 only for items the owner has decided, V14 hardening, V15 coverage. V11 already ran in A6.

**Rules every track session follows** (written into each session's prompt):
1. **Base and branch.**
   - Base: BASE-4.
   - Push only to its own branch `claude/wonderful-einstein-4y9u3x-<track>` (e.g. `-a1-integrations`). Approving this plan grants that permission.
   - Never push to `main` or to the integration branch.
   - Never force-push; history rewrites are for the owner.
   - No PRs of its own: the integrator merges into PR #50.
2. **Pipeline and agent budget.**
   - Same G.2 pipeline inside the session: analyst → coder per pack in its own worktree → db-guard / gate-keeper / security / correctness reviewers → at most 2 fix rounds → verifier.
   - The session runs its own Workflow, capped at about 10 agents at a time.
3. **Shared files: fenced, append-only.**
   - Applies to `schema.ts`, `registry.ts`, `writers.ts`, `rbac.ts`, `entities/index.ts`, `app.ts`, `repository.ts`, the `ar-*.ts` dictionaries and `tools/docs/lib/model.mjs`.
   - Edits go inside `/* ── <track>/<pack> ── */ … /* ── end ── */` blocks.
   - Existing code is never reordered.
   - Before adding an Arabic key, check that it does not already exist in any dictionary.
4. **Generated outputs are never committed.** This covers `project-control/*` generated JSON, `app/src/data/generated/*` and `docs/` generated files. Restore them with `git checkout` before each commit. Only the integrator regenerates.
5. **Journal.** Use only the reserved migration numbers, with `when` = 1791122200000 + (idx−35)·86400000. Append the track's own journal entries only.
6. **Isolated local verification** (CI Actions are blocked by billing):
   - Own Postgres on its own port (A1 5433, A2 5434, … A6 5438).
   - Own `TEST_DATABASE`.
   - Live lane on its own API and preview ports.
   - Must pass: server vitest, app `tsc`, vitest, gates, `lint:css`, `lint:a11y`.
7. **Final report.** The last message lists:
   - commits;
   - migrations used;
   - capabilities wired;
   - open findings;
   - deferred items;
   - [H]/[D] items;
   - integrator notes (shared-file blocks and expected conflicts).

**Integrator loop (this session):**
1. Watch the tracks (`get_session` / `list_events`, with a `send_later` check-in every hour).
2. When a track reports done, fetch its branch and cherry-pick it onto the integration branch. Merge order within a wave is the table order.
3. Resolve fenced conflicts by keeping both sides, and rebuild `_journal.json`.
4. Fix any open major finding myself, with a test.
5. Regenerate: registry → release gates with the DB → docs.
6. Run the full server, app and live suites.
7. Push, and update PR #50.
8. If the track's scope feeds a later wave, message the waiting sessions the new base SHA (`send_message`) so they merge it in.
9. Tell sessions in the same wave about any file one of them is about to change outside its fence.

**Expected effect:** the 9 serial batches become 4 waves: A (6 parallel), B (3), C (2), D (serial). The critical path is A1 → B1 → C1 → D.

### H.15 Session tables and ready-to-paste prompts (user: "accept and auto: just create a table for each section and the prompt for tasks")
**On approval I will:**
1. Integrate Batch 4 and push (Step 0).
2. Commit this section as `docs/03_PRINCE2_GOVERNANCE/PARALLEL_TRACKS.md` on `claude/wonderful-einstein-4y9u3x`, in the same push, so every session can read it.
3. Launch the Wave A sessions myself with `create_session`, or give you the prompts to paste if that tool is unavailable.
4. Integrate each track as it reports done, then launch Wave B, then Wave C, then run Wave D here.

#### Common rules (prepended to every track prompt)
```
You are one track of a parallel build of SALIS AUTO (repo tazamohd/SalisAuto-Unified).
Base: branch claude/wonderful-einstein-4y9u3x (the integrator's head). Read
docs/03_PRINCE2_GOVERNANCE/PARALLEL_TRACKS.md and your batch section in it before starting.
- Create and push ONLY your track branch: claude/wonderful-einstein-4y9u3x-<TRACK>. No PRs,
  no pushes to main or the integration branch, no force-push, no history rewrite.
- Pipeline per pack: analyst (Plan) -> coder (salis, own git worktree) -> reviewers in
  parallel (salis-db-guard for DB/RLS/money, salis-gate-keeper for app/src, general-purpose
  security + correctness, adversarial, file:line + failure scenario) -> max 2 fix rounds on
  CONFIRMED findings -> verifier. Keep ~10 agents at a time.
- Shared files (schema.ts, registry.ts, writers.ts, rbac.ts, entities/index.ts, app.ts,
  repository.ts, ar-*.ts, tools/docs/lib/model.mjs): append-only inside
  /* ── <TRACK>/<pack> ── */ ... /* ── end ── */ fences; never reorder; check an Arabic key
  does not already exist before adding it.
- Use only your reserved migration numbers; journal `when` = 1791122200000 + (idx-35)*86400000;
  append only your own _journal.json entries. Use only your reserved DEF ids.
- Never commit generated outputs (project-control generated JSON, app/src/data/generated/*,
  generated docs): `git checkout` them before each commit. The integrator regenerates.
- Verify locally (CI Actions are blocked): own Postgres 16 on port <PGPORT>
  (PG=/usr/lib/postgresql/16/bin; initdb, roles salis/salis superuser + salis_app/salis_app),
  own TEST_DATABASE; server: TEST_DATABASE=<db> DATABASE_ADMIN_URL=postgresql://salis:salis@localhost:<PGPORT>/postgres
  DATABASE_URL=postgresql://salis_app:salis_app@localhost:<PGPORT>/postgres JWT_SECRET=ci-test-secret npx vitest run;
  app (NODE_ENV unset): npx tsc --noEmit -p . && npx vitest run && npm run gates && npm run lint:css && npm run lint:a11y.
- Never print secrets or personal data. Money is integer halalas. Every tenant table: FORCE RLS
  with the 0001_rls.sql policies; every request through withTenant().
- Anything irreversible, a legal/product decision, or an account/credential: do not do it;
  list it as [H] or [D].
- Finish with a report: commits, migrations used, capabilities wired, tests added, open
  findings, deferred items, [H]/[D] items, integrator notes (fenced blocks, expected conflicts).
Commit trailer: Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

**Ledger ids.** DEF-090..099 are the integrator's. DEF-090 is taken: Batch 4 pack U found that Workshop-Calendar renders invented bay slots (P2, open). Tracks never use this range.

#### WAVE A: start together, right after Batch 4 is pushed
| Track | Branch suffix | Scope | Migrations | DEF ids | PG port |
|---|---|---|---|---|---|
| A1 Integrations | `-a1-integrations` | Batch 5 (H.5): V, W, X, Y | 0041–0044 | 011–019 | 5433 |
| A2 ZATCA Phase 2 | `-a2-zatca` | Batch 6 (H.6): Z1 → Z4 | 0045–0047 | 020–029 | 5434 |
| A3 Domain screens I | `-a3-domain1` | Batch 7 (H.7): AA, AB, AE, AF | 0050–0057, 0066–0073 | 030–039 | 5435 |
| A4 Hygiene & coverage | `-a4-hygiene` | Batch 11 (H.11): HY1, HY2, HY3, GV1 | — | 040–049 | 5436 |
| A5 Mobile I | `-a5-mobile1` | Batch 10 (H.10): MB1, MB3 | 0090–0091 | 050–059 | 5437 |
| A6 Defects | `-a6-defects` | DEF-008, DEF-009, DEF-010 + Batch 4 minors | 0048–0049 | closes existing | 5438 |

**A1 prompt:**
```
[COMMON RULES] TRACK=a1-integrations PGPORT=5433.
Build Batch 5 per PARALLEL_TRACKS.md/H.5, packs in order V, W, X, Y (W before Y: W owns OTP
transport, Y owns flows). Every provider follows server/src/integrations/config.ts
(unconfigured -> honest 503 | mock | live via env credentials only).
V payments: gateway-neutral adapter, Moyasar default [D]; hosted payment/tokenised card;
HMAC-verified webhook, idempotent capture, payment -> GL via accounting/posting.ts; refunds for
credit notes call the gateway. W messaging: Unifonic [D] SMS+WhatsApp for OTP login/approval and
campaigns, delivery webhook, per-number rate limit, Arabic templates. X: SMTP transactional email
(invites, resets, receipts, AR/EN) off the OTP transport; S3-compatible storage for
storage/media.ts (signed URLs, per-tenant prefix, type/size allow-list). Y: TOTP 2FA (encrypted
secrets, recovery codes), WebAuthn/passkeys (@simplewebauthn/server), generic OIDC SSO (PKCE,
per-org IdP, no cross-tenant auto-provisioning).
Contract tests against local HTTP mocks of each provider incl. webhook signatures; unconfigured
503 paths unchanged. Write docs/17_API_INTEGRATION/PROVIDERS.md (env vars, go-live steps).
Deferred: OBD live provider, BNPL.
```
**A2 prompt:**
```
[COMMON RULES] TRACK=a2-zatca PGPORT=5434.
Build ZATCA Phase 2 per H.6, sequential Z1 -> Z2 -> Z3 -> Z4.
Z1: audit legacy/salis-gms ZATCA code; write docs/26_LEGAL_COMPLIANCE/ZATCA_PHASE2_DESIGN.md; UBL 2.1
generator (standard/simplified invoices, credit 381 / debit 383) from the invoice aggregate,
halala-exact totals; validate against vendored XSDs in server/src/zatca/xsd/.
Z2: secp256k1 keys, CSR with ZATCA subject/extensions, canonicalisation, invoice hash, XAdES-BES,
PIH chain over signed XML reusing the Batch-2 per-org sequences (ICV) and org-wide chain;
migrate the existing chain forward so already-issued invoices still verify; Phase-2 QR tags 1-9.
Keys only from env/secrets (integrations/config.ts pattern), never logged.
Z3: per-org CSID onboarding (compliance CSID -> compliance checks -> production CSID), admin-only,
audited; clearance (B2B, synchronous, not shareable until cleared) and reporting (B2C, 24h)
client with a durable retry queue; invoice states pending_clearance/cleared/reported/rejected
joined into the invoice transition table.
Z4: local Fatoora mock; e2e issue -> sign -> clear/report -> QR decode -> chain verify; opt-in
script for the real sandbox. Signatures verified by an independent verifier in tests.
[H]: tax adviser sign-off, real onboarding OTP.
```
**A3 prompt:**
```
[COMMON RULES] TRACK=a3-domain1 PGPORT=5435.
BLK-013 wave 2 part I per H.7, packs AA, AB, AE, AF (in that order for integration).
Screen recipe: migration -> schema.ts table (FORCE RLS) -> contract Zod entity + transition table
-> registry.ts CollectionDef + writer -> rbac.ts module -> wire the screen (replace GapCard),
loading/error/empty states, Arabic strings -> server tests (tenant isolation, RBAC refusal) ->
component test -> live e2e where it writes.
AA Finance/BI (16 screens): read endpoints derived from journal_lines/accounts with period
filters (only Budget gets a table); tests reconcile with the trial balance.
AB Procurement/parts (9): Purchase-Agent screens, auto-reorder rules -> DRAFT requisitions
(never auto-approved), Parts-Availability, Parts-Marketplace over parts-network collections.
AE Portals (~10): client-portal profile/reminders/review-chat, portal dashboard/comms, vendor
portal, remaining technician-portal screens; customer/supplier scope enforced by RLS.
AF Compliance (6): Compliance, ISO, Environmental, Safety incidents, Calibration, Contracts.
Business values you would have to invent -> org configuration + [D].
```
**A4 prompt:**
```
[COMMON RULES] TRACK=a4-hygiene PGPORT=5436.
Batch 11 per H.11, packs HY1, HY2, HY3, GV1 (GV2 docs runs later in wave C, not here).
Before removing anything, prove it is unreferenced (CI, docs links, registries, vercel.json
files, netlify.toml).
HY1: remove apps-v2/, legacy/erp-scaffold, legacy/gms-design-system and their CI jobs; write the
archive-tag commands for the owner [H]; keep legacy/salis-gms (ZATCA port is running in parallel).
HY2: keep site/ and sites/salisco-next (still deployed); delete sites/salisco, app/salisco,
app/fitness-landing, sites/design-studies; fix deploy-hostinger.yml (drop the debug step,
stale sl-cl-ne reference, gate on CI); canonical salisauto.app in sitemap/robots.
HY3: .gitattributes LFS tracking for audits/video-series, project/spec-shots, project/2 binaries
(new commits only; the history migration goes into the owner runbook); move chats/ ->
docs/99_ARCHIVE/design-chats/ with links fixed; root npm workspaces ONLY if app, server and contract
build and test identically and Vercel's app/ build is unaffected, else report and skip.
GV1: server tests only, driving endpoint path coverage to >=80% (money and stock writes first,
then auth, then reads). A bug found gets its own fix plus a test.
```
**A5 prompt:**
```
[COMMON RULES] TRACK=a5-mobile1 PGPORT=5437.
Batch 10 per H.10, packs MB1 and MB3 (MB2 push and MB4 store prep come in wave B).
Signing material is never committed; builds read CI secrets and without them produce unsigned
debug artifacts.
MB1: Android signingConfigs from env, versionCode/Name from tag/run number; iOS signing via env;
bundle id com.salisauto.app unchanged; CI jobs "Mobile / Android" and "Mobile / iOS" on main +
manual dispatch only.
MB3: camera capture for walkaround/damage photos (existing media upload route), barcode scanning
for parts via a maintained Capacitor plugin, VIN scan + checksum validation; web fallback (file
input / manual entry) covered by e2e; AR/EN permission rationale strings; update
native-build.ts claims only to what is installed (check-native gate).
[H]: developer accounts, keys into GitHub secrets.
```
**A6 prompt:**
```
[COMMON RULES] TRACK=a6-defects PGPORT=5438.
Close these ledger defects in project-control/DEFECTS.json. Each gets closedAt, closedBy and a
resolution, plus a test that fails before the fix.
- DEF-010 (P1): superadmin reads via ordinary tenant endpoints must be audited, and its writes
  audited under the TARGET org without leaking into the home org's audit log.
- DEF-008: Vehicles, Estimates, Technicians and Fleets registries search server-side (q + paging);
  the vehicle-owner and invoice-customer pickers become server-searched comboboxes; tests use
  more rows than one page.
- DEF-009: partial unique index on journal_entries(org_id, source, source_id) WHERE source IS NOT
  NULL AND deleted_at IS NULL; verify the existing data first; test that the DB refuses a
  duplicate posting.
- DEF-090 (P2): Workshop-Calendar renders invented bay slots. Derive the grid from appointments/job cards
  that carry a bay and a time, or show an honest gap state; a component test pins that no literal slot renders.
Also fix these Batch 4 minors:
- AdvancedSettings modal description untranslated.
- The superadmin branch picker must pin org.
- Stale demo-mode copy in Settings/AdvancedSettings and the SystemSettings timezone comment.
- VATSettings "Input VAT: Not modelled" card must use the real input VAT.
- payables paidOn bounds: not before billDate, not in the future.
- TechnicianPortalProfile attendance strip needs an error branch.
```

#### WAVE B: launched when A1 and A3 are integrated
| Track | Branch suffix | Scope | Needs | Migrations | DEF ids | PG port |
|---|---|---|---|---|---|---|
| B1 Domain screens II | `-b1-domain2` | Batch 7: AC, AD, AG, AH | A1 | 0058–0065, 0074–0079 | 060–069 | 5439 |
| B2 AI & automation | `-b2-ai` | Batch 8 (H.8): AI1–AI4, default triage | A1, A3 | 0080–0089 | 070–079 | 5440 |
| B3 Mobile II | `-b3-mobile2` | Batch 10: MB2, MB4 | A5, A1 | 0092–0094 | 080–089 | 5441 |

**B1 prompt:**
```
[COMMON RULES] TRACK=b1-domain2 PGPORT=5439.
BLK-013 wave 2 part II per H.7, packs AC, AD, AG, AH, using the same screen recipe as A3.
AC workshop ops A:
- Service-Bay, QC, Checklist, Walkaround (photos via A1 storage), Templates, Tires, Storage,
  Loaners, Live-Tracking.
AD workshop ops B:
- VIN decoder (offline WMI/VDS), Health monitoring, OBD hub (the provider stays
  unconfigured/mock, stated honestly), Towing ×2, Video-Estimates (storage), OEM subscriptions.
- Routing optimiser: deterministic, no external maps.
AG CRM/loyalty:
- Loyalty ×2: an append-only integer points ledger; redemption reverses.
- Referral.
- Marketing automation and Appointment reminders, both via A1 messaging.
- Chat.
AH customer app + admin remainder:
- Wallet: A1 payment tokens only, no card data.
- Orders, Marketplace, and a Notifications in-app inbox (B3 push attaches to it).
- Backup ×2 surfaces the drill results, owner-only.
- Data import/export: CSV with validation and a dry run.
- Templates, Document-Management (storage), Franchise, Globalization, Tools, Sales-Guide.
```
**B2 prompt:**
```
[COMMON RULES] TRACK=b2-ai PGPORT=5440.
Batch 8 per H.8 with the default triage table. Load the claude-api skill before writing model code
and use its current model ids.
AI1: one assistant surface (AI-Chatbot, AIAssistant and AI-Service-Advisor redirect to it) whose
tools call the existing API as the signed-in user; it drafts, and never commits a financial or
stock write without a human confirm. ModelSettings/PromptLibrary: per-org on/off (default OFF),
consent, token budget, AR/EN templates; every output stored with its template id and model and
labelled AI-generated.
AI2: deterministic recommenders (parts, assignment/scheduling) and statistical prediction
(maintenance, diagnostics, inventory); the LLM only explains.
AI3: damage assessment produces an advisory draft only; an event -> condition -> action automation
engine whose actions are limited to notify/assign/create-draft, with an org kill switch, audited.
AI4: reclassify the 4 deferred screens and remove the 3 deleted ones everywhere.
Guardrails: key from env (unconfigured -> 503); PDPL opt-in and sub-processor recorded; minimal
personal data in prompts. Mocked model client in tests plus safety evals: refuse cross-tenant,
refuse approve/pay, confirm before writes.
```
**B3 prompt:**
```
[COMMON RULES] TRACK=b3-mobile2 PGPORT=5441.
Batch 10 MB2 + MB4 per H.10.
MB2: @capacitor/push-notifications; a device_tokens table (own-scope RLS) with register/unregister;
FCM HTTP v1 + APNs providers on the unconfigured/mock/live pattern; one event -> inbox (B1 AH)
+ push per user preference; if AH is not merged yet, build against the inbox contract in
PARALLEL_TRACKS.md and say so. Opt-in prompt in Arabic; no personal data in the payload.
MB4: fastlane metadata AR/EN, Playwright screenshots at device sizes, privacy labels / data-safety
answers derived from what the app actually collects (A1/B2 sub-processors),
docs/22_PORTALS_CHANNELS/MOBILE_RELEASE.md. Submission is [H].
```

#### WAVE C: launched when all of A and B are integrated
| Track | Branch suffix | Scope | PG port |
|---|---|---|---|
| C1 UX quality | `-c1-ux` | Batch 9 (H.9), integrator order UX4 → UX5 → UX1 → UX2 → UX3 → UX6 | 5442 |
| C2 Docs & governance | `-c2-docs` | Batch 11 GV2 | 5443 |

**C1 prompt:**
```
[COMMON RULES] TRACK=c1-ux PGPORT=5442.
Batch 9 per H.9. Re-measure every baseline from project-control/MASTER_REGISTRY.json first; every
gain must be visible to the registry and ratcheted in BASELINE.json.
- UX4: clear the axe contrast nodes within the brand palette; keyboard/focus order, labels, live
  regions.
- UX5: success states on every write flow; the remaining error/empty states.
- UX1/UX2: tablet layouts by domain; tablet e2e checks real layout.
- UX3: Arabic sweep at 390px and 1280px.
- UX6 last: RBAC modules for screens without one; split files over 1,000 LOC along existing seams
  with no behaviour change; remove zustand.
```
**C2 prompt:**
```
[COMMON RULES] TRACK=c2-docs PGPORT=5443.
Batch 11 GV2 per H.11:
- Complete DOCUMENTATION_MIGRATION_MANIFEST.md.
- Turn thin folder READMEs into real indexes.
- Fix every broken link.
- Add all sub-processors from A1/B2/B3 to LEGAL_REVIEW_REQUIRED.md.
- Write docs/03_PRINCE2_GOVERNANCE/OWNER_ACTIONS.md, rolling up every open [H]/[D] item across
  all tracks with status.
node tools/docs/check.mjs must pass.
```

#### WAVE D: this session, serial
| Step | Scope |
|---|---|
| D1 | Batch 12 (H.12): RC1 ‖ RC2 ‖ RC3, then RC4 certification run; the report states the exact blockers |
| D2 | Batch 13 (H.13) remainder: V12/V13 only for items the owner has decided, V14 hardening, V15 coverage (V11 already done in A6) |

#### Integrator loop (this session)
- A track is merged only after it reports done.
- Order within a wave follows the table.
- Each merge: cherry-pick → keep both fenced blocks → rebuild the journal → fix open majors with a test → regenerate the registry, gates and docs → full server, app and live suites → push → update PR #50.
- Waiting sessions are sent the new base SHA.
- An hourly `send_later` check-in covers every running track.

### H.5 Batch 5 (queued by the user, 2026-09-25): S5 integrations; starts after Batch 4 is integrated and pushed
**Principle.** Every provider follows the existing `server/src/integrations/config.ts` pattern (`unconfigured` | `mock` | `live`):
- **Live mode** is built against the provider's documented API and switched on only by env credentials. No credentials are ever committed.
- **Contract tests** run against a local HTTP mock that reproduces the provider's documented request and response shapes, including webhook signatures.
- **Default behaviour stays the same:** `unconfigured` still answers an honest 503, so demo and CI behave exactly as today.

Vendor-neutral where possible. Where a vendor must be named, the Saudi-market default below is used and marked **[D]** for owner confirmation.

Migrations reserved: 0041 V, 0042 W, 0043 X, 0044 Y.
| Pack | Work | Default choice | Depends on | Reviewers |
|---|---|---|---|---|
| **V — Payments** | S5-T4: gateway adapter with hosted payment / tokenized card; webhook with HMAC signature verification and idempotent capture; payment → GL posting; refunds call the gateway for Batch 3 credit notes | **Moyasar [D]** (mada, Apple Pay, STC Pay, SAR). Adapter interface stays gateway-neutral so HyperPay can drop in | Batch 2 (mandatory idempotency), Batch 3 L | db, security, correctness |
| **W — Messaging** | S5-T3: SMS + WhatsApp live transport for OTP login/approval and campaigns; delivery-status webhook; per-number rate limit; Arabic templates | **Unifonic [D]** (already named in code) | — | security, correctness |
| **X — Email & storage** | S5-T2: transactional email for invites, resets and receipts through a generic SMTP adapter, with AR/EN templates and nothing riding the OTP transport any more. S5-T1: S3-compatible object storage for `storage/media.ts` (signed URLs, per-tenant key prefix, content-type/size allow-list) | SMTP (any provider); S3 API (any in-region S3-compatible store) | — | security, correctness |
| **Y — Strong auth** | S5-T5: TOTP 2FA (enrol/verify/recovery codes, secrets encrypted at rest with a key from env). S5-T6: WebAuthn/passkeys (registration + authentication, challenge storage). S5-T7: generic OIDC SSO (auth code + PKCE, per-org IdP config, no auto-provisioning across tenants) | `@simplewebauthn/server`; any OIDC IdP | Batch 3 N (auth store) | security, db, gate, correctness |
| Deferred, not in this batch | S5-T8 OBD live provider, S5-T9 BNPL | need a vendor decision **[H/D]** | — | — |

**Contention:** Y touches `server/src/auth/*`, and so did Batch 3 N, so Y is based on the post-Batch-4 head. W and Y both touch OTP delivery: W owns the transport, Y owns the flows. Integrate W before Y.

**Exit criteria:**
- Every provider has `live` mode plus contract tests against a local mock.
- The unconfigured 503 paths are unchanged.
- Webhook signature tests pass.
- Full suites green.
- A new `docs/17_API_INTEGRATION/PROVIDERS.md` (NORMATIVE) lists env vars and the go-live steps per provider.
- Pushed to the same PR.

### H.6 Batch 6 (queued by the user, 2026-09-25): S6 ZATCA Phase 2 (Fatoora integration); starts after Batch 5 is integrated and pushed
**What Phase 2 requires**, which every pack reads first:
- **Standard (B2B) invoices** must be *cleared* by ZATCA synchronously before they are shared.
- **Simplified (B2C) invoices** must be *reported* within 24h.
- **Each invoice is a UBL 2.1 XML** carrying the invoice counter value (ICV), the previous invoice hash (PIH) and a UUID.
- **It is signed** with an ECDSA secp256k1 key under a CSID the taxpayer obtains through onboarding (a CSR plus an OTP from the Fatoora portal, then compliance checks, then a production CSID).
- **The invoice hash** is SHA-256 over the canonicalized XML, excluding the signature, extensions and QR.
- **The signature** is XAdES-BES.
- **The Phase-2 QR** adds tags 6–9: hash, signature, public key, and the certificate's signature for simplified invoices.

**Reuse:**
- Batch 2 F's per-org sequences become the **ICV**.
- Batch 2 F's org-wide hash chain becomes the **PIH** (the chain must hash the signed XML, not the current ad-hoc field set). Migrate the existing chain forward without breaking already-issued invoices.
- Batch 3 L's credit notes map to type 381, and debit notes to 383.

Migrations reserved: 0045 Z1, 0046 Z2, 0047 Z3.
| Pack | Work | Depends on | Reviewers |
|---|---|---|---|
| **Z1 — Port study + UBL XML** | S6-T1: audit the `legacy/salis-gms` ZATCA code and write `docs/26_LEGAL_COMPLIANCE/ZATCA_PHASE2_DESIGN.md` covering what is reusable and what is wrong. S6-T2: UBL 2.1 generator for standard/simplified invoices and credit/debit notes from the invoice aggregate (seller/buyer party, VAT category codes, line and document totals in SAR with the halala-exact rounding the contract uses). Schema validation against the published UBL/ZATCA XSDs, vendored under `server/src/zatca/xsd/` | — | db, correctness |
| **Z2 — Cryptography + QR** | S6-T3: key generation (secp256k1), CSR with ZATCA's required subject/extension fields, canonicalization, invoice hash, XAdES-BES signature, and a PIH chain over signed XML (migration 0045 adds the XML/hash/ICV/UUID columns). S6-T6: Phase-2 QR tags 1–9. Private keys are only ever read from the secrets manager/env, encrypted at rest, and never logged | Z1 | security, db, correctness |
| **Z3 — Onboarding + clearance/reporting** | S6-T4: CSID onboarding flow (compliance CSID → compliance invoice checks → production CSID), per org, as an admin-only endpoint set with audit rows (migration 0046 for credentials metadata; secrets out of the DB). S6-T5: clearance/reporting client with a durable retry queue (migration 0047), invoice states `pending_clearance` / `cleared` / `reported` / `rejected` joined into the Batch 3 invoice transition table, ZATCA warnings/errors stored and shown, and B2B invoices not shareable until cleared | Z2, Batch 5 secrets pattern | security, db, correctness |
| **Z4 — Sandbox suite** | S6-T7: a local mock of the Fatoora endpoints (compliance, production CSID, clearance, reporting) that reproduces the documented request/response and error shapes. An end-to-end test from issue → sign → clear/report → QR decode → hash chain verify, in CI. Plus an opt-in manual script to run against the real ZATCA developer sandbox with owner-provided OTP/credentials | Z3 | correctness, security |
| **[H]** | S6-T8: tax adviser sign-off; the first real onboarding OTP from the owner's Fatoora portal | Z4 | — |

**Contention:** Z1 → Z2 → Z3 → Z4 are sequential (a pipeline). Z1's design doc and XSD vendoring can overlap with the start of Z2's key/CSR work, which only touches new files under `server/src/zatca/crypto/`.

**Exit criteria:**
- XML validates against the XSDs.
- Signatures verify with an independent verifier in tests.
- The sandbox mock e2e is green in CI.
- Invoices already issued keep verifying (the chain migrated forward).
- `LEGAL_REVIEW_REQUIRED` markers remain where legal sufficiency is claimed.
- Pushed to the same PR.

### H.7 Batch 7 (queued by the user, 2026-09-25): S8, BLK-013 wave 2 (domain screens); starts after Batch 6 is integrated and pushed
Same screen recipe as H.4 (migration → RLS table → contract entity + transitions → registry/writer → RBAC → wire screen → states + Arabic → tests), and the same delimited-block rule for shared files. Migrations reserved: 0050–0079, allocated 4 per pack in table order (AA: 0050–0053, AB: 0054–0057, …).

**Derived, not stored:** screens that are views over existing data (finance/BI, KPIs) get **read endpoints computed from the ledger and documents**, not new tables. They must reconcile with the trial balance in tests.
| Pack | Screens | Depends on | Reviewers |
|---|---|---|---|
| **AA — Finance/BI (16)** | Cash-Flow-Statement, Budget-Management (a new budgets table), Capital/Liabilities/Assets-Management, Loss-Account (P&L), Partners-Current-Account, Profit-Analysis, Customer-LTV, KPI-Dashboard, Business-Intelligence(+Dashboard), Business-Heatmaps: all read from `journal_lines`/accounts, with period filters | Batch 3 M (full GL coverage) | db, correctness, gate |
| **AB — Procurement/parts (9)** | Purchase-Agent Tasks/Delivery/Price-Compare/Tracking/Reports, Parts-Auto-Reorder + Automated-Reordering (reorder rules → draft requisitions, never auto-approved), Parts-Availability, Parts-Marketplace (over the existing parts-network collections) | Batch 3 J (PO/requisition transitions) | db, security, gate, correctness |
| **AC — Workshop ops A (9)** | Service-Bay-Dashboard, Quality-Control, Vehicle-Checklist, Digital-Vehicle-Walkaround (photos via Batch 5 storage), Service-Templates, Tire-Management, Vehicle-Storage, Loaner-Vehicles, Live-Service-Tracking | Batch 5 X (storage) | db, gate, correctness |
| **AD — Workshop ops B (8)** | VIN-Decoder (offline WMI/VDS decoding, no paid API), Vehicle-Health-Monitoring, Diagnostics-OBD-Hub (reads OBD readings; live provider still mock/unconfigured, stated honestly), Towing-Assistance/Services, Video-Estimates (storage), OEM-Software-Subscriptions, Routing-Optimizer (deterministic scheduling heuristic, no external maps) | Batch 5 X | db, gate, correctness |
| **AE — Portals (~10)** | Client-Portal Profile/Reminders/Review-Chat, Portal-Dashboard, Portal-Communications, Vendor-Supplier-Portal, remaining Technician-Portal Parts/Documentation/Software. Customer and supplier scope enforced by RLS (`app.customer_id` / supplier scope) | Batch 4 T | security, db, gate, correctness |
| **AF — Compliance/quality (6)** | Compliance-Management, ISO-Quality-Management, Environmental-Compliance, Safety-Incidents, Equipment-Calibration (over equipment/warranties), Contract-Management | — | db, gate, correctness |
| **AG — CRM/loyalty (6)** | Customer-Loyalty + Loyalty-Program (points ledger: append-only, integer points, redemption reverses), Referral-Program, Marketing-Automation (campaign triggers via Batch 5 W), Appointment-Reminders (scheduled via W), Chat | Batch 5 W | db, security, gate, correctness |
| **AH — Customer app + admin remainder (~12)** | CustomerApp Wallet (payment methods via Batch 5 V tokens; **no** stored card data), Orders, Marketplace, Notifications (in-app inbox; push arrives in S11). Admin: Backup ×2 (surface Batch 3 O drill results, owner-only), Data-Import-Export (CSV import with validation + dry run; export reuses the audited export), Templates, Document-Management (storage), Franchise-Management, Globalization-Layer, Tools, Sales-Guide | Batch 5 V/X, Batch 3 O | security, db, gate, correctness |

**Contention and order:**
- Every pack writes the shared files inside its own delimited block.
- Integrator cherry-pick order: AA → AH.
- The registry and docs are regenerated once, at the end.
- If a pack's screen turns out to need a product decision (e.g. loyalty point value, marketplace commission), the pack builds the mechanism with the value as org configuration and lists it as **[D]**. It does not invent a business rule.

**Exit criteria:**
- BLK-013 falls from ~100 to the AI/automation remainder (~23) plus any **[D]**-blocked screens.
- Finance screens reconcile to the trial balance in tests.
- Full suites and live e2e green; `docs:check` passes.
- Pushed to the same PR.

### H.8 Batch 8 (queued by the user, 2026-09-25): S9, BLK-013 wave 3 (AI & automation); starts after Batch 7 is integrated and pushed
**S9-T1 triage, the recommended default** (the owner can override before the batch starts; the batch reads the triage from this table):
| Decision | Screens | Implementation |
|---|---|---|
| **Build: one AI assistant** | AI-Chatbot, AIAssistant, AI-Service-Advisor → one assistant surface (the other routes redirect to it) | LLM with **tenant-scoped tools that call the existing API as the signed-in user** (same RBAC and RLS; no direct DB access). It suggests and drafts (estimate lines, customer messages, job notes); **it never commits a financial or stock write without a human confirm** |
| **Build: AI admin** | ModelSettings, PromptLibrary | Per-org AI on/off (default **off**), data-use consent, monthly token budget, prompt templates (AR/EN) |
| **Build: recommenders** | Smart-Parts-Recommender + Smart-Parts-Recommendations (merge), Smart-Assignment + AI-Scheduling (merge) | Deterministic scoring over job history, technician skills and stock first. The LLM only explains the ranking. Every suggestion is shown with its reason and is overridable |
| **Build: predictive** | Predictive-Maintenance, Predictive-Diagnostics, Smart-Inventory-Forecasting | Statistical (mileage/interval rules, DTC recurrence from OBD readings, moving-average/seasonal demand). No LLM needed. Advisory only |
| **Build: vision (advisory)** | Smart-Damage-Assessment | Photo (Batch 5 storage) → model describes the visible damage → a *draft* estimate note a human must accept. Labelled as AI-generated |
| **Build: automation engine** | WorkflowBuilder, AutomationRules | Event → condition → action engine over domain events. Actions are limited to notify/assign/create-draft; no action can approve, pay or post. Every run is audited; an org-level kill switch |
| **Defer** (reclassified as reference with an honest "planned" card) | Voice-Commands, Dynamic-Pricing, Intelligent-Price-Optimizer, ML-Fraud-Detection | Pricing and fraud decisions need a business policy and labelled data first **[D]** |
| **Delete** (registry and route removed) | Neural-Network-Prediction, Emerging-Technologies, NextGen-Technologies | Marketing pages with no product function |

**Guardrails, which every pack must satisfy and reviewers check:**
- Agents load the `claude-api` skill before writing model code, and use the current model IDs from it.
- The provider key comes from env/secrets only; unconfigured means an honest 503, as with the Batch 5 providers.
- **PDPL:** org opt-in is required. The model provider is recorded as a sub-processor (`LEGAL_REVIEW_REQUIRED`). Prompts carry the minimum personal data (no national IDs; phone/email masked unless the task needs them).
- Per-org token budget and rate limit.
- Every AI output is stored with its prompt-template id and model, and is shown as AI-generated.
- Tests use a mocked model client (deterministic fixtures) plus eval cases for the assistant's tool-use safety: it must refuse cross-tenant requests, refuse to approve/pay, and ask for confirmation before writes.

Migrations reserved: 0080–0089.
| Pack | Work | Reviewers |
|---|---|---|
| **AI1 — Assistant + AI admin** | Assistant surface, tool registry mapped to existing endpoints, confirmation protocol, ModelSettings/PromptLibrary, budgets, audit of AI outputs | security, db, gate, correctness |
| **AI2 — Recommenders + predictive** | Parts recommender, assignment/scheduling, maintenance/diagnostics prediction, inventory forecasting (deterministic cores, optional LLM explanation) | db, gate, correctness |
| **AI3 — Vision + automation** | Damage assessment (advisory draft), workflow/automation engine with safe action set, kill switch, audit | security, db, gate, correctness |
| **AI4 — Triage housekeeping** | Reclassify the 4 deferred screens, remove the 3 deleted ones from the registry/routes/translations, update docs and the capability registry; BLK-013 recount | gate, correctness |

**Exit criteria:**
- **BLK-013 = 0** open product capabilities, or only the explicitly deferred **[D]** ones, reported as such.
- The assistant safety evals pass.
- AI is off by default everywhere.
- Full suites and live e2e green; `docs:check` passes.
- Pushed to the same PR.

### H.9 Batch 9 (queued by the user, 2026-09-25): S10 UX quality pass; starts after Batch 8 is integrated and pushed
All counts below are re-measured from `project-control/MASTER_REGISTRY.json` at batch start; the numbers here are the 2026-09-25 baseline. **Every improvement must be measured by the registry and ratcheted** in `project-control/BASELINE.json`, so it cannot regress. No pack may claim a fix the registry does not see.
| Pack | Work | Measure (baseline → target) | Reviewers |
|---|---|---|---|
| **UX1 — Tablet A** | `md:`/`lg:` layouts for app-surface screens in domains finance, workshop, inventory, procurement, crm (data-backed first); the tablet assertion in `e2e/tablet.spec.ts` checks real layout (no horizontal scroll, multi-column where designed), not just rendering | tabletVerified 4 → all screens in these domains | gate, correctness |
| **UX2 — Tablet B** | Same for hr, admin, portals, customer-app, auth, public | tabletVerified → 100% of product screens | gate, correctness |
| **UX3 — RTL & mobile verification** | Browser sweep of every product route in Arabic at 390px and 1280px: mirrored icons, logical spacing, number/date formatting (Arabic-Indic vs Latin per preference), truncation; fix what it finds; the registry records the result per screen | rtl VERIFIED 1 → 100%; mobile PARTIAL 278 → 0 | gate, correctness |
| **UX4 — Accessibility** | Clear the 57 ratcheted axe colour-contrast nodes (27 on customer-portal) **within the brand palette** (adjust token shades, not new hues); keyboard/focus order, form labels and live regions for async states; per-screen a11y status in the registry from the axe run | axe baseline 57 → 0; a11y MISSING 435 → 0 | gate, correctness |
| **UX5 — Success & error states** | A consistent success state (toast plus inline confirmation, bilingual) on every write flow; the remaining error/empty states on data-backed screens | success 0 → every write flow; error/empty gaps on data-backed screens → 0 | gate, correctness |
| **UX6 — RBAC & code health** | An RBAC module for the 165 screens without one (screen → module mapping in the contract; the route guard enforces it; server permissions unchanged); split oversized files (`repository.ts`, `Dashboard.tsx`, `feature/Inventory.tsx`, `network/Procurement.tsx`, `ReportSuite.tsx`, `crm/Crm.tsx`, `PartsNetwork.tsx`) along existing seams with no behaviour change; remove unused `zustand` | NO_RBAC_MODULE 165 → 0; no hand-written file >1,000 LOC | security, gate, correctness |

**Contention:**
- UX1 and UX2 split by domain folder. UX3 fixes only RTL/mobile defects in files UX1/UX2 do not own; if it finds one in a UX1/UX2 file, it reports it to the integrator rather than editing.
- UX6's file splits run **last** (after UX1–UX5 are cherry-picked), rebased on their result, because splits conflict with everything.
- Integrator order: UX4 → UX5 → UX1 → UX2 → UX3 → UX6.

**Exit criteria:**
- The registry shows the targets above.
- The ratchet baselines are updated to the new floor.
- Golden paths, the a11y sweep, the Arabic render sweep and live e2e are green.
- Pushed to the same PR.

### H.10 Batch 10 (queued by the user, 2026-09-25): S11 mobile; starts after Batch 9 is integrated and pushed
**Principle:** signing material (keystore, certificates, provisioning profiles, FCM/APNs keys) is **never committed**. Builds read it from CI secrets. Without secrets they produce *unsigned* debug artifacts, so CI stays green in forks and PRs. `app/src/screens/native/native-build.ts` claims are updated only to what is actually installed; the `check-native` gate enforces this. Migrations reserved: 0090–0094.
| Pack | Work | Reviewers |
|---|---|---|
| **MB1 — Build & signing** | S11-T1: Android `signingConfigs` from env (`ANDROID_KEYSTORE_BASE64`, alias, passwords), `versionCode`/`versionName` derived from the git tag/run number; iOS signing via fastlane `match`-style env or manual profile env; bundle id `com.salisauto.app` unchanged. S11-T2: CI jobs `Mobile / Android` (ubuntu: `npm run build` → `cap sync android` → `./gradlew assembleRelease` or `assembleDebug` without secrets; upload AAB/APK artifact) and `Mobile / iOS` (macos runner: `cap sync ios` → `xcodebuild` archive; unsigned without secrets), both running only on `main` + manual dispatch to control runner cost | security, correctness |
| **MB2 — Push notifications** | S11-T3: `@capacitor/push-notifications`; a server `device_tokens` table (RLS own-scope, migration 0090) and register/unregister endpoints; a notification service with FCM HTTP v1 + APNs providers following the Batch 5 unconfigured/mock/live pattern; wire it to the Batch 7 in-app notification inbox (one event → inbox + push per user preference); opt-in prompt with Arabic copy; no personal data in the push payload (id + generic text, details fetched after open) | security, db, gate, correctness |
| **MB3 — Camera & scanning** | S11-T4: camera capture for walkaround/damage photos (to Batch 5 storage), barcode scanning for parts (ML Kit / AVFoundation via a maintained Capacitor plugin), VIN scan (barcode on the VIN plate/door jamb + OCR fallback, then validated by the Batch 7 VIN decoder's checksum); web fallback = file input / manual entry; permission rationale strings in AR/EN in `Info.plist` and the Android manifest; native-claims updated | security, gate, correctness |
| **MB4 — Store readiness** | S11-T5 (prep only): store listing metadata AR/EN (fastlane `metadata/` structure), screenshot generation via Playwright at device sizes, privacy nutrition labels / Google data-safety answers derived from what the app actually collects (cross-checked against the Batch 5/8 sub-processors), and a `docs/22_PORTALS_CHANNELS/MOBILE_RELEASE.md` runbook. **Submission itself is [H]**: developer accounts, legal entity (LEGAL_REVIEW_REQUIRED item 1), review answers | correctness, security |

**Contention:**
- MB2 and MB3 both edit `capacitor.config.ts`, native manifests and `native-build.ts`, with plugin entries in separate delimited blocks. MB1 owns the Gradle/Xcode build settings.
- Integrator order: MB1 → MB2 → MB3 → MB4.

**Exit criteria:**
- The Android and iOS CI jobs produce artifacts (unsigned without secrets).
- The push contract tests pass against the mock FCM/APNs.
- Scanning has a web fallback tested in e2e.
- `check-native` is green with updated claims.
- Pushed to the same PR.

**Owner [H]:**
- Apple Developer and Google Play accounts.
- Upload keys into GitHub secrets.
- Firebase project.
- Store submission.

### H.11 Batch 11 (queued by the user, 2026-09-25): S12 repo hygiene + S13 governance/coverage; starts after Batch 10 is integrated and pushed
**Principle:**
- Anything irreversible is prepared, not executed: repository deletions, history rewrite, LFS migration of history, Vercel/Netlify/Replit teardown, and branch deletion on the remote.
- Each such item gets an exact runbook and an **[H]** entry.
- In-tree moves and deletions are fine, because git keeps them recoverable.
- Nothing is archived without first confirming it is unreferenced by CI, docs links, the registries, and deployed configs (root `vercel.json`, `app/vercel.json`, `sites/*/vercel.json`, `netlify.toml`).
| Pack | Work | Reviewers |
|---|---|---|
| **HY1 — Retire in-tree legacy** | S12-T1:<br>- Tag and document `archive/apps-v2`, `archive/legacy-erp-scaffold`, `archive/legacy-gms-design-system` (the tag itself is **[H]**, pushed by the owner; the pack writes the command).<br>- Remove those three directories and their CI jobs.<br>- Update `docs/unification/*` and the README layout table.<br><br>S12-T2 (conditional): archive `legacy/salis-gms` **only if** Batch 6 Z1 recorded the ZATCA port as complete; otherwise leave it and say so | correctness, security |
| **HY2 — Sites consolidation** | S12-T4:<br>- **[D] default:** keep `site/` (live via Hostinger) as the one Salisco site.<br>- Delete `sites/salisco`, `app/salisco`, `app/fitness-landing` and `sites/design-studies` (`app/public/2030` is canonical).<br>- Keep `sites/salisco-next` only if a Vercel project still builds it (the CI report shows `saleisco-com` deploys from `sites/salisco-next/site`, so it **stays**, and `site/` vs `salisco-next` becomes an explicit **[D]** in the report).<br><br>S12-T5: fix `deploy-hostinger.yml` (remove the debug step, correct the stale `sl-cl-ne` reference, SFTP host resolution) and gate it on CI like Pages.<br><br>S12-T6: canonical domain `salisauto.app` in sitemap/robots/canonical links | correctness, gate |
| **HY3 — Repo weight & tooling** | S12-T8:<br>- `.gitattributes` + Git LFS tracking for `audits/video-series/**`, `project/spec-shots/**` and `project/2/**` binaries, for new commits.<br>- The history `git lfs migrate` goes into the owner runbook (folded into the dump purge, per E.0 rule 3).<br><br>S12-T9: root npm workspaces for `app`, `server`, `packages/contract`, with the CI `npm ci` steps updated. **Only if** all three still build and test identically, and it does not break Vercel's `app/` root builds. Otherwise report and skip.<br><br>S12-T10: move `chats/` → `docs/99_ARCHIVE/design-chats/` and dedupe the loose `docs/*.md` against the numbered folders (redirect stubs, links updated, `docs:check` green).<br><br>Remove the `apps-v2`-only tooling from `project/` references | correctness |
| **GV1 — Endpoint test coverage** | S13-T4: drive down the path-unmatched endpoints. Order: money and stock writes first, then auth, then reads; server tests only, no production-code changes unless a test finds a bug (fixed with its own test). Target ≥ 80% of 545+ endpoints matched; the gap-report number is the measure | db, correctness |
| **GV2 — Docs completion** | S13-T5:<br>- Complete `DOCUMENTATION_MIGRATION_MANIFEST.md` section by section.<br>- Replace the 33 thin folder READMEs with real indexes.<br>- Fix the 48 broken legacy links.<br>- Update `LEGAL_REVIEW_REQUIRED.md` with everything Batches 5–10 added (sub-processors: payments, SMS, email, storage, AI, push).<br>- Add a `docs/03_PRINCE2_GOVERNANCE/OWNER_ACTIONS.md` roll-up of every open **[H]/[D]** item across all batches, with status. | correctness |
| **[H] (runbooks only)** | S12-T7 deletions of ~15 old repos, the Replit app, the Netlify site/DNS, 3 idle Vercel projects, ~40 stale `claude/*` branches. S13-T1 requirements baseline (BA + stakeholders). S13-T2 legal items. S13-T3 market research | — |

**Contention:** HY1 and HY3 both edit `ci.yml`, in different jobs. HY2 owns `deploy-*.yml`. GV2 runs last, because it links to everything moved. Integrator order: HY1 → HY2 → HY3 → GV1 → GV2.

**Exit criteria:**
- The repo has no in-tree duplicate products.
- CI runs only live code.
- Endpoint coverage ≥ 80%.
- 0 broken doc links.
- One owner-actions roll-up exists.
- Pushed to the same PR.

After Batch 11 only **S14 release certification** remains, and it is mostly [H]: an external pen test, UAT with a pilot workshop, and the go-live runbook.

### H.12 Batch 12 (queued by the user, 2026-09-25): S14 release certification; starts after Batch 11 is integrated and pushed
**Principle:**
- Certification is a **measurement, not a claim**. Every item either produces evidence the release gates read, or is an **[H]** sign-off recorded with a name and date.
- Agents never mark a human sign-off as done.
- The batch ends with `release-gates.mjs` run for real, and it reports whatever it finds.
| Pack | Work | Reviewers |
|---|---|---|
| **RC1 — Security verification** | S14-T2 prep plus in-house testing:<br>- An automated DAST baseline (OWASP ZAP baseline/API scan in CI against the live-lane API and app, with triaged false positives recorded).<br>- A dependency and licence audit (`npm audit` + a licence allow-list).<br>- An adversarial test sweep that re-attacks every earlier security fix: switch-role, RLS cross-tenant, OTP reuse, idempotency replay, CSRF on the refresh cookie, metrics exposure, webhook signatures, AI assistant tool abuse.<br>- `docs/19_SECURITY/PENTEST_SCOPE.md` for the external tester (scope, test accounts per role, rules of engagement).<br>- **[H]** the external penetration test and its report; findings become DEF entries. | security, correctness |
| **RC2 — UAT kit** | S14-T3:<br>- A pilot-workshop UAT pack in AR/EN: 23 golden-path scripts rewritten as step-by-step human test cases with expected results.<br>- A seeded, anonymised UAT tenant generator (synthetic data only).<br>- A feedback-capture route into `DEFECTS.json` (triage template).<br>- A UAT exit report template.<br>- **[H]** running UAT with a real workshop and signing the exit report. | gate, correctness |
| **RC3 — Go-live readiness** | S14-T4:<br>- `docs/29_OPERATIONS_DEVOPS/GO_LIVE_RUNBOOK.md`: cutover steps, DNS, the Batch 3 O migrate-on-deploy, smoke checks, rollback per component (app, API, DB restore from the drill), comms, and a hyper-care week.<br>- `ON_CALL.md`: severity → response times from the DEFECTS policy, escalation, alert routes from the Batch 3 O metrics.<br>- A re-run of the backup/restore drill against a production-like dataset size, with timing recorded as RTO/RPO evidence.<br>- A load test (k6 or autocannon) on the top 10 endpoints at a target concurrency, with results in `project-control/LOAD_TEST.json`.<br>- **[H]** go/no-go meeting. | security, db, correctness |
| **RC4 — Certification run** | S14-T1/T5:<br>1. Refresh every register: registry, golden paths, BASELINE, DEPENDENCIES, RISK_REGISTER review, FINDINGS/DEFECTS triage.<br>2. Run `release-gates.mjs` with the live suite and drill.<br>3. Regenerate the docs.<br>4. Produce `docs/30_RELEASE_CERTIFICATION/CERTIFICATION_REPORT_<date>.md` from the gate output: every gate with its evidence, every open DEF, every unsigned **[H]** item.<br><br>**Only if** 14/14 gates PASS **and** every [H] sign-off is recorded: set `productionReady`, draft the release notes and prepare the `v1.0.0` tag command. Tagging is **[H]**. Otherwise the report states exactly what blocks certification | correctness |

**Order:** RC1 ‖ RC2 ‖ RC3, then RC4 last.

**Exit criteria (honest by construction):**
- The certification report is generated from measured evidence.
- If any gate is not PASS, the batch still succeeds; its deliverable is the precise blocker list.
- It never says "certified" unless the gates do.

**Owner [H] summary for release:**
- External pen test.
- UAT with a pilot workshop.
- Go/no-go.
- The `v1.0.0` tag.
- Every earlier [H] item: repo privacy/purge done, rotations, PDPL filing, billing, branch protection, hosting, provider accounts, store accounts, legal sign-offs.

### H.13 Batch 13 (queued by the user, 2026-09-26): post-release v1.1 (hardening + everything deferred); starts after Batch 12
Scope is exactly what earlier batches **deferred or recorded**, re-read from the sources of truth at batch start:
- `DEFECTS.json` (open DEFs);
- the **[D]** items the owner has since decided;
- the `deferred` lists returned by Batch 4–12 packs;
- the Batch 12 certification report's blocker list.

Nothing new is invented. Anything still undecided stays **[D]** and is reported, not built.
| Pack | Work | Reviewers |
|---|---|---|
| **V11 — Open defects** | Fix every open DEF at P2/P3, each closed with resolution evidence. As known today: DEF-008 server-side search on the remaining registries; DEF-009 the unique index on journal-entry sources; plus any DEF that Batches 4–12 or UAT/pentest add | per defect |
| **V12 — Deferred integrations** | Built only for items the owner has decided: OBD live provider (S5-T8), BNPL Tabby/Tamara (S5-T9), any SSO/social provider not done in Batch 5. Same `integrations/config.ts` unconfigured/mock/live pattern and contract tests | security, correctness |
| **V13 — Deferred AI screens** | Built only for items the owner has decided: Voice-Commands, Dynamic-Pricing, Intelligent-Price-Optimizer, ML-Fraud-Detection. Pricing and fraud need a written policy and labelled data first, so without them the screens stay reference-only | security, db, gate, correctness |
| **V14 — Production hardening from real usage** | Driven by Batch 3 O metrics, Batch 12 load test and hyper-care findings:<br>- Slow-query fixes with justified indexes, each backed by an `EXPLAIN` in the PR.<br>- N+1 removal.<br>- Bundle and route-level code-split budgets.<br>- SLOs and alerts written into `ON_CALL.md`.<br>- A quarterly restore-drill schedule. | db, correctness |
| **V15 — Tech debt & coverage** | Drive endpoint test coverage from ≥80% toward ≥95%. Resolve the drizzle meta snapshots (DF: stale since 0021) by regenerating a baseline snapshot. Remove any code superseded during Batches 4–12. Refresh the `docs:check` warnings list to zero where feasible | correctness |

**Exit criteria:**
- No open P0/P1/P2 defects.
- Every **[D]** item is either built or explicitly recorded as declined.
- The release gates stay 14/14.
- Pushed as the v1.1 PR.

