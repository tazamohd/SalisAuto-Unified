# PDPL and Data Privacy Practices

| | |
|---|---|
| **Audience** | Compliance officers and the Personal Data Protection Officer, system administrators, enterprise sales engineers handling PDPL questionnaires, marketing managers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_security_architecture_and_rbac.md`, `../5. Customer Experience/02_loyalty_feedback_and_communication.md`, `../4. Emerging Technologies/01_ai_and_machine_learning.md`, `../8. Business Intelligence-/02_analytics_data_pipeline_and_reports.md` |

## Summary

The Saudi Personal Data Protection Law (PDPL) is the deepest single source of compliance questions in any enterprise purchase of SALIS AUTO. This document explains what PDPL requires, how it differs from GDPR, which lawful bases the platform relies on, how consent is recorded and revoked, how data-subject requests are handled, what happens in a breach, where data lives, and how the security controls in the previous document map to PDPL's technical measures. It closes with the privacy rules that govern analytics and AI.

## PDPL in brief

| Item | Detail |
|---|---|
| Regulator | Saudi Data and Artificial Intelligence Authority (SDAIA) through the National Data Management Office (NDMO) |
| Instrument | Royal Decree M/19 of 16 September 2021, amended by M/148 of 27 March 2023; Implementing Regulation published 7 September 2023 |
| In force | 14 September 2023, with a one-year grace period for existing controllers to 14 September 2024 |
| Reach | Processing inside the Kingdom, and processing outside it that relates to a data subject in the Kingdom |
| Penalties | Up to SAR 5 million for the most serious offences and SAR 3 million for the next tier, doubled for repeat offences; imprisonment up to two years for disclosure of sensitive data with intent to harm |

## How PDPL compares with GDPR

| Concept | PDPL | GDPR |
|---|---|---|
| Lawful bases | Narrower: consent plus a small set of carve-outs | Six enumerated bases |
| Default consent | Explicit opt-in | Explicit for special categories, informed otherwise |
| Cross-border transfer | Restricted; SDAIA approval often required | Adequacy, standard clauses, binding rules |
| Breach notification | 72 hours to SDAIA | 72 hours to the national authority |
| Controller registration | Yes, in a national register | No public registration |
| Data protection officer | Mandatory for high-risk or large-scale processing | Conditional |
| Maximum fine | SAR 5 million plus possible imprisonment | EUR 20 million or 4% of turnover |

PDPL is more prescriptive than GDPR on registration and transfer. Readers experienced with GDPR can navigate by analogy but must not assume equivalence.

## What data SALIS AUTO processes and on what basis

| Data | Lawful basis |
|---|---|
| Customer name, mobile, email, vehicle identifiers, payment-method tokens | Contract performance for service customers |
| Marketing of SALIS AUTO's own product | Legitimate interest with opt-out |
| Marketing of partner products | Consent, opt-in |
| National ID or passport | Not processed unless a specific process requires it and the subject consents |
| Sensitive data such as health, biometric, credit, or precise location | Express consent in a separate dialog; never for marketing; none planned in year one |

Within a tenant, the garage is the controller of its customers' data and SALIS AUTO is the processor; for platform-level data such as staff accounts, SALIS AUTO is the controller. Contracts carry PDPL clauses accordingly.

## Consent architecture

Consent must be explicit, informed, freely given, specific, and revocable. Pre-ticked boxes, bundled consents, and by-using-this-service patterns are invalid. The platform keeps a consent ledger with, for each consent, the data subject and garage, a purpose code, the purpose text in Arabic (the binding version) and English, the privacy notice version, the data classes covered, the retention period communicated, the consent method (click, OTP, signature, paper), evidence, timestamps for grant and revocation, and request context. Rows are never deleted.

Revocation is one click on the Manage Your Data page in the customer portal. On revocation the row is timestamped, an audit event is written, downstream automation such as the SMS scheduler is told to exclude the subject, a confirmation is sent in the subject's language, and data with no other lawful basis is queued for deletion.

## Data-subject rights and the request queue

| Right | How it is served |
|---|---|
| To be informed | Layered privacy notice: short at collection, full in the portal |
| Access and copy | Download my data in the portal as JSON plus PDF; 30-day service level |
| Portability | Same export in JSON with CSV fallback |
| Rectification | Profile edit in the portal or a service-desk request; audit log records the change and the actor |
| Deletion | Delete my account wizard with a 30-day grace period; legal holds such as invoice and payroll retention are itemised in the response |
| Objection | Per processing activity in the consent UI |

Every request runs through a dedicated queue: received, identity verified, triaged to the PDPO, scope determined, data assembled or change applied, response packaged, subject notified, ticket closed with an audit entry. Identity verification is risk-tiered, from an OTP for a simple access request to OTP, an account-specific question, and government ID for deletion of sensitive data. The response service level is 30 calendar days, extensible once by 30 days with notice.

## Breach notification

Detection leads to internal triage within one hour, notification to SDAIA within 72 hours of a confirmed breach, notification to affected data subjects per regulator guidance, and a post-mortem within five business days. The technical steps in a suspected breach are in the previous document: revoke sessions, rotate the session secret, review audit logs, reset compromised passwords, notify users, document root cause.

## Data residency and cross-border transfer

All personal data is stored on in-Kingdom infrastructure. Vendors that process personal data must commit in writing to in-Kingdom processing or contractual safeguards. Transfers outside the Kingdom are the exception and follow SDAIA's transfer rules. Telematics, AI, and analytics providers are assessed under this rule before connection.

## The PDPO and the national register

PDPL requires a Personal Data Protection Officer where processing is high-risk or large-scale, and requires controllers to register nationally. The PDPO owns the request queue, the consent ledger metrics, the annual SDAIA report, and the monthly access-review report. The platform's Compliance Officer role at garage scope carries this work for a tenant.

## Mapping security controls to PDPL technical measures

| PDPL technical measure | Platform implementation |
|---|---|
| Strong authentication | bcrypt-hashed passwords, TOTP MFA, JWT with expiry, account lockout |
| Access control | 24-role least-privilege matrix with tenant isolation by `garageId` |
| Encryption in transit | TLS 1.2 or higher, HSTS, certificate pinning on mobile |
| Encryption at rest | Encrypted database volumes, field-level encryption for sensitive columns, KMS-managed keys |
| Audit logging | Append-only structured log with 7-year retention for confidential records |
| Pseudonymisation | Pseudonymous customer keys; AI training data pseudonymised before ingestion |
| Integrity | Database constraints, backup checksums, tamper-evident audit log |
| Availability | Multi-zone deployment, daily backups, tested DR drills |
| Regular testing | Quarterly internal and annual external penetration tests, dynamic scanning in CI |

The audit log records, for every personal-data access, the subject, actor and role, action, lawful basis where configured, timestamp, request context, outcome, and data classification, and is queryable per subject from the PDPO dashboard.

## Privacy in analytics and AI

The analytics plans set firm rules: no personal data in product analytics events unless required and lawful; customer name, phone, and email stay in the core database and never enter the product analytics tool; IP addresses are anonymised before storage; erasure cascades to the analytics warehouse; the consent log is persisted; experiments never use special-category data as variables. AI features anonymise training data, keep human oversight, and offer opt-out (Chapter 4).

## Practical checklist for a tenant

1. Publish the bilingual privacy notice and record its version.
2. Configure consent purposes and retention periods before the first marketing campaign.
3. Assign the Compliance Officer role and confirm the PDPO owns the request queue.
4. Turn on the Manage Your Data page in the customer portal.
5. Confirm every connected vendor has in-Kingdom processing or contractual safeguards.
6. Run a breach tabletop exercise against the 72-hour clock.

## Open items

- Whether SALIS AUTO is registered as a controller in the national register `[to confirm]`.
- Name and contact route for the appointed PDPO `[to confirm]`.
- Whether the consent ledger and request queue are live in the current build or planned `[to confirm]`.
