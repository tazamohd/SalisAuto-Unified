# Measurement and reproducible economics contract — Task 08

**Document status:** Prepared internal measurement contract; not a live operating report.  
**Preparation date:** 24 October 2026  
**Activation status:** needs human  
**Scope:** Riyadh-first workshop-management SaaS launch planning. This document does not evidence product readiness, customer activity, spend, revenue, tax treatment, consent, or channel performance.

## 1. Decision basis and current data state

The first-market, destination, target release date, and planning calendar are owner-supplied planning inputs: Riyadh, `salisauto.app`, 1 January 2027, and proposed December 2026–March 2027 planning months. The SAR 8,000–10,000 monthly range is a planning ceiling only; it is not actual expenditure and must **never** enter a CAC numerator. The calendar interpretation, cost coverage, and VAT/labour/tool treatment still require owner and finance confirmation. [Owner launch decisions](OWNER-LAUNCH-DECISIONS.md#inputs-supplied-by-the-owner)

No actual acquisition costs, paid customers, contracts, payments, recognized revenue, direct cost-to-serve, activation events, retention states, or cohorts were supplied. The companion [inputs template](08-economics-inputs.json) therefore sets every real operating field to `null`; the blank [funnel register](08-funnel-register.csv) has no records. A missing value is not zero and is not estimated or forward-filled. [Workstream brief](../../.work/marketing-department-build-2026-10-24/08-task-brief.md#core-controls)

The only numeric commercial inputs in this pack are expressly unapproved hypotheses: Essentials SAR 499/month, Professional SAR 999/month, and Network SAR 2,499/month (up to three branches), before applicable VAT; a 10% annual discount is also a hypothesis. They are not customer prices, application-plan mappings, invoices, or revenue. [Execution brief](../../.work/marketing-department-build-2026-10-24/execution-brief.md#shared-business-hypothesis-not-owner-approved-fact)

## 2. Source-of-truth and data-handling contract

Until an owner-approved CRM, billing, payment, product-analytics, and accounting boundary exists, the CSV register is the controlled manual source-of-truth **for entered observations only**. It is a temporary register, not evidence that any system is connected or that a workflow is live.

1. Enter one event, financial observation, or reconciliation observation per row. Do not create summary rows that overwrite event history.
2. Assign an immutable `record_id` and, where an event occurred, an immutable `event_id`. Use opaque internal entity IDs, not names, email addresses, phone numbers, or free-form customer identifiers.
3. Record `occurred_at_utc` as the actual event time and `recorded_at_utc` as the entry time in ISO 8601 UTC. Preserve the original source time and timezone in `source_locator` or an attached controlled source record when different.
4. `source_system` identifies the originating record system or approved manual evidence; `source_locator` identifies the exact source record, report, invoice, bank/payment receipt, contract, or approved evidence location. Do not enter a generic system name without a locator.
5. Leave a field empty when it was not observed or is inapplicable. Record an observed zero only when the underlying source proves zero and `evidence_reference` explains it.
6. Create a new correction/reconciliation row rather than silently changing a historical source fact. Record the reconciler, time, and status in the reconciliation columns.
7. Store only data permitted by the approved privacy, consent, retention, and access policies. `consent_basis_status` is a control field, not evidence that consent has been obtained.

**Controlled record types (proposed):** `event`, `financial_observation`, `source_snapshot`, and `reconciliation`. Controlled values and access owners need owner, privacy/legal, sales, product, finance, and operations approval before live use.

## 3. Funnel and lifecycle metric dictionary

All count metrics are counts of **distinct opaque organization/customer entity IDs** after documented deduplication for the stated period. A row status alone does not prove an event without its timestamp and evidence locator.

| Metric | Inclusion rule | Exclusions / boundary | Primary register evidence |
|---|---|---|---|
| Raw enquiry | A captured prospective organization request with an `event_id`, event timestamp, source fields, and a permitted source record. | Spam, test, duplicate, or undocumented entries must not be recast as accepted enquiries. | `raw_enquiry_status`, source and event fields |
| Accepted enquiry | A raw enquiry whose accountable reviewer records `accepted_enquiry_status` as accepted under an approved acceptance policy. | Form receipt, lead score, or calendar click alone. The acceptance policy is not yet approved. | Accepted status, owner role, event/source evidence |
| Qualified opportunity | An accepted enquiry that meets the owner-approved qualification rule and is marked qualified. | An unapproved or inferred qualification score. | `qualified_opportunity_status`, evidence reference |
| Walkthrough booked | A confirmed walkthrough/demo booking associated with an opportunity. | A proposed time, unsent invitation, or no-show. | `walkthrough_booking_status` and source locator |
| Walkthrough held | A walkthrough actually completed and evidenced by an attendance or meeting record. | Booked, canceled, no-show, or unverified meeting. | `walkthrough_held_status`, occurred time, source locator |
| Commercial next step | A documented post-walkthrough action (for example, approved scope review) recorded under an approved sales process. | A promise, forecast, or assumed follow-up. | `commercial_next_step_status`, evidence reference |
| Signed contract | A contract marked signed with `contract_signed_at_utc` and an authoritative contract record. | Drafts, quotes, verbal indications, unsigned order forms, and plan hypotheses. | `contract_status`, signature timestamp, source locator |
| Paid customer | A distinct organization with its first reconciled payment against an eligible signed contract, evidenced by `first_payment_received_at_utc`. | Signed-only contracts, issued invoices, free trials, failed payments, pending transfers, and unreconciled receipts. | `paid_customer_status`, payment time, reconciliation status |
| Cash received | Actual cash receipt amount evidenced by the approved payment/bank source. | Contract value, invoice face value, price-list amount, and revenue recognition. | `cash_received_sar`, source locator, reconciliation status |
| Revenue recognized | Amount finance recognizes in the stated recognition period under an approved accounting policy. | Cash received, contracts, invoices, forecasts, and plan prices. | Recognition status/period, `revenue_recognized_sar`, finance evidence |
| Activation | A product owner-approved meaningful-use event recorded with `activation_event_id` and `activation_at_utc`. | Login, invitation, demo, configuration, or a guessed product milestone unless the approved activation definition says otherwise. | Activation status/event/time |
| Retained customer | A previously paid customer evidenced as paid and in force at a defined `retention_as_of_utc` snapshot under an approved billing/entitlement rule. | Assumed retention, silence, or a non-expired contract without billing/entitlement evidence. | Retention status/as-of time and source locator |
| Expansion | Positive, reconciled change in contracted or recognized recurring revenue for the same customer against a documented baseline. | Price hypothesis, expected seat/branch growth, one-off service, or a reclassification without a baseline. | Expansion status/event, before/after source evidence |

## 4. Event and source capture requirements

Use the header-only [funnel register](08-funnel-register.csv) as the import/template contract. The required source fields make each metric reconstructable without inferring a channel, status, or amount.

| Event or observation | Minimum fields before it can support reporting |
|---|---|
| Enquiry capture | `record_id`, `event_id`, `entity_type`, `entity_id`, `occurred_at_utc`, `recorded_at_utc`, source fields, `raw_enquiry_status`, consent status, and evidence locator |
| Funnel stage change | The relevant stage status, event/source record, responsible owner role, actual event time, and reconciliation state |
| Contract | Contract status, actual signature timestamp, entity ID, authoritative locator, contracted amount/basis where available, and reconciliation state |
| Payment/cash | Entity ID, actual payment time, `cash_received_sar`, source locator, paid-customer state where applicable, and reconciliation state |
| Revenue | Recognition status, beginning/end recognition period, `revenue_recognized_sar`, finance source locator, currency/basis confirmation, and reconciliation state |
| Activation/retention/expansion | Entity ID, actual event/as-of time, documented definition/version, source locator, and reconciliation state |

Do not report a rate if either its numerator or denominator fails the requirements above. A period report must include its UTC interval, extraction/as-of time, source-system names, source locators or controlled evidence references, attribution-model version, reconciliation state, currency, and amount basis.

## 5. Attribution contract

**Proposed manual model name:** `manual-v1-pending-approval`. This model is not operational until sales, marketing, privacy/legal, and finance approve the channel taxonomy, consent basis, access boundary, and data-retention treatment.

1. Capture the raw-enquiry source at the time it is observed: `channel_group`, `source_detail`, `landing_page_or_referrer`, `source_system`, and `source_locator`. Preserve raw campaign/referrer evidence; do not overwrite it with a later sales assessment.
2. The acquisition credit for a converted paid customer is the documented eligible source linked to its original raw enquiry. Eligibility requires a contemporaneous source record. If no eligible source exists, report `unattributed`; do not guess direct, organic, referral, paid, marketplace, or provider origin.
3. A direct visit does not overwrite a prior evidenced non-direct source. A new eligible enquiry can create a separate opportunity only after deduplication rules are approved and applied.
4. Freeze the original acquisition attribution when the opportunity becomes a paid customer. Later touches may be preserved as assisted evidence but do not rewrite acquisition CAC without a documented model-version change.
5. Never treat the unresolved phrase “zz market” as a channel, marketplace, provider, or store. It remains an unresolved source detail pending owner clarification. [Owner launch decisions](OWNER-LAUNCH-DECISIONS.md#inputs-supplied-by-the-owner)
6. Compare channels only within the same `attribution_model_version`, reporting interval, customer definition, and cost basis. A model change requires a new version, a documented effective date, and parallel/segmented reporting rather than a restatement hidden in the same series.

## 6. Revenue, cohort, and cost boundaries

### Revenue and cash

A signed contract, contracted amount, invoice, cash receipt, and recognized revenue are separate states. Revenue reporting may begin only after finance approves the recognition policy, source system, currency, VAT treatment, refunds/credits treatment, and reconciliation owner. All proposed prices in this pack are stated before applicable VAT; this is not a tax conclusion. [Pricing evidence limits](../../.work/marketing-department-build-2026-10-24/verified-pricing-evidence.md#tax-source)

### Period and cohort definitions

- **Period:** a fixed UTC start and end. A period CAC counts only eligible acquisition costs and first-time paid customers in the same stated period.
- **New-paid cohort month:** `YYYY-MM` derived from the customer’s first reconciled payment timestamp in UTC. Cohort assignment is frozen once reconciled; corrections are added as adjustment/reconciliation records with reason and source.
- **Cohort CAC:** eligible acquisition costs traceable to that original cohort divided by distinct new paid customers in that cohort. Costs that cannot be attributed to a cohort remain unallocated and must not be silently assigned.
- **Retention cohort:** a cohort’s paid/in-force state measured on a named as-of date. Do not label contract age, a lack of cancellation, or missing billing data as retention.

### CAC cost eligibility

Before reporting CAC, finance and the owner must approve a written cost taxonomy and the treatment of paid media, creative/production, agencies, sales payroll/commission, tooling, discounts, refunds, taxes, capitalized costs, and shared overhead. The numerator must be actual, reconciled acquisition cost under that taxonomy for the same period/cohort. The owner’s planning range is metadata only and is excluded from all calculations until actual cost evidence exists.

## 7. Economics formulas and fail-closed outcomes

The [calculator](08-economics.py) uses `Decimal`, keeps unrounded internal arithmetic, and exposes output values as SAR strings. It only calculates when every named actual input is supplied and valid.

| Measure | Formula | Required actual inputs | Unavailable / invalid outcome |
|---|---|---|---|
| Annual hypothesis invoice | monthly hypothetical rate × 12 × (1 − hypothetical annual discount) | Explicit hypothesis monthly rate and discount | Invalid input only; output remains a hypothesis before applicable VAT |
| Period CAC | actual eligible acquisition cost in period ÷ distinct new paid customers in period | Same-period reconciled actual cost and count of first-time paid customers | Missing input; zero acquired customers; invalid negative amount/count |
| Cohort CAC | actual eligible costs traceable to cohort ÷ distinct new paid customers in cohort | Reconciled cohort cost and cohort customer count | Missing input; zero acquired customers; invalid negative amount/count |
| Monthly contribution | actual recurring revenue − actual direct cost to serve | Same-period actual recurring revenue and direct incremental cost | Missing input or invalid negative input |
| Contribution margin | monthly contribution ÷ actual recurring revenue | Valid contribution inputs and positive recurring revenue | Missing input, zero revenue, or invalid input |
| Contribution per active paid account | monthly contribution ÷ active paid accounts | Valid contribution inputs and positive active paid-account count | Missing input, zero active accounts, or invalid input |
| CAC payback months | CAC ÷ monthly contribution per acquired customer | Actual/derived CAC plus same-basis monthly revenue and direct cost per acquired customer | Missing input; zero/negative contribution is `nonviable_nonpositive_contribution`, never negative payback |

An actual zero cost may be reported only when a source locator and reconciliation prove it; it is distinct from a missing cost. A zero acquisition denominator is never treated as CAC = SAR 0. The calculator does not calculate LTV, churn, retention rate, blended return, forecast, or ROI because no supported customer history, churn definition, cost basis, or forecast authorization exists.

## 8. Reconciliation and reporting close checklist

Run this checklist for every reporting cut, not only at launch:

1. Freeze the period/cohort boundaries and the UTC as-of timestamp. Preserve the register extract/version used.
2. Deduplicate opaque entity IDs under the approved matching rule. Keep an exception list and its reviewer; never delete duplicate source evidence.
3. Reconcile signed-contract events to their authoritative contract records; separately reconcile paid-customer events to actual payment/bank evidence.
4. Reconcile cash totals to approved financial evidence and recognized revenue totals to finance’s period close. Record any unresolved difference; do not force equality between cash and recognized revenue.
5. Reconcile acquisition-cost records to actual approved finance evidence and ensure the cost interval/cohort matches the denominator. Exclude planning ceilings, quotations, and unapproved commitments.
6. Check attribution version, source evidence, consent state, customer-cohort assignment, currency, tax basis, refunds/credits, and status changes. Preserve conflicts rather than selecting an unsupported value.
7. Mark every metric as reconciled, pending, conflicted, or unavailable. A report is not “zero” merely because a source has not been received.
8. Record the person/role who performed the close and the time in the register. Obtain finance approval before using recognized-revenue or margin reporting externally.

## 9. Explicit CLI use

From the repository root on Windows, run the calculator only with a deliberate JSON snapshot located inside this Task 08 output or work directory:

```powershell
py -3 .\outputs\marketing-department-build-2026-10-24\08-economics.py --input .\outputs\marketing-department-build-2026-10-24\08-economics-inputs.json
```

The calculator writes JSON to standard output and does not write files, connect to a network, query a database, invoke an LLM, install packages, or read an input outside this Task 08 output/work boundary. To retain a result, redirect standard output only to an approved Task 08 work/output path after review. Run the embedded non-operating checks with:

```powershell
py -3 .\outputs\marketing-department-build-2026-10-24\08-economics.py --run-checks
```

`--run-checks` uses fixed unit-test constants solely to test calculation behavior; those constants are not SalisAuto operating data. The supplied JSON template is a valid input test: it returns explicit unavailable statuses for all actual economics instead of fabricated zero values.

## 10. Practical operating sequence

1. Approve the data owners, privacy/consent basis, source systems, allowed identifiers, access rights, and retention schedule.
2. Approve the acceptance, qualification, activation, paid-customer, retention, expansion, attribution, and cost-taxonomy definitions.
3. Populate the blank register only from actual controlled evidence; retain source locators and reconciliation records.
4. Populate the JSON input with one specific reporting period/cohort and its source references. Keep actual fields `null` until the evidence is available.
5. Run the calculator and retain its output with the exact input snapshot. Investigate all unavailable, invalid, unallocated, or conflicted states before interpreting a comparison.
6. Have finance validate cash/revenue/cost treatment and the owner approve any operational dashboard, target, spend, or external claim.

## 11. Activation backlog and limits

**Prepared:** a blank controlled register, data dictionary, attribution/reconciliation contract, null-safe machine-readable input template, and reproducible local calculator.

**Still needs human approval or evidence:** intended pre-launch calendar; budget coverage and exact spending categories; final pricing and entitlements; source-system and domain/intake verification; owner/legal/privacy consent rules; finance recognition, VAT, cost, refund, and reconciliation rules; product activation event; actual product readiness; owner/accountable reviewers; actual customer, payment, cost, and revenue records; clarification of “zz market.” [Owner launch decisions](OWNER-LAUNCH-DECISIONS.md#still-required-before-live-execution)

No outreach, publication, spending, data collection, system connection, payment action, or reporting of actual economics was performed to prepare this document.

## References

1. [Marketing department execution brief](../../.work/marketing-department-build-2026-10-24/execution-brief.md), accessed 24 October 2026 — workstream scope, pricing and evidence limits.
2. [Owner launch decisions](OWNER-LAUNCH-DECISIONS.md), recorded 24 October 2026 — Riyadh-first planning input, `salisauto.app`, target release, planning ceiling, and unresolved items.
3. [Workstream 08 task brief](../../.work/marketing-department-build-2026-10-24/08-task-brief.md), prepared 24 October 2026 — required artifacts and controls.
4. [Verified pricing evidence](../../.work/marketing-department-build-2026-10-24/verified-pricing-evidence.md), observed 24 October 2026 — pricing/tax evidence boundary; no price is imported as SalisAuto fact.
5. [Verified claims register](../../VERIFIED_CLAIMS.md), internal — public-claim limitations; no product outcome, customer, performance, or certification claim is inferred here.
