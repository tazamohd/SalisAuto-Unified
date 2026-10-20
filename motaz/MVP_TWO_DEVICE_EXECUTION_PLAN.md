# SALIS AUTO: Two-Device MVP Execution Plan

Prepared 2026-10-06, Asia/Riyadh. This is an execution plan, not a release certificate. Tasks below are planned, not marked complete. No source changes, commits, deployments, or purchases are authorized by this document itself.

## 1. Outcome and Scope

The approved repository plan names three complete journeys:

1. GP-MVP-01: individual registration and OTP, vehicle, garage discovery, booking, estimate, approval, tracking, invoice, payment, service history.
2. GP-MVP-02: appointment, check-in, inspection, diagnosis, estimate, approval, job card, technician assignment, parts, repair, quality control, invoice, payment, delivery.
3. GP-MVP-03: parts requirement, RFQ, supplier quotation, comparison, garage PO/supplier SO, delivery, goods receipt, inventory, supplier bill, accounts payable.

Supplier procurement is in scope. Insurance, fleet expansion, full payroll, emerging/next-generation technology, broad ownership renaming, marketing expansion, and unrelated redesign are outside the critical path unless a demonstrated dependency makes them necessary. Preserve their existing work.

Internal/mock-provider completion establishes engineering evidence only. A production pilot needs actual evidence for its required provider operations, or an explicitly approved alternative operating mode. Agents cannot waive this distinction.

## 2. Verified Starting Point

- Local checkout: C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified.
- Current HEAD observed: e1b6f988959087441bd15ecd7f13c3a4efb56bea, feat/rbac-matrix.
- git remote -v returned no configured remote in this checkout.
- Dirty tree includes deleted skill files and .claude/settings.local.json; preserve and disposition separately.
- Local app/package.json still declares Capacitor ^8.5.0 and Vitest ^3.2.7. Claude's reported dependency fixes are not established as integrated here.
- Checked-in MVP evidence still says 19/23 golden paths; later supplied QA report says 23/23 with workers=1. Neither a stale ledger nor a peer report is sufficient for candidate certification.
- Claude's supplied report describes a different baseline, a new 0077 migration, and one unmapped server failure despite fourteen mapped gates passing.
- Earlier tool smoke checks verified host Copilot and Z.AI Coding Plan inference. Docker Desktop worked; standalone sbx v0.47.0 was installed but requires its own sign-in.
- Device B has 32 GB RAM according to the user. Device A specs and physical identity are unconfirmed. Installation on the current machine does not prove installation on the Dell.

## 3. Devices and Ownership

| Role | Device A: current control machine | Device B: 32 GB Dell |
| --- | --- | --- |
| Main responsibility | Conductor, integration, security review, owner decisions | Independent validation, builds, browser evidence, bounded frontend work |
| Tools | Codex conductor; Copilot/OpenCode implementation; Claude specialist review | GLM/OpenCode QA; Antigravity frontend; Docker; GitHub Actions dispatch after authorization |
| Initial concurrency | One source-writing owner plus conductor | One heavy validation job plus one light reviewer |
| Storage | Separate local integration and task worktrees outside OneDrive | Independent local clone and QA/frontend worktrees outside OneDrive |
| Database | Dedicated development DB, never the QA reset target | Dedicated disposable PostgreSQL 16 QA instance and storage |
| Release authority | Human owner approves commits, merge, deployment and sign-off | Supplies independent evidence; cannot certify its own changes |

Swap physical roles if inventory shows the Dell is the current machine. Keep the responsibility split. If Device A is weak, move implementation to the Dell and pause heavy QA while builds run; CPU/RAM measurements decide concurrency.

Starting resource policy on the Dell: one browser suite, one database-reset suite, no large local LLM during validation. Start Docker/WSL at an 8-12 GB memory budget if measurements support it. Leave headroom for Windows, editors and Chromium. Do not change global WSL limits while another job is running. Increase concurrency only after measuring memory, CPU and elapsed time on the same candidate.

## 4. Source Transfer Between Devices

1. Preserve the current dirty state and existing stashes before creating the candidate. Never use automatic stash/drop/clean/reset as a transfer mechanism.
2. Verify the intended remote from the account/repository, then configure it only after its identity is confirmed. A stale origin/main ref is not a live remote.
3. Transfer reviewed committed source through the private remote after explicit commit/push approval. Record the full SHA on both devices.
4. Until approval, use a Git bundle for committed baseline history plus a reviewed binary-capable patch and manifest for intended uncommitted/new files. Include hashes and explicit new-file inventory; never copy the whole user profile or .env.
5. Device B checks out the specified SHA, applies only the assigned patch into its own isolated candidate checkout, and compares file hashes/diff identity.
6. Install dependencies independently on each device. Never transfer node_modules, symlinks, running databases, credentials or generated caches.
7. Git clone/worktree isolation controls source. Separate DB containers/databases control test isolation. Neither replaces the other.

## 5. Task Board

Owner abbreviations: C = Codex conductor; I = Copilot/OpenCode implementation; Q = GLM independent QA; F = Antigravity/frontend owner; S = Claude/security specialist; H = human owner/operator. Each task has exactly one accountable owner; reviewers contribute without sharing its writing directory.

### Stage 0: Establish Safe Parallel Work

| ID | Task and starting location | Owner/device | Depends on | Completion evidence |
| --- | --- | --- | --- | --- |
| T01 | Inventory both devices: host label, RAM, CPU, free SSD, OS, Node/npm/Git, Docker, browsers and coding tools. | C/A, Q supplies B inventory | None | Redacted inventory for A and B; physical roles confirmed. |
| T02 | Preserve shared-tree changes, stash list and migration inventory; inspect server/d.key without outputting contents. | C/A | T01 | Recovery manifest and explicit d.key disposition; unexplained/non-empty key blocks commits. |
| T03 | Freeze the three journeys and define minimal required platform/technician/admin/provider behavior using project-control/mvp/COMPLETE_EXECUTION_PLAN_2026-10-06.md. | H/A | T01 | Approved scope and acceptance list; supplier journey retained. |
| T04 | Create ownership board and isolated integration/backend/frontend/QA worktrees; record base SHAs and path boundaries. | C/A | T02 | One writer per worktree; non-overlapping file owners. |
| T05 | Confirm repository identity and establish approved history/patch transfer between A and B. | C/A | T02,T04 | B reproduces the exact baseline SHA and assigned patch hashes. |
| T06 | Prepare Dell PostgreSQL 16 QA instance, non-superuser application role, disposable DB, client binaries and OpenSSL. | Q/B | T01,T05 | Reachability; role lacks superuser/BYPASSRLS; binary versions; secret-free env manifest. |
| T07 | Verify coding subscriptions actually usable on each required device. Command Code/OpenCode first; defer extra purchases pending quota need. | H/A | T01 | One bounded inference per activated provider; renewal/limits recorded; no automatic paid fallback. |
| T08 | Set evidence folders, test scheduler and compact handoff format on both machines. | C/A | T04,T05 | Durable run IDs; one DB-reset suite per target; artifact-transfer checksums. |

Exit: preserved state, identical baseline available on both devices, owned worktrees, safe QA environment. T07 must not delay product work when existing tools are usable.

### Stage 1: Reconcile Candidate and Make Validation Decidable

| ID | Task and starting location | Owner/device | Depends on | Completion evidence |
| --- | --- | --- | --- | --- |
| T09 | Compare local e1b6f988 baseline, Claude 261416e7 history and supplied Sprint A patch. Verify exact refs, ancestry, file diffs and reachable branch divergence. | I/A | T05 | Integration decision and reviewed inclusion list; no blind merge of divergent history. |
| T10 | Reconcile 0077 collision and all migration/journal/snapshot entries. Preserve applied migrations; choose a forward migration after the actual candidate tip. | I/A | T09 | check-migrations, snapshot/schema parity, upgrade-path test and push FK RESTRICT test. |
| T11 | Integrate dependency security fixes in app/package.json and lockfile, then verify app/build compatibility. | I/A | T09 | Audits satisfy unchanged RB-09 policy; typecheck, tests, build; intentional lockfile diff. |
| T12 | Review project-control/release-gates.mjs cascade replay. Test schema/table/constraint identity, unresolved cascades and valid DROP+ADD. | I/A | T10 | Positive and negative scanner tests; historical cascade cannot be falsely cleared. |
| T13 | Make complete-suite execution finish reliably and certification fail closed on suite failure, missing files/reports/shards. Keep selectors/minima unchanged. | I/A | T06,T09 | Reproduce one unmapped failure; fix verified cause; discovery equals execution; negative certification tests. |
| T14 | Validate Windows ACL protection in server/tests/deploy-migrate.test.ts and OpenSSL/PG_BIN resolution. Retain POSIX checks. | Q/B | T06,T09 | Windows success and deliberately insecure ACL rejection; localized/inherited principals covered; Linux checks independently run. |
| T15 | Reproduce typecheck on clean per-package installs. Resolve missing contract dependencies and any actual candidate errors. | Q/B | T09,T11 | npm ci in contract/server/app where lockfiles exist; zero typecheck errors; exact commands and installation state. |
| T16 | Obtain first independent complete candidate validation and classify each failure. | Q/B | T10-T15 | Full logs and exit codes; all discovered tests accounted for; no fabricated PASS. |

Exit: one reviewable candidate and reliable validation. Candidate SHA changes require a new manifest. Focused tests run after edits; full suites run at integration checkpoints, not after every tiny change.

### Stage 2: Minimum Platform and Security Dependencies

| ID | Task and starting location | Owner/device | Depends on | Completion evidence |
| --- | --- | --- | --- | --- |
| T17 | Correct MVP attribution for customer-app/website, platform required/reference split, and minimum mechanics versus payroll. Start in app/scripts/build-registry.mjs and project-control/mvp. | I/A | T03,T09 | Scope entries map to real screens/endpoints; counts reconcile; no behavior refactor solely for ownership labels. |
| T18 | Verify organization type, branch, users/membership and onboarding persistence. Implement only missing journey prerequisites. | I/A | T03,T16 | Real DB persists setup; unauthorized org/branch changes rejected. |
| T19 | Verify person/customer/vehicle linkage, organization-owned CRM boundaries and cross-party visibility/consent. | I/A | T18 | Reload persistence; cross-org private records inaccessible; correlation does not transfer ownership. |
| T20 | Resolve rbac_matrix self-scope decision and test matrix grants, loader behavior, roles-permissions persistence and audit. | S/A | T18 | Explicit product/security decision; rbac-matrix-enforcement and customer-self-scope evidence. |
| T21 | Verify customer-app/profile and user-settings persistence and privacy. | F/B | T19,T20 | Saved profile/settings survive reload; mobile/Arabic and unauthorized-change tests. |
| T22 | Verify media containment and documents/uploads on Windows; review existing media-windows-paths work before editing. | I/A | T09 | Traversal rejection, valid uploads, and Windows media/document tests on B. |
| T23 | Rotate exposed DB/JWT credentials and update incident/rotation evidence; reconcile DEF-001 residual-history and notification action status. | H/A with S review | T02 | Actual reset evidence, old credentials/tokens rejected where applicable; decisions/filing status truthful; no secrets in logs. |
| T24 | Verify OTP/reset/file/payment/webhook security and tenant guards needed by all journeys. | S/A | T19,T20,T22,T23 | Negative tests: expiry, replay, unauthorized operations, cross-tenant access and audit integrity. |

Exit: minimum platform supports all journeys securely. Defer broad taxonomy/ownership refactors when they do not change these acceptance results.

### Stage 3: Customer and Complete Garage Journeys

| ID | Task and starting location | Owner/device | Depends on | Completion evidence |
| --- | --- | --- | --- | --- |
| T25 | Verify registration, OTP, login, profile and account recovery with configured provider mode. | F/B | T21,T24 | Real API-backed lifecycle; safe unconfigured state; failed/expired OTP and reset cases. |
| T26 | Verify vehicle claim, garage discovery, booking/request and authoritative appointment linkage. | I/A | T19,T25 | Customer request creates correct garage-owned appointment; status/reload/cancellation and visibility tests. |
| T27 | Verify inspection/diagnosis and media linkage; server/src/routes and workshop screens. | I/A | T22,T26 | Persisted inspection links customer/vehicle/job; upload retry does not create corrupt/orphan state. |
| T28 | Verify estimate totals, expiry, OTP/signature, partial approvals and invoice mapping. Start estimates.ts, estimate-otp.ts and estimate lifecycle tests. | I/A | T24,T27 | Server-computed totals; approved lines only; terminal-state mutation rejected; audit and customer visibility. |
| T29 | Verify technician profile/skills, assignment, workload/time, job execution and inventory consumption. | I/A | T20,T28 | Technician allowed operations work; consumption occurs exactly once; stock and time persist. |
| T30 | Verify mandatory QC, delivery/signature and service history. Start delivery.ts, quality-control and technician screens. | F/B | T29 | Invalid QC bypass rejected by server; history and delivery visible after reload. |
| T31 | Verify customer invoice/payment/refund/accounting linkage. Start payments.ts and invoice-payment-flow/payment-idempotency tests. | I/A | T28,T29 | Duplicate payment/webhook cannot double-post; amounts reconcile; refunds and balances correct. |
| T32 | Author/run GP-MVP-01 and GP-MVP-02 against the actual API/DB, English/Arabic, desktop/mobile, failure/retry cases. | Q/B | T25-T31 | Persisted record IDs, reload proof, state transitions, browser logs/screenshots; fixture-only success excluded. |

Exit: customer-to-garage and full garage cycle are connected and independently proved. A customer portal serial pass alone is not proof of the entire journey.

### Stage 4: Supplier and ERP Journey

| ID | Task and starting location | Owner/device | Depends on | Completion evidence |
| --- | --- | --- | --- | --- |
| T33 | Verify supplier organization/membership and permitted request visibility. Start portal-supplier.test.ts and supplier portal screens. | I/A | T18-T20 | Supplier sees permitted requests only; buyer/seller private records remain isolated. |
| T34 | Verify parts requirement -> RFQ -> quotation -> comparison. | I/A | T29,T33 | Linked persisted records; quote revisions and permissions correct. |
| T35 | Verify acceptance -> buyer PO and seller SO linkage. | I/A | T34 | Separate ownership; invalid/duplicate acceptance rejected; correct cross-system references. |
| T36 | Verify delivery -> goods receipt -> stock movements. Start inventory-receiving.spec.ts and relevant server inventory tests. | I/A | T35 | Duplicate receipt cannot duplicate stock; quantities and movement history reconcile. |
| T37 | Verify supplier bill/AP, customer receipt/refund, VAT and balanced posting. Start supplier-bills.test.ts and finance/inventory integrity tests. | I/A | T31,T36 | PO/receipt/bill match; journals balance; no orphan financial rows or unauthorized posting. |
| T38 | Author/run GP-MVP-03 across buyer and supplier tenants. | Q/B | T33-T37 | Complete real API/DB journey, negative visibility tests, duplicate/retry cases, Arabic/mobile coverage. |

Exit: all three approved journeys pass. Existing code is verified first; only demonstrated gaps become implementation tickets.

### Stage 5: External Dependencies and Operating Readiness

Start T39 and account acquisition in parallel with Stage 1; finish required integrations before staging acceptance. Code boundaries can be assessed without credentials.

| ID | Task and starting location | Owner/device | Depends on | Completion evidence |
| --- | --- | --- | --- | --- |
| T39 | Audit ZATCA, Moyasar, Unifonic, email, object storage, Wathq and map/discovery behavior. Split code/account/sandbox/live status in one register. | Q/B | T03,T05 | Exact implementation locations; required pilot operations identified; no live labels without transaction/log proof. |
| T40 | Acquire required accounts, credentials, sender/domain/merchant approval and define pilot operating mode for each provider. | H/A | T03,T39 | Owner/action/date; provision through secrets management; blockers visible before final validation. |
| T41 | Verify OTP/SMS and required email/WhatsApp messaging. | I/A | T25,T40 | Actual required sends/delivery evidence; expiry/rate/retry tests; unavailable channels do not appear successful. |
| T42 | Verify payment transaction/webhook/refund and ZATCA sandbox/onboarding workflows as required by the chosen pilot. | I/A | T31,T37,T40 | Signed/replay-safe callbacks, reconciliation and actual provider receipts; sandbox and live kept distinct. |
| T43 | Verify durable media storage, backup storage, map/discovery mode and Wathq/manual verification policy where approved. | I/A | T22,T39,T40 | Persistence/retrieval/permissions; manual verification never masquerades as provider verification. |
| T44 | Establish build identity, structured logs, request/DB/provider errors, uptime and one real alert destination. | I/A | T16 | Injected safe failure reaches operator; secrets redacted; release/build identity visible. |
| T45 | Execute backup/clean restore drill plus app startup and critical journey-data checks. | Q/B | T06,T37,T43 | Fresh RB-12 evidence; restored row/journal/RLS checks; measured RPO/RTO against owner-approved targets. |
| T46 | Prepare privacy/security decision records, legal review queue, support escalation, role training and onboarding/import procedure. | H/A | T03,T23,T39 | Actual owner/security actions; legal review by qualified owner; sample import reconciles and support contact works. |

Exit: pilot-required integrations and operations have evidence. Optional integrations can remain explicitly disabled only when approved scope and journey behavior allow it. No regulatory waiver is inferred by an agent.

### Stage 6: Candidate Certification and Controlled Pilot

| ID | Task and starting location | Owner/device | Depends on | Completion evidence |
| --- | --- | --- | --- | --- |
| T47 | Freeze a reviewed candidate and transfer it to B/staging with source/patch/build hashes and provider mode manifest. | C/A | T32,T38,T41-T46 | Source identity matches everywhere; no unexplained dirty source; commit/merge/deploy approval requested only after reviewable result exists. |
| T48 | Run full server/app suites, migrations, typechecks, audits, build and canonical release gates on candidate. | Q/B | T47 | Complete discovered file/test inventory; zero failures/missing reports; all required gates PASS. |
| T49 | Run declared golden paths through canonical runner with workers=1; regenerate STATUS/GOLDEN_PATHS/gates from the candidate run. | Q/B | T48 | Counts and evidence agree; no stale fixture-derived claim substituted for GP-MVP-01..03 evidence. |
| T50 | Verify Arabic/RTL, accessibility, desktop/mobile/tablet and critical states against real API staging. | Q/B | T47 | Core screens readable/operable; no blocking overlap, untranslated action or permission mismatch. |
| T51 | Run defined load/recovery checks: provider timeout, duplicate callback, DB interruption, retry, rollback and alert. | Q/B | T44,T47 | Owner-approved budgets met; integrity preserved; rollback and recovery evidence. |
| T52 | Review P0/P1 ledger, incident/provider/evidence register and obtain actual owner/security/RS5 signatures. | H/A | T48-T51 | No open release P0/P1; signatories name exact candidate and evidence; NOT CERTIFIABLE otherwise. |
| T53 | After pilot approval, onboard one garage and one supplier; run actual customer and procurement journeys under supervision. | H/A, Q/B evidence | T52 | Real operating records, training/support proof, feedback and incident register; no public deployment without approval. |
| T54 | Fix pilot blockers, rerun affected and required certification checks, expand pilot only after approval, then decide production launch. | C/A | T53 | Updated source-bound evidence and go/no-go; remaining P2 explicitly dispositioned; launch approval and post-MVP backlog. |

## 6. Exact Validation Command Templates

Run in isolated candidate checkout. Commands are separate steps, not one shell chain. Capture exit codes and logs. Install only in that checkout. Prefer npm ci when the corresponding lockfile exists; do not update locks merely to install missing dependencies.

```powershell
# In packages/contract
npm ci
# In server
npm ci
npm run typecheck
npm run check-migrations
npm test
# In app
npm ci
npm run typecheck
npm test
npm run build
npm run gates
npm run check-bundle
npm run check-sw
# In repo root
node tools/docs/check.mjs
node project-control/release-gates.mjs
```

Load database/JWT/PG_BIN/OpenSSL environment from protected local configuration without printing it. Check that DB host/port are actual observed values; localhost:55432 on one machine does not establish the same port on the other. Keep application and migration/admin identities separate.

The current app e2e:live npm script uses POSIX inline environment syntax, so Windows must set the environment explicitly:

```powershell
# In app; live API/database harness must already be configured.
$env:SALIS_E2E_LIVE = '1'
npx playwright test --project=live --workers=1
```

For canonical golden evidence, configure app/scripts/golden-paths.mjs to select the validated one-worker setting through its supported interface, then run npm run golden. First inspect the runner: do not assume npm run golden -- --workers=1 forwards to Playwright. Direct npx Playwright runs diagnose failures but do not automatically regenerate canonical evidence.

Integration fixes should reuse named existing tests where present: push-notifications, schema-parity, rbac-matrix-enforcement, portal-supplier, customer-self-scope, deploy-migrate, backup-restore-drill, zatca-signing, estimate-lifecycle, estimate-money, invoice-payment-flow, payment-idempotency, payments-gateway and supplier-bills. Verify candidate test filenames before execution.

## 7. Daily Dispatch and Handoff

1. Conductor assigns the next unblocked ticket, owner, device, base SHA and exact writable files.
2. Implementer reads code and existing tests; proves whether a gap exists before editing.
3. Implementer supplies focused regression evidence and a reviewable diff; never grants itself commit/merge/release permission.
4. QA receives matching source identity on the other device and reproduces the acceptance checks.
5. Conductor integrates reviewed changes sequentially. A changed source candidate invalidates affected prior evidence.
6. Full suites run at integration/staging checkpoints; narrow edits get focused checks first.
7. Blocked accounts/legal/product decisions return to H with exact action; other unblocked tasks continue.

```text
TASK / OWNER / DEVICE / WORKTREE / BASE_SHA / PATCH_HASH
FILES / CHANGE / COMMANDS_AND_EXIT_CODES / EVIDENCE
BLOCKED / REQUIRED_OWNER_ACTION / NEXT
```

For subscriptions: track provider/model, task, quota before/after, wall time, accepted result and review corrections. Start with already verified Copilot/GLM plus the low-cost Command Code/OpenCode pilots. Add MiniMax/BytePlus/Kimi capacity when a measured need appears. Do not rotate through every provider mid-task; keep stable task context and use an independent reviewer at handoff. Send Claude small security decisions and diffs, not entire histories or raw full-suite logs.

## 8. Stop Conditions and Finish Definition

- Shared-core write outside isolated worktree: halt that agent.
- Gate weakened to force PASS: halt certification.
- Golden counts disagree: no MVP scope completion claim.
- server/d.key non-empty or unexplained: no commits.
- Provider live claim lacks transaction/log evidence: reject it.
- Required gate FAIL/environment-UNCHECKABLE, incomplete suite, missing report, or open release P0/P1: NOT CERTIFIABLE.
- Account usage limits do not change product acceptance requirements.

Finish requires all three journeys on production-like staging, tenant/authorization/financial/inventory integrity, required integrations, fresh restore/recovery evidence, bilingual/mobile/accessibility acceptance, coherent source-bound generated records and actual signatures. Pilot readiness and broad public production launch remain separate decisions.

## 9. First Dispatch Order

Start T01-T06 and T08. Run T39/account preparation alongside baseline reconciliation. Assign T09-T13 to Device A implementation and T14-T16 to Dell independent QA once their dependencies land. Do not dispatch every later ticket as a separate active agent.

After T16, route work into a customer/garage lane and supplier/ERP lane, with exactly one owner of shared schema/contracts and one serialized integration candidate. Frontend tasks on B may proceed during light QA but pause during resource-heavy browser validation. Security review T20/T24 is bounded and queued for Claude.

No fixed delivery date is claimed. Estimate remaining duration after T16 reveals the actual candidate defects and T39/T40 reveal account lead times. The earlier 55-day calendar is a task sequence, not measured implementation effort; reuse working code and advance by acceptance checkpoints rather than one task per calendar day.

## 10. Ruflo, Helpers and Multi-Agent Workflows

Use one hierarchical conductor rather than peer-to-peer broadcasts. Ruflo supplies routing, claims, task state and compact recall where its actual installed capabilities pass checks. Native CLIs perform edits and tests. Registering/spawning an agent is not evidence that it executed work. Ruflo does not make Claude calls free and does not grant commit, network or release authority.

The Swarm Orchestration skill informed this structure. DevFleet is optional: its documented auto-merge behavior must be disabled and demonstrated before use under this project's review-before-commit rule. Do not add a second orchestrator merely to duplicate Ruflo.

| Helper | Placement | Function | Execution boundary |
| --- | --- | --- | --- |
| Task router | A/Ruflo plus deterministic policy | Pick smallest capable configured provider; check dependencies, device capacity and ownership. | No agent spawn before worktree/file claim and budget check. |
| Context scout | A/OpenCode or GLM | Find exact files, tests and relevant evidence; return compact source pointers. | Read-only, no full-repo dumps or credentials. |
| Implementation worker | A/Copilot, Command Code or OpenCode | One bounded task and focused regressions. | Assigned files/worktree only. |
| Frontend worker | B/Antigravity | UI wiring, Arabic/RTL and browser diagnosis. | Separate worktree; contract changes routed to contract owner. |
| QA worker | B/GLM and deterministic runner | Execute exact candidate checks, summarize raw evidence and failures. | Separate DB and source identity; no editing gate expectations. |
| Security reviewer | A/Claude only when needed | Review permissions, RLS, migrations, secrets and integrity risks. | Targeted diff and negative-test evidence, not repeated general scans. |
| Evidence clerk | A/script, GLM only for ambiguous findings | Hash source/artifacts, detect contradictory records, assemble certification packet. | Cannot manufacture results or signatures. |
| Provider helper | A or B/bounded coding tool | Inspect integrations and run authorized provider checks. | Required accounts and transaction evidence; no invented live state. |

### Helper Setup Tasks

| ID | Owner/device | Task | Completion evidence |
| --- | --- | --- | --- |
| H01 | C/A | Inventory Ruflo MCP registrations, installed runtime, health and real task/claim capabilities on both devices. | Each required capability labeled registered/configured/reachable/executed; no unnecessary upgrades. |
| H02 | C/A | Connect one conductor task board to T01-T54; add owner, device, dependencies, writable paths, candidate identity and budget. | One source of task state; duplicate dispatch rejected. |
| H03 | C/A | Verify provider CLI adapters and supported subscription endpoints using tiny tool-free completions. | Provider/model/auth/spend evidence; no API-key values in board or memory. |
| H04 | C/A | Enforce exclusive file ownership and worker/worktree check before dispatch and before each write. | Negative test: shared checkout or conflicting live claim is refused; expiry needs explicit recovery. |
| H05 | Q/B | Implement deterministic environment/evidence preflight and single-DB-test lock. | Invalid source/env/privileged application role/occupied QA target blocks the run. |
| H06 | C/A | Configure context/evidence clerk; recall only compact verified facts by SHA. | Old SHA evidence is labeled stale; generated green prose cannot replace exit-code artifacts. |
| H07 | C/A | Define retries/fallbacks: at most two bounded attempts for transient failures; then record exact blocker. | Product/test failures never cause blind model retry; no concurrent replay of mutating tasks. |
| H08 | H/A | Set provider budget thresholds and approved fallback order. | No silent paid API fallback, account rotation or uncontrolled swarm expansion. |
| H09 | Q/B | Pilot the workflow using T12 scanner regression coverage plus an independent review. | Task ownership, source transfer, test receipt and approval boundary all work. |
| H10 | C/A | Decide whether a private agent adds value after pilot measurement. | Build only if repeated manual coordination or missing enforcement justifies it; otherwise retain scripts/Ruflo. |

H01-H06 support Stage 0/1. H07-H10 improve operation but must not delay candidate reconciliation when manual coordination already works.

## 11. Automation Blueprint

Event-driven automation is preferred to repeatedly waking an LLM. The following are workflow definitions to implement and review. Subsequently, the separate Codex Conductor and Budget Watch heartbeat was activated every six hours with a local deterministic monitor; see CONDUCTOR_AUTOMATION.md. Source-writing worker dispatch remains disabled pending preflight. No accounts were purchased, external messages sent or production workflow deployed.

| Workflow | Trigger | Automated steps | Human/model boundary |
| --- | --- | --- | --- |
| W01 Intake/dispatch | New task or dependency completed | Validate ticket -> check lease -> select device/provider -> prepare worktree -> bounded worker -> evidence receipt. | No automatic source merge, commit or release. |
| W02 Focused validation | Assigned worker produces a diff | Detect changed domain -> select existing tests -> run preflight -> tests -> record exact failures. | Ambiguous test selection gets review; failed assertions remain failures. |
| W03 Independent integration QA | Reviewed candidate manifest received on B | Verify SHA/hashes -> install locked deps -> migrations/typecheck -> full suites -> canonical gates -> artifact return. | One heavy run; failed/missing discovery prevents certification. |
| W04 Golden paths | Candidate build ready and browser slot free | Run canonical one-worker measurement -> store report -> regenerate records -> compare counts. | Separately require three real API/DB MVP journeys. |
| W05 CI | Authorized PR update | Reuse existing GitHub Actions; cancel superseded runs; cache lockfile dependencies; retain failures/artifacts. | Add/change workflows only in isolated lane; no duplicated push/PR full pipelines. |
| W06 Security/dependency checks | Relevant change or explicitly requested check | Secret scan and dependency audit -> compare policy -> inspect migrations/authorization changes. | Never auto-fix dependency major versions, purge history or rotate production secrets. |
| W07 Evidence/sign-off | Required task receipts complete | Validate manifest, full-suite totals, gate statuses, provider modes and ledger -> prepare review packet. | Actual owner/security signatures and deployment approval required. |
| W08 Capacity/blocked queue | Worker exits, quota error or device job completion | Release valid lease -> update measured usage -> dispatch next unblocked task; notify only material blocker. | State transitions are logged; retries bounded; no constant model-based polling. |

### Automation Acceptance Tests

1. Duplicate dispatch cannot produce two writers for the same files.
2. A shared-checkout path is refused before the worker starts.
3. Lost/stale lease stops a writer rather than silently transferring ownership.
4. Missing/failed shard or report cannot yield certifiable=true.
5. A mismatched SHA/patch hash cannot be integrated into the evidence packet.
6. A denied/unconfigured provider cannot silently fall back to paid API usage.
7. Device A/B database jobs cannot reset the same target concurrently.
8. No workflow can commit, push, merge, deploy, send external messages or sign without the applicable user authorization.

## 12. Private Agent: Small Coordinator, Not Another Product

Recommended conditional design: a local SALIS coordinator that wraps existing provider CLIs and Ruflo. Do not train a model, build a custom coding engine, add a public dashboard, or adopt a second orchestration framework before the MVP.

| Component | Minimum behavior |
| --- | --- |
| Ticket store | SQLite or existing reliable Ruflo task store; structured dependencies and states. |
| Worker adapters | Copilot, OpenCode/GLM, Command Code and existing Codex; Antigravity UI handoff where no verified headless API exists. |
| Scheduler | One authoritative queue; configurable device slots; exclusive file/worktree leases; disposable DB locks. |
| Transport | Reviewed manifests/artifacts or authenticated private connection; no public port or cloud deployment by default. |
| Credentials | Per-device credential manager/existing CLI auth; never task JSON, prompts, memory or Git. |
| Evidence | SHA/diff/build identity, exit code, discovered/executed test totals, provider mode, log hashes. |
| Approvals | Review queue for source integration and existing commit/push/deploy/signature requirements. |
| Recovery | Persistent run IDs and leases; after restart, reconcile actual process state before redispatch. |

Private coordinator tasks after H09:

1. P01: demonstrate a missing enforcement/coordination need; choose existing Ruflo plus scripts if sufficient.
2. P02: define JSON ticket/receipt schemas and validate them with meaningful rejection cases.
3. P03: implement one CLI adapter and a plan-only dispatch; no auto-merge.
4. P04: add isolated-worktree/file lease and DB locks; prove collision rejection.
5. P05: add Device B manifest pickup and result return; prove identical source and artifacts.
6. P06: add provider budget/fallback policy and restart recovery.
7. P07: pilot one real bounded task; compare coordination effort and correctness with the manual workflow.
8. P08: retain only the pieces that reduce measured effort; queue larger features after MVP.

Initial prototype budget: one bounded engineering session after the existing workflow pilot. If it cannot meet the guardrail tests within that budget, stop extending it and use the manual board/verified launchers. No private-agent feature is a prerequisite for a product journey unless it enforces an otherwise unmet safety boundary.

## 13. Parallel Execution Map

```mermaid
flowchart TD
  A[Device A: conductor and implementation] --> R[Reconciled candidate and manifest]
  B[Device B: environment and independent QA] --> V[Candidate validation]
  R --> V
  E[Owner: provider accounts and decisions] --> J[Required integration evidence]
  V --> C[Customer and garage journeys]
  V --> S[Supplier and ERP journey]
  C --> F[Final staging candidate]
  S --> F
  J --> F
  O[Backup, observability, security and support] --> F
  F --> G[Independent gates and coherent evidence]
  G --> H[Actual owner and security approval]
  H --> P[Controlled pilot]
```

Stages C/S describe lanes, not unlimited agents. Shared schema, contracts, migration journal and generated registries always have one owner at a time. Use both devices to separate implementation from verification, not to run two conductors with competing task states.
