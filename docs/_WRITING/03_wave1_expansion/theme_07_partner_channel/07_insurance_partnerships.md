# Insurance Partnerships — Tawuniya, Bupa, MEDGULF, AXA, and the Body-Shop Vertical

> **Theme 7 sub-topic.** Insurance partnerships are the operational backbone of the body-shop vertical and a strategic enabler of the broader workshop ecosystem in Saudi Arabia. This document codifies the insurance landscape (Tawuniya, Bupa, MEDGULF, AXA, and the wider insurer market), the integration architecture for claims handling, the direct-billing workflow, parts-from-insurer mechanics, fraud-detection integration, the customer-experience design that makes insurance-attached repairs feel seamless, and the partnership development playbook for engaging Saudi insurers as systems-level partners.

---

## Executive Summary

The Saudi insurance market is concentrated among a small number of major insurers — Tawuniya, Bupa Arabia, MEDGULF, AXA Cooperative, Walaa, Salama, and a handful of smaller players — operating under the Saudi Central Bank (SAMA) regulatory framework, with motor insurance being the largest line by premium volume after health. Motor insurance claims drive a substantial share of all body-shop and accident-repair work in the Kingdom; a typical Saudi body shop sees 60-80% of its revenue from insurance-paid work versus customer-pay. Insurance partnerships are therefore not optional for the body-shop vertical — they are the central commercial mechanism that makes the body-shop go-to-market work. The partnership architecture covers four operational surfaces: **claims integration** (insurer notifies the workshop of authorised claim, workshop builds the repair estimate, insurer authorises the estimate, workshop performs the work, workshop bills the insurer); **direct billing** (the workshop submits invoices to the insurer through the integration rather than through paper / email / portal), with auto-reconciliation and payment-tracking; **parts-from-insurer workflows** (insurers' parts-sourcing programmes where the insurer dispatches parts directly to the workshop from their parts-procurement-network); and **fraud-detection integration** (anti-fraud signals flagged by insurer AI surfaced to the workshop and tracked through the workshop's response). The customer experience is engineered so that a customer with insurance-covered damage submits a claim, drops the vehicle at any insurer-network workshop using SalisAuto, and receives status updates throughout the repair without re-explaining the claim — a meaningfully better experience than today's industry norm. The partnership development cycle runs 9-18 months from initial conversation to live integration with the smallest insurers; the largest insurers (Tawuniya, Bupa, MEDGULF) require 18-30 months. Year-3 target: three named insurance partnerships in production (Tawuniya, MEDGULF, AXA), with Bupa and others in pilot. The strategic effect: a body-shop adopting SalisAuto can be on insurer-panel status without integration overhead, accelerating insurer-panel applications and deepening insurer-network commitment.

---

## Table of Contents

1. The Saudi Insurance Landscape
2. Why Insurance Partnerships Matter for SalisAuto
3. The Insurance Partnership Architecture
4. Claims Integration Workflow
5. Direct Billing and Reconciliation
6. Parts-from-Insurer Workflows
7. Fraud Detection Integration
8. Customer-Experience Design
9. SAMA Regulatory Considerations
10. Insurer Panel Status and SalisAuto's Role
11. Sample Insurance Integration Term Sheet
12. Use Cases — How Insurance Partnerships Operate
13. Related Topics and Adjacent Documents
14. Sources
15. Audiences

---

## 1. The Saudi Insurance Landscape

Saudi insurance is a regulated market under SAMA (Saudi Central Bank, which absorbed the prior SAMA Insurance regulator), with approximately thirty licensed insurers (a mix of national insurers, regional players, and international JV operations). The market is concentrated: the top five insurers represent more than 60% of the total written premium. Motor insurance and health insurance dominate the premium pool, with motor representing the larger line by volume of claims (every Saudi driver requires at minimum third-party liability insurance under the Cooperative Insurance Companies Control Law).

### 1.1 Major Insurers Relevant to Motor and Body-Shop Workflows

- **Tawuniya** (Company for Cooperative Insurance) — largest national insurer by premium volume; strong motor portfolio; named market leader for body-shop integration sophistication
- **Bupa Arabia** — primarily health insurance but also motor lines; subsidiary relationships across Saudi
- **MEDGULF** (Mediterranean and Gulf Cooperative Insurance and Reinsurance) — major motor insurer
- **AXA Cooperative Insurance** — international AXA brand operating as Saudi cooperative; strong motor presence
- **Walaa Cooperative Insurance** — significant motor and general lines portfolio
- **Salama Cooperative Insurance** — sharia-compliant cooperative insurer
- **Allianz Saudi Fransi** — international Allianz brand, motor lines
- **GIG Saudi Arabia** (Gulf Insurance Group)
- **AlAlamiya for Cooperative Insurance**

The TPA (Third-Party Administrator) ecosystem also matters: some insurers outsource claims handling to TPAs, which become the operational counterparty for body shops. Major TPAs include in-house claims units of the large insurers and a small number of independent TPAs.

### 1.2 Insurer Panel Networks

Each insurer maintains a panel network — a list of approved body shops that can perform repair work under the insurer's authorisation. Panel membership is the operational gate for an insurer-paid workflow: only panel workshops can submit claims and receive direct payment from the insurer.

Panel application typically requires:
- Documented workshop capability (paint booth, alignment equipment, technician certifications)
- SLA commitments (turnaround time, customer-service standards)
- Pricing agreements (often discount-from-published-rate-card per insurer)
- Quality assurance (random repair audits, customer satisfaction tracking)
- Technical integration capability (increasingly important as insurers digitise claims handling)

The technical integration capability — having a GMS that can integrate with the insurer's claims system — has become a meaningful panel-application criterion. SalisAuto's integration with major insurers becomes a commercial benefit to workshops applying for panel status.

### 1.3 Health vs Motor

While Bupa Arabia is mentioned for completeness, the primary workflow relevance is motor insurance for body shops and accident-repair. The integration patterns for medical / health-line insurance differ materially (different claims process, different regulator, different operational workflow); this document focuses on motor / property-damage insurance integration. (Bupa does write some motor business.)

## 2. Why Insurance Partnerships Matter for SalisAuto

The body-shop vertical economics are insurance-dominated.

### 2.1 Revenue Mix in Body Shops

A typical Saudi body shop's revenue mix is approximately:
- Insurance-pay (panel work) — 65-80%
- Customer-pay (uninsured, deductibles, out-of-coverage) — 15-25%
- Fleet/commercial — 5-15%

A body shop that cannot operationally handle insurance-pay work is excluded from the majority of the addressable market. Insurance integration is therefore not a feature — it is the central commercial workflow.

### 2.2 Workflow Complexity

Insurance-pay work involves a multi-party workflow: customer (claimant) → insurer claims agent → workshop estimator → insurer authorisation → workshop repair → insurer payment. Without integration, each step requires re-keying data, re-confirming details, and exchanging documents through email, fax (still common), insurer portal, or phone. The workflow overhead per claim consumes substantial workshop staff time.

Integration collapses the overhead: the claim authorisation arrives in the workshop's job-card system already populated; the estimate is built in the workshop's estimating tool and submitted electronically; the parts ordering integrates with insurer parts-network requirements; the invoicing flows directly to the insurer.

### 2.3 Cycle-Time Effect

Insurance-pay cycle time (claim filed to payment received) for non-integrated workshops typically runs 45-90 days. Integrated workflows can reduce this to 15-30 days, materially improving workshop cash flow. The cash-flow improvement alone justifies SalisAuto subscription for many body shops.

### 2.4 Strategic Defensibility

Insurance integrations are technically complex and politically heavy to negotiate. A SalisAuto integration with Tawuniya is a barrier to entry for competitor garage-management systems: a workshop that has built workflow around the SalisAuto-Tawuniya integration cannot easily switch to a competitor that does not have the same integration depth. Insurance integrations therefore compound switching costs and become a strategic moat.

## 3. The Insurance Partnership Architecture

The partnership architecture spans technical integration, commercial agreement, and operational coordination.

```
INSURANCE PARTNERSHIP — Operational Architecture

┌─────────────────────────────────────────────────────────────┐
│                    INSURER CLAIMS SYSTEM                    │
│   (claims intake, authorisation, fraud detection, payment)  │
│                                                             │
│   ┌─────────────────────────────────────────────────────┐   │
│   │ Claim Intake   │ Authorisation   │ Parts Sourcing  │   │
│   │ Estimate Auth  │ Invoice Receipt │ Payment Process │   │
│   │ Fraud Engine   │ Audit Trail     │ Reporting       │   │
│   └─────────────────────────────────────────────────────┘   │
│                                                             │
└───────────────────────────┬─────────────────────────────────┘
                            │
                            │ Insurer-defined API
                            │ (REST, OAuth/mTLS, audit logs)
                            │
┌───────────────────────────▼─────────────────────────────────┐
│            SALISAUTO INSURANCE CONNECTOR                    │
│   - Per-insurer connector module                            │
│   - Standardises claim data into SalisAuto schema           │
│   - Authentication and audit logging                        │
│   - Compliance gate (PDPL, SAMA)                            │
│                                                             │
└───────────────────────────┬─────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│          SALISAUTO PLATFORM (Body Shop Workshop)            │
│                                                             │
│   Insurance Claim Job:           Customer Communication:    │
│   - Auto-populated claim data    - Status updates to        │
│   - Integrated estimate tool       customer through         │
│   - Authorisation tracking         portal                   │
│   - Direct insurer billing       - Pickup notifications     │
│                                                             │
│   Parts Workflow:                Compliance:                │
│   - Insurer parts feed           - PDPL data handling       │
│   - Parts authorisation          - SAMA-compliant audit     │
│   - Drop-ship coordination       - Insurer audit support    │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

## 4. Claims Integration Workflow

The integrated claims workflow has several distinct stages.

### 4.1 Claim Notification

When a customer files a claim with their insurer (online, by phone, or at an insurer office), and the insurer authorises the claim to be sent to a specific body shop, the insurer's claims system notifies the workshop. The notification carries: claim ID, customer details (with PDPL-compliant scope), vehicle details, incident summary, policy coverage details, deductible amount, expected workshop SLA.

The notification arrives at the workshop's SalisAuto tenant via the insurer integration. The job-card is auto-created with the claim data pre-populated. The workshop's claims handler sees the new claim in the Insurance Claims dashboard.

### 4.2 Vehicle Intake

The customer arrives at the workshop. The workshop confirms identity, vehicle, and claim ID. The job card already exists. The intake process is reduced from typical 30-45 minutes of paperwork to 5-10 minutes of verification.

### 4.3 Damage Assessment and Estimate Building

The workshop's estimator inspects the vehicle, documents damage (photo upload integrated with the job card), and builds the repair estimate. The estimate uses:
- Standard parts catalogue (often the OEM catalogue plus insurer-approved aftermarket)
- Standard labour-time database (insurer-published time guide for common operations)
- Insurer-specific pricing agreements (panel rates, agreed discount-from-rate-card)

The estimate is built in the SalisAuto estimating module and submitted to the insurer electronically.

### 4.4 Insurer Authorisation

The estimate arrives at the insurer claims system. Depending on amount and complexity, the estimate may be auto-authorised (small claims under documented thresholds), auto-flagged for review (medium claims), or routed for manual claims-agent review (large or complex claims). Authorisation decisions return to the workshop within insurer-defined SLA (typically 4-24 hours for routine, 48-72 hours for complex).

If the authorisation is partial (insurer accepts some items, rejects others), the workshop and insurer iterate. The integration supports the iteration with each version of the estimate tracked.

### 4.5 Repair Execution

Authorised work proceeds. The workshop's job-card workflow runs as standard — work assignment, parts requisition (often through the insurer-mandated parts source, see section 6), quality control, customer communication.

### 4.6 Completion and Quality Documentation

Completed work is documented: technician sign-off, completed-repair photos, post-repair quality check. The insurer often requires specific documentation (e.g., photos of repaired panel from defined angles, paint-mix records).

### 4.7 Invoice Submission and Payment

The completed-work invoice is submitted electronically to the insurer through the integration. The invoice references the claim ID, the authorised work scope, and the actual completed work. Payment processing begins immediately on the insurer side.

### 4.8 Customer Pickup

The customer is notified for pickup. Customer-pay items (deductible, out-of-coverage work) are settled at pickup. Insurance-pay items have been billed to the insurer.

### 4.9 Payment Settlement

Insurer payment arrives within the agreed SLA (typically 15-30 days for integrated workflow, faster than non-integrated). Payment is matched to the original claim ID and reconciled. Differences (denials, deductions) are surfaced for workshop dispute or acceptance.

## 5. Direct Billing and Reconciliation

The direct billing workflow eliminates the manual invoicing-to-insurer process and dramatically improves cycle time.

### 5.1 Electronic Invoicing

Invoices are submitted in the insurer-specified data format (often a structured EDI or insurer-API JSON format) through the integration. The invoice carries: claim ID, line-item breakdown, parts and labour separation, VAT calculation, customer signature confirmation, photo evidence references.

### 5.2 Receipt Acknowledgement

The insurer system acknowledges receipt with a receipt ID. The workshop's job-card tracks the receipt ID and the expected payment date based on the insurer's SLA.

### 5.3 Payment Tracking

Payment status is visible in the SalisAuto dashboard, updated through the integration. Status progresses through: Submitted → Under Review → Approved → Payment Authorised → Payment Sent → Payment Reconciled.

### 5.4 Reconciliation

When payment arrives at the workshop's bank account, the integration matches the deposit to the original claim. Differences are surfaced:
- **Full payment** — invoice paid as submitted; no action required
- **Partial payment** — insurer approved a reduced amount; difference requires dispute or acceptance
- **No payment** — claim denied; requires dispute process

### 5.5 Dispute Workflow

For partial or denied payments, the workshop can initiate dispute through the integration. Disputes are structured (with documented reasons and supporting evidence) and tracked through resolution.

### 5.6 Aging Reports

The integration surfaces aging reports — outstanding invoices by age (0-30, 31-60, 61-90, 90+ days) — to support cash-flow management. Workshops historically struggled to track insurance-receivable aging; the integrated workflow makes it visible at a glance.

## 6. Parts-from-Insurer Workflows

Insurers increasingly operate centralised parts-procurement programmes — they source parts at scale through aggregated volume, then dispatch to workshops at insurer-managed pricing. The parts-from-insurer workflow integrates these programmes.

### 6.1 Insurer-Approved Parts Catalogue

The insurer publishes (and the integration syncs) an approved parts catalogue. The catalogue distinguishes:
- **Insurer-supplied** — parts the insurer will source and ship to the workshop
- **Insurer-approved** — parts the workshop can source from their own supplier with insurer cost reimbursement
- **Insurer-restricted** — parts requiring specific authorisation
- **Not approved** — parts not covered (workshop and customer agree separately)

### 6.2 Order Routing

When the workshop builds a parts requisition for an insurance claim, the requisition is routed based on the catalogue rules. Insurer-supplied parts auto-route to the insurer's parts dispatcher. Insurer-approved parts go through the workshop's normal parts-network with insurer cost reimbursement. Insurer-restricted parts trigger an authorisation workflow.

### 6.3 Drop-Ship Coordination

Insurer-supplied parts ship directly to the workshop. The integration provides shipment tracking, estimated arrival, and receipt confirmation. The workshop's parts coordinator confirms receipt; payment for the parts is settled directly between insurer and parts supplier without workshop involvement.

### 6.4 Parts Substitution

If insurer-supplied parts are out of stock or delayed, substitution may be authorised. The integration supports substitution workflow with required approvals.

### 6.5 Parts Returns

Damaged or unused parts are returned per insurer-specified return procedures. The integration tracks returns and adjusts billing accordingly.

## 7. Fraud Detection Integration

Insurance fraud — including workshop-side fraud, customer fraud, and collusion — is a substantial concern for insurers. AI-driven fraud detection has become standard at major Saudi insurers. The integration provides workshops with fraud-related signals.

### 7.1 Fraud-Risk Score on Claim

When a claim arrives at the workshop, the insurer integration may provide a fraud-risk score. High-risk claims trigger additional documentation requirements (additional photos, supplementary verification, sometimes insurer-investigator presence for the assessment).

### 7.2 Anomaly Flags

The insurer's anti-fraud engine may flag specific anomalies (suspicious damage patterns, claim history, vehicle history). The flags surface in the SalisAuto job card with required follow-up actions documented.

### 7.3 Workshop-Side Audit Trail

The SalisAuto integration produces audit-quality records of all repair work: technician identity per operation, time-stamped photos, parts receipts, quality-check sign-offs. These records support the workshop in any fraud investigation and may be used by the insurer for audit purposes.

### 7.4 Cooperative Fraud Prevention

Workshops integrated with multiple insurers benefit from cross-insurer fraud signals (e.g., a vehicle that filed a claim with one insurer for damage and is now filing a claim with another insurer for the same damage area). The cooperative fraud detection is limited by data-sharing constraints but is increasingly active.

### 7.5 PDPL and Fraud Data

Fraud-related data exchange must comply with PDPL data-handling requirements. The integration architecture documents the legal basis for each data exchange (insurer's legitimate interest in fraud prevention, customer-consent for claim processing).

## 8. Customer-Experience Design

The customer experience for insurance-attached repair has historically been poor: customers explain the same claim multiple times, do not know status during the repair, find pickup logistics confusing, and have no visibility into what was actually done. The integrated workflow re-engineers the experience.

### 8.1 Pre-Arrival Experience

Once the insurer-customer-workshop triangle is established, the customer receives an SMS / WhatsApp from the workshop confirming the appointment with claim details pre-populated. The customer does not need to re-explain the claim.

### 8.2 At-Arrival Experience

The customer arrives. Identity verification is brief. Intake is fast because the data is pre-populated. The customer is briefed on expected timeline (which is the insurer-agreed SLA) and the pickup arrangement.

### 8.3 In-Repair Communication

The customer receives status updates: "Assessment complete, awaiting insurer authorisation", "Authorised, parts ordered, expected complete Thursday", "Repair complete, quality check in progress, ready for pickup Friday morning". Updates flow through customer-preferred channel (WhatsApp common).

### 8.4 Pickup Experience

The customer arrives at pickup. The vehicle is ready. Quality-check photos are available for review. Customer-pay items (deductible only) are settled. The customer leaves with a completed-repair report and confidence that the work was tracked and quality-assured.

### 8.5 Post-Repair Follow-Up

Optional post-repair follow-up (one-week check-in, three-month satisfaction survey) is delivered through SalisAuto's customer-experience automation.

The cumulative effect is that an insurance-attached repair feels like a managed service rather than a logistical scavenger hunt. The customer-experience improvement drives:
- Insurer NPS lift (visible to the insurer through their own customer surveys)
- Workshop CSAT lift
- Workshop reputation lift (online reviews, referrals)
- Insurer-panel renewal preference

## 9. SAMA Regulatory Considerations

SAMA (Saudi Central Bank) regulates the Saudi insurance industry. Several SAMA-relevant considerations apply to insurance integrations.

### 9.1 Data Handling

PDPL applies to customer data exchanged between insurer and workshop. The integration architecture documents the legal basis for each data exchange, retention periods, and data-subject rights.

### 9.2 Anti-Money-Laundering (AML) and KYC

Insurer payments to workshops fall under the broader AML/KYC framework. Workshops must be registered legal entities with valid VAT and CR; their bank accounts must be verifiable. The integration supports the underlying compliance but does not itself impose AML obligations on SalisAuto.

### 9.3 Claims Data Reporting

Insurers report claims data to SAMA per regulatory requirements. The integration produces SAMA-compliant claim records that the insurer can use for their reporting.

### 9.4 Consumer Protection

SAMA's consumer-protection framework requires insurers to maintain transparent claims-handling. The integration supports this by producing claim-handling audit trails accessible to the customer on request.

### 9.5 Insurance Broker / Intermediary Distinction

SalisAuto is a technology service provider, not an insurance broker or intermediary. The integration documentation makes this clear; SalisAuto does not receive any consideration tied to insurance policy sales and does not market insurance products.

## 10. Insurer Panel Status and SalisAuto's Role

Insurer panel status — being approved as an insurer-recommended body shop — is a critical commercial milestone for body shops. SalisAuto integration affects panel status in three ways.

### 10.1 Technical Integration as Panel Criterion

Insurers increasingly require panel workshops to have technical integration capability. A workshop running SalisAuto with an active insurer integration meets this criterion automatically.

### 10.2 Data and Reporting

Panel workshops must report operational data to insurers (SLA compliance, customer-satisfaction scores, quality metrics). SalisAuto produces this reporting through the integration, removing the operational overhead from the workshop.

### 10.3 Panel-Application Acceleration

A workshop applying for panel status with a SalisAuto-integrated insurer benefits from accelerated review — the technical capability is pre-verified, the operational track record is auditable through the integration, and the insurer's panel-management team has confidence in the workshop's compliance capability.

The strategic effect: SalisAuto's insurance integrations become a structural commercial benefit for body-shop customers. Body shops adopt SalisAuto in part to accelerate insurer-panel applications and to deepen their insurer-network relationships.

## 11. Sample Insurance Integration Term Sheet

```
SALISAUTO – [INSURER] INTEGRATION PARTNERSHIP AGREEMENT
────────────────────────────────────────────────────────

PARTIES
  Insurer:    [Insurer legal entity, SAMA licence]
  SalisAuto:  [SalisAuto legal entity TBD]

RECITALS
  WHEREAS Insurer operates motor insurance and body-shop
  panel programmes in Saudi Arabia; and
  WHEREAS SalisAuto operates a garage-management platform
  used by body shops in Insurer's panel network; the parties
  agree to integrate their systems to enhance claim
  processing efficiency and customer experience.

SCOPE OF INTEGRATION
  - Claim notification from Insurer to workshop
  - Electronic estimate submission and authorisation
  - Direct invoice submission
  - Parts-sourcing workflow per Insurer programme
  - Fraud-risk signal exchange (subject to data agreement)
  - Audit trail and compliance reporting

OBLIGATIONS — INSURER
  - Provide API access and integration documentation
  - Maintain claim-data-exchange SLA per Schedule A
  - Support fraud-signal exchange per Data Protection Schedule
  - Quarterly Joint Business Review
  - Acknowledge SalisAuto as integrated technology partner

OBLIGATIONS — SALISAUTO
  - Maintain functioning integration per Insurer specification
  - Provide PDPL- and SAMA-compliant data handling
  - Audit-trail records meeting Insurer audit requirements
  - Operational SLA per Schedule B
  - Designated technical and account team

ECONOMIC TERMS
  No direct fee transfer between parties
  Co-marketing fund (optional): SAR [50K-200K]/year matched
  Each party bears its own integration build cost
  Each party bears its own ongoing operational cost

DATA PROTECTION
  Customer data handling per PDPL
  Claim-data exchange under Insurer's legal basis (claim
  processing, fraud prevention)
  Cross-party processor relationship documented
  Audit rights as required by regulators

CERTIFICATION
  SalisAuto shall maintain Insurer's technical certification
  Insurer audits SalisAuto operational compliance annually

TERM
  Initial:     36 months
  Renewal:     24-month auto-renew
  Termination: 180-day notice for convenience (long notice
              to protect workshops mid-claim)
              Immediate for material data breach
              Immediate for SAMA enforcement action

WORKSHOPS / PANEL
  Insurer determines its own panel composition
  SalisAuto neither restricts nor mandates workshop
  integration with this Insurer
  Workshops opt-in to the integration through SalisAuto

CHANGE CONTROL
  Material technical changes require 120-day notice (to
  allow workshop training and configuration)

DISPUTE RESOLUTION
  Senior executive escalation, good-faith negotiation,
  binding arbitration (DIFC), KSA commercial courts

GOVERNING LAW
  Kingdom of Saudi Arabia
```

## 12. Use Cases — How Insurance Partnerships Operate

### Use Case 1 — Tawuniya Claim from Intake to Payment

A customer with Tawuniya motor insurance has a minor collision. They file a claim through Tawuniya's app, which directs them to a SalisAuto-integrated body shop. The next morning, the workshop sees the claim in their Insurance Claims dashboard — vehicle details, claim summary, customer contact pre-populated. The customer arrives at 11 AM; intake takes 6 minutes. The estimator builds a SAR 4,200 estimate using the integrated tooling, submits electronically. Tawuniya auto-authorises (the amount is within auto-approval threshold and the workshop has high reliability score). Parts are sourced through Tawuniya's parts-supplier network — three OEM panels drop-shipped to the workshop. Work completes in three days; quality photos uploaded; invoice submitted. Payment received from Tawuniya 18 days later — 23% faster than the workshop's previous cycle time. Customer NPS for the experience: 9.

### Use Case 2 — MEDGULF Fraud-Flagged Claim

A claim arrives at the workshop carrying a MEDGULF-flagged fraud-risk score of 7/10. The fraud engine flagged anomalies in damage pattern vs reported incident. The workshop intake protocol triggers: additional photos (defined angles), supplementary documentation, and a senior estimator handles the assessment. The senior estimator's assessment confirms the damage is genuine and consistent with the reported incident. The expanded documentation is submitted with the estimate; MEDGULF authorises the claim with the additional documentation supporting the workshop's assessment. The integrated workflow protects both the insurer (additional verification) and the workshop (clear documentation of due diligence).

### Use Case 3 — AXA Cooperative Direct Billing Adoption

A 4-branch body-shop chain in Jeddah adopts SalisAuto and activates the AXA Cooperative integration. Before integration, their AXA invoice-to-payment cycle averaged 67 days. After integration (post a 6-week parallel-run period), the cycle drops to 24 days. The cash-flow improvement releases approximately SAR 380K of working capital. The chain reports the cycle-time improvement to their bank, accessing improved credit terms.

### Use Case 4 — Parts-from-Insurer Programme

Tawuniya operates a centralised parts-sourcing programme for high-volume panels (front and rear bumpers, hoods, doors). When a workshop processes a Tawuniya claim requiring these parts, the requisition routes automatically to Tawuniya's parts dispatcher. Parts arrive at the workshop directly from Tawuniya's parts network — typically within 48 hours for in-stock items. The workshop's job-card tracks shipment status. The arrangement reduces parts-acquisition cost for Tawuniya (their aggregated volume gets better wholesale pricing), reduces workshop working-capital tied up in parts inventory, and standardises parts quality across the panel network.

### Use Case 5 — Insurer Panel Application Accelerated

A body shop in Riyadh applies for Bupa Arabia (motor lines) panel status. Their SalisAuto-running operation has integrations with Tawuniya and MEDGULF live; their operational data (turnaround time, customer-satisfaction, quality scores) is auditable through SalisAuto. Bupa's panel-application review accepts the auditable data in lieu of separate operational documentation. The application processes in 5 weeks versus the typical 12 weeks. Once approved, the Bupa integration is enabled through SalisAuto in a further 2 weeks. Total time to operational Bupa-panel status: 7 weeks versus historical 20+ weeks.

## 13. Related Topics and Adjacent Documents

- `00_theme_overview.md` — channel-mode taxonomy and ecosystem strategy.
- `01_b2b_parts_network_economics.md` — the parts network that intersects with insurer parts-supply programmes.
- `06_oem_partnerships.md` — the OEM partnerships that intersect with body-shop panel programmes (some OEMs operate authorised body-shop networks).
- `_TOPIC_EXPANSION_FULL/theme_02_vertical_plays/` — the Body Shop vertical playbook.
- `_TOPIC_FULL/10_integrations.md` — the integration catalogue.

## 14. Sources

- `_ORGANIZED/business/financials_and_gtm.md` — partnership strategy references.
- `TOPIC_EXPANSION_OPPORTUNITIES.md` — Theme 7 enumeration of insurance partnerships specifically mentioning Tawuniya, Bupa, MEDGULF, AXA.
- SAMA public regulatory framework documentation.
- PDPL guidance documentation for data handling.
- Public insurer disclosures and market-share data for Saudi insurers.

## 15. Audiences

- **Head of Channel** — programme owner.
- **Insurance Strategic Alliance Manager** — insurer relationship.
- **Partner Engineering** — insurance integration build and maintenance.
- **Body Shop vertical lead** — operational owner for body-shop customers.
- **Compliance and Legal** — PDPL, SAMA compliance.
- **Customer Success** — body-shop customer-success motion.
- **Body Shop Customers** — beneficiaries of the integration.
- **Executive Leadership** — partnership negotiations and Joint Business Reviews.

---

*Theme 7 / Sub-topic 7 — Insurance Partnerships — Tawuniya, Bupa, MEDGULF, AXA*
