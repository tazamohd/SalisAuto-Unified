# CSA CAIQ Response Library — SalisAuto / SLIS-GMS

## Executive Summary
The Cloud Security Alliance's Consensus Assessment Initiative Questionnaire (CAIQ) is the de facto starting point for cloud-related security due diligence. Even when prospects do not explicitly ask for CAIQ, large enterprises increasingly send it (or sub-derived questionnaires) to vendors that process or host data on cloud. SalisAuto, with cloud-hosted workloads serving enterprise customers, needs a maintained, accurate, version-controlled CAIQ response library so we can return complete answers in days rather than weeks, with reviewable evidence behind each response. This document defines our CAIQ operating model: source-of-truth structure, mapping to ISO 27001 / NCA ECC / SOC 2 evidence already collected, response standards, governance, and the workflow that turns CAIQ from a fire-drill into a 24-hour deliverable.

## Table of Contents
1. CAIQ Context and Purpose
2. Response Library Structure
3. Mapping to Existing Frameworks
4. Response Quality Standards
5. Governance and Refresh Cadence
6. Workflow for Inbound Requests
7. Three Use Cases
8. Related Topics, Sources, Audiences

## 1. CAIQ Context and Purpose
CAIQ (current version v4) is a structured questionnaire — Yes / No / Not Applicable plus narrative — covering 261 control questions across 17 domains aligned to the Cloud Controls Matrix (CCM). Domains include audit assurance, application and interface security, business continuity, change control, data security, IAM, infrastructure and virtualization, supply chain, vulnerability management, and more.

**Who asks.**
- Enterprise procurement during vendor onboarding
- Customer security teams as part of annual reassessment
- Channel partners passing-through their customer's request
- Some KSA customers reference CAIQ in tenders as supporting evidence alongside NCA ECC

**Why a library.**
- Repeatable: same questions, multiple times per year
- Accurate: pre-vetted answers prevent drift across submissions
- Fast: response measured in days, not weeks
- Defensible: traceable evidence per answer

```
CAIQ DOMAINS (v4 — illustrative count)

Domain                                   Q count
Audit & Assurance                          12
Application & Interface Security           19
Business Continuity Mgmt & Op Resilience   18
Change Control & Configuration Mgmt        9
Cryptography, Encryption & Key Mgmt        21
Datacenter Security                        15
Data Security & Privacy Lifecycle Mgmt     19
Governance, Risk & Compliance              20
Human Resources                            14
Identity & Access Management               19
Interoperability & Portability             6
Infrastructure & Virtualization Security   16
Logging & Monitoring                       14
Security Incident Management               13
Supply Chain Mgmt, Transparency            14
Threat & Vulnerability Management          11
Universal Endpoint Management              13
Total                                     ~253
```

## 2. Response Library Structure
The library lives in a structured repository (not a Word document drifting through email).

**Per question record.**
- Question ID and text (verbatim, CSA-published)
- Standard response: Yes / No / NA / Compensating Control
- Long-form narrative (3-8 sentences)
- Evidence references (document IDs, system screenshots, policy section)
- Last reviewed date
- Review owner (functional accountability)
- Linked compliance frameworks (ISO 27001 clause, NCA ECC control, SOC 2 criterion)
- Confidentiality note (which answers carry sensitive details to be shared only under NDA)

**Repository.**
- Single source of truth — controlled spreadsheet or compliance platform (Drata / Vanta / Secureframe)
- Version control with change log
- Read access for internal use; write access restricted to compliance + named SMEs
- Export templates for prospect formats (xlsx, customer's proprietary)

**Two-tier answers.**
- Tier 1: NDA-public answers (less sensitive)
- Tier 2: NDA-protected answers (architecture diagrams, specific tooling, named providers)

This allows a quick partial response under standard NDA with a follow-up under tightened NDA where customers require.

## 3. Mapping to Existing Frameworks
CAIQ overlaps heavily with ISO 27001, NCA ECC, SOC 2. Mapping lets us reuse evidence and avoid duplicate maintenance.

**Mapping table excerpt.**
| CAIQ Domain | ISO 27001 Clause | NCA ECC Domain | SOC 2 Criterion | Owner |
|---|---|---|---|---|
| Audit & Assurance | A.18 | 2-9 Compliance | CC1 | Compliance |
| Application Security | A.14 | 2-10 Cybersecurity | CC7 | AppSec |
| BCM | A.17 | 2-13 Resilience | A1 | BCM |
| Change Control | A.12 | 2-5 IT Infrastructure | CC8 | IT Ops |
| Cryptography | A.10 | 2-7 Cryptography | CC6 | Security Eng |
| Datacenter Security | A.11 | 2-6 Physical Security | CC6 | Facilities |
| Data Security & Privacy | A.18, A.8 | 1-5 Data Security | C1, P1 | DPO |
| GRC | A.5, A.18 | 1-2 Governance | CC1 | CISO |
| HR Security | A.7 | 1-3 HR Security | CC1 | HR + Security |
| IAM | A.9 | 2-2 IAM | CC6 | IAM |
| Infrastructure / Virt | A.12, A.13 | 2-5 IT Infra | CC7 | Cloud Eng |
| Logging / Monitoring | A.12.4 | 2-12 Logging | CC7 | SOC |
| Incident Management | A.16 | 2-13 Incident | CC7 | SOC + IR |
| Supply Chain | A.15 | 1-4 Third Party | CC9 | Procurement |
| Vulnerability Mgmt | A.12.6 | 2-11 Vuln Mgmt | CC7 | Security Eng |

**Evidence reuse principle.** Every CAIQ answer references the same evidence used for ISO / ECC / SOC 2 audit; this eliminates conflict between submissions.

## 4. Response Quality Standards
A "Yes" without specifics is worth less than a calibrated "Compensating Control" with detail.

**Standards.**
1. Answer the literal question — do not deflect.
2. Yes only where verifiably yes today, not "in plan".
3. No only where defensible — say what we do instead.
4. NA only with a one-sentence reason (e.g., "we do not run on-prem datacenters").
5. Narrative ties to evidence — never a marketing claim alone.
6. Plain English — assume the reader is a security professional, not necessarily familiar with our stack.
7. No exposure of secrets, named individuals' contact details, or detailed network topology in tier-1 answers.

**Anti-patterns to avoid.**
- "We follow industry best practice" — not an answer
- "Yes" without referencing the control
- Copy-paste from policies (often answer drifts from policy intent)
- Future-state answers (we will, soon, planned) where present tense is required
- Inconsistency across responses to different prospects

**Sample answer.**
> Q: Do you encrypt data at rest in customer-managed cloud environments?
> A: Yes. All customer data at rest is encrypted using AES-256 via cloud-provider-managed keys (envelope encryption). For tier-1 datasets, customer-managed keys are available on request and applied via the provider's KMS. Encryption is enforced by infrastructure-as-code with policy-as-code preventing unencrypted storage from being provisioned. Evidence: Encryption Policy v3.2 §4.1; quarterly attestation; ISO 27001 cert A.10.

## 5. Governance and Refresh Cadence
A stale library is dangerous — answers misrepresent current state, exposing us to misrepresentation claims.

**Ownership.** CISO accountable; Security GRC manager operational; SMEs per domain responsible for content currency.

**Refresh cadence.**
- Quarterly: full review by SME for assigned domain
- Annually: comprehensive walkthrough with internal audit
- Event-driven: any control change triggers update within 30 days
- Pre-submission: spot-check of answers being sent for any outdated content

**Change management.** Library changes go through CISO / SME review with traceable change log. No silent edits. Material answer changes communicated to sales / customer-success in case prior submissions need correction.

**Anti-drift.** A common failure: different submissions to different prospects say different things about the same control. Cure: single source of truth, no parallel edits, version-locked exports.

```
GOVERNANCE CADENCE

Daily         Inbound requests handled per workflow
Weekly        New question patterns flagged by GRC
Monthly       Domain SMEs receive aging-answer list
Quarterly     Domain SMEs full review and sign-off
Annually      Comprehensive library walkthrough with audit
Event-driven  Control change → update within 30 days
```

## 6. Workflow for Inbound Requests
The aim is a 24-72-hour turnaround for standard CAIQ, with quality.

**Step 1: intake (Hour 0-2).**
- Receive request via sales / CSM
- Confirm NDA in place; if not, initiate
- Confirm format (CSA spreadsheet, customer's proprietary template, web form)
- Confirm scope (full CAIQ vs subset, version v3 / v4)

**Step 2: assembly (Hour 2-24).**
- GRC manager loads library answers into target template
- Identifies non-library questions (customer-specific) — routes to relevant SME
- Tier 1 vs Tier 2 answer selection based on NDA tier

**Step 3: SME review (Hour 24-48).**
- Each domain SME validates answers for currency
- Sign-off recorded

**Step 4: Compliance / Legal review (Hour 48-60).**
- Compliance reviews for misrepresentation risk
- Legal reviews where binding commitments could be inferred
- Final QA pass

**Step 5: Delivery (Hour 60-72).**
- Sent via secure channel
- Logged in customer record
- Follow-up window opened for customer questions

```
WORKFLOW SLA

Intake          0-2h
Assembly        2-24h
SME review      24-48h
Compliance/Legal 48-60h
Delivery        60-72h

Total           24-72h depending on complexity
```

**Escalations.** Any answer that cannot be honestly Yes goes through risk-acceptance with sales: customer may want a remediation commitment. We do not promise what we cannot deliver.

## 7. Three Use Cases

**Use Case 1: Enterprise Fleet Customer Sends CAIQ at Renewal.**
Existing customer renewing 3-year contract requests CAIQ as part of annual reassessment. Library covers 95% of questions; SMEs answer the 5% customer-specific in 24 hours. Delivered at 48 hours; customer security team confirms readiness for renewal in 5 days. Cycle time prior to library: 4-6 weeks.

**Use Case 2: New Logo Procurement — Multiple Frameworks.**
A prospect sends CAIQ plus their proprietary 80-question variant. Mapping table identifies 70% overlap; library answers fill those. Remaining 30% require fresh content but reuse evidence packs. Delivered at 96 hours including legal review. Win contributes to security score in procurement.

**Use Case 3: Partner Pass-Through Request.**
A channel partner asks SalisAuto to respond to their customer's questionnaire. Tier 2 NDA is direct between SalisAuto and the end-customer; partner facilitates. Library responds; sensitive content shared under tightened NDA. End-customer satisfied; partner deal moves forward.

## Related Topics
- Theme 11 — ISO 27001 audit prep, NCA ECC audit prep, SOC 2 readiness
- Theme 11 — SIG Lite, HECVAT, Saudi-bank questionnaires
- Theme 11 — Continuous compliance monitoring
- Sales — Security questionnaire SLA in customer success playbook

## Sources
- Cloud Security Alliance — CAIQ v4 and Cloud Controls Matrix
- ISO/IEC 27001:2022 Annex A
- KSA NCA ECC framework
- AICPA SOC 2 Trust Services Criteria

## Audiences
- Primary: CISO, GRC manager, domain SMEs
- Secondary: Sales engineering, customer success
- Tertiary: General Counsel (misrepresentation oversight)
