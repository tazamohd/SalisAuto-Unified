# Multi-Tenant and Security Design

| | |
|---|---|
| **Audience** | Security reviewers, auditors, backend engineers, compliance officers, enterprise buyers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_solution_architecture.md`, `../03_Technical Docs/02_api_reference_orientation.md`, `../09_Security & Compliance/`, `../../2/MASTER_RBAC_MATRIX.md` |

## Summary

SALIS AUTO applies defence in depth across tenant isolation, authentication, role-based access control, validation, audit logging, and infrastructure hardening. Isolation is enforced by the tenant key at four layers, RBAC spans 24 roles and 2,500+ permissions with per-user overrides, and every sensitive action lands in an immutable audit table. This document describes the design, the Saudi regulatory controls it satisfies, the incident and backup posture, and the known findings that engineering must close.

## Tenant isolation

| Layer | Enforcement |
|---|---|
| Storage | Every repository method accepts and scopes by `garageId` |
| API | Handlers read `garageId` from the authenticated session, never from the request body |
| Session | Express session in PostgreSQL binds user to garage; the user is re-hydrated on each request with the garage's plan |
| Database | Every multi-tenant table carries `garageId` (uuid) or a legacy integer tenant id, with an index |

Branch scoping layers on top through the user-role-branch join, so a user may hold different roles at different branches. Cross-garage reads require platform-admin roles. The rebuild target moves enforcement below the application into PostgreSQL row-level security set per request, so isolation no longer depends on a developer remembering a WHERE clause.

## Authentication and sessions

- Passport.js Local strategy with email and password; bcrypt at 10 salt rounds (scrypt also present).
- Sessions stored in PostgreSQL through connect-pg-simple; cookie flagged `httpOnly` and `secure` in production; 24-hour max age in the security brief, one-week TTL in the database guide.
- `SESSION_SECRET` must be at least 32 characters; the app refuses to start in production without it.
- TOTP two-factor authentication via speakeasy and QR enrolment, compatible with Google Authenticator and Authy; mandatory for administrators and for managers on mobile.
- Mobile clients use JWT with refresh tokens, biometric unlock (Face ID, Touch ID, fingerprint), SSL pinning, encrypted local storage, and keychain-stored tokens.
- Login flow: welcome, login, credential check, session created, redirect to the role's portal; multi-role users see a picker.
- Rate limits on authentication endpoints (5 per minute; 10 per 15 minutes globally on auth routes).

## Role-based access control

| Element | Value |
|---|---|
| Roles | 24 (25 counting Apprentice Technician) across four scopes: System, Garage, Branch, Franchise |
| Permissions | 38 categories, 141+ resources, 18 actions, 2,500+ unique permissions |
| Assignment | `user_role_branch` rows pairing user, role, and branch with one primary role |
| Overrides | Per-user grant or deny with optional expiry, audit-tracked |
| Role groups | ADMIN, MANAGEMENT, SERVICE_OPERATIONS, FINANCE, HR, INVENTORY, CUSTOMER_FACING, ANALYTICS, COMPLIANCE, TECHNOLOGY |
| Frontend gating | `ProtectedRoute`, `RoleGate`, `PlanGate`; display only, never a security boundary |
| Backend gating | `requireAuth` and `requireRole([...])` middleware; `hasPermission(userId, resource, action, garageId)`; `requirePlan` for plan-gated features |

Accounting RBAC tiers: Owner, Accountant, and Finance Manager have full CRUD; General Manager views and reports; Branch Manager views own branch; Service Advisor views limited data. Technician endpoints return only the technician's own job cards and time-clock entries. The 2026 business plan adds SAR approval limits per role (for example Finance Manager SAR 100,000, Branch Manager SAR 50,000, Service Advisor SAR 10,000).

## Data and application hardening

| Control | Implementation |
|---|---|
| Transport | PostgreSQL over SSL; HTTPS only through Caddy with HSTS |
| Injection | Drizzle parameterised queries; no string-built SQL |
| Validation | Zod on every endpoint; file type and size checks; email and phone format checks |
| XSS | React JSX escaping; no unsanitised HTML injection |
| Headers | Helmet with CSP, nosniff, frame deny, XSS protection |
| Webhooks | Signature validation for Stripe, PayPal, Twilio, WhatsApp |
| Secrets | Environment variables only: `DATABASE_URL`, `SESSION_SECRET`, the OpenAI key, `TWILIO_*`, `STRIPE_SECRET_KEY`, ZATCA credentials |
| Rate limiting | 200 per 15 minutes global; stricter on auth; Redis-backed across processes |
| OWASP Top 10 | A01, A02, A03, A06, A07, A08, A10 mitigated; A04, A05, A09 under review or hardening |

## Audit trail

Every sensitive operation writes to the `action_history` table with garage, user, action type, entity type and id, old and new values, metadata, IP address, user agent, and session id. Tracked events: login, logout, create, update, delete, view, export, print, plus system events (workflow start and complete, notification sent, payment processed, integration call, backup created, error). Logs are immutable (no deletes) with checksum integrity, sequential-id verification, timestamp validation, and foreign-key constraints. Access to the audit log is itself audited and tiered (Super Admin all, Garage Admin garage-scoped, Manager department, Staff own). UI at the action-history page and per-entity History tabs with before-and-after diff and export to PDF, Excel, JSON, or CSV. An optional blockchain-backed (SHA-256) record is available for vehicle service history, smart contracts, payments, and warranty claims.

Retention: financial records 7 years, customer data 5 years after inactivity, login history 2 years, system events 1 year; invoices archived 5 years for ZATCA.

## Monitoring, incident response, and continuity

- Monitoring: Uptime Kuma on the self-hosted stack; AWS CloudWatch and GuardDuty on managed deployments; optional Sentry; request ids on every response.
- Incident response in five phases: Detection (0 to 1 h), Containment (1 to 4 h), Eradication or Investigation (4 to 24 h), Recovery and notification within 72 h per PDPL, Review and post-mortem.
- Suspected breach protocol: revoke sessions by clearing the sessions table, rotate `SESSION_SECRET`, review audit logs, reset compromised passwords, notify affected users, document root cause.
- Backups: daily incremental with one-year retention and monthly snapshots, weekly full archival, continuous failover to versioned multi-zone object storage; self-hosted daily `pg_dump` at 02:00 UTC. RTO 2 hours; RPO 15 minutes (architecture) or 24 hours maximum (security brief).
- Audits: quarterly internal (security, compliance, access logs, penetration test, vulnerability assessment); annual third-party privacy review and simulated-attack penetration test. ISO/IEC 27001:2022 certification planned Q2 2026; SDAIA assessment planned Q4 2025.
- Training: annual security best practice, biannual role-specific sessions, quarterly phishing simulations with policy acknowledgement.

## Saudi and international compliance controls

| Regime | Controls |
|---|---|
| ZATCA Phase 2 | Signed XML clearance, Base64 TLV QR, TRN validation, 5-year archive, invoice audit trail |
| PDPL | Privacy by design, data minimisation (VIN, make, model, year, service history only for AI), 72-hour breach notification, data access logs, deletion tracking |
| NCA-ECC | Hardening controls aligned to the national cybersecurity framework; annual regulator statement |
| SAMA | Payment rails through licensed acquirers; PCI-DSS payment data access logging |
| GDPR and CCPA (international tenants) | Data access logs, deletion tracking, 72-hour notification |
| SOX-style financial controls | Immutable financial transaction audit |
| AI governance | SDAIA AI ethics alignment, human approval mandatory, no PII in models, opt-out, quarterly human-rights monitoring |

## Known findings to close

1. Many modular endpoints are registered without an auth guard; several expose or mutate business data (CRM, portal, inventory, supplier portal, marketing, messaging, warranty, fleet, franchise, documents, audit, IoT, technician mobile). Add authentication and garage scoping where not intentionally public.
2. The client portal was flagged as a demonstration prototype whose vehicle, appointment, invoice, and job-card endpoints returned all records rather than the customer's own; production hardening is a priority.
3. The HR module is flagged to enforce `garageId` scoping explicitly in production.
4. Duplicate route paths across modules mean registration order decides the handler; consolidate.
5. Seeded demo credentials are documented in the sources and must never exist in production tenants.
6. Session lifetime differs between documents (24 hours vs one week); align configuration with policy.

## Open items

- Remediation status of findings 1 to 4 `[to confirm]`.
- Outcome of the planned ISO 27001 and SDAIA assessments `[to confirm]`.
- Whether AWS monitoring applies to the self-hosted VPS reference deployment or only to managed hosting.
