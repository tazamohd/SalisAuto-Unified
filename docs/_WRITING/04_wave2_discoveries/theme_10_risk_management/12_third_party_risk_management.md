# Third-Party Risk Management — SalisAuto / SLIS-GMS

## Executive Summary
SalisAuto's operations depend on a deep network of third parties: parts suppliers, OEM authorized distributors, logistics partners, IT/SaaS vendors, payment processors, customs brokers, professional services, and country-level sub-service providers. Each third party introduces risk — financial, operational, regulatory, security, reputational, geopolitical. This document defines the Third-Party Risk Management (TPRM) program: vendor classification by criticality and risk, the lifecycle from due diligence through onboarding, monitoring, renewal, and offboarding, the questionnaires and evidence requirements per tier, contract clauses, and ongoing performance monitoring. Goal: visibility into every material third-party dependency, defensible risk acceptance posture, rapid response to vendor failure or breach.

## Table of Contents
1. TPRM Program Architecture
2. Vendor Classification (Tier 1-4)
3. Due Diligence Methodology
4. Contract Requirements and Risk Allocation
5. Ongoing Monitoring and Performance Reviews
6. Vendor Concentration and Concentration Risk
7. Offboarding and Continuity

## 1. TPRM Program Architecture
**Principles:**
- **Proportionate.** Tier-1 vendors get deep due diligence; Tier-4 get streamlined.
- **Cross-functional ownership.** TPRM is owned by Procurement, with Legal, Security, Compliance, and Business Owners contributing.
- **Lifecycle-based.** Risk lives at onboarding, during operation, and at exit.
- **Evidence over assertion.** "Trust but verify"; certifications, attestations, on-site audits where warranted.

**Roles:**
- Head of Procurement: program owner
- Business Owner: accountable for vendor performance and relationship
- Security Officer: technology vendor security reviews
- Compliance Officer: sanctions, anti-bribery, AML reviews
- Legal: contract terms, IP, liability
- Internal Audit: program assurance

**TPRM Council:** Quarterly, members above, plus Finance for spend visibility. Reviews top 30 vendors and any incidents.

## 2. Vendor Classification (Tier 1-4)
Classification at onboarding determines depth of due diligence and ongoing monitoring.

| Tier | Definition | Examples |
|------|-----------|----------|
| Tier-1 (Critical) | Material to operations; failure causes customer impact or material financial loss; or handles sensitive data | OEM parts authorized distributor; cloud infrastructure provider; payment processor; customs broker; core IT systems |
| Tier-2 (Important) | Important to operations but substitutable in 1-3 months; moderate financial exposure | Specialty parts suppliers; second-tier logistics; mid-tier SaaS |
| Tier-3 (Standard) | Operational utility; replaceable; lower exposure | Office services, fleet maintenance for company vehicles, training providers |
| Tier-4 (Transactional) | One-off, low-spend, low-risk | One-off consultancies, ad-hoc procurement |

Classification criteria — score on:
- Financial materiality (annual spend, P&L impact if fails)
- Operational criticality (customer impact, time-to-substitute)
- Data sensitivity (personal data, financial data, IP)
- Regulatory exposure (does vendor failure trigger compliance issue)
- Geographic / sanctions exposure

Tier-1 ≥ score threshold X; Tier-2 next, etc. Reclassification annually or on material change.

## 3. Due Diligence Methodology
Tier-determined depth.

**Tier-1 due diligence (60-90 days):**
- Financial: audited financials past 3 years, credit check (D&B or equivalent), bank reference
- Legal: corporate structure, ownership (UBO), litigation history, regulatory status, sanctions screen
- Operational: site visit, capacity assessment, business continuity plan review
- Security: SOC 2 / ISO 27001 / equivalent; penetration test summary; data handling review; DPIA if relevant
- Compliance: anti-bribery questionnaire, code of conduct attestation, training evidence
- Reputational: media scan, regulatory enforcement check
- Reference: at least 3 customer references contacted

**Tier-2 due diligence (15-30 days):**
- Financial: simplified credit check
- Legal: corporate verification, sanctions screen, ownership disclosure
- Operational: capability review, business continuity confirmation
- Security: questionnaire-based; SOC 2 if data-handling
- Compliance: standard attestation
- Reference: 1-2 references

**Tier-3 due diligence (5-10 days):**
- Corporate verification + sanctions screen
- Standard compliance attestation
- Insurance verification

**Tier-4:** Streamlined; sanctions screen + standard PO terms.

Evidence retained in TPRM system; refreshed per tier cycle.

## 4. Contract Requirements and Risk Allocation
**Tier-1 mandatory contract clauses:**
- Service-level agreements with credits / remedies
- Data protection clauses (PDPL-aligned)
- Right to audit (annual or for-cause)
- Sub-contractor consent
- Insurance minimums (cyber, liability, professional indemnity)
- Indemnification (data breach, IP, third-party claims)
- Liability cap (negotiated; not unlimited)
- Termination for convenience (we retain optionality)
- Step-in / source code escrow (for critical SaaS)
- Force majeure with reasonable carve-outs
- Anti-bribery and code of conduct flow-down
- Sanctions and export controls reps
- Business continuity / disaster recovery commitments

**Tier-2 contracts:** Most of above with reduced negotiation depth.

**Tier-3/4:** Standard PO terms.

**Standard payment terms:** Net 60 for vendors; longer for non-strategic; shorter (Net 30) where vendor flexibility important and cash cost low.

## 5. Ongoing Monitoring and Performance Reviews
**Tier-1 (monthly performance review):**
- SLA performance dashboard
- Incident log
- Quarterly business review with vendor (their roadmap, our feedback, escalations)
- Annual on-site visit
- Annual security/compliance re-attestation
- Continuous monitoring: news scan, sanctions screen, credit watch

**Tier-2 (quarterly review):**
- SLA + incident review
- Annual attestation refresh
- Continuous sanctions and adverse-media screen

**Tier-3/4:** Annual review or as-needed.

**Vendor incident handling:**
- Incident logged in TPRM register
- Business Owner + Procurement triage
- Tier-1 incidents: TPRM Council notification within 5 business days
- Material incidents: Board Risk Committee notification
- Root-cause analysis; corrective action; documented

## 6. Vendor Concentration and Concentration Risk
A risk we systematically track and limit.

**Concentration metrics:**
- % of annual spend with top-10 vendors
- % of critical operations dependent on single vendor
- Geographic concentration (e.g., parts sourcing concentrated in one country)
- Single-source dependencies

**Concentration limits (policy):**
- No single vendor > 25% of total spend (excluding OEM-mandated)
- No single vendor for two Tier-1 services without explicit Risk Committee approval
- Single-source Tier-1 vendors require documented "alternative-ready" plan (substitution within 90 days)

**Mitigations:**
- Dual-source where feasible
- "Hot standby" alternative vendors for critical categories
- Inventory buffers
- Internal capability options for last-resort substitution

## 7. Offboarding and Continuity
Vendor relationships end — by choice, by failure, by mutual decision. Offboarding is structured:

**Standard offboarding (planned):**
1. Notice per contract; transition plan documented
2. Data return / destruction; attestation collected
3. Access revoked; credentials rotated
4. Final invoicing reconciled
5. Knowledge transfer; documentation captured
6. Lessons-learned review

**Emergency offboarding (vendor failure / breach):**
1. Activate continuity plan (pre-built per Tier-1 vendor)
2. Alternative vendor activation
3. Data containment (if breach-driven)
4. Customer/regulator notification (if required)
5. Legal action consideration
6. Post-incident review

## Three Use Cases
1. **Major OEM parts distributor (Tier-1) due diligence.** 75-day diligence. Site visit revealed inventory management gaps; renegotiated contract to require monthly stock attestation. SLA framework added with credits. Sanctions/UBO screen clean. Onboarded with documented "alternative-ready" plan citing two backup distributors for critical SKUs.
2. **Cloud infrastructure vendor incident.** Vendor suffered region-wide outage 4 hours. SLA credit calculated and claimed. Post-incident review noted no customer-facing impact due to our caching design. Vendor's RCA accepted; relationship continued with reaffirmation of multi-region commitment.
3. **Local logistics vendor failed audit.** Anti-bribery questionnaire response inconsistencies; site visit confirmed training gaps. Vendor placed on remediation plan (90 days); failure to remediate triggered offboarding. Alternative vendor activated within 60 days under pre-existing standby contract. No operational disruption.

## Related Topics
- `11_compliance_program_design.md` — sanctions / anti-bribery overlap
- `13_business_resilience_capability.md` — vendor failure continuity
- `theme_03/...` — IT vendor specifics
- `theme_17/05_executive_team_design.md` — board oversight of concentration

## Sources
- ISO 31022 (third-party risk management)
- Shared Assessments SIG framework
- OCC vendor risk guidance (adapted)
- Internal TPRM data FY25

## Audiences
Primary: Head of Procurement, Security Officer, Compliance Officer, CFO.
Secondary: Business Owners, Legal, Internal Audit, Risk Committee.
