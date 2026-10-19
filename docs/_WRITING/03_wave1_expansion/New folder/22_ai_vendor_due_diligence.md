# AI Vendor Due Diligence

## Executive Summary

SalisAuto depends on at least four external AI model providers — OpenAI for GPT-class language models, Anthropic for Claude reasoning workloads, Cohere for embeddings and reranking, and one regional voice provider for Arabic ASR. Each is a black-box dependency whose pricing, data handling, model snapshots, and contractual posture materially affect the platform. Vendor failure means feature failure, customer-data exposure, or sudden cost explosion. This document defines the diligence regime applied before signing or renewing any AI vendor contract: the technical assessment (capability, snapshot policy, latency, residency), the contractual assessment (DPA, data use, indemnity, SLA), the compliance assessment (PDPL transfer mechanism, sub-processor list, audit rights), and the ongoing vendor management posture once signed. A standard scorecard governs renew/replace decisions.

## Table of Contents

1. Why AI Vendor Diligence Differs from SaaS Diligence
2. Vendor Landscape and SalisAuto's Current Stack
3. Technical Assessment Framework
4. Contractual Assessment Framework
5. Data Protection and Residency Diligence
6. Ongoing Vendor Management
7. Renewal Scorecard and Replacement Triggers
8. Practical Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. Why AI Vendor Diligence Differs from SaaS Diligence

A SaaS vendor diligence template asks: uptime, security certifications, support hours, price. An AI vendor introduces five additional dimensions that the standard template misses:

**1. Model snapshot policy.** Does the vendor pin a model snapshot for the customer or upgrade silently? GPT-4o behaves differently than GPT-4o-2024-08-06. A vendor that does not pin will silently change behaviour of all SalisAuto production calls.

**2. Training data use.** Does the vendor train on customer inputs by default? If yes, opt-out must be contractually guaranteed. PDPL Article 14 makes this a customer-rights issue, not just a competitive one.

**3. Deprecation cadence.** Models are retired. The vendor's deprecation notice period determines how much engineering time SalisAuto has to migrate. 30 days is hostile; 12 months is reasonable.

**4. Output indemnity.** Some vendors indemnify against copyright claims arising from outputs; others do not. The default contract may put SalisAuto on the hook for vendor-trained models reproducing copyrighted material.

**5. Region and residency.** Where does inference happen? If data flows to a US region, PDPL transfer adequacy must be assessed.

The diligence template inherits the SaaS dimensions and adds these five. No AI vendor signs without all ten boxes ticked.

## 2. Vendor Landscape and SalisAuto's Current Stack

| Provider | Used for | Monthly spend (May 2026) | Snapshot pinned | DPA signed | Residency |
|---|---|---|---|---|---|
| OpenAI (via Azure OpenAI) | Chatbot generation, embeddings (text-embedding-3-large) | SAR 142,000 | Yes (gpt-4o-2024-08-06) | Yes (via Microsoft) | UAE (Dubai), with Saudi region planned |
| Anthropic (via direct API) | Staff assistant reasoning, complex RAG queries | SAR 78,000 | Yes (claude-sonnet-4-5) | Yes (signed Q1 2026) | EU/US (no MENA region) — flagged risk |
| Cohere | Reranking, multilingual embeddings | SAR 31,000 | Yes (embed-multilingual-v3) | Yes | EU region |
| Regional voice provider | Arabic ASR for IVR | SAR 22,000 | Yes (production snapshot v2.4) | Yes | KSA |
| Internal models (self-hosted) | Fraud, predictive maintenance, vision QC | Compute SAR 48,000 | N/A | N/A | KSA |

The Anthropic dependency on US/EU residency is the largest open compliance question and is tracked as a Q3 2026 remediation: either await an Anthropic regional offering or design an on-prem fallback for personal-data-sensitive flows.

## 3. Technical Assessment Framework

The technical diligence answers five questions. Each is scored 0-3 (0 unacceptable, 3 excellent). A total below 10 of 15 prevents signing without executive override.

| Dimension | Evidence required | Scoring rubric |
|---|---|---|
| Capability fit | Vendor passes SalisAuto's eval set at >= 85% accuracy at production cost target | 3: passes with margin; 2: passes; 1: passes one but not the other; 0: fails |
| Snapshot policy | Contractual commitment to a named model version, 90-day deprecation notice | 3: 12-month notice; 2: 90-day; 1: 30-day; 0: silent rollover |
| Latency and capacity | p95 latency measured against SalisAuto traffic patterns over a 1-week trial | 3: meets SLA target; 2: meets after caching; 1: borderline; 0: fails |
| Reliability history | Public status page, last 12 months of incidents, transparency | 3: < 0.1% downtime; 2: < 0.5%; 1: < 1%; 0: opaque or > 1% |
| Roadmap alignment | Vendor roadmap matches SalisAuto's planned capabilities (e.g., Arabic improvements) | 3: explicit alignment; 2: implicit; 1: unclear; 0: divergent |

### 3.1 The One-Week Trial Pattern

Every new vendor goes through a one-week production-shadow trial before signing. The trial routes a 5% sample of production traffic through the vendor's API, runs the harness against responses, and measures latency, cost, and accuracy. The shadow trial requires a short data processing addendum specific to the trial period. No personal data leaves the shadow boundary; the trial is read-only on the vendor side.

Results from the shadow trial form the technical evidence in the signing decision. A vendor whose marketing claims do not match shadow results is dropped without sentiment.

## 4. Contractual Assessment Framework

The contract review is led by Legal with the AI engineering lead. The required clauses are non-negotiable. Standard vendor templates almost never include all of them; negotiation is expected.

| Clause | Required position |
|---|---|
| Data use | Vendor will not train on customer inputs or outputs; opt-out is default-on. |
| Confidentiality | All inputs and outputs are confidential. Retention defaults to zero; logs retained only for abuse monitoring with documented period (typically 30 days). |
| Snapshot pinning | Customer selects a model snapshot; vendor cannot change it without N-day notice (90 minimum, 180 preferred). |
| Deprecation notice | 180 days for production-grade snapshots. |
| SLA | 99.5% monthly uptime minimum, with service credits structured to align with revenue impact. |
| Output indemnity | Vendor indemnifies for copyright and IP claims arising from outputs, subject to standard exclusions (customer modification, unsafe prompting). |
| Audit rights | Customer has the right to commission a SOC 2 / ISO 27001 evidence review annually. |
| Sub-processors | Vendor publishes a sub-processor list with 30-day change notification. |
| Data residency | Vendor commits to processing region; cross-region transfers require notice. |
| Liability cap | Mutual cap at 24 months of fees (not the vendor's standard "1x annual"). |
| Termination | 30-day termination for convenience; data export commitments; transition support paid at time-and-materials. |

The output indemnity clause is the most contested and the most important. SalisAuto's exposure on an unindemnified vendor is real: if a generated answer reproduces a third-party manual verbatim and the third party sues, SalisAuto wears the claim without indemnity backing.

## 5. Data Protection and Residency Diligence

PDPL governs personal data processing by SalisAuto, including by sub-processors. Every AI vendor processing customer data is a sub-processor. The diligence pack includes:

1. **PDPL transfer assessment.** For vendors processing outside KSA, a transfer impact assessment is completed. Acceptable transfer mechanisms are (a) adequacy by the regulator, (b) standard contractual clauses approved by SDAIA, or (c) explicit consent for the specific transfer.
2. **DPA execution.** A data processing agreement is signed before any production data flows. SalisAuto's template DPA is the starting point; vendor edits are negotiated by Legal.
3. **Sub-processor cascade.** The vendor's own sub-processors (typically cloud providers) are listed and reviewed.
4. **Breach notification.** Vendor commits to notify SalisAuto within 24 hours of awareness of any incident affecting customer data, with 72-hour follow-up detail.
5. **Right to information requests.** Vendor supports data subject access and deletion requests within 5 business days; specific deletion of training data is documented (typically not possible after model ingestion, hence the opt-out requirement).
6. **Pseudonymisation.** Where feasible, identifiers are hashed before being sent to the vendor. The PII redactor in the ingestion pipeline reduces what flows to vendors to the minimum required.

The DPO maintains the vendor register with these fields. An annual re-attestation is required from each vendor.

## 6. Ongoing Vendor Management

Signing the contract is the start, not the end. The ongoing posture:

```
+--------------------------------------------------------+
|                ONGOING AI VENDOR LIFECYCLE             |
+--------------------------------------------------------+
| Monthly: cost review, latency review, incident review  |
| Quarterly: harness re-runs, model snapshot review,     |
|            sub-processor list re-attestation           |
| Annually: full DPA review, eval against new entrants,  |
|           renew/replace decision per scorecard         |
| Event-driven: vendor incident, deprecation notice,     |
|               regulatory change, internal pivot        |
+--------------------------------------------------------+
```

The AI engineering lead owns the relationship. The DPO owns the compliance angle. The CFO sees a quarterly summary of vendor concentration and spend trend. Concentration risk is monitored: dependency above 70% of any one AI workload on a single vendor triggers a multi-vendor strategy review.

### 6.1 Failover Posture

Every critical AI workload has a documented failover vendor. For text generation, OpenAI is primary and Anthropic is secondary (or vice versa depending on workload). For embeddings, Cohere is primary and OpenAI is secondary. The failover is rehearsed quarterly in chaos exercises (file 21). Cost during failover is higher; this is accepted as the price of resilience.

## 7. Renewal Scorecard and Replacement Triggers

At each renewal, the vendor is scored against an updated scorecard:

| Dimension | Weight | Current OpenAI score | Current Anthropic score |
|---|---|---|---|
| Capability vs alternatives | 25% | 9/10 | 8/10 |
| Cost-effectiveness | 15% | 7/10 (price rising) | 7/10 |
| Reliability (12-month) | 15% | 8/10 | 9/10 |
| Compliance posture | 20% | 7/10 (UAE region acceptable, KSA pending) | 5/10 (US/EU only) |
| Snapshot and roadmap discipline | 10% | 8/10 | 9/10 |
| Support responsiveness | 10% | 7/10 | 8/10 |
| Indemnity and contractual posture | 5% | 7/10 | 7/10 |
| **Weighted total** | | **7.7/10** | **7.4/10** |

Replacement triggers (any one initiates the replacement process):
- Score drops below 5.5/10.
- Material regulatory change (e.g., PDPL data localisation requirement) that vendor cannot meet within 12 months.
- Vendor incident causing P0 in SalisAuto.
- Sustained price increase > 30% YoY without corresponding capability improvement.
- Better alternative with > 1.0 point score advantage and acceptable migration cost.

The replacement decision is owned by the AI steering committee.

## 8. Practical Use Cases

### Use Case 1: Adding a new embeddings provider for cost reduction
The CFO flags that embeddings spend is up 35% YoY. The AI engineering lead evaluates two alternatives — a self-hosted multilingual embedding model and a regional vendor — using the diligence framework. The shadow trial runs a sample for one week. The self-hosted option meets accuracy at lower steady-state cost but requires platform investment; the regional vendor matches accuracy at 60% of current cost with KSA residency advantage. The recommendation is dual-vendor: regional provider for Arabic-heavy workloads, Cohere retained for English-heavy and as failover. Scorecard updated, contracts negotiated, migration over a quarter.

### Use Case 2: Anthropic residency remediation
The DPO flags that all Anthropic traffic processes US-East. The diligence team evaluates options: (a) wait for Anthropic regional offering, (b) deploy a hybrid pattern where personal data is pseudonymised before sending, (c) replace with an alternative model that has regional presence. The recommendation is (b) for the next two quarters and (a) for the long term. The pseudonymisation pattern is implemented in the ingestion layer; the transfer impact assessment is updated; the DPA addendum reflects the pseudonymisation control. Tracked as ongoing remediation.

### Use Case 3: Voice provider service degradation
The regional voice provider's accuracy on Arabic informal speech regresses 4 pp after a model update. The AI engineering lead invokes the snapshot-pin clause and rolls back. The vendor confirms the issue and commits to a corrected snapshot. The diligence file is updated with the incident; at renewal, the deprecation notice clause is extended from 90 to 180 days and a financial credit is negotiated for the regression event.

## 9. Related Topics

- **theme_04 / 21_ai_incident_response_playbook.md** — Incident process invoked when a vendor causes a P0/P1.
- **theme_04 / 23_ai_disclosure_to_customers.md** — Disclosure obligations that reference the vendor chain.
- **theme_01** — PDPL framework that drives the data protection diligence requirements.
- **theme_07** — Partner and channel patterns that mirror AI vendor management at a higher abstraction.
- **theme_10 / 02_fraud_risk_deep_dive.md** — Operational risks downstream of AI vendor dependencies.

## 10. Sources

- PDPL Articles 12-19 — sub-processor and transfer obligations.
- SDAIA AI Ethics Principles — vendor accountability expectations.
- ENISA AI Threat Landscape 2024 — vendor concentration risk.
- NIST AI RMF Govern function — third-party considerations.
- Industry vendor DPA templates — OpenAI, Anthropic, Cohere, Microsoft (Azure OpenAI).

## 11. Audiences

- AI engineering lead and platform team.
- Procurement and Legal.
- DPO and compliance team.
- CFO and finance partners.
- AI steering committee at scorecard review.
