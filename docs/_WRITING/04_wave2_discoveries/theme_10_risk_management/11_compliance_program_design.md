# Compliance Program Design — SalisAuto / SLIS-GMS

## Executive Summary
SalisAuto operates at the intersection of multiple compliance regimes: KSA's Personal Data Protection Law (PDPL), ZATCA e-invoicing and tax, sanctions and export controls (OFAC, EU, UK), anti-bribery (FCPA, UK Bribery Act, KSA anti-bribery), AML where parts financing or cross-border payments touch, sector-specific motor vehicle regulations (SASO, GSO standards), health & safety, and labor compliance across 9+ countries. A patchwork "compliance by department" model produces gaps and duplication. This document specifies a unified compliance program: governance structure (Compliance Committee, Compliance Officer role), risk-based framework (annual compliance risk assessment), the policy library, monitoring and testing, training, hotline/whistleblower system, and incident response. Goal: defensible, audit-ready compliance posture at reasonable cost.

## Table of Contents
1. Compliance Program Architecture
2. Governance Structure and Roles
3. Risk-Based Approach and Annual Assessment
4. Policy Library and Document Hierarchy
5. Training, Monitoring, and Testing
6. Hotline and Investigations
7. KSA-Specific Compliance Domains

## 1. Compliance Program Architecture
The classic "three lines of defense" model adapted for SalisAuto:

```
LINE 1 (own the risk)        LINE 2 (oversee)         LINE 3 (assure)
Business operations          Compliance Function       Internal Audit
- workshop managers           - Compliance Officer      - reports to Board
- country managers            - Privacy lead            - independent
- finance ops                 - Ethics & Investig.      - 3-year cycle
- sales, marketing
                              Risk Committee oversight
```

**Program elements (10):**
1. Compliance governance and Board engagement
2. Compliance risk assessment
3. Code of Conduct
4. Policies and procedures
5. Training and communication
6. Reporting hotline
7. Investigations
8. Discipline for violations
9. Monitoring and auditing
10. Continuous improvement

These are the elements required by major frameworks (DOJ FCPA guidance, OECD anti-bribery, ISO 37301). We map every regulatory regime onto this structure rather than building separate stacks.

## 2. Governance Structure and Roles
**Board Audit & Risk Committee:** Receives quarterly compliance update; approves annual compliance plan; oversees material investigations.

**Compliance Committee (executive):** CCO chairs (or Head of Legal). Members: CFO, COO, Head of HR, Head of IT, Head of Legal/Compliance, Internal Audit (non-voting observer). Monthly meeting.

**Compliance Officer (CO):** Independent reporting line to Board Audit Committee with administrative reporting to CEO. Sits in Legal but with direct Board access. Responsible for program management.

**Local Compliance Champions:** Country-level designees (often the Country Manager or HRBP) responsible for local execution and incident reporting. Trained annually.

**Subject-matter leads:** Privacy Officer (PDPL/GDPR), Tax Compliance Lead, AML Officer (if/when needed), Export Controls Lead. Embedded in functions but coordinated by CO.

**Board reporting cadence:** Quarterly report + immediate notification on material incidents (defined: financial impact >SAR 1M, regulatory exposure, reputational risk).

## 3. Risk-Based Approach and Annual Assessment
We do not treat every regulation equally. Compliance investment follows the annual Compliance Risk Assessment (CRA).

**CRA methodology:**
1. Inventory regulatory regimes applicable per country, per business activity
2. Score each (Severity 1-5 × Likelihood 1-5) → Risk score 1-25
3. Identify top 20-25 risks for focused investment
4. Map controls to risks; identify gaps
5. Build annual compliance plan addressing top risks

**Sample top-10 compliance risks (illustrative, FY26):**

| Risk | Severity | Likelihood | Score | Treatment |
|------|----------|------------|-------|-----------|
| ZATCA e-invoicing penalty | 5 | 3 | 15 | Monitoring + audit |
| PDPL data breach exposure | 5 | 3 | 15 | Privacy program + DPIA |
| Anti-bribery in govt sales | 5 | 2 | 10 | Training + due diligence + monitoring |
| Saudization shortfall (Nitaqat) | 4 | 3 | 12 | HR partnership + reporting |
| Sanctions screening gap (customers/vendors) | 5 | 2 | 10 | Sanctions screening tool |
| Cross-border tax (transfer pricing) | 4 | 3 | 12 | TP documentation discipline |
| Labor law violations (any country) | 4 | 3 | 12 | HR + ER framework |
| HSE major incident | 5 | 2 | 10 | HSE program + reporting |
| Counterfeit parts liability | 4 | 3 | 12 | Supplier vetting |
| Competition law (collusion risk in tenders) | 4 | 2 | 8 | Training + monitoring |

Annual plan reflects this prioritization. Risks below score 6 may be accepted with documented rationale.

## 4. Policy Library and Document Hierarchy
**Hierarchy:**
- Tier 1: Code of Conduct (one document; signed annually by all employees)
- Tier 2: Core Policies (10-15 policies covering anti-bribery, data protection, sanctions, conflicts, gifts, etc.)
- Tier 3: Standard Operating Procedures (operational how-to)
- Tier 4: Local addenda for country-specific requirements

Every policy includes: scope, requirements, examples (do/don't), reporting obligations, contact, version, review date.

Policies are reviewed on a 2-year cycle (or triggered by regulatory change). Outdated policies are an audit finding waiting to happen.

**Document control:** Single source-of-truth library (Confluence or equivalent), versioned, with read-acknowledgment tracking for material policies. Country-specific Arabic, English, French (Morocco) versions.

## 5. Training, Monitoring, and Testing
**Training:**
- Code of Conduct: annual, all employees, mandatory, completion tracked
- Anti-bribery: annual for sales / procurement / executives; biennial for others
- Privacy/PDPL: annual for anyone handling personal data
- Sanctions screening: annual for procurement, finance, sales
- Manager-specific compliance (HR, ER, harassment): manager onboarding + annual refresh

Training designed for relevance — scenario-based, role-specific modules; not 60-minute videos.

**Monitoring (line 1 + line 2):**
- ZATCA e-invoicing exception monitoring (line 2 review weekly)
- Vendor and customer sanctions screening at onboarding + periodic refresh
- Gifts and hospitality registry (>SAR 500 reported)
- Government interaction log (any meeting / payment) for higher-risk countries
- Hotline reports
- Travel approval workflow with embedded checks

**Testing (line 3 / Internal Audit):**
- Annual compliance audit of key controls
- Surprise sample testing
- External independent review on rotational cycle (every 3 years for major regimes)

## 6. Hotline and Investigations
**Hotline:**
- Third-party operated (independent vendor)
- 24/7, anonymous option, multiple languages
- Web, phone, app channels
- All reports logged in case management system
- Triaged within 48 hours by Compliance Officer

**Investigation process** (covered in detail in `15_employee_relations_grievance.md` for HR matters; here for compliance/ethics):
- Triage: routine HR matter vs ethics/compliance matter
- Compliance matters: investigation conducted by Compliance + Legal; external counsel for serious cases or those involving senior leaders
- Findings documented; disciplinary action proportionate; lessons captured
- Closure communicated to reporter (within limits of confidentiality)

**Non-retaliation:** Aggressive policy and practice; any retaliation is itself a disciplinary offense. Audited.

## 7. KSA-Specific Compliance Domains
**ZATCA e-invoicing:** Phase 2 integration in production; ongoing compliance with simplified and standard invoice profiles; QR codes, IRN handling. Monthly exception review.

**PDPL (Personal Data Protection Law):** Data inventory mapping completed; lawful basis documented; cross-border transfer mechanisms; data subject rights process; breach notification within mandated timeframes. Annual DPIA for new initiatives.

**Saudization (Nitaqat):** HR-led; compliance monitoring of nationalization percentages by category; renewal-cycle awareness.

**SASO/GSO standards:** Parts and equipment imports compliant with applicable technical standards; documentation maintained.

**Anti-bribery in government interactions:** Higher scrutiny for tender processes; pre-clearance for any gifts/hospitality with government counterparts; documented business rationale for any spend related to public officials.

**Sanctions:** OFAC, EU, UK, UN sanctions lists screened against customers and vendors. KSA-specific sanction considerations (e.g., relations with certain jurisdictions) reviewed quarterly with Legal.

**Health & safety (NLEMS / MoMRA standards):** Workshop HSE compliance; incident reporting; OSHA-equivalent training.

## Three Use Cases
1. **Government tender gift exposure.** Sales team invited a ministry procurement officer to a hospitality event during an active tender. Hotline report from another bidder triggered investigation. Finding: event predated tender notice; no quid pro quo; no violation. Outcome: tightened gifts/hospitality policy to include cooling-off period before tender decision; sales team retrained.
2. **PDPL data breach (small scale).** Misconfigured marketing email list exposed 240 customer contact details to other customers. Compliance team led 72-hour notification process: legal review, breach severity assessment, notification to SDAIA within mandated time, customer communications with clear remediation. Total cost contained; reputational risk managed.
3. **Sanctions screening flagged customer.** New customer onboarding flagged a name match against OFAC list. Compliance investigation determined: false positive (different individual, similar name). Documented and approved; standard SOP applied. Demonstrated control working as designed in subsequent audit.

## Related Topics
- `12_third_party_risk_management.md` — vendor compliance overlap
- `14_internal_audit_program.md` — assurance line
- `15_risk_culture_assessment.md` — behavioral foundation
- `theme_09/15_employee_relations_grievance.md` — investigations overlap

## Sources
- DOJ FCPA Resource Guide
- OECD Anti-Bribery Convention guidance
- ISO 37301 (Compliance Management Systems)
- KSA PDPL Implementing Regulations (SDAIA)
- ZATCA e-invoicing guidance
- Internal compliance audit findings FY25

## Audiences
Primary: Compliance Officer, CCO, CFO, Head of Legal, Board Audit Committee.
Secondary: All employees (training audience), Country Managers, function heads.
