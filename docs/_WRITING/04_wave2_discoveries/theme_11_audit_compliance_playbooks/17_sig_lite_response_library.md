# SIG Lite Response Library — SalisAuto / SLIS-GMS

## Executive Summary
The Shared Assessments Standardized Information Gathering (SIG) questionnaire is widely used by enterprise procurement and risk teams for vendor due diligence. SIG Lite is the abbreviated variant — roughly 125 questions versus the full SIG's 1,200+ — and is the most common format we receive from financial-services and large corporates. SalisAuto needs a maintained SIG Lite response library that mirrors the CAIQ approach: pre-vetted answers, framework cross-mapping, and 24-72 hour turnaround. This document defines the library structure, the mapping to other frameworks, the response quality standards, and the workflow that takes inbound SIG Lite requests from sales / customer success to completed deliverable. Done well, SIG Lite becomes a competitive differentiator — speed and quality of response materially affect procurement timelines.

## Table of Contents
1. SIG and SIG Lite Context
2. Library Structure and Question Coverage
3. Framework Mapping
4. Response Standards
5. Governance and Refresh
6. Inbound Workflow
7. Three Use Cases
8. Related Topics, Sources, Audiences

## 1. SIG and SIG Lite Context
SIG is published by Shared Assessments and refreshed annually. SIG Core is comprehensive; SIG Lite is the abbreviated variant commonly used for initial vendor screening and lower-risk relationships.

**Structure of SIG Lite.**
- 18 risk domains aligned to common control frameworks
- ~125 questions across the domains
- Answers typically Yes / No / NA / Risk Accepted with narrative
- Vendor uploads supporting documentation

**Domains covered.**
- Enterprise Risk Management
- Security Policy
- Organizational Security
- Asset and Information Management
- Human Resources Security
- Physical and Environmental Security
- IT Operations Management
- Access Control
- Application Security
- Cybersecurity Incident Management
- Operational Resilience (BCM)
- Compliance
- Cloud / Hosting
- Mobile Device Management
- Privacy
- Threat Management
- Server Security
- End User Device Security

**Why customers use it.**
- Industry-standard format reduces ambiguity
- Procurement teams compare answers across vendors apples-to-apples
- Annual refresh aligns with industry change
- Pre-built question bank reduces customer effort

```
SIG FAMILY HIERARCHY

SIG Core (1200+ questions)
   │
   ├── SIG Lite (~125 questions) ← most common for us
   │
   ├── SIG Industry-specific (FS, Healthcare, Retail variants)
   │
   └── Custom subsets by customer
```

## 2. Library Structure and Question Coverage
The SIG Lite library is structured for fast, accurate, defensible response.

**Per question record.**
- Question ID and verbatim text (SIG-published)
- Standard answer (Yes / No / NA / Risk Accepted)
- Narrative response (3-6 sentences)
- Evidence references (controlled documents, attestations, system outputs)
- Last reviewed date and reviewer
- Cross-framework tag (ISO clause, NCA ECC, NIST CSF, SOC 2)
- Confidentiality tier (1 standard / 2 deeper-NDA)

**Coverage targets.**
- Top 80 most-asked SIG Lite questions: written and reviewed
- Tier 1 NDA-safe answers complete for all 125
- Tier 2 NDA-protected answers complete for control-detail questions

**Repository.** Same platform as CAIQ library (Drata / Vanta / Secureframe or controlled spreadsheet). Single source of truth, version-locked exports, change log.

**Question overlap with CAIQ.** Approximately 60% conceptual overlap with CAIQ — but the wording differs and the answer slots differ. The library leverages CAIQ content where possible but maintains SIG-Lite-specific phrasing.

## 3. Framework Mapping
Cross-framework mapping enables evidence reuse and consistency.

| SIG Lite Domain | ISO 27001 | NCA ECC | NIST CSF | SOC 2 | Internal Owner |
|---|---|---|---|---|---|
| ERM | A.5 | 1-2 | ID.GV | CC3 | CRO |
| Security Policy | A.5 | 1-1 | ID.GV | CC1 | CISO |
| Org Security | A.6 | 1-2 | PR.IP | CC1 | CISO |
| Asset Mgmt | A.8 | 2-3 | ID.AM | CC6 | IT |
| HR Security | A.7 | 1-3 | PR.AT | CC1 | HR + Sec |
| Physical / Env | A.11 | 2-6 | PR.AC | CC6 | Facilities |
| IT Operations | A.12 | 2-5 | PR.IP | CC7 | IT Ops |
| Access Control | A.9 | 2-2 | PR.AC | CC6 | IAM |
| Application Security | A.14 | 2-10 | PR.IP | CC7 | AppSec |
| Cyber Incident | A.16 | 2-13 | RS | CC7 | SOC + IR |
| Operational Resilience | A.17 | 2-13 | RC | A1 | BCM |
| Compliance | A.18 | 2-9 | ID.GV | CC1 | Compliance |
| Cloud / Hosting | A.5 | 2-5 | PR.PT | CC7 | Cloud Eng |
| MDM | A.6.2 | 2-4 | PR.AC | CC6 | IT |
| Privacy | A.18 | 1-5 | ID.RM | C1 / P1 | DPO |
| Threat Mgmt | A.12.6 | 2-11 | DE | CC7 | Sec Eng |
| Server Security | A.12 | 2-5 | PR.PT | CC7 | IT Ops |
| End User Device | A.6 | 2-4 | PR.AC | CC6 | IT |

**Reuse principle.** A control attested for ISO 27001 audit is the same control answered in SIG Lite — evidence pack the same. This is the discipline that makes the library defensible.

## 4. Response Standards
SIG Lite quality standards mirror the CAIQ approach.

**Standards.**
1. Literal answer to the literal question.
2. Yes is verifiable now, not aspirational.
3. Narrative grounded in evidence.
4. Plain English, no marketing.
5. Tier-1 answers safe for standard NDA; tier-2 reserved for deeper NDA.
6. Consistency with CAIQ, SOC 2 attestation, ISO statement of applicability.

**Anti-patterns.**
- "Industry best practice" without specifics
- Yes with no evidence
- Future-tense answers in present-tense questions
- Inconsistency across questionnaires sent in the same quarter

**Sample answer.**
> Q: Does the organization have a documented information-security incident response plan?
> A: Yes. SalisAuto maintains an Information Security Incident Response Plan owned by the CISO, last updated within the past 12 months. The plan covers identification, containment, eradication, recovery, and lessons learned across cyber and physical incident categories. It is tested twice per year via tabletop exercises and reviewed annually by Internal Audit. Evidence: IR Plan v4.1; tabletop after-action reports; ISO 27001 audit report A.16.

## 5. Governance and Refresh
SIG Lite changes annually with new versions. Library must keep pace.

**Ownership.** CISO accountable. GRC Manager operational. Domain SMEs responsible for content.

**Refresh cadence.**
- Annual: full review when Shared Assessments releases new SIG version
- Quarterly: aging-answer review
- Event-driven: control changes propagate within 30 days
- Pre-submission: spot-check of answers being sent

**Version control.** Each export tagged with library version. We can later prove what was sent and what was the truth at the time.

**Sign-off discipline.** SME review followed by Compliance + Legal review for any sensitive or potentially binding answer.

```
GOVERNANCE CADENCE

Annual SIG release (typically Q1)
   ↓
Within 60 days: gap analysis vs prior version
Within 90 days: updated library version published
   ↓
Quarterly reviews continue
Event-driven updates throughout the year
```

## 6. Inbound Workflow
The intake-to-delivery workflow targets 24-72 hour turnaround for standard SIG Lite.

**Step 1: Intake (0-2h).** Sales / CSM forwards request; GRC manager confirms scope, format (SIG Lite vs custom subset), version, and NDA tier.

**Step 2: Assembly (2-24h).** Library answers loaded into target template. Any question not in library is flagged for SME.

**Step 3: SME review (24-48h).** Domain SMEs validate currency, especially for controls that have changed recently.

**Step 4: Compliance / Legal (48-60h).** Compliance reviews misrepresentation risk. Legal reviews any binding-commitment answers.

**Step 5: Delivery (60-72h).** Secure-channel delivery; log in customer record; follow-up window opens.

**Quality gates.**
- Every question has an answer (no blanks)
- No "Yes" without evidence reference
- No inconsistency with prior submissions
- No tier-2 content leaked to tier-1 NDA

**Escalations.** Honest answers that may concern the customer go through risk-acceptance with the sales team before delivery. We do not weaken answers to win; we deliver real answers and prepare a remediation conversation where helpful.

```
WORKFLOW SLA

Intake          0-2h
Assembly        2-24h
SME review      24-48h
Compliance      48-60h
Delivery        60-72h
```

## 7. Three Use Cases

**Use Case 1: Financial Services Fleet Customer.**
A KSA bank with corporate fleet evaluates SalisAuto for a 3-year contract. Their TPRM team sends SIG Lite. Library responds at 48 hours; 100% complete; 92% sourced directly from library, 8% SME-authored. Bank security team confirms readiness; deal advances. Compares favorably to competitor that took 4 weeks.

**Use Case 2: Multi-National Manufacturer Onboarding.**
Customer sends modified SIG Lite (their own variant adding privacy questions for GDPR jurisdictions). Mapping table aligns customer's questions to our library; library answers 75%; SMEs fill 25%; legal reviews privacy answers carefully. Delivered at 60 hours. Onboarding completed in 2 weeks vs 6-week customer baseline.

**Use Case 3: Annual Reassessment.**
Existing customer requires annual SIG Lite refresh. Library content is current per our governance; minor updates required for newly deployed controls. Delivered at 36 hours with a transparent change-from-last-year cover note. Customer audit team marks as low-effort renewal.

## Related Topics
- Theme 11 — CSA CAIQ, HECVAT, Saudi-bank questionnaires
- Theme 11 — Continuous compliance monitoring
- Theme 11 — ISO 27001 / NCA ECC / SOC 2 audit prep
- Sales — Customer security review SLA

## Sources
- Shared Assessments — SIG Lite questionnaire (current version)
- ISO/IEC 27001:2022
- NCA ECC framework
- NIST Cybersecurity Framework
- AICPA SOC 2 TSC

## Audiences
- Primary: CISO, GRC Manager, Domain SMEs
- Secondary: Sales engineering, customer success
- Tertiary: General Counsel
