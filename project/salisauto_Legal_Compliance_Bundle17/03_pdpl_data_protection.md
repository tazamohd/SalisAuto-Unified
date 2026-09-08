# Personal Data Protection

| | |
|---|---|
| **Audience** | Compliance officers, procurement, legal counsel, security reviewers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_compliance_bundle_overview.md`, `../f/2-Technical and System Specification Documents_/03_security_and_compliance_specification.md`, `../d/09_Security_Compliance_and_Governance/` |

## Summary

The Kingdom's Personal Data Protection Law governs how personal data is collected, used, retained, and disclosed. SALIS AUTO processes personal data on behalf of its tenants: their customers' contact details, vehicle ownership, service history, and their own employees' records. This document sets out how that is handled.

## Roles

| Role | Who |
|---|---|
| Controller | The tenant garage, which decides why and how its customers' data is processed |
| Processor | SALIS AUTO, which processes on the tenant's instructions |
| Data subject | The vehicle owner, or the tenant's employee |

The distinction matters: a subject-access request from a vehicle owner goes to the garage, which uses the platform to answer it. We support the tenant's obligation rather than replacing it.

## What personal data the platform holds

| Category | Examples | Why |
|---|---|---|
| Customer identity and contact | Name, phone, email, preferred language and channel | To book, notify, invoice, and serve |
| Vehicle and ownership | Registration, identification number, ownership link | To service the vehicle and hold its history |
| Service history | Work performed, dates, photographs | Service delivery, warranty, dispute resolution |
| Financial | Invoices, payments, payment references | Billing and tax obligations |
| Employee | Contracts, wages, attendance, leave, performance | Employment and payroll |
| Platform usage | Sign-in records, audit entries | Security and accountability |

Analytics events carry identifiers rather than customer personal detail.

## Principles applied

| Principle | Practice |
|---|---|
| Lawful basis | Processing rests on the service contract, legal obligation, or consent, depending on the purpose |
| Minimisation | Only what the service requires is collected. Marketing data is separated from service data |
| Purpose limitation | Data collected to service a vehicle is not repurposed |
| Accuracy | Customers can correct their own details through the portal |
| Retention limits | Defined per category. Financial records have a five-year floor from tax law; other categories have ceilings rather than floors |
| Integrity and confidentiality | Encryption in transit and at rest, tenant isolation at four layers, role-based access, audit logging |
| Accountability | Documented practice, audit trail, and defined breach handling |

## Retention

The tension worth naming: tax law requires invoices to be kept for five years, while data protection law requires personal data not to be kept longer than its purpose needs. Where a record is both, the retention obligation governs the record and the minimisation obligation governs what else is stored alongside it.

| Category | Approach |
|---|---|
| Invoices and financial records | Five years minimum, per tax obligation |
| Customer service records | Retained while the relationship is active, then per the tenant's policy |
| Marketing consent and preferences | Until withdrawn |
| Employee records | Per labour law requirement |
| Audit and access logs | Per the security programme's defined period |
| Analytics events | Defined period, not indefinite |

## Data subject rights

The platform provides the mechanisms a tenant needs to honour requests:

| Right | Mechanism |
|---|---|
| Access | Export of a customer's records |
| Rectification | Editable customer records, and self-service correction in the portal |
| Erasure | Deletion handling, subject to the retention obligations that override it |
| Objection to marketing | Notification preferences held per customer and honoured |
| Portability | Export in a usable format |

Erasure is the one requiring care: a request to erase cannot remove an invoice inside its statutory retention period. The correct response is to erase what can be erased and explain what must be kept and why.

## Cross-tenant isolation

A tenant's personal data is never visible to another tenant. Isolation is enforced at the storage, API, session, and database layers, and cross-tenant analysis is aggregate only. This is a data protection control as much as a commercial one.

## Sub-processors

Integrations that process personal data on the platform's behalf, such as messaging, email, and payment providers, are sub-processors. Each should be recorded with what it processes and why, and tenants should be able to see the list.

## Breach handling

A suspected personal data breach follows the security incident path, with the additional notification obligations the law imposes. The steps: contain, assess scope and categories affected, notify per the legal requirement and the tenant contract, remediate, and conduct a blameless postmortem whose actions become guardrails rather than reminders.

## Open items

- Confirm the documented retention period for each category against the current privacy notice `[to confirm]`.
- Confirm the published sub-processor list and whether tenants are notified of changes `[to confirm]`.
- Confirm whether a data protection officer or equivalent responsible person is designated `[to confirm]`.
