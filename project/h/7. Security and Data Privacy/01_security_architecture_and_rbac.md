# Security Architecture and RBAC

| | |
|---|---|
| **Audience** | System administrators, compliance officers, security reviewers, enterprise buyers, engineering leads |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_pdpl_and_data_privacy_practices.md`, `../3. Advanced Functionalities/02_multi_branch_fleet_and_franchise.md`, `../9. Customization and Integration/02_integrations_and_api.md`, `../../2/MASTER_RBAC_MATRIX.md` |

## Summary

SALIS AUTO applies defence in depth: authentication and sessions, two-factor authentication, role-based access control across 24 roles and four scopes, tenant isolation on every query, validation at every API boundary, immutable audit logs, monitoring with a five-phase incident response, and a backup and disaster-recovery profile. This document describes each layer, the hardening baseline aligned to NCA-ECC, and the known items still flagged for production hardening.

## Authentication and sessions

| Control | Implementation |
|---|---|
| Web login | Passport.js local strategy with email and password; bcrypt hashing (10 salt rounds in the security brief, cost 12 in the PDPL deep dive; the higher figure is the more recent) |
| Sessions | PostgreSQL-backed sessions with a 24-hour maximum age, `httpOnly`, `secure` in production, signed with a secret of 32 or more characters held in `SESSION_SECRET` |
| Two-factor | TOTP compatible with Google Authenticator and Authy; mandatory for administrators and, on mobile, for managers |
| Mobile and API clients | JWT with refresh tokens, biometric login, tokens in the secure keychain, SSL pinning, encrypted local storage |
| Google services | OAuth 2.0 with automatic refresh |
| Logout and breach response | Session destroyed on logout; suspected breach clears all sessions and rotates the session secret |

Rate limits in the API brief: 5 per minute on authentication, 1,000 per hour for authenticated calls, 100 per hour unauthenticated, 20 per minute for AI, 100 per hour for uploads, and 10 per hour for exports.

## The RBAC model

| Dimension | Figure |
|---|---|
| Roles | 24 professional roles (25 if Apprentice Technician is counted separately) |
| Scopes | SYSTEM, GARAGE, BRANCH, FRANCHISE |
| Permission categories | 38 |
| Resources | 141+ |
| Actions | 18 |
| Unique permissions | 2,500+ |
| Convenience role groups | ADMIN, MANAGEMENT, SERVICE_OPERATIONS, FINANCE, HR, INVENTORY, CUSTOMER_FACING, ANALYTICS, COMPLIANCE, TECHNOLOGY |

Roles attach to users per branch, with one primary role per user-branch pairing, so the same person can hold different roles at different locations. Per-user permission overrides grant or deny a specific permission with an optional expiry, and every change is audit-tracked. On the front end, protected routes and role guards hide screens and controls; on the back end, authentication and role middleware plus a permission check on user, resource, action, and garage enforce the same rules. The sidebar filters by role and minimum plan. Portal users such as customers, suppliers, VIP clients, Parts Network members, and external compliance officers live in the same user table with a user type that keeps them outside the staff catalogue.

## Tenant isolation

Every tenant query filters by `garageId`, enforced at storage, API, session, and database layers. Server middleware resolves custom domains to a tenant and attaches the tenant to the request so downstream handlers scope data automatically (Chapter 9). The security brief flags the HR module as needing explicit isolation enforcement in production, and lists customer-portal endpoints for appointments, invoices, and job cards as still requiring server-side customer scoping, while vehicles, reminders, chat, reviews, and signatures are already scoped.

## Application and data hardening

| Layer | Controls |
|---|---|
| Database | PostgreSQL over SSL; Drizzle ORM parameterised queries; credentials only in environment variables such as `DATABASE_URL` |
| Input | Zod schema validation on every endpoint; file type and size checks on uploads; email and phone format validation |
| Output | React JSX auto-escaping; no unsanitised HTML injection |
| HTTP | helmet with Content Security Policy, nosniff, frame denial, HSTS |
| Webhooks | Signature validation for Stripe, PayPal, and Twilio |
| Secrets | `SESSION_SECRET`, `AI_INTEGRATIONS_OPENAI_API_KEY`, Twilio and Stripe keys held in environment variables or the platform secret store; never in code or docs |
| Rate limiting | express-rate-limit recommended at 100 requests per 15 minutes in production |

OWASP Top 10 status in the brief: A01, A02, A03, A06, A07, A08, and A10 mitigated; A04, A05, and A09 under review or hardening.

## Audit trail

Every sensitive operation writes to an immutable action-history table with garage, user, action type, entity type and ID, old and new values, metadata, IP address, user agent, and session ID. Tracked events include login, logout, create, update, delete, view, export, and print, plus system events such as workflow start and completion, notifications sent, payments processed, integration calls, backups, and errors. Logs cannot be deleted, carry checksum and sequence verification, and are indexed by garage, user, entity, and date. Access to the log is itself audited and tiered: super admin sees all, garage admin sees the garage, managers see their department, staff see their own. The UI offers a filterable history and per-entity History tabs with before-and-after diffs and export to PDF, Excel, JSON, and CSV.

| Record class | Retention |
|---|---|
| Financial | 7 years |
| Customer | 5 years after inactivity |
| Login history | 2 years |
| System events | 1 year |

The security plan adds hash-chained admin audit logs and a blockchain-backed option for the highest-trust records.

## Infrastructure baseline aligned to NCA-ECC

The security and compliance plan sets the infrastructure baseline: SSO and MFA for all employees, quarterly access reviews, minimal-privilege service accounts with rotated secrets, TLS 1.2 or higher with HSTS preload, mutual TLS between internal services where feasible, a web application firewall in front of public surfaces, private subnets for the data plane, short-lived session manager access instead of bastion SSH, encryption at rest for database, object storage, and backups with separate KMS keys, column-level encryption for sensitive fields, ZATCA private keys in HSM-equivalent storage, centralised logs with one-year retention, anomaly alerts on failed logins, privilege escalation, and large exports, dependency scanning on every pull request, nightly dynamic scanning, an annual penetration test by a Saudi-licensed firm, and patch SLAs of 7 days for critical, 30 for high, and 90 for medium. ISO 27001 is the year-two target and SOC 2 Type II follows.

## Monitoring, incident response, and DR

Monitoring uses CloudWatch for performance, errors, and API usage and GuardDuty for threat detection, with real-time routing of critical incidents to the security team. Incident response follows five phases: Detection, Containment, Eradication, Recovery, Review. Backups run daily incremental with one year of retention and monthly snapshots, weekly full for archive, and continuous multi-zone failover with object versioning. Targets are a 2-hour recovery time objective and a 24-hour maximum recovery point objective. Audits are quarterly internal and annual third-party. Staff training is annual for everyone, twice-yearly for developers, support, and data handlers, and quarterly phishing simulations with policy acknowledgement.

## Known hardening items

- Customer-scoped replacements for appointments, invoices, and job-card endpoints in the client portal.
- HR module tenant isolation enforcement in production.
- Marketing, SMS, WhatsApp, and notification-center routes shown without authentication guards in the modular endpoint catalog (Chapter 5).
- Seeded demo accounts and default passwords must be removed from any production tenant.
- Production rate limiting to be enabled.

## Open items

- Current OWASP A04, A05, and A09 status `[to confirm]`.
- Whether the production stack runs on AWS as the monitoring section assumes or on the Docker Compose stack with Caddy, Postgres, Redis, and Uptime Kuma `[to confirm]`.
- ISO 27001 certification date `[to confirm]`.
