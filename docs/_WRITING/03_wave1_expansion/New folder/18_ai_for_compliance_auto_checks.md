# AI for Automated Compliance Checks at SalisAuto and SLIS-GMS

## Executive Summary

Compliance at SalisAuto and SLIS-GMS spans the Personal Data Protection Law (PDPL), the Zakat/Tax/Customs Authority's e-invoicing regime (ZATCA Fatoora Phase 2), contracts and procurement rules, SAMA-aligned anti-fraud requirements for finance products, and a long tail of sector-specific rules. The volume of artefacts under review — invoices, contracts, marketing claims, data-processing records, vendor agreements, public statements — has outgrown human review capacity. AI-assisted compliance checks, designed conservatively, can triage 80% of routine artefacts in seconds while routing the residual to humans with rich context. This document specifies how we build, govern, evaluate, and ship those automated checks, with particular attention to the boundary between AI-as-aid and AI-as-decision-maker, which we hold rigidly.

## Table of Contents

1. The Compliance Landscape We Operate Within
2. The PDPL Auto-Check Pipeline
3. ZATCA E-Invoicing Validation
4. Contract Risk Flagging
5. Marketing Claims and Public Statements
6. Governance, Boundaries and Auditability
7. Practical Use Cases
8. Related Topics
9. Sources
10. Audiences

---

## 1. The Compliance Landscape We Operate Within

The simplifying picture: every artefact SalisAuto or SLIS-GMS produces or receives is potentially subject to one or more compliance regimes. The artefact lifecycle is the right unit of design.

| Artefact | Regimes that apply | Volume / month |
|---|---|---|
| Customer data record | PDPL, sectoral consumer | continuous |
| E-invoice | ZATCA, VAT, internal controls | ~140,000 |
| Vendor contract | Commercial, anti-bribery, data | ~120 new + ~400 amendments |
| Customer-facing marketing claim | Advertising regulator, consumer | ~600 |
| Cross-border data transfer | PDPL Article 29 | ~40 net new flows / quarter |
| Employee record | Labor Law, Saudisation, GOSI | continuous |
| AI-generated output to customer | PDPL + emerging AI guidance | millions / month |

Three failure modes drive the design. First, false negatives — letting a non-compliant artefact through — cause regulatory exposure and reputational harm. Second, false positives — over-flagging compliant artefacts — cause review backlog and discredit the system. Third, opacity — flagging without explanation — makes the system unauditable and unimprovable. The system has to do well on all three.

## 2. The PDPL Auto-Check Pipeline

The PDPL pipeline checks every personal-data-handling operation for a defined set of compliance properties. It runs as a layered set of checks across the data lifecycle.

### 2.1 What the Pipeline Checks

| Property | What "compliant" looks like | Detection method |
|---|---|---|
| Lawful basis on collection | Consent / contract / legitimate interest is recorded | Schema validation |
| Purpose limitation | Use matches recorded purpose | Tag check + LLM justification |
| Data minimisation | Only necessary fields are collected | Schema + policy lookup |
| Retention | Records past retention period are deleted / minimised | Scheduled scan |
| Cross-border transfer | Approved jurisdiction or DPA in place | Catalog lookup |
| Subject rights fulfilment | Access / deletion / portability within SLA | SLA tracker |
| Sensitive data handling | Encryption, masking, access tiers correct | DLP scan |
| Breach detection / notification | 72-hour notification window respected | Incident automation |

### 2.2 Architecture

```
┌──────────────────────────────────────────────────────────────┐
│ Data event (collection / read / transfer / deletion request) │
│   ↓                                                           │
│ Policy Engine — applies declarative rules                    │
│   ↓ (artefact + rules that triggered)                        │
│ LLM Reviewer — applies judgement to the residual fuzzy cases │
│   ↓ (verdict: pass / flag / block + reasoning + citation)    │
│ Human Review Queue — if flagged                              │
│   ↓                                                           │
│ Audit Log — every check, every artefact, indefinite          │
└──────────────────────────────────────────────────────────────┘
```

The deterministic policy engine handles the clear cases — wrong jurisdiction, missing consent flag, expired retention. The LLM reviewer handles the cases where context matters — "is this purpose-of-use consistent with the originally-collected purpose, given the language in the consent string?"

### 2.3 Why the LLM Does Not Decide

The LLM never blocks an operation autonomously. The deterministic engine blocks. The LLM either confirms the engine's verdict (low-risk, auto-approves the artefact through) or surfaces a flag with a written argument to a human DPO reviewer. This is a deliberate choice. PDPL enforcement requires that data-processing decisions are accountable to a natural person; an LLM verdict cannot be that natural person.

## 3. ZATCA E-Invoicing Validation

ZATCA Phase 2 (Integration) mandates real-time invoice clearance through Fatoora. Failures cost us per-invoice — invoices that fail clearance cannot be issued, customers don't get billed, finance close slips.

### 3.1 What the Pipeline Checks

- Schema conformance to ZATCA UBL profile
- Required fields populated (seller VAT, buyer VAT for B2B, line-item detail, totals)
- VAT computation matches expected rate × base
- QR code generated correctly with all five mandatory fields encoded
- Cryptographic signature attached and chained
- Invoice timestamp within tolerance of clearance call
- Counterparty VAT number validated against ZATCA register

### 3.2 Where AI Adds Value

The deterministic part is the bulk of the check. The AI part addresses three specific high-cost failure modes:

- **Description-line auditing**: Generic "miscellaneous service" descriptions trigger ZATCA audit findings; the LLM rewrites them to compliant specificity at the point of issue.
- **Counterparty disambiguation**: When the buyer is partially identified (Arabic name only, missing VAT) the LLM proposes the best-matching counterparty record from the master CRM with a confidence score; below threshold, the invoice is held for human review.
- **Anomaly explanation**: When totals or quantities are statistical outliers relative to historical patterns for that customer, the LLM proposes an explanation; the finance reviewer accepts or escalates.

### 3.3 SLAs

| Path | Median latency | Target rejection rate |
|---|---|---|
| Auto-clear (deterministic only) | 280 ms | < 0.4% |
| AI-assisted (LLM in loop) | 1.4 s | < 0.6% |
| Human-review queue | < 2 hours business | — |

## 4. Contract Risk Flagging

The contracts pipeline triages incoming contracts (vendor agreements, customer master agreements, partner deals, NDAs) into risk tiers with explained flags.

### 4.1 The Risk Schema

Every contract is scored on a fixed taxonomy of risk categories:

- Liability cap structure and quantum
- Indemnity scope and exclusions
- Data protection and cross-border data
- IP ownership and licence grants
- Termination, term, renewal mechanics
- Audit rights
- Anti-bribery and sanctions compliance
- Pricing structure and change rights
- SLA and remedy structure
- Confidentiality scope and survival
- Governing law and dispute resolution
- Insurance requirements
- Subcontracting and assignment

For each category, the system emits: a compliant/deviation/escalate verdict; a quote of the relevant contract language; a citation to our internal contract playbook clause; and a one-line argument.

### 4.2 The Output Document

Each contract reviewed produces a one-page risk summary, automatically attached to the deal in the CLM. The reviewer (in-house counsel or commercial reviewer) opens the contract with this summary as the starting point. The empirical effect on review cycle time, in early pilots, is a 38% reduction; the cycle time reduction is concentrated on routine vendor contracts, where the playbook coverage is highest.

### 4.3 What the System Will Not Do

- It will not redline. Redlines are author-of-contract work; the AI output informs the human author.
- It will not opine on dispute-likely interpretation. Anything close to legal advice is escalated.
- It will not act on litigation or enforcement actions. Disputes are humans-only.

## 5. Marketing Claims and Public Statements

The marketing pipeline (file 03 and 04 in theme 06) audits public claims against a claims register and the regulatory landscape.

### 5.1 The Checks

- Substantiation: every quantitative claim ("the fastest service in Riyadh") must have a citation in the claims register; uncited claims block publication.
- Restricted terminology: regulator-restricted terms (e.g., financial-product terms, medical-device-adjacent terms, "halal" attestations) trigger escalation.
- Arabic / English parity: substantive claims must match across languages; the LLM detects substantive divergence (not stylistic difference).
- Competitor mentions: comparative claims pass through a stricter substantiation gate.

### 5.2 The Output

A pre-publication review card per artefact (post, ad, blog, press release). Marketing publishes only after either a green verdict or an explicit override with named approver and reason.

## 6. Governance, Boundaries and Auditability

### 6.1 The Boundary Doctrine

We codify three categories explicitly:

| Category | What the AI does | Who decides |
|---|---|---|
| Auto-approved | Detects clear pass; passes through | The deterministic rule |
| AI-flagged, human-decided | Detects ambiguity; routes to human with context | The human |
| Out-of-scope | Refuses; routes to specialist | The specialist |

The "AI-decided" category is empty. We never let the AI make the final compliance call on any artefact that has external regulatory consequence. This is a non-negotiable policy.

### 6.2 Audit Trail

Every check produces an immutable audit record: artefact ID, rule version, model version, prompt version, verdict, reasoning, human reviewer (if any), final outcome, timestamp. Retention is set to the longest applicable regulatory retention (presently seven years for tax-adjacent, indefinite for litigation-adjacent).

### 6.3 Quality Metrics

The compliance pipeline reports the following monthly to the Audit Committee:

- False-positive rate (flagged but ultimately compliant)
- False-negative rate (passed but later found non-compliant) — measured by sampled human re-review and any external finding
- Mean time-to-decision per artefact category
- Cost per artefact reviewed
- Top ten flag reasons with trend
- Any externally-raised compliance finding traceable to the pipeline

### 6.4 Drift Management

Regulations change. Each regime has a named regulatory owner who updates rule packs, with version control and an explicit changelog. When a rule pack version increments, every artefact in flight is re-evaluated against the new pack and any verdict changes are flagged.

## 7. Practical Use Cases

**Use Case 1: A PDPL Cross-Border Transfer Request**

A product team needs to send customer data to a US-based analytics vendor. They open the data-flow request form; the PDPL pipeline checks the destination, finds no approved adequacy mechanism, surfaces the missing DPA and the article 29 compliance gap, and routes the request to the DPO with all the context pre-filled. The DPO either secures the DPA and re-runs the check, or denies the flow. The team never wonders what to do next; the pipeline tells them.

**Use Case 2: A High-Value Vendor Contract**

A new strategic vendor sends their paper. The contract pipeline produces a one-page summary in 90 seconds: liability cap is one-sided at 6 months of fees, indemnity has a carve-out for data breach (flagged escalate), governing law is England-Wales (flagged deviation from KSA-preferred), and the audit clause is missing. The commercial reviewer enters negotiation with this summary in hand and a precedent of how similar terms were resolved last quarter.

**Use Case 3: A Marketing Campaign**

The growth team drafts a campaign claiming "60% faster servicing." The marketing pipeline flags: this claim requires substantiation in the claims register; the register has a benchmark study from 2024 but it is for a sub-segment of services, not all services. The pipeline proposes corrected language ("up to 60% faster for express services") that the substantiation supports. Marketing accepts the proposal and publishes.

## 8. Related Topics

- File 03: AI red team program (compliance-by-test for the auto-check pipeline itself)
- File 05: Evaluation harness (the LLM compliance reviewer is itself eval'd)
- File 11: AI product management discipline (the AI PM owns these pipelines)
- File 19: Model card publication (the auto-check models have model cards)
- File 20: Dataset card discipline (the training data is documented)
- Theme 06 file 04: Customer reference programme (substantiation for claims)

## 9. Sources

- PDPL implementing regulations (SDAIA), 2023 and amendments
- ZATCA Fatoora Phase 2 integration specification
- Saudi Commercial Court precedents in vendor disputes (anonymised internal database)
- Internal contracts playbook v4.2
- KSA Anti-Bribery and Corruption Code

## 10. Audiences

- **Primary**: Legal, Compliance, DPO, Tax, Internal Audit
- **Secondary**: Product teams who consume the pipelines, AI Platform
- **Tertiary**: Executive (quarterly KPI view), External Audit, Board Audit Committee
