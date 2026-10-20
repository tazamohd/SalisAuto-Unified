# PDPL — Personal Data Protection Law: Full Treatment

**Regulatory authority:** Saudi Data and Artificial Intelligence Authority (SDAIA), through the National Data Management Office (NDMO)
**Primary instrument:** Personal Data Protection Law, issued by Royal Decree No. M/19 of 9 Safar 1443H (16 September 2021), as amended by Royal Decree M/148 of 5 Ramadan 1444H (27 March 2023); Implementing Regulation published 7 September 2023
**Enforcement effective date:** 14 September 2023; one-year grace period to 14 September 2024 for existing controllers
**Document audience:** DPOs, compliance officers, CISOs, sales engineers handling enterprise PDPL questionnaires
**Related canonical topic:** `_TOPIC_FULL/09_saudi_localization_and_compliance.md`; `_TOPIC_FULL/12_security_and_hardening.md`

---

## Executive Summary

The Personal Data Protection Law (PDPL) is the foundational data-protection regime in the Kingdom of Saudi Arabia and the deepest single source of compliance asks in any enterprise procurement of SalisAuto. PDPL is broadly modelled on the European General Data Protection Regulation (GDPR), though it diverges materially in several places: data localization is the default, controllers must register with a national register, the lawful-basis taxonomy is narrower than GDPR Article 6, the regulator (SDAIA) is also the AI regulator, and sectoral data — health, credit, biometric — carries additional constraints. This document maps PDPL article-by-article onto the SalisAuto product surface: how data classification, consent management, data-subject rights handling, breach notification, cross-border transfer controls, and the appointment of a Personal Data Protection Officer (PDPO) are operationalized inside the platform. It explains the National Data Management Office (NDMO) Data Management & Personal Data Protection Standards (the operational standards that put flesh on PDPL's bones), tracks the 72-hour breach-notification clock to its precise statutory source, and shows how SalisAuto's authentication, audit logging, and 24-role RBAC together constitute the PDPL technical-and-organizational-measures (TOMs) baseline. Cross-references to GDPR equivalences are provided throughout so that DPOs experienced with European law can navigate by analogy.

---

## Table of Contents

1. PDPL in Context: Scope, Effective Dates, Comparative Position vs. GDPR
2. Key Definitions and the Controller / Processor Distinction in SalisAuto
3. Lawful Bases for Processing under PDPL
4. Consent Architecture and the Customer Portal
5. Data Classification and NDMO Standards Integration
6. Data-Subject Rights — Access, Rectification, Deletion, Portability, Objection
7. Breach Notification — the 72-Hour Clock and SDAIA Reporting Mechanics
8. Cross-Border Transfer Restrictions and Data Residency
9. The PDPO Appointment and the National Register
10. Mapping SalisAuto's Auth + Audit + RBAC Layer to PDPL Technical Controls
11. Practical Use Cases
12. Related Topics & Cross-References
13. Sources & Further Reading
14. Audiences

---

## 1. PDPL in Context: Scope, Effective Dates, Comparative Position vs. GDPR

PDPL applies to any processing of personal data of natural persons that takes place inside the Kingdom, and — under the extraterritorial reach in Article 2 — to processing outside the Kingdom where the data subject is in the Kingdom and the processing relates to that subject. The territorial reach is, in practice, somewhat broader than GDPR's Article 3 because it does not require the controller to "target" data subjects in the Kingdom; mere relation is sufficient.

The Law went through three significant phases:

- **Issuance:** 16 September 2021 (Royal Decree M/19), initially set to enter force one year later.
- **Postponement and amendment:** March 2023 (Royal Decree M/148), which revised the consent-default model (originally implied consent was very narrowly available), softened the cross-border transfer regime, and confirmed SDAIA as the competent authority.
- **Implementing Regulation and effective date:** Published 7 September 2023, effective 14 September 2023, with a one-year grace period for existing controllers to achieve full compliance, expiring 14 September 2024.

The Law is now in full enforcement. SDAIA has published a series of guidelines covering data classification, breach notification, data-subject requests, transfer impact assessments, and DPO duties. The fines under Article 32 of PDPL can reach SAR 5 million for the most serious offences (unauthorized cross-border transfer of sensitive data; disclosure of sensitive data) and SAR 3 million for the next tier (unauthorized processing without lawful basis), doubled for repeat offences. Imprisonment up to two years is available for the most aggravated offence — disclosure of sensitive personal data with intent to harm.

**Comparative position vs. GDPR.** A quick orientation map:

| Concept | PDPL | GDPR |
|---------|------|------|
| Regulator | SDAIA | National DPA + EDPB |
| Lawful bases | Narrower; primarily consent + 5 carve-outs | 6 enumerated bases (Art 6) |
| Default consent type | Explicit, opt-in | Explicit for special-category; otherwise informed consent |
| Cross-border transfer | Restricted; SDAIA approval often required | Adequacy / SCCs / BCRs |
| Breach notification | 72 hours to SDAIA (Implementing Regulation Art 24) | 72 hours to DPA (Art 33) |
| Right of access | Yes (Art 4) | Yes (Art 15) |
| Right to deletion | Yes, more limited | Yes (Art 17) |
| Right to portability | Yes (Art 4(4)) | Yes (Art 20) |
| DPO requirement | Mandatory if processing "high-risk" or "large-scale" personal data | Conditional (Art 37) |
| Maximum administrative fine | SAR 5,000,000 + imprisonment | EUR 20,000,000 or 4% global turnover |
| Public registration of controller | Yes (National Register) | No (record of processing is internal) |

The PDPL regime is, in practice, **more prescriptive** than GDPR on registration and cross-border transfer, but **less mature** on supervisory-authority practice. SDAIA guidance evolves rapidly; the controller must monitor SDAIA publications.

## 2. Key Definitions and the Controller / Processor Distinction in SalisAuto

Article 1 of PDPL defines the following terms which materially affect how SalisAuto contracts with garage customers:

- **Personal Data** — any data, of whatever source or form, leading to identifying an individual specifically, or making it possible to identify them directly or indirectly. Identical scope to GDPR Article 4(1).
- **Sensitive Personal Data** — data revealing racial or ethnic origin, religious, intellectual, or political belief, criminal data, biometric data identifying a person, genetic data, credit data, health data, location data, and data of children. The list is materially broader than GDPR Article 9; "credit data" and "location data" are sensitive in KSA but not in the EU.
- **Controller** — any natural or legal person who determines the purpose and means of personal-data processing. For SalisAuto, the **garage operator is the Controller**; SalisAuto Technologies is the **Processor**.
- **Processor** — any natural or legal person who processes personal data on behalf of the Controller. SalisAuto Technologies acts as Processor for customer/vehicle/service data ingested by garage tenants. The Data Processing Addendum (DPA) attached to every SalisAuto subscription codifies this relationship.
- **Processing** — any operation performed on personal data, including collecting, recording, storing, modifying, retrieving, using, disclosing, transferring, publishing, sharing, linking, or restricting. Identical to GDPR.

The Controller/Processor distinction matters because PDPL allocates the lawful-basis and consent obligations to the Controller, but allocates many of the technical and organizational measures (security, breach-detection, supporting data-subject requests) jointly. SalisAuto's contractual position is articulated through:

- The Master Subscription Agreement, which establishes the service.
- The Data Processing Addendum (DPA), which sets out the PDPL processor obligations.
- The Acceptable Use Policy, which constrains what the Controller may do with the data.

When a SalisAuto tenant is itself a Processor (e.g., a body-shop garage processing data on behalf of an insurance company), the relationship becomes a Processor-to-Sub-Processor chain. The DPA template handles this case via the Sub-Processor Authorization clause, which provides for SDAIA-notified change of sub-processor with 30 days' notice.

## 3. Lawful Bases for Processing under PDPL

PDPL Article 6 sets out the lawful bases. Consent is the primary basis. The carve-outs are:

1. **Actual interest of the data subject** — where the subject cannot be reached or it is hard to do so, and processing is in their actual interest. (Narrower than GDPR's "vital interests.")
2. **Performance of a legal obligation** to which the Controller is subject. Equivalent to GDPR Art 6(1)(c).
3. **Performance of a contract** to which the data subject is a party. Equivalent to GDPR Art 6(1)(b).
4. **Public-interest function** carried out by a public entity. No direct private-sector equivalent.
5. **Legitimate interests of the Controller**, balanced against the rights of the data subject — added by the 2023 amendment. Equivalent to GDPR Art 6(1)(f), but the Implementing Regulation requires a documented "Legitimate Interest Assessment" (LIA) before relying on it.

For SalisAuto-mediated processing inside a garage tenant, the typical legal bases are:

| Processing activity | Basis | Notes |
|--------------------|-------|-------|
| Capturing customer name, phone, vehicle for a service visit | Performance of contract (Art 6(3)) | The service order is the contract |
| Sending appointment-reminder SMS | Performance of contract (Art 6(3)) | The service order references it |
| Sending marketing SMS / WhatsApp | Consent (Art 6(1)) | Must be opt-in, with revocation mechanism |
| Logging access to a customer record for audit | Legal obligation (Art 6(2)) | PDPL Art 19 mandates audit logs |
| Sharing customer data with an insurance partner | Consent (Art 6(1)) or LIA (Art 6(5)) | Document the LIA if used |
| Storing biometric (fingerprint clock-in) for staff | Consent + sensitive-data flag (Art 6(6)) | Sensitive data; opt-in plus DPIA |
| Training the AI Service Advisor on past tickets | LIA (Art 6(5)) with anonymization | Document the LIA; pseudonymize |

The product implementation places a `lawful_basis` enum on every personal-data domain object and surfaces it in the customer record's compliance tab. Where consent is the basis, a `consent_record_id` foreign key links to the consent ledger; where legitimate interest is the basis, a `lia_reference` field references the documented LIA.

## 4. Consent Architecture and the Customer Portal

PDPL consent must be **explicit, informed, freely given, specific, and revocable** (Implementing Regulation Article 9). Pre-ticked boxes, bundled consents, and "by using this service you agree" patterns are not valid. The consent must be recorded with sufficient detail to demonstrate validity, including:

- The version of the privacy notice in force at the time of consent.
- The exact processing activities consented to.
- The data classes consented to.
- The retention period communicated.
- The method of consent (digital signature, click-through, OTP confirmation).
- A timestamp.

SalisAuto's consent ledger is built around a `consents` table:

```sql
CREATE TABLE consents (
  id              BIGSERIAL PRIMARY KEY,
  data_subject_id BIGINT NOT NULL REFERENCES customers(id),
  garage_id       INTEGER NOT NULL REFERENCES garages(id),
  purpose_code    VARCHAR(64) NOT NULL,  -- e.g. 'MARKETING_SMS', 'INSURANCE_SHARING'
  purpose_text_ar TEXT NOT NULL,         -- Arabic, the binding version
  purpose_text_en TEXT,
  notice_version  VARCHAR(32) NOT NULL,  -- privacy notice version
  data_classes    TEXT[] NOT NULL,       -- e.g. ['NAME','PHONE','VEHICLE']
  retention_days  INTEGER NOT NULL,
  consent_method  VARCHAR(32) NOT NULL,  -- 'CLICK', 'OTP', 'SIGNATURE', 'PAPER'
  evidence_blob   BYTEA,                 -- e.g. signed PDF or OTP transcript
  granted_at      TIMESTAMPTZ NOT NULL,
  revoked_at      TIMESTAMPTZ,
  revocation_reason TEXT,
  ip_address      INET,
  user_agent      TEXT
);
CREATE INDEX consents_lookup ON consents (data_subject_id, purpose_code, revoked_at);
```

Revocation is one-click in the customer portal. When a consent is revoked:

1. The `revoked_at` timestamp is set; the consent row is never deleted (immutable).
2. A `consent_revocation_event` is written to the audit log.
3. Any downstream automation that uses the consent (e.g., the SMS-marketing scheduler) is alerted via an event-bus message; the next batch run filters out the revoked subject.
4. A confirmation message is sent to the subject in their language of preference.
5. If the consent was the lawful basis for a specific stored data set (e.g., marketing preferences) and no other basis applies, the data is queued for deletion under PDPL Article 4(5).

For sensitive personal data (health, biometric, credit, location), Implementing Regulation Article 16 requires **express consent** — a separate, dedicated dialog acknowledging that the data is sensitive — and prohibits its use for marketing.

The consent UI presents purposes individually with toggle controls. A "Manage Your Data" page in the customer portal lists every consent, its status, and provides revoke and rectify controls. The page is bilingual; the Arabic version is the binding one.

## 5. Data Classification and NDMO Standards Integration

The National Data Management Office (NDMO), an arm of SDAIA, publishes the **Data Management & Personal Data Protection Standards** (most recent version: 1.5). These standards translate PDPL into operational requirements and introduce a four-tier data classification:

| Tier | Classification | Definition (paraphrased from NDMO Standard DM.2) | Typical examples in SalisAuto |
|------|---------------|---------------------------------------------------|-------------------------------|
| 1 | Top Secret | Unauthorized disclosure causes catastrophic, kingdom-wide harm | None in SalisAuto |
| 2 | Secret | Unauthorized disclosure causes significant national harm | None expected |
| 3 | Confidential | Unauthorized disclosure causes serious harm to the data subject or organization | Customer national ID, Iqama numbers, biometric clock-in, credit data, full vehicle ownership history |
| 4 | Public | No harm from disclosure | Garage opening hours, advertised service menu |

Every column in the SalisAuto data model is tagged with a classification level. The tagging is implemented via PostgreSQL comments and a separate classification catalog table:

```sql
CREATE TABLE data_classification_catalog (
  table_name     VARCHAR(64) NOT NULL,
  column_name    VARCHAR(64) NOT NULL,
  classification VARCHAR(16) NOT NULL,  -- TOP_SECRET, SECRET, CONFIDENTIAL, PUBLIC
  data_class     VARCHAR(32) NOT NULL,  -- NAME, NATIONAL_ID, IQAMA, PHONE, etc.
  is_pii         BOOLEAN NOT NULL,
  is_sensitive   BOOLEAN NOT NULL,
  PRIMARY KEY (table_name, column_name)
);
```

The classification feeds downstream controls:

- **Encryption-at-rest** uses field-level envelope encryption for Confidential and above.
- **Export blocking** prevents Confidential and above from being included in unprotected CSV exports unless the requesting user has the `data_export_sensitive` permission and the export is digitally watermarked.
- **Audit-log retention** for Confidential and above is seven years (NDMO standard); Public is one year.
- **Display masking** is automatic for Confidential fields when the viewing role is not authorized — for example, a customer-service-agent role sees `30******5678` instead of the full Iqama number.

NDMO's Personal Data Protection Standard (DM-PDPS) further requires:

- A **Record of Processing Activities (RoPA)** for every Controller, maintained per processing activity, including legal basis, purpose, data subjects, recipients, retention. SalisAuto generates the RoPA from the system catalogue and the Controller's deployment configuration.
- A **Data Protection Impact Assessment (DPIA)** for high-risk processing (sensitive data, large-scale processing, automated decision-making). The DPIA template is provided as a downloadable Word document and as a wizard within the compliance module.
- An **annual personal-data inventory review** signed by the appointed PDPO.

## 6. Data-Subject Rights — Access, Rectification, Deletion, Portability, Objection

PDPL Article 4 enumerates the rights of the data subject:

1. **Right to be informed** of the legal and actual justification of collection — implemented via the privacy notice, layered (short notice at point of collection, full notice on portal).
2. **Right of access** — implemented via the customer portal's "Download my data" feature, returning a JSON + PDF bundle of all data held about the subject. Service-level commitment: 30 days, identical to GDPR Article 12(3).
3. **Right to request a copy** of personal data in a clear and readable form — covered by the same export feature; the portability format is JSON Schema, with a CSV fallback.
4. **Right to rectification** — implemented via the customer portal's profile-edit screen and via service-desk-facilitated requests; the audit log captures both the requested change and the actor.
5. **Right to deletion** of personal data — implemented via a "Delete my account" wizard, subject to legal retention overrides (e.g., ZATCA's seven-year invoice retention, GOSI's payroll retention). When deletion cannot be honored in full, the response itemizes which records remain and on what legal basis.

The 2023 amendment also introduced a **right to object** to processing based on legitimate interest. SalisAuto supports objection per-processing-activity via the consent management UI.

**Operational mechanics.** Every data-subject request (DSR) flows through a dedicated DSR queue with the following lifecycle:

```
[ Request received ]
       |
       v
[ Identity verified ]   <-- OTP + ID document upload; PDPL Implementing Reg Art 19
       |
       v
[ Triaged: assigned to PDPO ]
       |
       v
[ Scope determined: which controllers/processors hold the data ]
       |
       v
[ Data assembled (access/portability) OR change applied (rectification/deletion) ]
       |
       v
[ Response packaged: privacy-notice-compliant PDF + machine-readable file ]
       |
       v
[ Subject notified; ticket closed; audit log written ]
```

The DSR queue is built on the existing case-management framework and reuses the Compliance role. The PDPO is the queue owner. Response SLA: 30 calendar days, extensible by 30 days for complex requests with notice to the subject (mirroring GDPR Article 12(3)). The queue exports monthly metrics to the PDPO's dashboard, suitable for inclusion in the annual SDAIA report.

**Identity verification.** PDPL requires that the Controller verify the requester's identity before honoring a DSR. SalisAuto uses a three-factor verification:

- Possession of a registered phone or email (OTP).
- Knowledge of an account-specific question (last visit date, vehicle VIN tail).
- Optional: government-ID upload validated against the registered National ID / Iqama.

Risk-tiering applies: for a non-sensitive request (e.g., viewing service history), one factor suffices; for deletion of sensitive data, three factors are required.

## 7. Breach Notification — the 72-Hour Clock and SDAIA Reporting Mechanics

Implementing Regulation Article 24 sets the breach notification regime. Notification is required when a personal-data breach **may cause damage** to the personal data or its subjects, or to the Controller. The 72-hour clock runs from **awareness** by the Controller — not from the breach itself. "Awareness" is defined as the point at which the Controller has reasonable certainty that a breach has occurred.

The two notification streams are:

**Stream A — Notification to SDAIA.** Required when the breach affects the privacy or rights of the data subject, the data is sensitive, or the breach has cross-border dimensions. Submission via the SDAIA portal, including: nature of the breach, categories and approximate number of subjects affected, contact details of the PDPO, likely consequences, measures taken and proposed.

**Stream B — Notification to the data subjects.** Required when the breach is likely to cause significant harm to the subjects. Mandatory content includes a description of the breach, the data categories affected, recommended protective steps (e.g., change password, monitor accounts), the contact channel for follow-up.

SalisAuto's incident-response runbook is structured around the clock:

```
T=0    Detection (SIEM alert, anomaly, third-party report)
       |
T+1h   Triage by on-call engineer; severity classified; PDPO notified
       |
T+4h   Containment; preservation of forensic state; CISO informed
       |
T+12h  Initial assessment: is personal data implicated? If yes, classify breach
       |
T+24h  PDPO + Legal sign breach-classification memo; draft SDAIA notification
       |
T+48h  Decision to notify subjects (Stream B); draft notice in Arabic and English
       |
T+72h  SDAIA notification submitted (Stream A); subject notifications dispatched
       |
T+96h  Post-incident review begins
```

The runbook is exercised quarterly via tabletop drills documented under Theme 12 (DR/BCP Tabletop). Drill logs are retained for seven years.

**Sub-72-hour scenarios.** If the breach is contained, the personal data is encrypted at rest with separately-protected keys, and there is no evidence of decryption or exfiltration, Article 24(2) permits no-notification — but the Controller must document the basis for non-notification. The decision is logged in the incident-management record and reviewed at the next quarterly compliance committee meeting.

**Sub-processor and supplier breaches.** Where a sub-processor (e.g., the SMS gateway, the hosting provider) detects a breach involving personal data SalisAuto holds, the sub-processor must notify SalisAuto **immediately** (commercial term, typically 24 hours). SalisAuto, as Processor, then notifies the affected Controller(s) within 24 hours under the DPA. The Controller's clock starts at receipt of notification.

## 8. Cross-Border Transfer Restrictions and Data Residency

PDPL Articles 29–32, together with Implementing Regulation Articles 30–34, govern transfer of personal data outside the Kingdom. The 2023 amendment relaxed an outright prohibition into a controlled-transfer regime.

The current regime permits transfer in the following cases:

- The destination jurisdiction provides an **adequate level of protection** as determined by SDAIA. As of the time of writing, SDAIA has not yet published an adequacy list, so this gateway is not practically available.
- The transfer is necessary for the **performance of an obligation** to which the data subject is party, or to protect the vital interests of the data subject, or in the **public interest**, or in pursuit of legal claims.
- The Controller has implemented **appropriate safeguards** approved by SDAIA — typically Standard Contractual Clauses, Binding Corporate Rules, or a certification mechanism.
- For **non-sensitive personal data**, the Controller has performed a Transfer Impact Assessment (TIA) and concluded that the rights of subjects are preserved.

For SalisAuto, the practical implication is that **default data residency is in the Kingdom**. SalisAuto offers deployment in the AWS Riyadh region (me-south-1, augmented by the Riyadh KSA region me-central-1) and on Oracle Cloud Infrastructure's Jeddah and Riyadh regions, with sovereign-cloud options through STC Cloud for buyers requiring it. The deployment topology is selected at provisioning time and recorded in the tenant configuration.

Where the customer requires cross-border processing — for example, when a multinational dealer group consolidates data into a regional analytics warehouse — the topology requires:

- A documented TIA referencing PDPL Article 29 and the relevant carve-out.
- A Sub-Processor Agreement with the foreign destination that flows down PDPL obligations.
- SDAIA notification (and, where transfer is to a non-adequate jurisdiction, possible SDAIA approval).
- Field-level encryption with keys held in the Kingdom.

The platform's `data_residency_zone` field, attached to each tenant, governs the placement of databases, backups, and replica sets. Backups are restricted to the same zone unless an explicit cross-region replication policy is approved.

## 9. The PDPO Appointment and the National Register

Implementing Regulation Articles 32 and 33 require the Controller to **appoint a Personal Data Protection Officer (PDPO)** if it: (a) is a public entity, (b) carries out regular and systematic monitoring of data subjects on a large scale, or (c) processes sensitive personal data on a large scale. A small SMB garage processing routine customer data falls outside the mandatory PDPO requirement; an insurance-network garage chain processing health-related claims data clearly falls within.

The PDPO must:

- Have suitable training and qualifications in data protection.
- Have direct access to the highest level of management.
- Not have a conflict of interest with other duties.
- Be registered with SDAIA via the national register.

SalisAuto's compliance module provides a PDPO dashboard with: pending data-subject requests, open breach incidents, RoPA last-review date, DPIA pipeline, consent revocation rate, and overdue retention-deletion items. A monthly PDPO report is generated automatically for sign-off.

**National Register of Controllers.** Implementing Regulation Article 34 establishes a register of Controllers operated by SDAIA. Registration requires:

- Identification of the Controller (CR, contact).
- The PDPO contact.
- Categories of personal data processed.
- Categories of data subjects.
- Purposes of processing.
- Recipients.
- Retention periods.
- Cross-border transfer destinations.
- Security measures.

SalisAuto provides a one-click registration export that produces a JSON payload mapped to the SDAIA registration schema.

## 10. Mapping SalisAuto's Auth + Audit + RBAC Layer to PDPL Technical Controls

Article 19 of PDPL requires the Controller to take "necessary organizational, technical, and administrative measures" appropriate to the risk. The Implementing Regulation specifies (non-exhaustively): encryption, pseudonymization, access control, integrity protection, availability and resilience, regular testing.

SalisAuto's stack maps as follows:

| PDPL technical control | SalisAuto implementation | Reference file |
|------------------------|--------------------------|----------------|
| Strong authentication | bcrypt-hashed passwords (cost factor 12), optional TOTP MFA, JWT with HMAC-SHA256, session expiry, account lockout | `_ORGANIZED/security_compliance/authentication_and_rbac.md` |
| Role-based access | 24 roles with least-privilege matrix; row-level security for multi-tenant isolation | `_ORGANIZED/security_compliance/authentication_and_rbac.md`; `_TOPIC_FULL/13_the_24_roles.md` |
| Encryption in transit | TLS 1.2+ enforced on all endpoints; HSTS; pinned certificates for mobile apps | `_TOPIC_FULL/12_security_and_hardening.md` |
| Encryption at rest | AES-256 for database volumes; field-level envelope encryption for sensitive columns; KMS-managed keys | `_TOPIC_FULL/12_security_and_hardening.md` |
| Audit logging | `audit_logs` table; append-only; structured JSON; 7-year retention for Confidential, 1 year for Public | `_ORGANIZED/security_compliance/security_audit_and_hardening.md` |
| Pseudonymization | Customer-record pseudonymous keys; AI training data pseudonymized prior to ingestion | `_TOPIC_FULL/07_ai_and_automation.md` |
| Integrity protection | Database constraints; checksums on backup; tamper-evident audit log | `_TOPIC_FULL/12_security_and_hardening.md` |
| Availability and resilience | Multi-AZ deployment; daily backups; tested DR drills | Theme 12 (DR/BCP Tabletop) |
| Regular testing | Quarterly internal pen-test; annual external; OWASP ZAP in CI | `_ORGANIZED/security_compliance/security_audit_and_hardening.md` |
| Access logging and review | Monthly access-review report; quarterly RBAC committee | `_ORGANIZED/security_compliance/authentication_and_rbac.md` |

The audit log captures, for every personal-data access event:

- Subject (customer ID, vehicle ID).
- Actor (user ID, role).
- Action (READ, UPDATE, DELETE, EXPORT, SHARE).
- Lawful basis cited (when configured).
- Timestamp (ISO 8601 with timezone).
- Request context (IP, user agent, route).
- Outcome (success, denied).
- Source data classification.

The log is queryable from the PDPO dashboard for any subject — a critical capability when responding to a Right of Access request.

## 11. Practical Use Cases

**Use Case 1 — A customer revokes marketing consent at 21:47 on a Friday night.**

The customer opens the SalisAuto customer portal on their phone, navigates to "Manage My Privacy", and toggles "Marketing SMS" off. The consent row is updated (`revoked_at` set); an audit-log entry is written; an event is published. The next morning at 07:00, the SMS-marketing batch scheduler reads the consent table to build its send list, filters out the revoked subject, and proceeds. The subject receives a confirmation SMS at 21:48: "Your marketing preferences have been updated. Reply STOP at any time."

If, two months later, the customer sends a Right-of-Access request, the access bundle includes the consent ledger showing the granted/revoked timestamps, the audit log showing the change actor (the subject's own account), and confirms that no marketing communications were sent after the revocation.

**Use Case 2 — A laptop is stolen from a service advisor in a parking lot.**

The advisor reports the theft to the branch manager at 08:30 on a Tuesday. The branch manager triggers the incident-response runbook at 09:00. The laptop was disk-encrypted (FileVault for macOS), and the SalisAuto session token was invalidated at the next reachability check. Forensic analysis confirms no exfiltration evidence. The PDPO classifies the event as a **low-risk breach with no notification required** under Article 24(2). The classification memo is logged. At the quarterly compliance committee, the case is reviewed; the recommendation is to roll out automatic remote-wipe across all field laptops.

**Use Case 3 — A SQL injection attempt is detected and contained.**

At 02:14 a SIEM alert fires on a probe attempting injection against the customer-search endpoint. The WAF blocked the requests; no data was returned. The CISO classifies the event as a **security incident, not a personal-data breach** — no awareness of compromise, no data leaked, the system was working as designed. No PDPL notification clock starts. An NCA-ECC log entry is created and the event is briefed to the next monthly security committee.

**Use Case 4 — An insurance partner requests bulk customer data for repair-claim auditing.**

The partner has a signed data-sharing agreement. The garage's PDPO reviews the request against the lawful basis (consent, captured at intake) and the data minimization principle. The data export is limited to the consenting subjects' records and only the data classes covered by the consent. Confidential fields are masked where not required. The export is watermarked with the partner's identity, the date, and a serial number. An audit-log entry records the export. Three years later, when SDAIA conducts an inspection, the audit trail demonstrates compliance.

**Use Case 5 — A data subject demands deletion of their account, but unpaid invoices exist.**

The customer submits a deletion request via the portal. Identity is verified via OTP and ID upload. The PDPO reviews the request and identifies competing retention obligations: ZATCA requires invoice retention for seven years; the customer has two unpaid invoices. The PDPO honors the request **partially**: marketing data is deleted, optional preferences cleared, but invoice records (which include name and vehicle for fiscal traceability) are retained under PDPL Article 4(5) carve-out for legal obligations. The response itemizes what was deleted, what was retained, the article cited, and the retention end date.

## 12. Related Topics & Cross-References

**Within this theme:**
- `00_theme_overview.md` — regulator map and product-surface mapping.
- `03_nca_ecc_cybersecurity_controls.md` — NCA-ECC technical controls cross-feed PDPL Article 19 TOMs.
- `04_sdaia_ai_governance.md` — SDAIA is the same authority as PDPL administration; AI features that process personal data trigger both regimes.

**Canonical topic files:**
- `_TOPIC_FULL/09_saudi_localization_and_compliance.md` — the parent compliance topic.
- `_TOPIC_FULL/12_security_and_hardening.md` — security architecture that backs PDPL TOMs.
- `_TOPIC_FULL/13_the_24_roles.md` — RBAC role catalog.
- `_TOPIC_FULL/07_ai_and_automation.md` — AI features that may process personal data.
- `_TOPIC_FULL/25_project_history_and_governance.md` — references PDPL and ISO 27001.

**Sources in `_ORGANIZED/`:**
- `security_compliance/saudi_compliance_zatca_vat.md` (overlap with ZATCA retention windows).
- `security_compliance/compliance_flows_and_guide.md` (NCA section).
- `security_compliance/authentication_and_rbac.md`.
- `security_compliance/security_audit_and_hardening.md`.
- `business/impact_and_governance.md` (governance posture).

## 13. Sources & Further Reading

- **PDPL Royal Decree M/19** (Saudi Gazette, 16 September 2021); amended by Royal Decree M/148 (27 March 2023).
- **PDPL Implementing Regulation** (SDAIA, September 2023; current version published on sdaia.gov.sa).
- **NDMO Data Management & Personal Data Protection Standards** (NDMO, v1.5).
- **SDAIA Guidelines** — Breach Notification Guidelines; Data-Subject Request Handling Guidelines; Transfer Impact Assessment Guidelines; DPO Guidelines.
- **GDPR** (Regulation 2016/679) — used for comparative reference throughout.
- **ISO/IEC 27701:2019** — Privacy Information Management — useful certification overlay.
- **ISO/IEC 29100:2011** — Privacy framework.
- SalisAuto internal: `09_saudi_localization_and_compliance.md`, `12_security_and_hardening.md`.

## 14. Audiences

This document is primarily aimed at:

- **DPOs and PDPOs** at prospective garage-chain, insurance, fleet, and dealer customers — who will compare SalisAuto's PDPL answers against their own controller obligations.
- **Compliance officers** preparing SDAIA-readiness reports for their boards.
- **CISOs and security leaders** validating that Article 19 TOMs are met.
- **Legal counsel** drafting the Master Subscription Agreement and DPA.
- **Sales engineers** answering PDPL questionnaire items in RFP responses.
- **Internal SalisAuto compliance team** maintaining the controller-side documentation that SalisAuto Technologies itself owes SDAIA.
- **External counsel** advising prospects on the PDPL compatibility of SalisAuto deployment.
