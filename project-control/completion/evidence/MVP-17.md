# MVP-17 — Evidence: approve tax mode and complete required ZATCA readiness

**Outcome: NEEDS_HUMAN.** The engineering up to the authority boundary is finished, tested and reviewable, and
nothing outside it was invented. What the acceptance criteria ask for cannot be produced by an agent: an actual
tax adviser's sign-off on the obligations, the owner's recorded tax mode for each pilot organisation, and Fatoora
onboarding executed by an authorised operator with the portal's own OTP. None of the three exists on this tree, and
this task did not manufacture any of them — no real ZATCA or payment endpoint was called, no "verified" result was
returned, and the decision record was left blank on purpose.

**Release SHA: `211a37cfea2e99df2ae6a17c6b76c044d44e8aa4`**, branch `mvp-06/staging-config`. The working tree also
carries other lanes' uncommitted work, named in §6.
**Environment:** Windows 10.0.26300, PowerShell 5.1, Node v24.20.0, PostgreSQL 16 reachable on `localhost:55432`;
the server harness dropped and rebuilt `salis_auto_test` from the committed migrations for every file it ran.
**Fixture/live mode:** **fixture only.** Every ZATCA document in this task was produced against the local Fatoora
mock (`server/src/zatca/mock/fatoora.ts`) or with the deployment unconfigured. `ZATCA_MODE` stays `off` in
`server/.env`; the sandbox rehearsal script was **not** run.
**Recorded:** 2026-10-25, +0300.

---

## 1. Prerequisite evidence was checked, not assumed

| Dependency | What the queue claims | What is actually on the tree | Consequence for this task |
|---|---|---|---|
| **MVP-09** | prerequisite | **No `project-control/completion/evidence/MVP-09.md` exists.** Its work does: the two migrations it delivered (`drizzle/0137_money_stock_reference_integrity.sql`, `drizzle/0138_ownership_reference_integrity.sql`), `tests/fk-tenant-references.test.ts`, and the ADR that records it as done (`docs/31_ARCHITECTURE_DECISIONS/ADR_009_FOREIGN_KEY_POSITION.md`, items 1–3 "Done (2026-10-25, MVP-09)"). `MVP-06.md` also cites its `staging-uat-tenant.yml`, whose own guard still needs `STAGING_UAT_PASSWORD` (DEF-092). | Nothing in ZATCA depends on the FK work. What it *does* decide is the migration tip: 0137 and 0138 are consumed, so the current number range starts at 0139. |
| **MVP-09** | prerequisite | **No `project-control/completion/evidence/MVP-09.md` exists.** Its work does: the two migrations it delivered (`drizzle/0140_money_stock_reference_integrity.sql`, `drizzle/0141_ownership_reference_integrity.sql`), `tests/fk-tenant-references.test.ts`, and the ADR that records it as done (`docs/31_ARCHITECTURE_DECISIONS/ADR_009_FOREIGN_KEY_POSITION.md`, items 1–3 "Done (2026-10-25, MVP-09)"). `MVP-06.md` also cites its `staging-uat-tenant.yml`, whose own guard still needs `STAGING_UAT_PASSWORD` (DEF-092). | Nothing in ZATCA depends on the FK work. What it *does* decide is the migration tip: 0139 and 0140 are consumed, so the current number range starts at 0142. |
| **MVP-16** | prerequisite | `MVP-16-OPEN-WORK.md` (root) records it **DONE**: the seed says `not_connected` for ZATCA and the other vendors, `drizzle/0108_integration_center.sql` refuses the word `connected`, and `server/tests/integration-status-honesty.test.ts` pins it. Re-verified now: exactly **three** of the thirty catalog entries carry `hasAdapter: true`, and ZATCA is one of them (`packages/contract/src/entities/integration-center.ts`). | This is the honesty layer this task builds on: ZATCA is allowed to claim an adapter because one exists, and nothing else may claim a connection. |

Neither prerequisite is a tax-authority decision, and neither blocks this task.

## 2. What the brief asked, and what the tree showed

| Work item | Found | Done here |
|---|---|---|
| 1. Prepare the existing XML/hash/QR/retention design and the unresolved tax questions for the qualified adviser; have the owner record the permitted mode per pilot organisation | The design exists and is detailed (`docs/26_LEGAL_COMPLIANCE/ZATCA_PHASE2_DESIGN.md`), but its nine adviser questions sit in §12 of a design document, and there is **no single artefact an adviser or owner can act on**; no mode is recorded anywhere; `P-15`, `P-16` and `P-17` in the go-live runbook are all open | **Written:** `docs/gov-access/zatca-tax-mode.md` — the mode matrix, the twelve questions (the nine, re-read against the code, plus retention period, issuing entity and "does the pilot need Phase 2 at all"), each naming the file and line where the behaviour lives; the owner's decision record (§9) deliberately left blank; the operator checklist (§6); the evidence to capture and the redaction rules |
| 2. Prepare implementation, fixtures and onboarding checklist up to the authority boundary; have the authorised operator provide real portal inputs and execute authority-side validation; capture redacted issuance/clearance, rejection, retry and reconciliation evidence | The implementation and the fixtures already existed: `server/src/zatca/` (12 modules), `server/src/routes/zatca.ts`, five suites. **No onboarding checklist and no evidence-capture procedure existed**, and nothing pinned what the deployment does when it has no Phase-2 configuration at all. The operator's real inputs (the Fatoora OTP, portal validation) are not an agent's to produce | **Written:** `server/tests/zatca-tax-mode-boundary.test.ts` (9 tests) pins the unconfigured boundary in both states; the checklist and the evidence table are §6 of the decision pack. **Not done, and not claimable:** any real portal input |
| Applicability: decide against the signed MVP manifest and legal/tax advice; if the provider is not required, record an owner-approved alternative with a tested operating procedure and accurate customer-facing promises | The manifest says `ZATCA_MODE=off` and no clearance is claimed (`MVP_JOURNEY_MANIFEST.md` §"not assessed": G-06 `NOT_ASSESSED (EXT-003)`). The tested Phase-1 operating procedure now exists (§3.1). **The owner has not approved it, and an agent cannot** | Recorded as the one open decision that would make a Phase-1-only pilot lawful under the brief's third criterion — Q12 in the pack |

## 3. What this task changed

### 3.1 `server/tests/zatca-tax-mode-boundary.test.ts` (new, 9 tests)

The end-to-end suite proves the Phase-2 path against the mock. It never covers the deployment that has **no Phase 2
at all**, which is the shipped default and the only state a pilot can be in before access is granted. Two honest
deployments are modelled, and neither can open a socket (with `configured: false` the service holds no Fatoora
client at all — `server/src/zatca/service.ts:308-315`):

| Deployment | What is asserted |
|---|---|
| `ZATCA_MODE=off` | `GET /zatca/status` reports `{mode:'off', configured:false, missing:[], unit:null, queue:{}}`; **every** onboarding step (`csr`, `compliance-csid`, `compliance-checks`, `production-csid`) and `POST /zatca/submissions/drain` answer **503 `external_dependency_unavailable`** with a message naming the mode; an issued invoice is a Phase-1 document — five TLV tags in order, tag 2 equal to the seller VAT number, `v1` hash scheme, **no** signed XML, **no** `zatca_status`, **no** `zatca_uuid`, **no** `zatca_submissions` row, and `GET /zatca/documents/invoice/:id` is 404 rather than serving an unsigned row as if it were cleared; the same invoice still takes a payment, so the fallback mode is a working mode and not a broken one |
| `ZATCA_MODE=sandbox` with no `ZATCA_KEY_ENCRYPTION_KEY` | the status names the single missing variable; the refusal names it too and carries no value; a **B2B** invoice — which Phase 2 would have made standard and cleared — still issues as Phase 1 with no signed XML and nothing queued; the drain is refused and the queue is empty. The key is deliberately not supplied: with it present, `sandbox` would point at the real ZATCA host |

Two wrong assumptions were caught by writing it, which is the point: the QR's tag 1 is the **organization's** name
from the database (not the name in the CSR body), and a part payment moves an invoice to `partial`.

### 3.2 `docs/gov-access/zatca-tax-mode.md` (new)

The decision pack: mode matrix with source references; the four document pieces (XML, hash/signature, QR,
retention) with the file each lives in; the twelve adviser questions; the owner's three decisions and the only
place they may be recorded; the per-organisation onboarding checklist with the evidence and the redaction rules;
what must still be built before the mode can be flipped; what may be said in each state; the blank decision record;
cross-references; and the open questions by owner.

### 3.3 `docs/gov-access/REGISTER.md` — G-06 only

The G-06 row gained the new doc in its documentation column and the new test in its consumer column, and the
**MVP-17 checked, 2026-10-25** note records where our code stops, what was found, and the neighbours checked
(G-07 retention period, G-05 unverified VAT/CR numbers, G-01 the OTP's unverified authority). No row was added: the
authority is unchanged and nothing was called.

### 3.4 Not changed

No production source file, no route, no schema, no migration, no contract entity, no app screen, no dependency, no
`.env*` value, no `BASELINE.json`. `ZATCA_MODE` remains `off`. No migration number was allocated because no schema
change was made — the tip is 0138 and `npm run check-migrations` confirms the tree is in step.

## 4. Acceptance criteria, point by point

| Criterion | Verdict | Evidence |
|---|---|---|
| An actual adviser/owner decision covers the applicable obligations; no engineering claim substitutes for tax/legal sufficiency or production onboarding | **NOT MET — needs_human.** | No adviser sign-off and no recorded mode exist. The pack's §9 decision table is blank, and §4 states twelve questions with no answers. Nothing in this task says what is legally sufficient. |
| Required organisation onboarding and accepted results exist; missing access remains blocked; no agent calls real authority/payment endpoints or fabricates verified results | **Half met, and the half that is met is proved.** Missing access is blocked: every onboarding route and the drain answer 503 in both unconfigured states, and an invoice issued there carries no clearance status and no submission row (`server/tests/zatca-tax-mode-boundary.test.ts`, 9/9). Onboarding and accepted results **do not exist** — they need P-17 (the portal OTP, entered by that organisation's admin). | §3.1; the pack's §6 checklists steps 4–9 |
| The required provider has accepted authorised-operator evidence, **or** a lawful owner-approved alternative is documented and tested | **NOT MET.** The alternative is *available and tested* — Phase 1 issues, shares and takes payment with no clearance claim — but it is **not owner-approved**, so it does not yet satisfy the clause. | §3.1; pack Q12 |

Missing access and an unavailable badge are treated as the blocker they are, not as a passing activation test.

## 5. Commands run, with real output

| Package | Command | Result |
|---|---|---|
| server | `npx vitest run tests/zatca-e2e.test.ts tests/zatca-signing.test.ts tests/zatca-qr.test.ts tests/zatca-fatoora-client.test.ts tests/zatca-chain-migration.test.ts tests/zatca-tax-mode-boundary.test.ts` | **exit 0 — 6 files, 94 tests passed, 139.37 s.** The pre-existing 85 + the new 9. Covers issuance, synchronous clearance, reporting, rejection, the durable retry queue under injected 503 and dropped-connection faults, clearance-off, credit and debit notes, chain verification across both recipes, tenancy, and tamper detection. |
| server | `npm run typecheck` | **exit 2 — 1 error**, in another lane's file: `tests/obd-live-bridge.test.ts(17,10): TS2724 … 'liveObdBridge'`. That file is untracked and orphaned (recorded by MVP-02 and MVP-10 §5.2). **The new test file contributes no error.** |
| server | `npm run check-migrations` | **exit 0 — "139 migrations, journal and files in step, tip snapshot 0138_snapshot.json present, generate reports no schema changes"** |
| server | `npm test` (full suite, 282+ files) | **Did not complete — the environment terminated it.** Started in the background, it ran ~3 minutes and ended with **exit -1 and no vitest summary** (log: `.work/server-test-full.log`; the same pattern `MVP-10.md` §7.1 recorded for a long run on this host). **No full-suite pass is claimed.** |
| packages/contract | `npm run typecheck` | **exit 0** |
| packages/contract | `npm test` | **exit 0 — 1 file, 11/11 passed** |
| app | `npm run gates` | **exit 0** — registry 441 capabilities / 0 placeholder; no-fake 0 markers; tokens 0 forbidden; ux-ratchet all 0; i18n 6553/6553; a11y 0; headers, permissions, icons, native, store OK |
| app | `npm run typecheck` | **exit 0** |
| app | `npm test` | **exit 1 — 2 failed, 5,940 passed, 1 expected fail (5,943), 300 files: 299 passed / 1 failed.** Both failures are `tests/mvp-scope-reconciliation.test.ts`: the ledger records **1,278** endpoints against the registry's **1,423**, and `CAP-WORKSHOP` 225 against 275. Pre-existing and owned by the scope lane (already recorded in `MVP-10.md` §5.3). A first run of the same suite in the same session reported 3 files / 8 tests failing (other lanes' component tests) and the second run did not reproduce them; neither run touched an app file from this task. |

## 6. Other lanes' work in this tree

The working tree carries uncommitted changes from other lanes (`app/src/data/*`, `app/src/routes/index.tsx`,
`app/src/screens/accounting/ContractManagement.tsx`, several `app/scripts/*`, `project-control/TEST_STATUS.json`,
and the untracked `tests/obd-live-bridge.test.ts` / `docs/gov-access/mm-13-entry.md`). None was edited here.
`npm run gates` regenerates registry artefacts and rewrote `project-control/TEST_STATUS.json`; that is a gates
side-effect, not a hand edit.

## 7. What was not verified, and why

1. **No real ZATCA endpoint was called, in any environment.** The sandbox rehearsal (`ZATCA_SANDBOX_CONFIRM=yes npm
   run zatca:sandbox`) was not run: it needs outbound access to `gw-fatoora.zatca.gov.sa` and an explicit human
   confirmation, and this task is not authorised to make that call.
2. **No organisation is onboarded**, so there is no issuance/clearance/rejection/retry/reconciliation evidence from
   the authority. The mock proves our protocol and state machine; the design doc §11 already states plainly that
   the mock applies no BR-KSA business rules.
3. **The full server suite did not finish**: the background run was terminated by the environment after ~3 minutes with exit -1 and no summary (§5). What *is* verified for the server is the six ZATCA suites (94 tests), the typecheck (only another lane's file is red) and `check-migrations`.
4. **The app suite is red on the stale MVP ledger** (§5) — pre-existing, not caused here.
5. **Two readiness defects were found and deliberately not fixed**, because each needs a decision that is not an
   agent's: the ZATCA settings screen states a fixed "no integration is configured" that becomes false after
   activation, and its audience (the `accounting` module, accountant included) does not match
   `GET /zatca/status`'s `admin:v`, which the accountant does not hold (`packages/contract/src/rbac.ts:245`).
   Both are items 1–2 of §7 of the decision pack, with the permission question as Q13.

## 8. Government-access register

Updated (G-06 only, plus the dated note). No port, adapter, credential or `server/src/gov/` file was added or
changed; nothing external was contacted. The neighbours checked and left alone — G-07 (the retention period is
counsel's), G-05 (the VAT and CR numbers are typed and verified by nobody), G-01 (the OTP proves account control,
not authority to bind the taxpayer) — are recorded in the note.

## 9. External action still needed

1. **Obtain the adviser's written opinion on Q1–Q12** of `docs/gov-access/zatca-tax-mode.md` §4, and record the
   reference in §9. This is `P-15`, and it blocks any mode other than `off`.
2. **The owner records the mode per pilot organisation** in §9 (`P-16`) — including, if that is the answer, the
   Phase-1-only operation Q12 describes. A blank row is undecided.
3. **For each organisation that goes to Phase 2:** install the KEK, then have that organisation's admin run
   checklist steps 3–7 with the **real portal OTP** (`P-17`), and file the redacted evidence listed there.
4. **Decide Q13** (who may see the deployment's tax mode) before the settings screen is wired to
   `GET /zatca/status`, and Q14 (whether the 503 should carry Arabic like the `server/src/gov/` ports do).
5. **Schedule the three design §13 gaps** that matter for a pilot: CSID renewal plus an expiry warning, a
   deadline-breach alert past `deadline_at`, and the KEK rotation script.
6. **Run the full server suite on a dedicated database** with ~90 minutes of uninterrupted time.

**Next eligible task:** with the adviser's opinion and the owner's mode recorded, the first engineering task that
becomes unblocked is the ZATCA settings screen reading `GET /zatca/status` (item 1 in §7 of the pack) once Q13 is
answered — it is small, has a test file to extend (`app/tests/compliance-tax-screens.test.tsx`), and it is what
makes activation visible to the people doing it. The CSID expiry warning (item 3) is the next safety-critical one.
