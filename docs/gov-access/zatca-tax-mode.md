# ZATCA tax mode and readiness — what is decided, what is built, what is blocked

Written by **MVP-17** (2026-10-25). The register row is **G-06** (ZATCA e-invoicing).
Design: [`docs/26_LEGAL_COMPLIANCE/ZATCA_PHASE2_DESIGN.md`](../26_LEGAL_COMPLIANCE/ZATCA_PHASE2_DESIGN.md).
Go-live gates: [`docs/29_OPERATIONS_DEVOPS/GO_LIVE_RUNBOOK.md`](../29_OPERATIONS_DEVOPS/GO_LIVE_RUNBOOK.md) §3.1 rows **P-15, P-16, P-17**.

**Status: nothing in this file has been decided, confirmed or granted.** No adviser has answered §4, the owner has
not recorded a mode in §9, no organisation has completed Fatoora onboarding, and no real ZATCA endpoint has been
called by this task or by anything it ran. That is the honest state, and the rest of this file is what a human can
act on.

What *is* finished is the engineering up to the boundary: the document pipeline (XML, hash chain, QR), the durable
submission queue, the four-step onboarding API, the retention exemption, and — as of this task — a test that pins
what the deployment does in the two states a pilot can be in before anything is granted
(`server/tests/zatca-tax-mode-boundary.test.ts`, 9 tests).

---

## 1. The deployment's mode, and what each value does

`ZATCA_MODE` is a deployment setting, not an organisation setting: one deployment issues one way for every tenant.
The default is `off` (`server/src/integrations/config.ts:105`).

| Mode | What the server does when an invoice is issued | Can anything be claimed about the authority? |
|---|---|---|
| `off` (default) | Phase-1 document: five-field TLV QR (seller, VAT number, timestamp, total, VAT), a `v1` hash chained to the previous invoice, an ICV. Status `unpaid`. **No signed XML, no `zatca_status`, no `zatca_submissions` row** (`server/src/routes/invoices.ts:758-772`). | No. There is no clearance and no reporting. The QR is a document field, not an authority verdict. |
| `mock` | The same Phase-2 pipeline, but the Fatoora client talks to a **local HTTP mock** (`server/src/zatca/mock/fatoora.ts`) started by the test suite or `npm run zatca:mock`. | Nothing, to anybody. The mock is not ZATCA and applies no BR-KSA business rules. |
| `sandbox` | Fatoora **developer portal**. It answers every CSR with a fixed test certificate that does not certify our key, so signature and certificate warnings are expected (see the header of `server/scripts/zatca-sandbox.ts`). | Only that our protocol and cryptography work. Not tax-rule conformance. |
| `simulation` | Fatoora **pre-production**, with a certificate issued for our own key and a real portal OTP. | The meaningful rehearsal, per the design doc §11. |
| `production` | Fatoora production: clearance for standard (B2B) documents, reporting for simplified (B2C) ones. | Only for a document whose own row says `cleared` or `reported`. Never as a statement about the product. |

Whatever the mode, an organisation signs nothing until its own EGS unit is onboarded: `unitForSigning` returns null
without an active unit, and the invoice falls back to the Phase-1 path above
(`server/src/zatca/service.ts:344-347`, `server/src/routes/invoices.ts:667`).

**Two refusals, in both directions.** A deployment whose mode is on but whose key-encryption key is absent reports
`configured: false` and names the missing variable; every onboarding call answers **503
`external_dependency_unavailable`** and no invoice is signed (`server/src/zatca/service.ts:91-100`,
`server/src/routes/zatca.ts:89-97`). A deployment whose mode is `off` answers the same 503 with
`ZATCA Phase 2 is switched off in this deployment (ZATCA_MODE=off).` Both are pinned by the new test file.

---

## 2. The document, in four pieces (what already exists)

| Piece | Where | What it does |
|---|---|---|
| **XML** | `server/src/zatca/ubl.ts`, `server/src/zatca/xml.ts`, vendored XSDs in `server/src/zatca/xsd/` | UBL 2.1 invoices (388), credit notes (381) and debit notes (383), standard and simplified, validated against the schemas. A document whose lines do not reconcile to its stored totals is refused with 422 rather than signed. |
| **Hash + signature** | `server/src/zatca/chain.ts`, `server/src/zatca/xades.ts`, `server/src/zatca/keys.ts` | XAdES-BES over C14N with a secp256k1 key; ICV/PIH chained org-wide under one locked head. The first Phase-2 document continues the Phase-1 chain rather than restarting (`pihOf`, `chain.ts:42`). A rejected document keeps its ICV. |
| **QR** | `server/src/zatca/ubl.ts:443-446` (rounding), `server/src/zatca/xades.ts` (tags) | Phase 1 carries tags 1–5; Phase 2 carries 1–9 — the hash, the signature, the public key and, on a simplified document only, the CA's signature over the stamp certificate (design §6.3). A value over 255 UTF-8 bytes is refused with 422 before the invoice is issued. Printed QR codes are reproduced verbatim from `invoices.qr_code` by the branding path (`server/src/branding/assemble.ts`). |
| **Retention** | `packages/contract/src/entities/retention.ts:418-431`, `server/drizzle/0104_retention.sql:175` | `tax_invoice` is **exempt in code**: no retention run touches `invoices`, and `PUT /retention/policies/:dataClass` answers 422 for it. An issued invoice is a statutory record; a cleared one has been reported with the buyer details it carries, and editing it would break the hash chain. |

The retention *period* is deliberately not implemented. It is a legal question, not a setting — see
[`docs/gov-access/pdpl-retention.md`](pdpl-retention.md) §3, and Q10 in §4 below.

---

## 3. What the operator can see today

| Read | Route | Permission |
|---|---|---|
| Deployment mode, whether it is configured, what is missing, the org's unit, queue counts | `GET /zatca/status` | `admin:v` (owner, superadmin, manager with `v`) |
| The organisation's submission queue | `GET /zatca/submissions` | `invoices:v` + an organisation-wide scope |
| A signed or cleared document (XML) | `GET /zatca/documents/:type/:id` | `invoices:v`; 404 when nothing is signed, 409 while a standard document awaits clearance |
| Why ZATCA rejected an invoice (`zatcaErrors` on the row; empty for the customer it bills), on the invoice's own page | `GET /invoices/:id` | `invoices:v` |
| Cancelling a rejected invoice with a reason, from the same page. It takes no other invoice, so a simplified one refused at reporting is not cancelled there | `POST /zatca/invoices/:id/cancel` | `invoices:e` |
| Chain integrity, document by document | `GET /zatca/chain/verify` | `audit:v` + an organisation-wide scope |
| Onboarding steps | `POST /zatca/onboarding/{csr,compliance-csid,compliance-checks,production-csid,revoke}` | `admin:e` |

Every onboarding step is audited without its secrets — the OTP, the CSID token and the sealed secrets never reach
the audit log (`tests/zatca-e2e.test.ts`, "audited every step, and no secret, token, key or OTP reached the audit
log"). The OTP is stored nowhere.

---

## 4. The questions a qualified tax adviser has to answer (not an engineer)

These are the nine decisions in the design doc §12, re-read against the code in this task. **None has been
answered.** Each row says what the code does today, so the adviser is answering about the real system rather than a
description of it.

| # | Question | What the code does today | If the answer is different |
|---|---|---|---|
| 1 | Is "a buyer VAT number makes it standard (cleared); no VAT number makes it simplified (reported)" the right rule? What about a B2B buyer identified only by a CRN? | `profileFor()` — `server/src/zatca/service.ts:121-123`; a standard invoice without a buyer address is refused with 422 (`routes/invoices.ts:669-672`) | A change in `profileFor` plus the address gate; every already-issued document keeps the profile it was issued under |
| 2 | Does ZATCA accept a document-level **charge** named "Rounding adjustment", for the rare case where lines round down? | `ubl.ts:443-446` emits it as an allowance or a charge with VAT on the net | A change in the UBL builder; totals stay halala-exact either way (§5 of the design) |
| 3 | Is printing the ledger's proportional VAT on a credit note acceptable, when it may be one halala from taxable × 15 %? | Credit-note totals come from the ledger split (`server/src/accounting/credit-effects.ts`) | A change in credit-note arithmetic — it would move money, so it needs the adviser first |
| 4 | Is the invoice's own issue instant the right **supply date** (KSA-5), or should the job card's completion date be used? | KSA-5 is the tax point (`ubl.ts:434`); the system records no separate delivery date | A new column and a rule; no schema change is made before the answer |
| 5 | Should the first Phase-2 document continue the existing ICV/PIH (as it does), or restart at ICV 1? | `pihOf` bridges the v1 hash into the PIH (`chain.ts:42-46`) | A one-line change in `pihOf`, plus a migration decision for existing chains |
| 6 | Do **rejected** documents stay in the chain, keeping their ICV, with the next document's PIH being the rejected one's hash? | Yes — a rejection moves `zatca_status` only; ICV and hash stay | A change in the chain writer; it would also change `GET /zatca/chain/verify` |
| 7 | Do standard documents post to the ledger at **clearance**, not at issue (simplified ones post at issue)? | Standard posts when cleared (`zatca/service.ts:522-540`), simplified at issue | A ledger-timing change; it moves revenue between periods |
| 8 | Are `IssueTime` and QR tag 3 the right format — KSA civil time, no zone suffix? | Emitted that way (`ubl.ts:408`, QR encoder) | A formatting change; every historical QR stays as issued |
| 9 | Should payment means on credit and debit notes follow the refund method, or stay code 10 (cash)? | Code 10 on both (`service.ts` `paymentMeansCode: '10'`) | A change in the note builders |
| 10 | **How long must a tax invoice be kept, and what happens at the end of that period?** | Nothing purges `invoices`; the class is exempt in code | A retention period would be a policy row, but only after counsel states the period — see `pdpl-retention.md` §3 |
| 11 | **Which legal entity issues the invoice** for each pilot organisation (and for the parts store), with which VAT number and which Fatoora onboarding? | The organisation's own recorded VAT number is stamped at issue (`routes/invoices.ts:699-711`); under Phase 2 the EGS unit's registration is used | A new organisation row per entity, or a transfer-pricing question — it decides whose CSID signs |
| 12 | Does the pilot need Phase 2 at all, or is a Phase-1-only operation lawful for these supplies while onboarding is incomplete? | Phase 1 is complete and works (§1); Phase 2 is opt-in per deployment | This is the owner's decision under advice — it is **P-16**, and a Phase-1-only answer is a lawful alternative only if it is written down and the customer-facing promises match (§8) |

### 4a. Which VAT period a sale belongs to (reviewed 2026-12-26)

These four apply in **every** mode, `off` included: they decide the period of the VAT return, not the e-invoice. The
review read the published texts and changed no VAT code. The rule is Article 23(1) of the
[GCC VAT Agreement](https://zatca.gov.sa/ar/RulesRegulations/Taxes/Documents/GCC%20VAT%20Agreement.pdf): tax falls due
on the date of supply, of the invoice, or of full or partial payment, "whichever comes first, and to the extent of the
received amount". For a service the date of supply is the day it was completed (Article 23(2)(d)).

**What agrees with it.** An issued invoice is returned by its issue instant, read as a Riyadh day, which is right
whenever the invoice comes before the payment and not after the work. Drafts and cancelled drafts are left out. A
credit note is taken off its own period, never the invoice's, as
[ZATCA's invoicing guideline](https://zatca.gov.sa/en/HelpCenter/guidelines/Documents/Guideline-for-Tax-Invoicing-and-Records-under-VAT-Provisions.pdf)
§7.1.1 sets out.

| # | Question | What the code does today | What the published rule says |
|---|---|---|---|
| 15 | **Advance payments.** How should a deposit taken before the work be invoiced and returned? | A payment on account (`POST /accounting/payments` with no invoice) credits the customer's receivable. No VAT is due on it and no tax invoice is made until the job is invoiced (`server/tests/finance-period-consistency.test.ts` pins this) | Tax is due on receipt, to the extent received, and a tax invoice for the advance is due within 15 days of the end of that month (guideline §4.5.1) |
| 16 | **Work finished in one period and invoiced in the next.** Which period is it returned in, and should the system warn? | The invoice's issue date decides. A job card records its status and not when it was completed, so the case cannot be detected | The completion date comes first, so it decides; the invoice itself is due by the 15th of the month after the supply (Implementing Regulations, Article 53(1)(b)) |
| 17 | **A note issued later than what caused it.** Is the note's issue date always enough? | Credit and debit notes are both returned by their own issue date; the date of the return or price change is not recorded | A decrease goes in the period of the note or the event, **whichever is later**; an increase goes in the period of the **event** (Article 40(4) and (5) of the [Implementing Regulations](https://zatca.gov.sa/en/RulesRegulations/Taxes/Documents/Implmenting%20Regulations%20of%20the%20VAT%20Law_EN.pdf)) |
| 18 | **Special bases.** Does any workshop use the cash accounting basis, or supply a government body under the procurement law? | Neither is modelled: every return is on the invoice basis | Both have their own dates (the cash accounting article; Article 20(5)) |

Until these are answered, a workshop that takes deposits or invoices late has to check its return by hand.

---

## 5. The owner's decisions, and the only place they can be recorded

The go-live runbook already names them. None is recorded:

- **P-15 [H]** — tax-adviser sign-off on Q1–Q12 above. Blocks every `ZATCA_MODE` other than `off`.
- **P-16 [D]** — the ZATCA mode at T-0 and for each pilot organisation: `off` or `production` (or, if the
  adviser requires, a staged `simulation` first).
- **P-17 [H]** — for each pilot organisation that goes to Phase 2: the **real Fatoora portal OTP**, entered by that
  organisation's own admin. No code path fabricates one, and an agent must not hold it.

The decision is recorded in **§9 of this file**, by the owner, in the owner's own words, with a date and a
reference to the adviser's written opinion. An agent must not fill it in, and a blank row means *undecided*, not
*approved*.

---

## 6. Per-organisation onboarding checklist (the operator runs this; an agent does not)

Preconditions: P-15 and P-16 recorded in §9; the organisation's VAT registration certificate to hand; a named
operator and a named organisation admin.

| # | Step | Who | Evidence produced (redacted) |
|---|---|---|---|
| 1 | Install `ZATCA_KEY_ENCRYPTION_KEY` (32 bytes base64) and `ZATCA_API_BASE`/`ZATCA_MODE` in the deployment's secret store. Keep a copy of the key outside the database backups: losing it means every organisation must re-onboard. | Operator | The fact of installation and where it is held — **never the key** |
| 2 | Restart, then `GET /api/v1/zatca/status`. Expect the chosen mode, `configured: true`, `missing: []`, `unit: null`. | Operator | The JSON with the mode and an empty `missing` |
| 3 | Organisation records its **real** seller VAT number and CR in Settings → Organization (Phase 1 already refuses to issue without the VAT number). The CSR reads both from this row; a missing number, a malformed one, or a published sample / demo VAT number (`ZATCA_TEST_VAT_NUMBERS`: `300000000000003`, `399999999900003`, `300123456700003`), or the placeholder CR number `0000000000` (`ZATCA_TEST_CR_NUMBERS`), is refused against `simulation` and `production`. | Org admin | The organisation's settings row, VAT number as on the certificate; `GET /zatca/status` → `seller.problems: []` |
| 4 | Settings → E-invoicing, step 1 (or `POST /zatca/onboarding/csr`): the branch's EGS details, the national address and, if the display name is a trade name, the registered legal name; `egsSerialNumber` as `1-<solution>\|2-<model>\|3-<serial>`. The VAT and CR numbers are not typed. | Org admin | Unit id, status `csr_generated` |
| 5 | In the Fatoora portal, the org's admin obtains the OTP and enters it in step 2 (`POST /zatca/onboarding/compliance-csid { otp }`). The OTP is used once and stored nowhere. | Org admin | Unit status `compliance_issued`, the portal's request id and disposition message — **never the OTP** |
| 6 | `POST /zatca/onboarding/compliance-checks` — six signed samples. Capture every result, including warnings. | Org admin | The `{ passed, results[] }` response |
| 7 | `POST /zatca/onboarding/production-csid`. The unit becomes `active` and signs from then on. | Org admin | Certificate issuer, serial and expiry as `presentUnit` shows them — **never the token or secret** |
| 8 | First real **simplified** invoice: issue, then read `GET /zatca/submissions` until `reported`. | Operator | Queue row (`status: done`, mode `reporting`), invoice `zatca_status = reported` |
| 9 | First real **standard** invoice to a buyer with a VAT number and a national address: issue, then read the same route until `cleared`; confirm the receivable posted once and the whole document downloads from `GET /zatca/documents/invoice/:id`. | Operator | Queue row, `zatca_status = cleared`, the `journal_entries` row, the document's hash |
| 10 | **Rejection evidence.** Do **not** manufacture a rejection against the real authority: a refusal is recorded against the taxpayer. Take it from the mock suite, or from a genuine refusal the portal returns. | Operator | The rejected document's `zatca_status`, the portal's messages, and the cancellation (`POST /zatca/invoices/:id/cancel`) if it was voided |
| 11 | **Retry evidence.** From the queue under an injected fault (mock: `tests/zatca-e2e.test.ts` "the durable queue"), or from a real transient outage. | Operator | `attempts`, `lastHttpStatus`, `lastError`, `next_attempt_at` before and after |
| 12 | **Reconciliation.** `GET /zatca/chain/verify` over the org (no break, every document in ICV order); the queue's counts by status; the ledger's receivables and VAT payable against the issued/cleared documents. | Operator | The verifier's report, the queue counts, and the two ledger totals |
| 13 | Nothing to install for retries: the API drains the queue itself, ten seconds after start and every five minutes (`server/src/jobs/zatca-drain.ts`). Restart the API once and confirm that it still does. | Operator | One `zatca drain pass` log line from after a restart |

**Redaction rules for everything filed as evidence:** no OTP, no CSID token, no sealed secret, no key-encryption
key, no buyer national address in full, no buyer VAT number beyond what the tax document itself must show. Keep
request ids and statuses — those are the point.

---

## 7. What must still be built before the mode can be flipped

These are engineering items, discovered while preparing this pack. None is a legal question. Reviewed 2026-12-27:
items 1 and 4 are done; retries after a restart (`server/src/jobs/zatca-drain.ts`) and the ZATCA settings in the
environment templates (`deploy/env/*/.env.example`) are too. The rest is open. Nothing in this section was tested
against a ZATCA address: only against the local mock.

1. **Done (earlier).** ~~The ZATCA settings screen states the wrong thing once the mode is not `off`.~~ It reads
   `GET /zatca/status`; since 2026-12-13 it also drives the four onboarding steps for `admin:e`
   (`app/src/screens/compliance/ZatcaOnboardingPanel.tsx`) and names a missing or sample/demo seller number.
   Original note: `app/src/screens/compliance/ZATCASettings.tsx`
   prints a fixed sentence — "no ZATCA integration is configured in this deployment … nothing clears, reports or
   syncs" — which is true today (mode `off`) and false the moment an organisation is onboarded. It must read
   `GET /zatca/status` and say what the deployment actually does.
2. **That screen and the status route disagree on who may look.** The screen follows the `accounting` module
   (accountant, manager, owner, superadmin, test — pinned in `app/tests/compliance-tax-screens.test.tsx`), while
   `GET /zatca/status` requires `admin:v`, which an accountant does not hold (`packages/contract/src/rbac.ts:245`).
   Wiring the screen as it stands would answer 403 for the accountant. Which audience should see the deployment's
   tax mode is a permission decision, not a code decision.
3. **Certificate renewal** (§13 of the design). Open. The owner, managers and accountants get one inbox warning when
   a live unit's certificate has under 30 days left, and the E-invoicing page shows the days left as a warning, but
   nothing renews it. Until a renewal route exists, the way through is to revoke the unit and onboard a
   new one (a new OTP from the portal); the chain is organisation-wide, so the new unit continues it. A CSID that
   expires mid-pilot stops issuance.
4. **Done (2026-12-27).** ~~Reporting-deadline breach (§13): a submission still pending past `deadline_at` raises no
   alert.~~ A document still waiting with under 6 hours left files one inbox warning, and one more once the limit has
   passed (`server/src/jobs/zatca-warnings.ts`). The E-invoicing page counts both.
5. **KEK rotation** (§13). Open: the decrypt-and-reseal script does not exist. Rotation is a production event, not an
   urgent one, but it must exist before the first rotation is needed.
6. **Bilingual refusal.** The 503 for an unconfigured authority carries one English sentence. Every government port
   under `server/src/gov/` carries both languages; ZATCA predates that rule and lives outside it. If the onboarding
   screens are built, the refusal should carry Arabic too — an open question, not a change made here.
7. **VAT groups.** Open. One line in the repository touches them: the certificate request's organisational unit (OU) is
   "the branch or organisational unit (for a VAT group, the TIN)" (a comment in `server/src/zatca/keys.ts`, which
   names no source). So for a group member the branch field must hold the member's tax number. Nothing here settles
   how a group's VAT number is recognised, what shape the member's number has, or which number the invoices then
   carry. So the onboarding form asks for the branch name and
   does not check it. A workshop in a VAT group is not onboarded until Q19 is answered.

---

## 8. What may be said, in each state

| State | Permitted | Never |
|---|---|---|
| `ZATCA_MODE=off` (today) | "Invoices carry the seller's VAT number, a QR code and a chained hash." | "Cleared", "reported", "compliant", "certified", «متوافق مع الزكاة والضريبة», or any present-tense claim of integration with Fatoora |
| Phase 2, one organisation onboarded | Per document: "this invoice was cleared/reported by ZATCA" — read from that row's own status | Any statement about the product, another organisation, or a document whose row does not say `cleared`/`reported` |
| Any state | "Tax invoices are retained as statutory records." | A retention period, until counsel states one (Q10) |

Enforcement on the public site: `VERIFIED_CLAIMS.md` §5 and `app/scripts/check-verified-claims.mjs`, which rejects
every certification and compliance phrasing in English and Arabic and requires the mandated sentence while Phase 2
onboarding is incomplete. The parts store's wording is additionally governed by
[`docs/gov-access/store-tax-invoices.md`](store-tax-invoices.md).

---

## 9. The decision record — to be completed by the owner, not by an agent

| Organisation | Mode approved | Adviser reference (P-15) | Owner (name, date) | Scope and limits stated | Onboarding evidence filed at |
|---|---|---|---|---|---|
| | | | | | |
| | | | | | |

A blank row is **undecided**. An entry here is the only thing that authorises a mode other than `off`; the
deployment setting alone is not approval, and this table is not a substitute for the adviser's written opinion —
it points at it.

---

## 10. Cross-references, and who reuses this

- **Register row G-06** (`docs/gov-access/REGISTER.md`): the source file where our code stops is
  `server/src/zatca/service.ts`; the port is the existing Fatoora client (`server/src/zatca/fatoora.ts`), which is
  not a `server/src/gov/` port because it predates that rule — it is registered here instead.
- **Parts store** (`store-tax-invoices.md`): same authority, different issuing-entity question; its fallback
  (Salla's own ZATCA app) is a lawful alternative only while SALIS AUTO's Phase 2 onboarding is incomplete.
- **Branded documents (V5-02)**: `server/src/branding/assemble.ts` prints `invoices.qr_code` verbatim and locks the
  ZATCA blocks of the printed layout. Nothing there may reconstruct a QR.
- **Retention (V5-04) and PDPL (OC-03)**: `tax_invoice` is exempt in code, so an erasure request cannot touch an
  invoice; the period remains counsel's question.
- **Invoices, credit notes, debit notes, refunds, commissions**: all of them reach this service only through the
  document it signs; none may alter XML, the hash chain or the QR.
- **Journeys**: GP-MVP-01 step REG-07 and GP-MVP-02 step CYC-12 issue an invoice and stop at the same service; with
  the mode `off` no document is submitted and no clearance is claimed.

---

## 11. Open questions, by owner

| Ref | Question | Who answers |
|---|---|---|
| Q1–Q9 | The nine in §4 | Qualified tax adviser (P-15) |
| Q10 | Retention period for tax invoices, and what happens at the end | Counsel, then an administrator records the policy |
| Q11 | Which legal entity issues, with which VAT number and CSID | Owner, on the adviser's advice |
| Q12 | Phase 2, or a documented Phase-1-only operation for the pilot | Owner, on the adviser's advice (P-16) |
| Q13 | Who may see the deployment's tax mode (item 2 in §7) | Owner / security |
| Q14 | Should the unconfigured refusal carry Arabic as well (item 6 in §7) | Engineering owner |
| Q15–Q18 | The VAT period of advances, late invoices, late notes and the special bases (§4a) | Qualified tax adviser |
| Q19 | Is any pilot workshop a member of a VAT group, and if so what must the certificate request and the invoices carry (item 7 in §7) | Owner says whether; qualified tax adviser says what |

Until Q1–Q12 are answered and §9 is filled in, the required state is `ZATCA_MODE=off`: invoices issue as Phase-1
documents, every onboarding route answers 503, and nothing claims a clearance. That is tested, not asserted — see
`server/tests/zatca-tax-mode-boundary.test.ts`.
