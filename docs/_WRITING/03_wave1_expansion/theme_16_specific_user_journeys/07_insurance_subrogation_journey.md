# Insurance Subrogation Journey: Body-Shop Claim End-to-End

## Executive Summary

A body shop using SalisAuto / SLIS-GMS handles dozens of insurance claims a month, and each one is a multi-week dance between the customer, the at-fault driver's insurer, the body shop's repair team, and — when the claim is the customer's own — a subrogation process where the insurer chases recovery from the at-fault party. This document walks the full journey: from accident report to final payment received, with particular attention to subrogation flows where the body shop becomes both repair provider and evidence steward. Done well, the journey takes 35 days; done poorly it runs 90+ days with bad debt, customer frustration, and damaged insurer relationships. Our product's job is to make the well-run version feel default.

## Table of Contents

1. Day 0 — The Accident
2. Day 1-3 — Estimate and Claim Open
3. Day 4-7 — Authorization and Repairs Begin
4. Day 8-15 — Repair, QC, and Delivery
5. Day 16-30 — Insurance Invoice and Initial Collection
6. Day 31-60 — Subrogation Pursuit
7. Day 61+ — Recovery, Reconciliation, and Lessons
8. What Our Product Provides at Each Stage

---

## 1. Day 0 — The Accident

A customer's vehicle is hit at a Riyadh intersection at 18:42 on a Sunday. The other driver accepts fault. The customer photographs the scene, exchanges details, calls Najm (the traffic incident reporting service), waits for the report, and drives the vehicle home. The next morning she calls her insurer to report the claim, then calls her preferred body shop — a SalisAuto customer — to ask if they can take her vehicle. The body shop's service advisor opens an incoming case in the platform from her WhatsApp message and pre-populates the customer profile from their existing record.

The first product touchpoint matters. The advisor opens a "new insurance case" workflow that asks four questions: at-fault party (other driver, self, unknown), insurer name and policy number, Najm report number, and is the vehicle drivable. Each answer drives downstream behavior: an at-fault-other case opens a subrogation track from day one; a self-fault case routes to a comprehensive-coverage workflow; a no-fault-determined case stays in a holding pattern until Najm provides the determination. The data captured in 90 seconds at intake removes 80% of the back-and-forth that historically plagued claim handling.

```
Day 0 Events
────────────
18:42  Accident occurs
19:30  Najm report filed
20:00  Customer messages body shop on WhatsApp
20:14  Service advisor opens case in SalisAuto
20:18  Customer profile pre-populated
20:30  Customer asked to bring vehicle Monday AM
```

## 2. Day 1-3 — Estimate and Claim Open

Monday morning, the vehicle arrives. The estimator performs a structured inspection using the platform's mobile damage-assessment workflow: photographs of every panel, structured damage notes (panel, severity, action: repair vs replace), parts list (with the platform pulling OEM and aftermarket alternatives with current prices), labor estimate (using standardized labor times from the catalog), and a paint allocation. The output is a detailed estimate in two formats: a customer-facing summary and an insurer-facing standard form (in the format the insurer's claims system expects).

The estimator uploads the insurer-facing estimate to the insurer's portal via the platform's insurer-integration connector. For the four largest KSA motor insurers, this is automated through API integration; for the rest, the platform generates a PDF in the insurer's standard format that the advisor uploads manually. Either way, the case is now "submitted to insurer" with a timestamp the customer can see on the WhatsApp confirmation message they receive.

The insurer assigns an adjuster within 1-3 business days. The adjuster may approve as-submitted, approve with adjustments (reducing labor hours, substituting aftermarket parts for OEM), or request a site inspection. The platform tracks adjuster communications inside the case so that future questions about why a particular item was rejected have a clear paper trail.

## 3. Day 4-7 — Authorization and Repairs Begin

The adjuster sends an authorization letter approving SAR 18,400 of the SAR 19,200 estimate (rejecting one OEM headlight in favor of an OES alternative). The advisor reviews with the customer who agrees to the substitution. The platform creates a repair order from the authorized estimate, allocates parts (some in stock, some to be ordered), assigns to a bay, and schedules the technician.

Parts ordering happens through the platform's supplier connector. Two parts are in stock; three are ordered from the local OES distributor with same-day delivery; one is back-ordered for four days. The platform calculates a realistic completion date (Day 11 rather than the originally promised Day 8) and proactively updates the customer via WhatsApp with the revised promise date and the reason. Customer expectations are managed; surprise is the enemy of satisfaction.

```
Authorization Flow
──────────────────
Estimate ──► Insurer ──► Adjuster ──► Authorization
                                          │
                                          ▼
                                   Repair Order
                                          │
                                          ▼
                            Parts allocation + scheduling
```

## 4. Day 8-15 — Repair, QC, and Delivery

Repairs run on the shop floor. The platform tracks per-technician time-on-job (used for both costing and labor-efficiency analytics), parts consumption (with variance flagged if a technician uses more parts than estimated), and quality checkpoints (panel alignment, paint match, final road test). Photographs are taken at three milestones: pre-repair, in-process, post-repair. These photographs serve two purposes — internal QC and external evidence for the insurer.

On Day 11, the vehicle is ready. The customer comes in, walks the vehicle with the advisor, signs the satisfaction form (digital signature in the platform), and drives away. The platform generates the final invoice to the insurer (matching the authorized amount, with any reconciled adjustments documented), the customer's own invoice for any deductible they owed (if applicable), and the closing photographs bundle for the insurer's records.

The customer's emotional state across Days 8-15 is **trusting impatience**. They want their car back. They appreciate the proactive updates. They notice when the body shop overdelivers (calls them before they call to ask). The platform's WhatsApp integration sends three updates without manual effort: parts arrival confirmation, mid-repair check-in, and ready-for-pickup notification.

## 5. Day 16-30 — Insurance Invoice and Initial Collection

Now the long tail begins. The invoice to the insurer is submitted on Day 11 along with all supporting documentation. The insurer's claims-payment process runs 15-45 days depending on insurer and claim complexity. The platform tracks the invoice status from "submitted" through "under review" through "approved for payment" through "paid." For the four integrated insurers, the status updates flow automatically; for the rest, the AR clerk checks the insurer portal weekly and updates the status manually.

If the invoice is approved as-submitted and paid within 30 days, the case closes on the body shop's side with cash received. If the insurer pushes back — most commonly disputing labor hours or a specific part substitution — the platform supports a structured dispute response with photographs, parts invoices showing actual cost, and the original authorization letter as evidence. Disputes that are resolvable through documentation typically close within 7-10 additional days; those that escalate require the body shop's accounts team to engage the insurer's senior claims adjuster.

```
Collection Outcomes (typical mix)
─────────────────────────────────
Paid in full, on time      : 64%
Paid in full, late         : 22%
Paid with adjustment       : 9%
Disputed, resolved         : 4%
Disputed, written off      : 1%
```

## 6. Day 31-60 — Subrogation Pursuit

When the claim was paid by the customer's own insurer under comprehensive coverage despite the customer not being at fault, the customer's insurer subrogates — pursues recovery from the at-fault driver's insurer. The body shop is not directly involved in subrogation between insurers, but it is involved when the body shop served as the customer's evidence steward. The insurer requests: full repair documentation, photographs, Najm report, parts invoices showing actual cost (to prove the claim was not inflated), and sometimes a written statement of the damage causation.

The platform's evidence-bundle export is the subrogation hero. The body shop's claims clerk runs a one-click export that produces the complete dossier in the format the insurer requires: estimate, authorization, parts invoices, labor records, before/during/after photographs, final invoice, payment proof, and a manifest with checksums. The clerk spends 10 minutes assembling what historically took half a day; the customer's insurer gets the package within 24 hours of request; and the subrogation case advances without the body shop becoming a bottleneck.

The body shop benefits indirectly from good subrogation support: customers' insurers are more willing to refer customers to body shops that respond quickly and thoroughly. The platform's subrogation analytics track the body shop's response time to evidence requests as a metric the body shop can share with insurer partners as a relationship-quality signal.

## 7. Day 61+ — Recovery, Reconciliation, and Lessons

If the customer paid a deductible at vehicle pickup that the customer's insurer later recovers from the at-fault insurer, the deductible may be refundable to the customer. The platform tracks this as a contingent receivable; when the customer's insurer notifies the customer of recovery, the customer comes back to the body shop to confirm the deductible refund. The platform makes this transparent to the customer with a status indicator visible on their portal.

Each closed claim feeds analytics that compound over time. The body shop sees per-insurer turnaround times, dispute rates, average claim value, average authorization gap (estimate vs authorization), and the labor-efficiency variance per technician. These analytics drive operational decisions: which insurers to prioritize, which labor times need re-calibration, which technicians need training on specific repair categories.

## 8. What Our Product Provides at Each Stage

| Stage | Capability |
|---|---|
| Day 0 | New-insurance-case workflow, WhatsApp intake |
| Day 1-3 | Mobile damage assessment, insurer-format export |
| Day 4-7 | Insurer connector, parts ordering, schedule mgmt |
| Day 8-15 | Repair tracking, QC photographs, customer comms |
| Day 16-30 | Invoice status tracking, dispute response |
| Day 31-60 | Evidence-bundle export for subrogation |
| Day 61+ | Deductible-refund tracking, analytics |

### Use Cases

**Use Case 1 — At-fault other, integrated insurer.** The smoothest path. Najm confirms fault, integrated insurer pays the body shop directly, customer pays no deductible. Claim closes in 28 days.

**Use Case 2 — Self-fault comprehensive, with subrogation post-hoc.** Body shop claims under customer's comp coverage, customer pays deductible at pickup, customer's insurer subrogates against the truly-at-fault party (Najm report wrong), customer receives deductible refund Day 90.

**Use Case 3 — Disputed labor hours.** Insurer disputes 4 hours of labor on a complex panel repair. Body shop responds with photographs and labor-time benchmarks pulled from the platform. Insurer accepts within 10 days. Lesson: documentation discipline pays.

## Related Topics

- 01 Day in Life of Purchase Agent
- 06 ZATCA Audit Journey
- 09 Counterfeit Parts Journey
- Engineering: insurer integrations

## Sources

- KSA motor insurance regulations
- Najm reporting procedures
- Interviews with body shop operators (n=6)
- Insurer claims-adjuster interviews (n=3)

## Audiences

- Body Shop Owners and Service Advisors
- Insurance Liaisons and AR Clerks
- Product Managers (Body Shop, Insurance)
- Engineering (Integrations)
