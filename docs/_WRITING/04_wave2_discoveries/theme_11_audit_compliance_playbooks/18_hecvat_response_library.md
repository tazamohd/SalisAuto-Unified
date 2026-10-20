# HECVAT Response Library — SalisAuto / SLIS-GMS

## Executive Summary
The Higher Education Community Vendor Assessment Toolkit (HECVAT) is the de facto questionnaire used by US-based and increasingly international academic institutions to evaluate vendors that handle institutional data. As SalisAuto pursues academic-customer prospects — university motor pools, transportation research partnerships, technical-training programs at academic institutions — HECVAT requests will appear. This document defines the HECVAT response library: structure, mapping to existing frameworks, response standards, and the workflow that mirrors our CAIQ and SIG Lite approach. Although HECVAT volume will be lower than enterprise SIG Lite for us, academic customers tend to be exacting and slow-moving on procurement; a fast, complete HECVAT response is a meaningful differentiator.

## Table of Contents
1. HECVAT Context and Variants
2. Library Structure and Content
3. Framework Mapping
4. Response Standards
5. Governance and Refresh
6. Inbound Workflow
7. Three Use Cases
8. Related Topics, Sources, Audiences

## 1. HECVAT Context and Variants
HECVAT is maintained by the EDUCAUSE Higher Education Information Security Council with the Internet2 NET+ Program. Several variants exist:

**HECVAT Full.** ~270 questions. Used for cloud / SaaS / high-data-classification engagements.

**HECVAT Lite.** ~70 questions. Used for lower-risk engagements; most common variant SalisAuto will receive.

**HECVAT Triage.** ~20 questions. Initial screen.

**HECVAT On-Premise.** Variant for vendor's on-prem deployments at institutions.

```
HECVAT FAMILY

HECVAT Triage  (~20 Q) → initial screen
HECVAT Lite    (~70 Q) → most common
HECVAT Full    (~270 Q) → high-risk engagements
HECVAT On-Prem         → on-premise deployments
```

**What's different from SIG / CAIQ.**
- Academic context — references to FERPA, research data, accessibility (ADA / Section 508), student data
- Strong emphasis on transparency and academic-community sharing — completed HECVATs may be shared in a community registry
- Less commercial NDA-friendly default — academic institutions often expect to share results within their consortium

**Why a library.**
- Repeatable as we engage with multiple academic prospects
- Consistent across submissions (academic consortia compare notes)
- Fast turnaround for slow-moving procurement timelines

## 2. Library Structure and Content
Same architectural pattern as CAIQ / SIG Lite libraries.

**Per question record.**
- Question ID and verbatim text
- Standard answer (Yes / No / NA / Not Yet Implemented)
- Narrative response
- Evidence references
- Last reviewed date and reviewer
- Cross-framework tag (ISO, NCA ECC, NIST, SOC 2, plus FERPA where applicable)
- Confidentiality tier (most academic answers tier 1 — shareable in HECVAT registry)

**Coverage targets.**
- All HECVAT Lite questions: answered, reviewed
- HECVAT Full: subset most likely to appear; expand on demand
- HECVAT Triage: 100% answered as immediate-response capability

**Special considerations for SalisAuto / academic customers.**
- Many HECVAT questions reference student data — for SalisAuto fleet contexts, much of this is NA (we do not handle student records); explicit NA with rationale
- Accessibility (Section 508 / WCAG) questions — we have an accessibility statement to point to
- FERPA — generally NA, with disclosure that our service is not designed for student-records processing
- Research-data context — partly relevant; engage with academic principal investigator on specifics

```
COVERAGE PRIORITY

Tier A — Triage 20 questions (always answered)
Tier B — Lite 70 questions (always answered)
Tier C — Full questions specific to cloud, IAM, BCM, security
Tier D — Full questions specific to student data (mostly NA for us)
```

## 3. Framework Mapping
| HECVAT Section | ISO 27001 | NCA ECC | NIST CSF | Other |
|---|---|---|---|---|
| Vendor Profile / Risk | A.5 | 1-2 | ID.GV | — |
| Documentation | A.5, A.18 | 1-1 | ID.GV | — |
| Identity & Access | A.9 | 2-2 | PR.AC | NIST 800-63 |
| Data Security | A.8, A.10 | 1-5, 2-7 | PR.DS | — |
| Vulnerability Mgmt | A.12.6 | 2-11 | DE | — |
| Application Security | A.14 | 2-10 | PR.IP | OWASP |
| Authentication | A.9 | 2-2 | PR.AC | NIST 800-63 |
| Encryption | A.10 | 2-7 | PR.DS | — |
| Asset Management | A.8 | 2-3 | ID.AM | — |
| Backup / Recovery | A.12.3, A.17 | 2-13 | RC | ISO 22301 |
| Incident Response | A.16 | 2-13 | RS | — |
| Disaster Recovery | A.17 | 2-13 | RC | ISO 22301 |
| Policies | A.5 | 1-1 | ID.GV | — |
| Personnel | A.7 | 1-3 | PR.AT | — |
| Subcontractors | A.15 | 1-4 | ID.SC | — |
| Software / Cloud | A.14 | 2-10 | PR.IP | — |
| Privacy | A.18 | 1-5 | ID.RM | FERPA, PDPL |
| Accessibility | — | — | — | WCAG, S.508 |

## 4. Response Standards
Same quality standards as CAIQ / SIG Lite plus academic-specific.

**Standards.**
1. Literal answer to literal question.
2. Honest NA where applicable, with one-line rationale.
3. Where engagement is fleet / training and not student-data, say so clearly.
4. Accessibility answers reference our accessibility statement.
5. Privacy answers note PDPL applicability for KSA-side processing.
6. Avoid US-centric assumptions in our answers (some HECVAT questions assume US legal context).

**Academic-specific clarifications.**
- FERPA: "SalisAuto's service is not designed for processing FERPA-covered education records. To the extent our service inadvertently processes such records, [behavior]."
- HIPAA: typically NA for fleet / training engagements.
- ADA / Section 508: address with our accessibility statement and roadmap.

**Sample answer.**
> Q: Does your application provide single sign-on through Shibboleth or SAML 2.0?
> A: Yes. SalisAuto's customer portal supports SAML 2.0 SSO for enterprise customers, including configuration with Shibboleth identity providers commonly deployed in academic environments. Configuration is supported by our integration team. Evidence: Customer Portal SSO Documentation v2.4; sample SP metadata available on request.

## 5. Governance and Refresh
Lower volume than CAIQ / SIG Lite means a lighter governance cadence is acceptable.

**Ownership.** CISO accountable; GRC Manager operational; sales-engineering primary user.

**Refresh cadence.**
- Annual: full review when EDUCAUSE releases new HECVAT version
- Semi-annual: aging-answer review
- Event-driven: control or service changes propagate within 60 days

**Registry awareness.** If an institution submits our HECVAT to the EDUCAUSE community registry, we should know — sales-engineering tracks. Inconsistency between registry submissions would be visible to the community.

**Sign-off.** SME review + Compliance review. Legal only for material answers.

## 6. Inbound Workflow
**Step 1: Intake (0-4h).** Academic procurement contact; sales lead forwards request; GRC manager confirms variant (Triage / Lite / Full), scope (which service), and any institution-specific overlays.

**Step 2: Assembly (4-24h).** Library answers loaded; non-library questions flagged.

**Step 3: SME review (24-48h).** Domain SMEs validate; sales engineering reviews academic-context-specific clarifications.

**Step 4: Compliance review (48-60h).** Final QA; misrepresentation check.

**Step 5: Delivery (60-72h).** Secure channel; copy retained in customer record; sales tracks if institution publishes to community registry.

```
TURNAROUND TARGETS

HECVAT Triage:   24h
HECVAT Lite:     48h
HECVAT Full:     5-7 days (longer for first-time engagement; faster on repeat)
```

## 7. Three Use Cases

**Use Case 1: University Motor-Pool Tender.**
A KSA university motor-pool procurement evaluates SalisAuto for fleet management. Procurement sends HECVAT Lite. Library covers 90%; sales engineering provides the rest. Delivered at 48 hours. Wins relative to competitor without HECVAT-ready library that took 5 weeks.

**Use Case 2: International University Transportation Research Partnership.**
A US-affiliated research program asks for HECVAT Full ahead of a data-sharing pilot. Detailed FERPA-applicability clarification; we narrow scope to non-FERPA fleet operational data. Delivered at 7 days including legal review of research data terms. Engagement moves to pilot.

**Use Case 3: Vocational Training Institute Re-Assessment.**
Existing academic customer renews; their TPRM team requests refreshed HECVAT Lite. Library current; delivered at 36 hours; renewal closes ahead of schedule.

## Related Topics
- Theme 11 — CAIQ, SIG Lite, Saudi-bank questionnaires
- Theme 11 — Continuous compliance monitoring
- Sales — Academic-customer playbook

## Sources
- EDUCAUSE HECVAT current version
- EDUCAUSE HEISC guidelines
- ISO/IEC 27001:2022
- NIST CSF

## Audiences
- Primary: CISO, GRC Manager, Sales Engineering
- Secondary: Academic-customer sales, customer success
- Tertiary: General Counsel
