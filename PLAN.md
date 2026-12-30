# PLAN — Fleet · Insurance · Spare Parts (live task board)

Status: **Phase 1 — Waves 1–3 reviewed (all PASS). Wave 3 live run done; 5 live defects fixed and re-reviewed (PASS). Acceptance pass against HANDOFF §11 done (reviewer ACCEPT); browser-measured accessibility defects fixed.** Plan and §7 decisions approved 2026-11-29.
Sources: `salis-auto-handoff/HANDOFF.md` (behaviour), `salis-auto-handoff/design-system/tokens.json` (look), `AGENTS.md` (repo rules, win on conflict — see §6).

## 0. Key finding: this is an extension, not a greenfield build

The repo already has most of the HANDOFF §8 model (150 route files, migrations up to `0170`). The plan therefore
extends existing tables, contracts and screens and adds only what is missing. The repo map is from one scout pass;
items marked *(verify)* get a scout lookup at the start of the owning task, not a lead re-read.

## 1. Module boundaries

| Boundary | Owns | Lives in |
|---|---|---|
| **shared-core** | estimate versions + lines + payer decisions, approvals + activity log, 6-item QC + rework, release gate, document numbering, payer strategy interface | `packages/contract/src/{entities,rules}`, `server/src/services/jobcore/`, `server/src/routes/` (existing estimate / qc / stage-gate routes extended) |
| **billing-core** | B2B/B2C invoice issue, ZATCA status machine, credit notes, payment allocation, credit exposure, short-pay | `server/src/services/billing/`, existing `server/src/zatca/`, `routes/invoices.ts`, `payments.ts`, `receivables.ts` |
| **parts** (P1–P3) | parts request, RFQ, supplier quotes, customer parts approval, PO, GRN + 3-way match, issue, returns | `routes/part-requests.ts`, `procurement.ts`, `inventory.ts` (extended); `app/src/screens/parts/` |
| **fleet** (G1–G4, F1–F3, X1) | fleet account policy, service requests, walk-in confirmation, statements, disputes, release override, pickup code | `routes/fleets.ts`, `fleet-portal.ts` (extended); `app/src/screens/fleet/` |
| **insurance** (I1–I4) | claim, coverage split, insurer review + authorization, deductible, remittance, short-pay | `routes/insurance-claims.ts`, `insurance-incidents.ts` (extended); `app/src/screens/insurance/` |
| **ui-shell** | token gap-fill, unified sidebar, shared kit additions | `app/src/styles/tokens/`, `app/src/components/{shell,ui}` |

Rule: modules depend on shared-core and billing-core, never on each other. Parts is consumed by fleet/insurance only through `JobCard` and `PartsRequest` contracts.

## 2. Shared-core contracts (types only — frozen at end of Wave 1)

Money is integer halalas everywhere (existing convention); display is two decimals, LTR, JetBrains Mono.

```ts
type PayerType = 'retail' | 'fleet' | 'insurance';
type LineType = 'part' | 'labour' | 'paint';
type PayerDecision = 'pending' | 'approved' | 'adjusted' | 'rejected';
type ApprovalChannel = 'auto' | 'portal' | 'app';

interface EstimateVersion { id; estimateId; versionNo: number; supplementary: boolean;
  status: 'draft'|'sent'|'revision_requested'|'decided'|'superseded'; lines: EstimateLine[]; totals: MoneyTotals }
interface EstimateLine { id; type: LineType; description; qty; unitHalalas; totalHalalas;        // computed
  decision: PayerDecision; approvedHalalas: number|null; reason: string|null; photoCount: number;
  rework: boolean /* never billable */; recommendNextVisit: boolean }
interface MoneyTotals { subtotalHalalas; vatHalalas; totalHalalas }                               // VAT 1500 bps, computed
interface Approval { id; versionId; lineIds: string[]; userId; at; channel: ApprovalChannel; note }
interface ActivityEntry { id; jobCardId; actorUserId; at; kind; payload }

type QcItemKey = 'road_test'|'no_warning_lights'|'fluid_levels'|'wheel_nut_torque'|'no_leaks'|'clean_no_new_damage';
interface QcRound { id; jobCardId; roundNo; items: Record<QcItemKey, {pass: boolean; reason: string|null}>; passed: boolean }

type GateCheck = { key: string; ok: boolean; blockingReason: string|null };
interface ReleaseGateResult { canRelease: boolean; checks: GateCheck[] }      // lines approved, QC 6/6, parts issued+matched, + payer checks
interface PayerStrategy {                                                       // one impl per payer type
  canStartWork(jc): GateCheck[];  releaseChecks(jc): GateCheck[];
  onExtraWork(jc, lines): EstimateVersion;                                      // always a supplementary version
  invoicesOnRelease(jc): InvoiceDraft[];                                        // fleet: 1×B2B; insurance: B2B insurer + B2C deductible
}

type ZatcaStatus = 'draft'|'sending'|'cleared'|'rejected';
interface InvoiceDraft { kind: 'b2b'|'b2c'; payerPartnerId; lines; totals: MoneyTotals }
interface BillingService {
  issue(draft): Invoice;  submit(invoiceId): ZatcaStatus;
  fixAndResubmit(invoiceId, patch): ZatcaStatus;                                // allowed only when status = rejected
  creditNote(invoiceId, lines, reason): CreditNote;                             // only path to correct a cleared invoice
  allocate(paymentId, mode: 'oldest_first'|{invoiceId; halalas}[]): Allocation[];
  exposure(partnerId): { usedHalalas; limitHalalas; onHold: boolean; overdue: boolean };
  shortPay(invoiceId, receivedHalalas, reason, resolution: 'accept'|'dispute'): ShortPay;
}
```

## 3. Data model — HANDOFF §8 mapped onto the existing schema

Migrations: hand-written, range **0171–0199** reserved for this build (0171–0179 core, 0180–0184 parts, 0185–0189 fleet, 0190–0194 insurance). Every new tenant table gets RLS in the 0085/0086 style and is accessed via `withTenant()`.

| §8 entity | Existing | Action |
|---|---|---|
| Tenant / Garage / User / roles | orgs, branches, rbac | reuse; add external roles (fleet manager, insurer assessor, supplier) to `rbac.ts` if absent *(verify)* |
| Vehicle | `vehicles` | reuse |
| JobCard | `job_cards` + stage machine in `entities/jobCard.ts` | add `payer_type`, `payer_partner_id`, `awaiting_fleet_confirmation` |
| Estimate / Version / Line | `estimates` (has `version` field), `estimate_lines` | **new** `estimate_versions`; lines gain `version_id`, `line_type`, `payer_decision`, `approved_halalas`, `decision_reason`, `is_rework`, `recommend_next_visit` |
| Approval | `fleet_estimate_decisions`, estimate approvedBy/At | **new** generic `estimate_approvals` (user, at, channel, line ids); fleet decisions table kept, read through it *(verify overlap)* |
| Activity log | job holds / case events | **new** `job_card_activity` unless an audit table already fits *(verify)* |
| QCRound / QCItem | `quality_control`, `quality_nonconformities` | **new** `qc_rounds` + `qc_round_items` (fixed 6 keys); existing QC screens untouched |
| PartsRequest → RFQ → Quote → PO → GRN → Issue/Return | `parts`, `inventory_movements`, `part_branch_stock`, `purchase_orders`, part-requests route | reuse PO + stock; **new** `rfqs`, `supplier_quotes`, `goods_receipts` (+lines), `supplier_returns`; issue = inventory movement |
| Invoice / CreditNote | `invoices`, `credit_notes`, `server/src/zatca/` | reuse; add `invoice_kind` (b2b/b2c), ZATCA status + reject reason if absent *(verify)*; DB trigger blocking UPDATE of cleared invoices if not already enforced |
| FleetAccount | `fleets`, `fleet_contract_versions`, `partners.credit_limit_halalas` | add `auto_approval_limit_halalas`, `po_required`, `on_hold`, `release_mode` |
| Statement / Dispute / ReleaseOverride | none found | **new** `fleet_statements`, `invoice_disputes`, `release_overrides`, `fleet_service_requests`, `pickup_codes` |
| Payment + Allocation | `payments`, `journal_line_partial_reconciles` | **new** `payment_allocations` unless partial-reconcile already serves *(verify)* |
| Claim | `insurance_claims`, `insurance_incidents`, repair_authorizations, claim_supplements, `insurance_providers` | reuse; add liability %, deductible, SLA due, Najm no. if absent |
| Remittance / ShortPay | none found | **new** `insurer_remittances` (+lines), `short_pays` |

## 4. Task graph

```
W1  C1 schema+contracts ──┬─> C2 jobcore (versions, approvals, QC, release gate) ──> [FREEZE contracts]
    U1 token gap + unified sidebar + kit ──────────────────────────────────────────┘
W2  C3 billing/ZATCA/credit notes/allocation (needs C1)      T1 core tests (needs C2)
    U2 Parts P1–P3 (needs C2 freeze, U1)   C4 parts server (needs C1)
W3  C5 fleet payer logic ─> U3 Fleet G1–G4,F1–F3,X1 (worktree A; needs C3,C4)
    C6 insurance payer logic ─> U4 Insurance I1–I4 (worktree B; needs C3,C4)
Each wave: reviewer ─> fix loop (max 2) ─> tester ─> lead integrates.
```

| ID | Task | Owner | Model | Depends | Status |
|---|---|---|---|---|---|
| S0 | Scout: resolve every *(verify)* above; mockup → states/copy checklists (15 screens) | scout | haiku | — | done |
| C1 | Contracts + migrations (renumbered to 0228–0237 after merging main) | core-architect | opus | S0 | done (0228_job_core) |
| C2 | Job-card core services + routes | core-architect | opus | C1 | done, reviewed (retail keeps today's QC; fleet/insurance need 6/6) |
| U1 | Token gap-fill, unified RTL sidebar, kit additions | ui-builder | sonnet | — | done, reviewed |
| C3 | Billing: B2B/B2C issue, ZATCA status, credit notes, allocation, exposure, short-pay | core-architect | opus | C1 | done (0230_billing_core), reviewed |
| C4 | Parts server: RFQ, quotes, GRN, 3-way match, returns | core-architect | opus | C1 | done (0229, 0231), reviewed |
| U2 | Parts screens P1–P3 | ui-builder | sonnet | C2, C4, U1 | done, reviewed |
| T1 | Core tests (mockup totals as fixtures, every §11 state) | tester | sonnet | C2 | done; full run equals main baseline by name (server 11, app 7) |
| C5 / C6 | Fleet / Insurance payer strategies + routes | core-architect | opus | C3 | done (0232–0237), reviewed |
| U3 / U4 | Fleet screens / Insurance screens (separate worktrees) | ui-builder ×2 | sonnet | C5 / C6 | done, merged, reviewed |
| T2–T4 | Module tests + screenshots at 1440 and 390 | tester | sonnet | per wave | T2 done (Wave 2 gap tests, 12 screenshots in docs/screenshots/wave2-parts); T3 done (live run, 18 gap tests, screenshots in docs/screenshots/wave3-fleet and wave3-insurance; server 11 and app 7 failures = main baseline) |
| R1–R3 | Wave review vs HANDOFF §4–7 + tokens → PASS or defects `file:line` | reviewer | opus | per wave | R1, R2, R3 done — all PASS after fix loops |
| A1 | Acceptance pass across the three modules | reviewer + tester | opus / sonnet | W3 | done |
| X1 | Access fixes: `requireStaff`, `requireInsuranceFile`, registry `alsoRequires`; roles `fleet_manager`, `insurer_assessor`; modules `portalfleet`, `portalinsurer` | core-architect + ui-builder | opus / sonnet | A1 | done, reviewed |
| X2 | PR review findings (returned parts, payer-decided gates, three-way match, resubmission after a return) | core-architect | opus | A1 | done; the resubmission fix passed the server suite but has not been re-checked by reviewer |
| M1 | Merge main (four times; migrations renumbered once, generated registries and docs regenerated each time) | lead | — | — | done |
| CI | Bundle size, registry drift, smoke expectations for the 15 new routes, Arabic labels for the two portal modules, 2030 site figures (43 modules, 16 roles, five portals) | lead + ui-builder | — | M1 | all 21 repository checks green on `a8608e24`; site-copy follow-up pushed after it |

### Status (2026-12-30)

All three waves are merged into the branch, reviewed and tested. PR tazamohd/SalisAuto-Unified#325 is open, conflict-free and waiting on an approving review. Nothing is in progress.

### Open items for the owner

1. Advisors no longer see claim rows in the approvals queue (they keep insurance access only on job-card claim screens; settlement is garage finance).
2. The fleet / insurance release gate treats a payer-decided estimate version as approved and signed.
3. Tenants with custom permission matrices need `accounting` granted to whoever records insurance collections.
4. Fleet check-in has no odometer override; check-in photo upload is admin-gated; parts requests have no "save as draft".
5. Not built, by decision or lack of a provider: finance override of release without the pickup code, supplement reminders, statement PDF and receipt upload. Lock threshold stays at 5.
6. 2030 site pricing table still lists customer / technician / supplier portals per plan; which plan includes the fleet and insurer portals is not decided.
7. One PR review thread (retail QC setting) is left open for a human; judged not a defect.
8. Smoke checks run without an API, so for the 15 new routes they prove route, role and the "needs the server" notice, not the screen's content.

## 5. Verification

Per AGENTS.md, each wave ends with: `app/`: `npm run gates && npm run typecheck && npm test`; `server/` and `packages/contract/`: `npm run typecheck && npm test`.
Latest results: CI on `a8608e24` passed all 21 repository checks (app tests, server unit tests against Postgres, contract, gates, docs, accessibility, golden paths, live end-to-end, smoke and language audits). The RTL layout and tablet sweeps are skipped on pull requests.

## 6. Where the brief and the repo disagree (repo rules win unless the owner says otherwise)

1. **Commits.** AGENTS.md forbids agents running `git add/commit/push`. Agents leave changes in their worktree; only the lead commits. This session may push only to `claude/admiring-hopper-p3dgyu`, so "each PR" becomes one draft PR with one commit set per wave; reviewer reviews the wave diff.
2. **Tokens.** CI allows colours only from `app/src/styles/tokens/*.css`. Handoff tokens are mapped onto those files (missing names added there); the handoff `tokens.css` is not imported separately.
3. **Hijri.** AGENTS.md forbids new dependencies. The app already formats Umm al-Qura through `Intl` (`formatDualDate`); that is reused — no npm package.
4. **Third parties.** ZATCA code + mock already exist and are reused. Najm, SADAD, mada, Apple Pay and bank feeds get a port under `server/src/gov/ports/`, a `GovAccessNotConfigured` error, a `docs/gov-access/<name>.md` open-questions file and a REGISTER row — never a guessed endpoint. Consequence: "Najm matched" and "Pay now" show a real *not configured* state until credentials exist; payments are recorded manually with reference + receipt.
5. **Wave 1 UI is smaller** than the brief assumed: shell and ~75 kit components exist. U1 is gap-fill plus the unified nav.
6. **Existing agents.** `.claude/agents/` already has 8 SALIS agents. The 5 requested agents are added alongside; reviewer/tester briefs point at the existing gate, db-guard and sweep rules rather than restating them.

## 7. Decisions needed from the owner

Approved by the owner on 2026-11-29 ("plan approved, go with your recommendations"). §6 points 1–5 also confirmed.

| # | Item | Decision |
|---|---|---|
| 9.1 | ID formats | Keep the repo's existing job-card and invoice sequences. New document types (CLM, AUTH, RFQ, GRN, STM) use `PREFIX-YYYY-NNNNN`, per tenant per year. |
| 9.2 | Sidebars | One workshop sidebar extending the existing one: Workshop / Parts / Finance / Partners. External actors use the existing portal shell. |
| 9.3 | Hijri | Computed via the existing `Intl` Umm al-Qura formatter (`formatDualDate`). No new dependency. |
| 9.4 | Active nav | Keep the existing app sidebar's active style. |
| 9.5 | Title line-height | 34/40 per tokens. |
| 9.6 | Parts screens | Fluid, with English sub-labels. |
| 9.7 | Parts pricing | Customer sees sale price, never supplier cost. Stock parts: existing sale price. Non-stock: quote cost + per-tenant markup %. **No default markup**: the setting must be set per tenant; while unset, "Send to customer" is blocked with a localized message. |
| 9.8 | Release | One release-gate component with payer-specific checks. |
| #06 | Auto-approval limit | Per-fleet setting, off (null) by default. Compared against total incl. VAT. Logged as channel `auto` against the user who set the limit. Supplementary versions never auto-approve. |
| #15 | Different driver | Per-fleet option. One-time pickup code generated when the vehicle is ready, shown in the fleet portal. Reception enters code + new driver name + ID last 4. Wrong code blocks release and notifies the fleet. |
| QC-retail | Retail QC at release | Owner chose "keep retail as today" (2026-11-29): for retail cards the second-person QC→delivery move counts as the pass unless the garage's recorded-QC gate is on. Fleet and insurance cards always need the six-item round at 6/6, non-switchable. No existing test changes. |
| Payer-only | Who may decide fleet/insurer lines | Only the payer's own portal user; the version's creator can never approve it. Insurer decisions are refused until Wave 3 adds an insurer user. No "on behalf of" path for garage staff. |
| Codes | New document codes | Use the repo's existing helper format `PREFIX-YYYY-NNNN` (4 digits) instead of 5, to stay consistent with existing documents. |
