# Security Controls

| | |
|---|---|
| **Audience** | Tech Lead (acting Information Security Officer), engineers, auditors, enterprise buyers completing security reviews |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_saudi_compliance_matrix.md](./02_saudi_compliance_matrix.md), [03_audit_playbook_summary.md](./03_audit_playbook_summary.md), `../08_Deployment & Maintenance/02_maintenance_schedule_and_runbooks.md`, `../05_Architecture & Design/` |

## Summary

This document catalogues the technical and organisational security controls of SALIS AUTO across identity, tenancy, data, application, infrastructure, logging, and incident response. It merges the implemented controls described in the security and hardening brief with the target baseline in the security and compliance plan, which is aligned to the National Cybersecurity Authority Essential Cybersecurity Controls (NCA-ECC). Controls marked "target" are planned, not yet verified.

## Identity and access

| Control | Status | Detail |
|---|---|---|
| Password authentication | Implemented | Passport.js local strategy, bcrypt with 10 salt rounds |
| Sessions | Implemented | PostgreSQL-backed sessions, 24-hour lifetime, `httpOnly`, `secure` in production, signed with `SESSION_SECRET` |
| Two-factor authentication | Implemented | TOTP compatible with standard authenticator apps; mandatory for admins and managers |
| Role-based access control | Implemented | 24 professional roles with system, garage, branch, and franchise scope; 38 permission categories, 141+ resources, 18 actions, 2,500+ unique permissions |
| Per-user permission overrides | Implemented | Grant or deny with optional expiry; audit-trail tracked |
| Multi-role per branch | Implemented | A user may hold different roles at different branches |
| Frontend guards | Implemented | Protected routes and role guards; sidebar filtered by role and plan |
| Backend guards | Implemented | Authentication and role middleware plus a resource-action permission check scoped by garage |
| Employee SSO and MFA | Target | Mandatory for all staff; quarterly access review |
| Customer passwordless OTP and WebAuthn for admin roles | Target | Planned in the NCA-ECC baseline |
| Service accounts | Target | Minimal privilege, rotated secrets |

Mobile clients add biometric login (Face ID, Touch ID, fingerprint), JWT with refresh tokens held in the secure keychain, SSL pinning, and encrypted local storage.

## Multi-tenant isolation

- Every tenant query filters by `garageId` at the storage, API, session, and database layers.
- The HR module was flagged in earlier reviews as needing the same enforcement in production; treat as verified only after the fuzz suite passes `[to confirm]`.
- Client-portal endpoints for vehicles, service reminders, chat, reviews, and signatures are scoped by customer; appointments, invoices, and job cards were flagged as still needing server-side customer scoping. Confirm current status before any external security questionnaire.
- Target: row-level security on 100% of tables, tested on every RLS-touching change.

## Data protection

| Control | Detail |
|---|---|
| Transport | TLS 1.2 or later on all ingress; HSTS; automatic certificates at the reverse proxy; database over SSL |
| At rest | Encrypted database, object storage, and backups; backups use separate keys |
| Sensitive fields | Column-level encryption for personal data where warranted (target) |
| ZATCA private keys | KMS or HSM-equivalent storage; signer runs in isolated infrastructure (target) |
| Card data | Never stored; tokenised by the payment partner; PCI scope minimised |
| Secrets | Environment variables only; never in source or documentation |
| Query safety | Drizzle ORM parameterised queries |
| Input validation | Zod schema on every endpoint; file type and size validation on uploads; email and phone format checks |
| Output encoding | React JSX auto-escaping; no unsanitised HTML injection |

## Application and HTTP hardening

- Helmet with content security policy directives, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and HSTS.
- Rate limiting via Express middleware (100 requests per 15 minutes recommended), backed by Redis in the multi-process stack.
- Webhook signature validation for Stripe, PayPal, and Twilio.
- Real-time WebSocket channel hardened during the Phase 1 security handoff; the earlier authentication bypass flag was removed.
- OWASP Top 10 tracking: A01, A02, A03, A06, A07, A08, and A10 mitigated; A04, A05, and A09 under hardening.

## Infrastructure

| Control | Status |
|---|---|
| Only the reverse proxy publishes ports; app, database, and Redis are private to the compose network | Implemented |
| Web application firewall in front of public surfaces | Target |
| Private subnets for the data plane; mTLS between internal services where feasible | Target |
| Short-lived session manager instead of bastion SSH | Target |
| Managed laptops with disk encryption and anti-malware; no production credentials on workstations | Target |
| Software composition analysis on every PR; dynamic scanning nightly; annual penetration test by a Saudi-licensed firm | Target, partly running |
| Patch SLA: critical 7 days, high 30 days, medium 90 days | Policy |

## Audit logging

- Every sensitive operation writes to an immutable action-history table carrying garage, user, action type, entity type and id, old and new values, metadata, IP address, user agent, and session id.
- Tracked events: login, logout, create, update, delete, view, export, print, plus system events such as workflow start and completion, notifications, payments, integration calls, backups, and errors.
- Indexed by garage, user, entity, and date; no delete path; hash-chain validation run nightly (target).
- Retention: financial 7 years in the security brief versus 10 years in the compliance plan; the 10-year figure governs because ZATCA requires it. Customer data 5 years after inactivity; login history 2 years; system events 1 year.
- Optional blockchain-anchored records (SHA-256) for vehicle service history, smart contracts, payment records, and warranty claims.

## Monitoring and incident response

- Monitoring: request ids on every response, structured logs, error tracking, uptime probes, and SIEM-light alerting on failed logins, privilege escalations, and large exports.
- Incident response phases: Detection (0 to 1 h), Containment (1 to 4 h), Investigation (4 to 24 h), Notification (24 to 72 h), Recovery (72 h onward).
- Regulator notification within 72 hours of a confirmed personal-data breach; postmortem within 5 business days.
- Named roles: Incident Commander, Database Lead, Application Lead, Communications Lead.

## People and governance

- Tech Lead acts as Information Security Officer until a dedicated CISO is hired; the founder approves all material risk acceptances.
- Acceptable use policy signed at onboarding; annual security training; quarterly phishing simulations; clean-desk and clear-screen policies.
- Vendor risk: PDPL questionnaire, SOC 2 or equivalent review, data-processing addendum, data-flow diagram update, annual review.
- Audits: quarterly internal, annual third-party review and penetration test.

## Security KPIs

| KPI | Target |
|---|---|
| MFA coverage of employees | 100% |
| Critical vulnerability remediation | under 7 days |
| Phishing simulation click rate | under 5% |
| Backup restore drills passed | 4 of 4 per year |
| ZATCA clearance success | 99.5% or higher |

## Open items

- Confirm customer scoping on portal appointments, invoices, and job-card endpoints.
- Confirm HR module tenant enforcement is verified by the fuzz suite.
- Confirm whether the WAF and mTLS targets are scheduled.
- Reconcile the 7-year versus 10-year financial retention figure in the older security document.
