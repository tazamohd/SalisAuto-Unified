# Customer Security Questionnaire Library

## Executive Summary

Every enterprise B2B sale at SalisAuto encounters a security questionnaire — Saudi banks send their proprietary vendor-risk forms, cyber-insurance underwriters send 200-question checklists, EU enterprise prospects send CSA CAIQ v4, US-style buyers send SIG Lite or SIG Core, and a growing number of buyers want HECVAT-style coverage of cloud-service criteria. Without preparation, each questionnaire becomes a 2-week project that delays deal closure and exhausts the security team. The Customer Security Questionnaire Library is the structured antidote: every common question is pre-answered, evidence-linked, and reviewed quarterly, so a deal-team member or compliance officer can produce a complete response within hours, not weeks. This playbook delivers the library's architecture (question taxonomy, answer schema, exhibit attachments, version control), pre-answered packs for the six most-common questionnaire types SalisAuto encounters (CSA CAIQ v4, SIG Lite, SIG Core, HECVAT, Saudi-bank composite, insurance-buyer composite), response patterns for the eight most-common compliance topics, exhibit catalogue (one-pagers the buyer can attach to their record), and the FAQ for follow-up clarification questions. It also documents the governance: who can speak on SalisAuto's behalf, what cannot be promised, and how to flag a questionnaire whose claims would require new product work.

## Table of Contents

1. The Questionnaire Burden — Quantified
2. Library Architecture
3. Question Taxonomy
4. Answer Schema & Quality Standards
5. CSA CAIQ v4 — Pre-Answered Pack
6. SIG Lite & SIG Core — Pre-Answered Pack
7. HECVAT — Pre-Answered Pack
8. Saudi-Bank Composite — Pre-Answered Pack
9. Insurance-Buyer Composite — Pre-Answered Pack
10. Response Patterns — The 8 Common Topics
11. Exhibit Catalogue
12. Governance — Who Can Speak
13. FAQ — Follow-Up Questions
14. Use Cases
15. Related Topics
16. Sources
17. Audiences

---

## 1. The Questionnaire Burden — Quantified

### 1.1 Volume

In FY2025, SalisAuto received:

- 47 vendor security questionnaires from prospective customers.
- 12 renewals from existing customers.
- 4 underwriter questionnaires (cyber insurance, professional indemnity).
- 6 questionnaires from prospective partner integrations.

Total: 69 questionnaires. Average 142 questions each. Estimated 9,800+ individual questions to answer.

### 1.2 Cost Without the Library

Without a pre-answered library: each questionnaire takes ~14 hours of senior security time + ~6 hours of subject-matter expert time = 20 hours/questionnaire × 69 = 1,380 hours = ~8 months of FTE.

### 1.3 Cost With the Library

With the library at 80% pre-answered coverage: each questionnaire averages 3 hours = 207 hours = ~1.2 months of FTE. **6.6× efficiency gain**, plus shorter sales-cycle time.

---

## 2. Library Architecture

### 2.1 Storage

Library lives in Confluence space `/wiki/sales-enablement/security-questionnaires/`. Source of truth for content is the master Question Bank (Airtable). Confluence renders human-readable; Airtable supports query/export.

### 2.2 Components

- **Question Bank** — master normalised list of questions with canonical answer per question.
- **Mapping tables** — for each questionnaire type, mapping from native question to Question Bank ID.
- **Answer Pack PDFs** — pre-built PDFs for the 6 common questionnaire types.
- **Exhibits** — supporting documents (policies, architecture diagrams, certifications).
- **FAQ** — clarification answers commonly requested.

### 2.3 Governance

- Each answer has an owner (CISO, DPO, CTO, etc.).
- Each answer has a review date (quarterly).
- Each answer has an exhibit linkage.
- Changes require PR-style review.

---

## 3. Question Taxonomy

### 3.1 The 14 Domains

Questions across all questionnaires fit into 14 domains:

1. Organisation & governance.
2. Risk management.
3. Asset management & classification.
4. Identity & access management.
5. Cryptography & key management.
6. Physical security.
7. Operations & change management.
8. Communications & network security.
9. System acquisition, development, maintenance.
10. Supplier relationships.
11. Incident management.
12. Business continuity & resilience.
13. Compliance & legal.
14. Privacy & data protection.

### 3.2 Domain-to-Question Distribution (across all questionnaires)

| Domain | % of questions |
|--------|----------------|
| 1. Governance | 7 |
| 2. Risk | 6 |
| 3. Asset | 5 |
| 4. IAM | 18 |
| 5. Crypto | 8 |
| 6. Physical | 4 |
| 7. Ops | 10 |
| 8. Network | 9 |
| 9. SDLC | 12 |
| 10. Suppliers | 5 |
| 11. Incident | 7 |
| 12. BC | 5 |
| 13. Compliance | 6 |
| 14. Privacy | 8 |

---

## 4. Answer Schema & Quality Standards

### 4.1 Answer Schema

```
Question ID: QB-0114
Canonical question: Do you enforce multi-factor authentication for all
                    administrative access to production systems?
Canonical answer: Yes. All administrative access requires MFA via TOTP
                  enforced at the IdP (Okta) and additionally at the
                  application layer for sensitive operations.
Evidence references: Policy POL-005 Access Control; Configuration screenshot
                     of Okta MFA enforcement.
Exhibit: EX-001-AccessControl.pdf
Owner: CISO
Last reviewed: 2026-04-12
Next review: 2026-07-12
Tags: IAM, MFA
Confidence: High
```

### 4.2 Quality Standards

- **Truthful** — never overstate.
- **Specific** — cite the technology, the policy, the cadence.
- **Evidence-linked** — point to the document, not the claim.
- **Plain English** — no consultancy jargon.
- **Versioned** — track changes.

### 4.3 Forbidden Answer Patterns

- "We follow industry best practices." (vague)
- "Yes." (no detail)
- "Our SOC 2 report addresses this." (without saying how)
- Anything that promises a feature that doesn't exist.

---

## 5. CSA CAIQ v4 — Pre-Answered Pack

### 5.1 About CAIQ

The Cloud Security Alliance Consensus Assessments Initiative Questionnaire (CAIQ) v4 is part of the CSA STAR programme. ~261 questions across 17 control domains. Used by enterprise prospects evaluating SaaS vendors.

### 5.2 Coverage Status

SalisAuto pre-answers **243 of 261** (93%). The 18 N/A or partial:

- 3 IoT-specific (no IoT product).
- 7 customer-controlled (customer's responsibility under shared model).
- 8 governance questions about customer's own program.

### 5.3 Sample Domain — Audit Assurance & Compliance (AAC)

```
AAC-01.1: Are audit and assurance policies, procedures, and standards
          established, documented, approved, communicated, applied,
          evaluated, and maintained?
Answer: Yes. SalisAuto maintains an Audit & Compliance Policy (POL-014, v3.2)
        covering internal audits (quarterly), external audits (annual ISO
        27001, annual SOC 2, annual ISO 9001, annual ZATCA, annual PCI SAQ).
        Policy is approved by CISO, reviewed annually, and communicated to
        all employees via the LMS.
Evidence: POL-014; Annual policy acknowledgment records.

AAC-02.1: Are independent audit and assurance assessments conducted
          according to relevant standards at least annually?
Answer: Yes. SOC 2 Type 2 (annual, A-LIGN); ISO 27001:2022 (annual surveillance
        with 3-yr recert, BSI); ISO 9001:2015 (annual surveillance with
        3-yr recert, BSI); ZATCA (annual); PCI DSS SAQ A (annual).
Evidence: Latest report PDFs available under NDA.
```

### 5.4 Sample Domain — Identity & Access Management (IAM)

```
IAM-01.1: Are identity and access management policies and procedures
          established, documented, approved, communicated, implemented,
          applied, evaluated, and maintained?
Answer: Yes. Access Control Policy POL-005 v4.1, last reviewed 2026-01.

IAM-04.1: Is multi-factor authentication used for all access to system
          components for personnel with administrative access?
Answer: Yes. Okta-enforced MFA for SSO; application-layer 2FA for
        privileged ops. 100% admin MFA enrollment verified quarterly.
```

---

## 6. SIG Lite & SIG Core — Pre-Answered Pack

### 6.1 About SIG

The Standardized Information Gathering (SIG) Questionnaire is owned by Shared Assessments. SIG Lite is ~120 questions; SIG Core is ~850+ questions. Heavy in financial services.

### 6.2 SIG Lite Coverage

SalisAuto pre-answers **117 of 120** (98%).

### 6.3 SIG Core Coverage

SalisAuto pre-answers **812 of 850** (95%). The 38 partial relate to: highly customer-specific (8), legacy on-prem options not applicable (15), niche regulatory frameworks not applicable (15).

### 6.4 Sample Section — F. Incident Event and Communications Management

```
F.1: Has the organization defined an incident management program?
Answer: Yes. POL-009 IR Policy, 5-phase IR process (Detection, Containment,
        Eradication, Recovery, Review), PagerDuty + Slack integration,
        24/7 on-call rotation.

F.4: Is there a documented process for security incident notification
     to affected parties?
Answer: Yes. Process documented in POL-009 section 7. Notification timing:
        regulators within 72h where required; affected customers within 24h
        of confirmed material impact.
```

---

## 7. HECVAT — Pre-Answered Pack

### 7.1 About HECVAT

The Higher Education Community Vendor Assessment Toolkit. HECVAT Lite (~70 questions), HECVAT Full (~265 questions). Used by US universities.

### 7.2 Coverage

While SalisAuto has limited US education exposure, the library covers HECVAT Full anyway because the answers serve other questionnaires.

### 7.3 Sample Section — Authentication, Authorization & Accounting

```
AAAI-01: Will users be authenticating to your solution?
Answer: Yes. Users authenticate via email + password + 2FA, or via SSO
        (Okta, Azure AD, Google Workspace via SAML).

AAAI-02: Are passwords required to meet minimum complexity requirements?
Answer: Yes. Minimum 12 characters, requires upper+lower+digit+special,
        not in breach list (HIBP API), bcrypt 10 salt rounds.
```

---

## 8. Saudi-Bank Composite — Pre-Answered Pack

### 8.1 About Saudi-Bank Questionnaires

Each Saudi bank has a proprietary vendor questionnaire reflecting SAMA (Saudi Central Bank) Cybersecurity Framework expectations. SalisAuto encounters ~6 distinct bank questionnaires; the composite covers the union of questions.

### 8.2 Coverage

~280 questions; SalisAuto pre-answers ~95%.

### 8.3 Distinguishing Topics

- KSA data residency commitment (yes — AWS Bahrain).
- NDMO registration (yes — registered Q4 2023).
- Arabic-language support, Hijri calendar.
- ZATCA Phase 2 capability.
- SAMA CSF cross-reference table (provided as exhibit).

### 8.4 Sample

```
Q: Does the solution support Arabic-language UI and reports?
A: Yes. Full RTL with translation of all UI strings and reports.

Q: Is data hosted within KSA or KSA-adjacent jurisdictions?
A: Hosted in AWS Middle East (Bahrain). Bahrain is GCC and currently aligned
   with NDMO cross-border guidance. KSA Riyadh region (AWS) under evaluation
   for migration in 2027.

Q: Does the platform support ZATCA Phase 2 e-invoicing?
A: Yes — clearance + reporting models, full UBL 2.1 XML, EGS certified.
```

---

## 9. Insurance-Buyer Composite — Pre-Answered Pack

### 9.1 About Insurance Questionnaires

Cyber-insurance underwriters' questionnaires focus on quantifying breach risk. Typical themes:

- MFA enforcement (correlated with reduced ransomware risk).
- Email security (DMARC, anti-phishing).
- Endpoint protection coverage.
- Backup architecture (offline, immutable).
- Patch SLA.
- Incident response (tested, retainer).
- Third-party risk management.

### 9.2 Coverage

~190 questions; SalisAuto pre-answers ~92%.

### 9.3 Sample

```
Q: What % of users have MFA enforced for email?
A: 100% via Okta-enforced MFA.

Q: Do you maintain offline (air-gapped or immutable) backups?
A: Yes. S3 Object Lock (compliance mode) for primary backup; cross-region
   replicated; tested quarterly.

Q: Average time to apply critical patches?
A: 7 calendar days (target 14 days).
```

---

## 10. Response Patterns — The 8 Common Topics

### 10.1 Pattern 1 — "Do you have policy X?"

Response: Yes, with policy ID, version, last review date, owner, and link/exhibit.

### 10.2 Pattern 2 — "How do you protect Y?"

Response: Brief description + reference to control (CTRL-xxx) + evidence pointer.

### 10.3 Pattern 3 — "When did you last test Z?"

Response: Date, frequency, finding count, current open count.

### 10.4 Pattern 4 — Yes/No questions

Response: Yes or No (don't hedge) + one-sentence justification.

### 10.5 Pattern 5 — Cloud Shared Responsibility

Response: Identify the layer (infrastructure: AWS responsibility; application: SalisAuto responsibility) + reference to AWS attestations.

### 10.6 Pattern 6 — Multi-tenant isolation

Response: Logical isolation via tenant_id (garage_id) on every query; row-level access control; segregated S3 prefixes per tenant; tested via penetration test.

### 10.7 Pattern 7 — Geographic restrictions

Response: Default AWS Bahrain (KSA-adjacent); other regions on request via contract.

### 10.8 Pattern 8 — Incident notification

Response: 24h to customer for material; 72h to regulators where required; method (email + portal + phone for P1).

---

## 11. Exhibit Catalogue

### 11.1 Always-Send Exhibits

- EX-001 SalisAuto Information Security Overview (1 page).
- EX-002 Architecture & Data Flow Diagram (1 page).
- EX-003 Certifications & Attestations Summary (1 page).

### 11.2 On-Request Exhibits (NDA required)

- EX-101 Latest SOC 2 Type 2 report.
- EX-102 ISO 27001 certificate + SoA.
- EX-103 ISO 9001 certificate.
- EX-104 Penetration test summary (latest).
- EX-105 Disaster recovery test report.
- EX-106 Business continuity plan summary.
- EX-107 GDPR Data Processing Addendum template.
- EX-108 Sub-processor list.
- EX-109 PCI DSS SAQ A.

### 11.3 Restricted Exhibits (legal review needed)

- Full pentest report.
- Detailed network diagram.
- Source code access (never).

---

## 12. Governance — Who Can Speak

### 12.1 Authorisation Matrix

| Role | Can answer | Can sign |
|------|------------|----------|
| Sales rep | Library content as-is | No |
| Sales engineer | Library + minor adaptation | No |
| Compliance officer | All content; minor exceptions | Standard responses |
| CISO | All content; new commitments | Material commitments |
| CEO | Anything | Anything |

### 12.2 Escalation Triggers

- Questionnaire requires commitment SalisAuto cannot meet → escalate to CISO before responding.
- Questionnaire requires product change → escalate to PM + Eng.
- Questionnaire conflicts with another customer's contract → escalate to legal.

### 12.3 Forbidden Claims

- Compliance with standards not certified.
- Specific architectural details that disclose security secrets.
- Roadmap commitments without product confirmation.
- Customer reference names without permission.

---

## 13. FAQ — Follow-Up Questions

### 13.1 "Where exactly is the data hosted?"

AWS Middle East (Bahrain) region. Multi-AZ within region for availability. No data egress to other regions without contractual agreement.

### 13.2 "Show me your SoC 2 / ISO 27001 in detail."

NDA first. Provided via secure portal. Attribute non-disclosure clause from MSA applies.

### 13.3 "What happens on contract termination?"

90-day data return/export period. After 90 days, data deleted per retention policy. Certificate of destruction available on request.

### 13.4 "Do you sub-process to any non-GCC location?"

Yes — listed on sub-processor page. Mailchimp (US), Twilio (US), Intercom (US/Ireland). Mechanisms (SCCs, TIAs) documented.

### 13.5 "Can we audit you on-site?"

Yes — once per year, at customer cost, 30-day notice, NDA, scope agreed in writing. SOC 2 + ISO 27001 reports typically substitute.

### 13.6 "What is your RTO / RPO?"

RTO 2 hours; RPO 24 hours (target reduction to 4 hours by Q4 2026).

### 13.7 "Are you SOC 2 Type 2 certified today?"

In progress; Type 2 report due December 2026. Bridge letter available from observation window.

### 13.8 "What's your patch SLA?"

Critical: 7 days. High: 14 days. Medium: 30 days. Low: best effort.

---

## 14. Use Cases

### 14.1 Saudi Bank Sends 280-Question Questionnaire

Sales rep alerts compliance officer. Officer maps questions to library; 265 are pre-answered; 15 need new answers. Officer drafts 15 with help from CISO; total turnaround 3 days.

### 14.2 Insurance Renewal

Underwriter sends questionnaire. Compliance officer pulls insurance composite pack, customises 8 answers, signs. Premium reduced 11% YoY based on demonstrated controls.

### 14.3 Customer Asks Question Not in Library

A buyer asks about quantum-safe cryptography. Officer escalates to CISO; CISO drafts answer (currently TLS 1.3 + monitoring NIST PQC standardisation); answer added to library for future use.

### 14.4 Customer's Auditor Joins Process

A customer's auditor wants to verify answers. Officer provides Exhibit pack under NDA; arranges 60-minute walkthrough call with CISO.

### 14.5 Library Drift

Quarterly review finds 14 answers stale. Officer triggers review with owners; 14 answers refreshed.

---

## 15. Related Topics

- Theme 11 overview.
- All theme-11 standards playbooks (source of exhibits).
- Theme 10: Risk management.

## 16. Sources

- CSA CAIQ v4 (Cloud Security Alliance).
- Shared Assessments SIG Lite & SIG Core 2024.
- HECVAT 3.x (REN-ISAC).
- SAMA Cybersecurity Framework.
- `_TOPIC_FULL/12_security_and_hardening.md`.

## 17. Audiences

- Compliance officer (primary).
- CISO.
- Sales & sales engineering.
- Legal counsel.
- Enterprise buyer's vendor-risk team.
