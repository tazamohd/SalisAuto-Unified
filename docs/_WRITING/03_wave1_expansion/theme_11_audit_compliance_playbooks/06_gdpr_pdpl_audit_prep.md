# GDPR & Saudi PDPL Audit Preparation Playbook

## Executive Summary

The EU General Data Protection Regulation (GDPR, Regulation EU 2016/679, effective May 2018) and the Saudi Personal Data Protection Law (PDPL, Royal Decree M/19 of 9/2/1443H, effective September 2023 with Implementing Regulations from September 2023 and full enforcement from September 2024) impose data-protection obligations on SalisAuto whenever it processes the personal data of EU residents or Saudi residents — which covers essentially all of SalisAuto's user base. The two regulations are similar in shape (notice, consent, purpose limitation, data-minimisation, accuracy, retention, integrity/confidentiality, accountability) but differ in detail: GDPR's 72-hour breach notification is to the supervisory authority and the data subject "without undue delay"; PDPL's is to the National Data Management Office (NDMO) within 72 hours. This playbook delivers an integrated GDPR+PDPL programme that satisfies both, with evidence packs for data-subject-request (DSR) fulfilment (Article 12–22 GDPR, Articles 4–7 PDPL), consent records, Data Protection Impact Assessments (DPIAs), Records of Processing Activities (ROPA — Article 30 GDPR / equivalent Article 31 PDPL), cross-border transfer mechanisms (SCCs, adequacy, Saudi NDMO authorisation), and a 72-hour breach notification drill. A compliance officer (or Data Protection Officer) can use this playbook to handle a regulator inquiry, a customer DPA negotiation, or a real breach.

## Table of Contents

1. GDPR and PDPL — Side-by-Side
2. Roles — Controller, Processor, DPO, Representative
3. Lawful Basis for Processing
4. Records of Processing Activities (ROPA)
5. Data Subject Requests (DSR)
6. Consent Management
7. Data Protection Impact Assessment (DPIA)
8. Cross-Border Transfers
9. 72-Hour Breach Notification
10. Data Processing Addendum (DPA) Template
11. Sub-Processor Management
12. Privacy Notices
13. Use Cases
14. Related Topics
15. Sources
16. Audiences

---

## 1. GDPR and PDPL — Side-by-Side

### 1.1 High-Level Comparison

| Topic | GDPR | PDPL |
|-------|------|------|
| Effective | May 2018 | September 2023 (enforcement Sep 2024) |
| Authority | Each EU member state DPA + EDPB | SDAIA / NDMO |
| Lawful bases | 6 (consent, contract, legal, vital, public task, legit. interest) | 6 (similar to GDPR; legitimate interest narrower) |
| DSR | Access, rectification, erasure, restriction, portability, object, no automated decision | Access, correction, destruction, portability, withdrawal of consent |
| Breach window | 72h to DPA; "without undue delay" to subject | 72h to NDMO; 72h to data subject for high-risk |
| Cross-border | SCCs, adequacy decisions, BCRs | NDMO authorisation; restricted by sensitivity |
| Penalties | Up to €20M or 4% global turnover | Up to SAR 5M; imprisonment up to 2 years for severe |
| DPO | Required for large-scale or special category | Conditional |

### 1.2 SalisAuto's Approach

A single integrated programme covers both. Most controls are common; PDPL-specific controls (NDMO notification, cross-border authorisation) sit on top.

---

## 2. Roles — Controller, Processor, DPO, Representative

### 2.1 SalisAuto's Role

For tenant data (mechanics' names, customer phone numbers, vehicle registrations, etc.): SalisAuto is **processor**, tenant garage is **controller**. The relationship is governed by the Data Processing Addendum (DPA) attached to the master subscription agreement.

For SalisAuto's own employee data, marketing leads, contact-form submissions, and corporate users: SalisAuto is **controller**.

### 2.2 DPO Appointment

SalisAuto has appointed a Data Protection Officer (Lubna H.) under both GDPR Art 37 and PDPL. The DPO:

- Reports directly to the CEO.
- Independent — no conflict with operational roles.
- Adequately resourced (budget, time, training).
- Contact published in privacy notice (`dpo@salisauto.com`).
- Registered with NDMO and with relevant EU lead supervisory authority.

### 2.3 EU Representative (Art 27)

Because SalisAuto serves EU residents but has no EU establishment, an EU representative is appointed (Berlin-based law firm). Contact published.

### 2.4 NDMO Registration

SalisAuto registered with NDMO as a controller (for own data) and processor (for tenant data) in Q4 2023.

---

## 3. Lawful Basis for Processing

### 3.1 Mapping per Processing Activity

Each processing activity in ROPA carries a documented lawful basis:

| Activity | GDPR basis | PDPL basis |
|----------|-----------|-----------|
| Tenant garage operations (work orders, invoices, customers) | Art 6(1)(b) Contract (on behalf of controller) | Performance of contract |
| Marketing emails to tenant admins | Art 6(1)(f) Legitimate interest (B2B), opt-out | Legitimate interest |
| Newsletter to prospects | Art 6(1)(a) Consent | Consent |
| Employment records | Art 6(1)(b) Contract + Art 6(1)(c) Legal obligation | Contract + legal obligation |
| Recruitment screening | Art 6(1)(a) Consent + Art 6(1)(b) Pre-contract | Consent |
| Service usage analytics | Art 6(1)(f) Legitimate interest | Legitimate interest |

### 3.2 Special Categories

SalisAuto does not process special-category data (health, biometric, religious, etc.) intentionally. Vehicle records may incidentally include disability-related fields (e.g., adapted vehicles); processing limited to operational necessity.

---

## 4. Records of Processing Activities (ROPA)

### 4.1 Article 30 GDPR / PDPL Equivalent

A controller and processor must maintain records of processing activities. SalisAuto maintains ROPA in OneTrust with two registers: Controller ROPA (own activities), Processor ROPA (per tenant).

### 4.2 ROPA Template

```
Activity ID: ROPA-C-014
Name: Marketing newsletter
Purpose: Send platform updates to opt-in subscribers
Legal basis: Consent (Art 6(1)(a) GDPR / PDPL consent)
Data subjects: Subscribers (current + prospects)
Categories of data: Email, name, opt-in timestamp, preferences
Categories of recipients: Mailchimp (processor), SalisAuto Marketing team
Cross-border transfers: USA (Mailchimp) — SCCs in place
Retention: Until withdrawal or 24 months inactivity
Security measures: TLS in transit, AES-256 at rest, RBAC, audit log
Last reviewed: 2026-04-12
Owner: Head of Marketing
```

### 4.3 ROPA Maintenance

Quarterly review by DPO. Update triggered by any new processing activity, change of purpose, new sub-processor, change of legal basis. Annual full review.

---

## 5. Data Subject Requests (DSR)

### 5.1 Rights Catalogue

| Right | GDPR Article | PDPL Article |
|-------|-------------|-------------|
| Right to be informed | Art 13, 14 | Art 4 |
| Right of access | Art 15 | Art 4 |
| Right to rectification | Art 16 | Art 4 |
| Right to erasure ("right to be forgotten") | Art 17 | Art 4 (destruction) |
| Right to restrict processing | Art 18 | — |
| Right to data portability | Art 20 | Art 4 (portability) |
| Right to object | Art 21 | — |
| Right not to be subject to automated decision | Art 22 | — |
| Right to withdraw consent | Art 7 | Art 5 |

### 5.2 DSR Workflow (1-month SLA)

```
Day 0: Request received via privacy@salisauto.com or DSR portal.
Day 1: Acknowledge receipt; verify identity.
Day 2-5: Identify the data subject's records across systems
         (CRM, support, product, billing).
Day 5-15: Compile response. For erasure, schedule deletion across systems.
Day 15-25: DPO review. Quality check.
Day 25-30: Response sent to data subject.
Post: Log in DSR register; audit trail retained 5 years.
```

### 5.3 Extension

GDPR allows extension by 2 months if the request is complex, with notice within the first month. SalisAuto extends only when justified; defaults to 30-day fulfillment.

### 5.4 Evidence per Request

```
DSR-2026-047
Type: Access (Art 15)
Received: 2026-04-12
Subject: Authenticated end-user at tenant XYZ Garage
Verification: Logged in + email confirmation
Records identified: User profile, work orders (12), invoices (12)
Format: PDF + JSON export
Sent: 2026-04-22
Closed: 2026-04-22
Acknowledged by subject: 2026-04-23
```

---

## 6. Consent Management

### 6.1 Consent Requirements

GDPR Art 4(11) and Art 7: consent must be freely given, specific, informed, and unambiguous; demonstrated; revocable as easily as given.

### 6.2 Consent Capture

- Web consent banner with granular per-purpose toggles (necessary, analytics, marketing).
- Server-side log: timestamp, IP, banner version, consent state.
- Withdrawal as easy as opt-out link.

### 6.3 Consent Records

Stored in OneTrust Consent module. Each record:

```
Consent ID: CNS-2026-014872
Subject: Email hash
Purposes: ["analytics", "marketing"]
Timestamp: 2026-04-12T08:14:22Z
Banner version: 2.4
IP (truncated): 192.168.x.x
Withdrawal: None
```

Retention: 3 years post-withdrawal for evidence.

---

## 7. Data Protection Impact Assessment (DPIA)

### 7.1 When DPIA Is Required

GDPR Art 35: Required when processing is "likely to result in a high risk to the rights and freedoms of natural persons", including:

- Systematic profiling.
- Large-scale special-category processing.
- Large-scale monitoring of public area.
- Use of new technologies.

SalisAuto runs DPIAs before any new feature involving: AI/ML processing of personal data, biometrics, large-scale tracking, vulnerable subjects.

### 7.2 DPIA Template

```markdown
# DPIA: <Project name>
ID: DPIA-2026-<NNN>
Date: <YYYY-MM-DD>
DPO review: <date> | DPO sign-off: <date>

## 1. Necessity & proportionality
- Purpose:
- Lawful basis:
- Why this processing achieves the purpose:
- Less-invasive alternatives considered:

## 2. Processing description
- Data flow diagram (attach):
- Categories of data subjects:
- Categories of data:
- Recipients:
- Retention:
- Cross-border:

## 3. Risk assessment
| Risk | Likelihood | Impact | Mitigation | Residual |
|------|------------|--------|-----------|----------|

## 4. Mitigations
- Technical:
- Organisational:

## 5. Consultation
- Data subjects consulted: Y/N (how)
- DPO opinion:
- Supervisory authority consultation needed: Y/N

## 6. Decision
- Approved / Approved with conditions / Rejected
- Sign-off: DPO + Project sponsor
```

### 7.3 Example DPIA Triggers

- Adding ML-powered customer-churn prediction.
- Adding biometric login for mobile app.
- Recording customer service calls.

---

## 8. Cross-Border Transfers

### 8.1 GDPR Mechanisms

Transfers from EU to a country without an adequacy decision require:

- Standard Contractual Clauses (SCCs, 2021 modernised set).
- Binding Corporate Rules (BCRs).
- Adequacy decision (e.g., UK, Switzerland, Canada commercial).
- Derogations (limited).

### 8.2 SalisAuto's Transfers

| From | To | Mechanism |
|------|----|-----------| 
| EU users → AWS Bahrain | Bahrain | SCCs (no adequacy for Bahrain) |
| EU users → Stripe Ireland | EU | Internal |
| EU users → Twilio US | US | SCCs + TIA |
| Tenant data → SalisAuto KSA | KSA | SCCs |

### 8.3 Transfer Impact Assessment (TIA)

For each non-adequate transfer, SalisAuto performs a TIA assessing the legal regime of the destination country, supplementary measures, and residual risk. TIA documents retained 5 years.

### 8.4 PDPL Cross-Border

PDPL transfers out of KSA require:

- NDMO authorisation (per type of data).
- Appropriate safeguards.
- Some categories (sensitive) restricted to KSA without exceptional authorisation.

SalisAuto's KSA data residency commitment: all tenant data hosted in AWS Bahrain (deemed KSA-adjacent under current NDMO guidance; consult NDMO for confirmation).

---

## 9. 72-Hour Breach Notification

### 9.1 Definition of Breach

A breach of security leading to accidental or unlawful destruction, loss, alteration, unauthorised disclosure, or access to personal data.

### 9.2 Triage Within 1 Hour

When a potential breach is detected:

1. Open IR-Privacy ticket.
2. DPO + CISO joint triage.
3. Assess: is it a breach (per definition)? Is it high-risk to subjects?
4. Start the 72-hour clock if confirmed.

### 9.3 Notification Decision

| Scenario | Notify regulator? | Notify subjects? |
|----------|-------------------|-------------------|
| Breach, low risk | Yes (GDPR) | No |
| Breach, high risk | Yes | Yes (without undue delay) |
| No breach | No | No |

### 9.4 GDPR Notification to Lead DPA (72h)

Notification content (Art 33(3)):

- Nature of breach (categories, approximate number of subjects, records).
- Contact point.
- Likely consequences.
- Measures taken/proposed.

### 9.5 PDPL Notification to NDMO (72h)

Equivalent content, in Arabic, via NDMO portal.

### 9.6 Subject Notification (high-risk)

Plain-language description of breach, contact, likely consequences, recommended actions.

### 9.7 72-Hour Drill

Annual tabletop:

- T+0: Incident simulated (e.g., S3 bucket misconfiguration, leaked credentials).
- T+1h: Triage call.
- T+12h: Containment confirmed.
- T+24h: Forensic findings shared.
- T+48h: Notification draft.
- T+60h: Notification approved by DPO, CISO, CEO.
- T+72h: Notification submitted to regulator(s).
- T+72h+: Subject notification (if high-risk) within reasonable time.

### 9.8 Drill Report

Records actual times vs target. Identifies gaps. Generates remediation tickets.

---

## 10. Data Processing Addendum (DPA) Template

### 10.1 Standard Clauses

SalisAuto's DPA (attached to MSA) covers:

- Subject matter, nature, purpose, duration of processing.
- Categories of subjects and data.
- Controller's obligations.
- Processor's obligations.
- Sub-processors (consent, list, change notice 30 days).
- International transfers (SCCs incorporated).
- Security measures (Annex II to SCCs).
- Audit rights (controller right to audit annually).
- Breach notification timing (within 24h to controller).
- Return/deletion at termination.
- Liability allocation.

### 10.2 SCC Incorporation

SCC modules incorporated by reference based on relationship (typically Module 2 — controller to processor).

---

## 11. Sub-Processor Management

### 11.1 Current Sub-Processors

Public list at `salisauto.com/legal/sub-processors`:

| Sub-processor | Purpose | Location | Mechanism |
|---------------|---------|----------|-----------|
| AWS Middle East | Hosting | Bahrain | SCCs |
| Stripe | Payments | Ireland/US | SCCs |
| Twilio | SMS | US | SCCs |
| Mailchimp | Marketing email | US | SCCs |
| Intercom | Support | US/Ireland | SCCs |
| Okta | Identity | US | SCCs |

### 11.2 New Sub-Processor Workflow

1. Vendor risk assessment.
2. DPO review.
3. Public list updated.
4. Controllers notified 30 days before live.
5. Controller objection window honoured.

---

## 12. Privacy Notices

### 12.1 Notices Maintained

- External privacy notice (salisauto.com/privacy) — for prospects, contact-form, marketing.
- In-app privacy notice — for end-users of the platform.
- Cookies notice — separate detail.
- Recruitment privacy notice — for candidates.
- Employee privacy notice — for employees.

### 12.2 Annual Review

Each notice reviewed annually by DPO with legal counsel.

---

## 13. Use Cases

### 13.1 Customer Asks for DPA

A tenant requests a customised DPA. DPO reviews against template; if standard, signs; if non-standard, escalates to legal.

### 13.2 EU User Asks to Delete Account

End-user submits Art 17 erasure request. DPO follows DSR workflow; coordinates with tenant (controller); ensures deletion across SalisAuto, backups (next backup cycle), and processors. Confirmation sent at day 28.

### 13.3 NDMO Inspection

NDMO requests evidence of compliance. DPO provides ROPA, consent register sample, DPIA records, transfer mechanisms.

### 13.4 Suspected Breach

A junior engineer accidentally pushes a config file with PII to a public GitHub repo. Breach triage opened. Repo deleted; GitHub asked to purge cache; affected data identified (24 records); risk assessed (low — internal test data). Notification to lead DPA filed at T+58h.

### 13.5 New AI Feature Triggers DPIA

Product team proposes ML-based customer-churn prediction. DPO triggers DPIA; risk assessment finds medium risk (profiling); mitigation: opt-out, transparency, no autodetermination. Feature ships with DPIA-approved guardrails.

---

## 14. Related Topics

- Theme 11 overview.
- Theme 11 ISO 27001 (Art 32 security measures).
- Theme 04: AI/ML ops governance (DPIA gates).
- `_TOPIC_FULL/09_saudi_localization_and_compliance.md`.

## 15. Sources

- Regulation (EU) 2016/679 (GDPR).
- Saudi PDPL Royal Decree M/19, 9/2/1443H.
- PDPL Implementing Regulations, September 2023.
- EDPB Guidelines (selected: 04/2019, 05/2021).
- ICO guidance for SMEs.
- AWS GDPR Center.

## 16. Audiences

- DPO (primary).
- CISO.
- Legal counsel.
- Privacy engineer.
- Customer's privacy team (recipient of DPAs).
