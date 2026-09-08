# Security and Compliance Specification

| | |
|---|---|
| **Audience** | Security reviewers, chief information security officers, compliance officers, procurement |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_system_specification.md`, `../../d/09_Security_Compliance_and_Governance/`, `../../salisauto_Legal_Compliance_Bundle17/` |

## Summary

This document answers a security questionnaire in one pass: how identity and access work, how tenant data is isolated and protected, what is logged and retained, which Saudi obligations apply and how they are met, and where the certification programme stands.

## Identity and access

| Control | Implementation |
|---|---|
| Authentication | Passport.js with sessions persisted in PostgreSQL, not in process memory |
| Session handling | Signed cookies, server-side invalidation, sign-out clears the stored session |
| Authorisation | Role-based access control across 24 professional roles, checked per endpoint |
| Tenant isolation | Enforced at the storage, API, session, and database layers, not by client-supplied parameters |
| Privileged actions | Deletion of financial records is restricted to administrator and manager roles; cancellation is preferred over deletion |
| Additional factors | Biometric and personal identification number setup exist for mobile and kiosk contexts |
| Invitations | Users join by invitation with a role assigned at issue rather than self-registering into a tenant |

## Data protection

| Area | Practice |
|---|---|
| In transit | TLS terminated at the reverse proxy with automatic certificate management; plain HTTP redirects |
| At rest | Database-level encryption with managed keys; backups encrypted |
| Input handling | Zod validation at every boundary; parameterised queries through the ORM, so string-built SQL does not occur |
| Output handling | Escaped rendering by default; raw HTML injection is not used in the client |
| Secrets | Supplied as environment variables, never committed, never printed in logs or documentation |
| Minimisation | Personal data collected is limited to what the service requires: contact details, vehicle ownership, service history, payment references |

## Logging, audit, and retention

An immutable audit trail records who did what, to which record, in which tenant, and when. Financial records carry additional guarantees: invoices are archived for five years to meet tax record obligations, and service history is hash-chained using SHA-256 so that a tampered history is detectable. Application and access logs feed the monitoring stack; logs are scrubbed of secrets and of unnecessary personal data.

## Saudi regulatory obligations

| Obligation | Requirement | How it is met |
|---|---|---|
| ZATCA Phase 2, Fatoorah | Structured e-invoices, QR codes, clearance submission | Built into the invoicing flow with validate, generate, and submit steps |
| VAT | 15 percent on taxable supply | Calculated per line automatically; tax registration number held per tenant |
| Zakat | 2.5 percent where applicable | Supported in the accounting module |
| Personal Data Protection Law | Lawful basis, consent, subject rights, retention limits, breach notification | Consent capture, subject-access and deletion handling, documented retention periods |
| National cybersecurity essential controls | Governance, defence, resilience, third-party controls | Mapped in the security programme with a self-assessment cycle |
| Labour law and GOSI | Contracts, wages, leave, end of service, social insurance | HR and payroll modules |
| Nitaqat | Saudization ratio maintenance | Workforce nationality tracking and ratio reporting |
| Consumer protection | Clear pricing, estimates, and complaint handling | Estimate approval flow and customer communication records |

## Availability and continuity

Uptime commitments run from 99.5 percent on Basic to 99.95 percent on Premium, with service credits of 5, 10, and 15 percent of the monthly fee on breach. Backups are taken on a defined schedule with tested restore procedures. Continuity and disaster-recovery planning, including tabletop exercises, is documented in the corporate handbook.

## Incident response

Incidents are classified by severity. A priority-one incident is a complete outage or the loss of critical functionality for all users: platform down, authentication failure, or database unavailability. Response times are tier-graded, from 24 hours for a priority-one issue on Basic down to 2 hours on Premium under the production service level agreement. Personal-data breaches follow the notification path required by the data protection law in addition to the customer communication path.

## Certification posture

Readiness programmes are documented for recognised information-security certification and for the national cybersecurity self-assessment, alongside playbooks for tax and data-protection audits. Certification status itself is a point-in-time fact held outside this document.

## Open items

- Current certification and attestation status. `[to confirm]`
- Penetration-test cadence and the date of the most recent test. `[to confirm]`
- Confirm the documented retention period for each personal-data category against the current privacy notice. `[to confirm]`
