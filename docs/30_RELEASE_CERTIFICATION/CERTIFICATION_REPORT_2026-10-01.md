# Certification report — 2026-10-01

**Status:** MEASUREMENT · **Generated from:** `project-control/release-gates.mjs --report-only` (2026-10-01) · **Owner:** tazamohd (repository owner) · **Certifiable:** **no**

This report is produced from measured gate output, not from prose status. It states what passed, what did not, what remains human work, and what the owner has already decided. It never claims "certified".

## 1. Gate result (2026-10-01)

**13 PASS · 0 FAIL · 1 UNCHECKABLE** → `project-control/RELEASE_GATES.json`

| ID | Gate | Status | Evidence (summary) |
| --- | --- | --- | --- |
| RB-01 | No P0 defect open | **PASS** | No open item grades P0. DEF-001 (P0, public DB dump) closed 2026-10-01 on recorded owner decisions. DEF-090 (P2, Workshop Calendar hardcoded schedule) closed 2026-10-01 on live-data + test evidence. **No open ledger defect.** |
| RB-02 | No P1 defect open | **PASS** | No open item grades P1 (BLOCKER→P0, CRITICAL→P1 mapping ratified 2026-09-23). |
| RB-03 | No critical golden-path failure | **PASS** | `GOLDEN_PATHS.json`: all 23 golden paths PASSING. |
| RB-04 | No cross-tenant access in the RBAC lab | **PASS** | Server suite mapped assertions passed under `salis_app` (not superuser, not BYPASSRLS). |
| RB-05 | No unauthorized financial operation | **PASS** | Mapped authz/financial assertions passed under the same RLS-protected role. |
| RB-06 | No financial calculation corruption | **PASS** | Mapped money/invoice assertions passed; whole run 2263/2290, 27 failed (unmapped — see §3). |
| RB-07 | No inventory corruption | **PASS** | Mapped inventory assertions passed under RLS. |
| RB-08 | No authentication bypass | **PASS** | Mapped auth/security assertions passed under RLS. |
| RB-09 | No critical security vulnerability | **PASS** | `npm audit --json`: server 0 critical / 0 high / 6 moderate; packages/contract 0/0/0; app 2 high (brace-expansion, undici) both **not production**. No critical anywhere; no high reaching a production dependency. |
| RB-10 | No exposed secret (three chat-exposed PATs rotated) | **PASS** | Built-in prefix scan of working tree: 0 findings (5567 files). CI secret scanning configured. Rotation recorded: BLK-003 closed; SECRET_ROTATION_LOG `pending: []`. |
| RB-11 | No major data loss path | **PASS** | Mapped soft-delete/audit/delete-grant assertions passed. Schema scan: 52 migrations, 188 FKs, 0 ON DELETE CASCADE, 0 destructive statements. |
| RB-12 | Backup restore drill passed | **UNCHECKABLE** | No drill record exists. Settled only by a real restore drill writing `project-control/BACKUP_RESTORE_DRILL.json` (OA-14 → OA-15). |
| RB-13 | No broken critical mobile workflow | **PASS** | All 6 phone/kiosk golden paths pass in the mobile Playwright project. |
| RB-14 | Invoice and payment workflows intact | **PASS** | Mapped invoice/payment assertions passed under RLS. |

**NS1 checkpoint (sprint replan):** RB-01 PASS, RB-10 PASS, no open P0/P1 release defect — **met**.

**W5 certification (14/14 gates):** not met. RB-12 remains UNCHECKABLE until a human restore drill is run and recorded.

## 2. Owner sign-off recorded 2026-10-01

These decisions were made by **tazamohd (repository owner / data controller)** and are recorded in the registers and incident doc. They are the owner half of the DEF-001 / RB-01 / RB-10 closure — not agent assumptions.

| Decision | Recorded where | Status |
| --- | --- | --- |
| Repository is private (`private: true` via GitHub API 2026-10-01); dump absent from `main` tip | DEF-001 resolution; `RISK_REGISTER.json` R-04 → `mitigated`; incident containment #1 | **Owner-confirmed / engineered verification** |
| **Accept residual risk** on history purge + GitHub Support cache/PR refs under private-repo containment | DEF-001 resolution; OA-02 `ACCEPTED_RISK`; incident #3/#4 | **Owner decision recorded** — purge/Support remain recommended follow-ups, not gate conditions |
| ROT-001: legacy SALIS-GMS **decommissioned** (record instead of rotating a dead secret) | `SECRET_ROTATION_LOG.json` ROT-001 | **Owner decision recorded** |
| ROT-002 / ROT-003 / ROT-004: rotated/reset confirmed at providers | `SECRET_ROTATION_LOG.json`; OA-04/05/06 `DONE` | **Owner confirmation recorded** |
| PDPL / SDAIA: **Notify** — decision to file the breach notification for INC-2026-09-25-01 | Incident doc § Notification decision; OA-01 `DONE` (decision) | **Owner decision recorded** — filing reference owed when SDAIA acknowledges |
| Confirm repository private + close R-04 | OA-09 `DONE` | **Owner item closed** |

**Security sign-off scope:** the above owner decisions cover the exposure-handling and rotation facts that RB-01 and RB-10 read. They are **not** a substitute for the outstanding security sign-offs that remain open below (external pen test, legal counsel, CI runners, production host).

**Not claimed:** agents do not mark human sign-offs done. Items still `OPEN` / `BLOCKED` / `WAITING` in `docs/03_PRINCE2_GOVERNANCE/OWNER_ACTIONS.md` stay open here.

## 3. Whole-suite honesty (not a gate, still material)

The server suite ran on 2026-10-01 after installing the missing `@anthropic-ai/sdk` dependency (declared in `server/package.json`, absent from `node_modules`, which had caused most suites to fail collection with `Cannot find package '@anthropic-ai/sdk'`).

| Measure | Value |
| --- | --- |
| Command | `node node_modules/vitest/vitest.mjs run --reporter=json` (in `server/`) |
| Application role | `salis_app` — `rolsuper=false`, `rolbypassrls=false` |
| Files | 128 |
| Passed / failed / skipped | **2263 / 27 / 0** |
| Duration | 578.4s |
| Mapped gate assertions | All selectors for RB-04–RB-08, RB-11, RB-14 present and passed |

The 27 failures are **not** mapped to any release-gate selector. They fall into three environment/product clusters on this Windows workstation and must not be read as "gates passed means suite green":

| Cluster | Tests | Apparent cause |
| --- | --- | --- |
| Media / storage upload paths | `admin-remainder`, `delivery-signoff`, `inspection-findings`, `video-estimates`, `workshop-ops` — upload/stream assertions returning 500 `internal` or 400 `Invalid storage key` | Storage/media path or filesystem behaviour on this host; not yet triaged as product vs environment |
| Postgres tools on PATH | `backup-restore-drill`, `deploy-migrate` — `pg_dump` ENOENT | `pg_dump` / `PG_BIN` not available on this Windows PATH; same root cause keeps RB-12 UNCHECKABLE |
| OpenSSL | `zatca-signing` — `openssl` ENOENT | OpenSSL CLI not on this host's PATH |

**Consequence for certification:** gate evidence for the fourteen blockers is valid (each gate is decided by its own mapped check under a non-superuser RLS role). A 14/14 green certification still requires RB-12's drill record **and** a triage of these 27 failures so the suite itself is trustworthy outside the gate mappings.

## 4. Open defects

| ID | Severity | Title | Status |
| --- | --- | --- | --- |
| — | — | — | **None.** DEF-090 (P2, Workshop Calendar hardcoded bay schedule) closed 2026-10-01: grid reads `serviceBays` + `appointments` + `jobs`; `app/tests/component/workshop-calendar-honesty.test.tsx` pins that `JC-2026-0481..0484` cannot render. |

No open P0, P1 or P2 defect (RB-01 / RB-02 PASS; ledger empty).

## 5. Unsigned / open human items (from OWNER_ACTIONS.md, rolled up 2026-10-01)

These remain open after this certification run. The report does not close them.

### Do-first / release-blocking or environment-blocking

| ID | Item | Status |
| --- | --- | --- |
| OA-10 | Restore GitHub Actions runners (billing) — CI cannot decide any gate on GitHub today | `OPEN` |
| OA-02 | History purge of `audits/slsdb.sql` + GitHub Support cache/PR refs | `ACCEPTED_RISK` (owner 2026-10-01) — recommended follow-up |
| OA-08 | Take down public copies (`mnus`/`CDX`/`gpt`, `import/*` histories) | `OPEN` — recommended follow-up |
| OA-15 | Run backup/restore drill and commit `project-control/BACKUP_RESTORE_DRILL.json` to settle RB-12 | `BLOCKED` on OA-14 |
| OA-16 | Provide gate run with owner + non-superuser Postgres in CI | Locally satisfied 2026-10-01; CI path still `BLOCKED` on OA-10 |

### Platform, PRs, legal (selection of open [H]/[D])

| ID | Item | Status |
| --- | --- | --- |
| OA-11 | Apply branch-protection ruleset | `OPEN` |
| OA-12 | Correct `HOSTINGER_FTP_SERVER` secret / company-site deploy | `OPEN` |
| OA-13 | GitHub account in agent environment or close R-02 | `REPORTED` |
| OA-14 | Choose production host and region (SP-11) | `OPEN` — blocks OA-15 |
| OA-17 | Review PRs #34, #57, #58 | `OPEN` |
| OA-18 | Review/merge PR #50 | `OPEN` |
| OA-19 … OA-31 | Legal entity, DPO, sub-processors, vendors, DPA, fonts, contacts, domain, VAT, privacy wording, counsel sign-off, promotions | mostly `OPEN` / some `WAITING` |
| OA-30 | Saudi counsel sign-off on legal pages, DPA, sub-processor list | `OPEN` |

Full list: `docs/03_PRINCE2_GOVERNANCE/OWNER_ACTIONS.md`.

### Batch 12 [H] still owed for full W5 certification

- External penetration test + report (RC1).
- UAT with a pilot workshop + signed exit report (RC2).
- Go/no-go meeting (RC3).
- `v1.0.0` tag — **[H]**, never performed by an agent.
- PDPL SDAIA **filing reference** (decision to notify is recorded; the filing itself is human).
- RB-12 drill record (OA-14 → OA-15).

## 6. What this certification does and does not mean

**Does mean:**

- On 2026-10-01, after DEF-001 was closed on explicit owner decisions and the rotation log was completed, `release-gates.mjs` decided **RB-01 PASS** and **RB-10 PASS** from evidence.
- Thirteen of fourteen blockers hold under a measured run; zero FAIL.
- The NS1 stop-ship checkpoint is met: no open P0/P1 release defect.

**Does not mean:**

- Production readiness. `PRODUCTION_READINESS.md` criteria PR-04, PR-10, PR-12, PR-13, PR-14, PR-15 remain unmet (API wiring, Arabic coverage, endpoint traceability, open blocker BLK-013, lifecycle tables, requirements baseline).
- A clean server suite. 27 unmapped failures remain (§3).
- Legal/privacy completion. PDPL decision is recorded; filing, counsel sign-off and sub-processor confirmation are not.
- CI-green certification. GitHub Actions runners are still down (OA-10).
- Release authorization. Tagging and go-live are owner **[H]** actions.

## 7. Source receipts

| Artefact | Path |
| --- | --- |
| Gate output | `project-control/RELEASE_GATES.json` (generated 2026-10-01) |
| Gate evaluator | `project-control/release-gates.mjs` |
| Defect ledger | `project-control/DEFECTS.json` (DEF-001 closed; DEF-090 closed; **0 open**) |
| Rotation log | `project-control/SECRET_ROTATION_LOG.json` (`pending: []`) |
| Risk register | `project-control/RISK_REGISTER.json` (R-04 mitigated) |
| Incident record | `docs/19_SECURITY/INCIDENT_2026-09-25_PUBLIC_DB_DUMP.md` |
| Owner actions | `docs/03_PRINCE2_GOVERNANCE/OWNER_ACTIONS.md` |
| Sprint replan | `docs/04_PROJECT_MANAGEMENT/SPRINT_REPLAN_2026-10-01.md` |

---

**Bottom line:** NS1 is closed on evidence — RB-01 and RB-10 pass, DEF-001 is closed on recorded owner decisions, and rotations are complete. Full W5 certification is **not** declared: RB-12 is uncheckable without a real drill, CI cannot run on GitHub, legal and pen-test **[H]** items remain open, and 27 unmapped suite failures need triage. Certification is a measurement; this report is that measurement.
