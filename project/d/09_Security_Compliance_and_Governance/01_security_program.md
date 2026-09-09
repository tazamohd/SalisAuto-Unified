# Security Program

| | |
|---|---|
| **Audience** | Security officer, engineers, DevOps, auditors, enterprise buyers' security teams |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_saudi_compliance_matrix.md](02_saudi_compliance_matrix.md) · [03_ai_governance_framework.md](03_ai_governance_framework.md) · [../05_Product_Architecture_and_Design/01_system_architecture.md](../05_Product_Architecture_and_Design/01_system_architecture.md) · [../08_Deployment_Maintenance_DevOps/03_observability_and_incident_response.md](../08_Deployment_Maintenance_DevOps/03_observability_and_incident_response.md) |

## Summary

SALIS AUTO applies defence in depth across authentication, session management, role-based access control, data validation, audit logging, and infrastructure hardening, with a cybersecurity baseline aligned to the NCA Essential Cybersecurity Controls and an ISO 27001 certification path. This document records the controls in place, the governance around them, the audit and training cadence, and the OWASP Top 10 status.

## Authentication and sessions

| Control | Implementation |
|---|---|
| Login | Passport.js Local Strategy with email and password; bcrypt (10 salt rounds) with scrypt support |
| Sessions | PostgreSQL-backed via connect-pg-simple; 24-hour lifetime; `httpOnly` and `secure` cookies in production; signed with `SESSION_SECRET` (32+ characters, required at boot) |
| Two-factor | TOTP via speakeasy and qrcode, compatible with standard authenticator apps; mandatory for admins and managers |
| Lockout and limits | Rate limits of 200 requests per 15 minutes globally and 10 per 15 minutes on auth routes, stricter on login; SRS specifies lockout after 8 failures for 300 s |
| Mobile | Biometric primary (Face ID, Touch ID, fingerprint) with token refresh, SSL pinning, encrypted local storage, tokens in the secure keychain |
| Target state | Passwordless OTP for customers, WebAuthn for admin roles, SSO with MFA for all employees, SCIM at scale |

The login flow is welcome → login → `POST /api/login` → verify → session → redirect to the role-specific portal; logout destroys the session.

## Authorisation (RBAC)

- 24 professional roles with system, garage, branch, and franchise scopes.
- 38 permission categories, 141+ resources, 18 actions, 2,500+ unique permissions.
- Per-user grant or deny overrides with optional expiry, tracked in the audit trail.
- Users may hold different roles at different branches through the role-branch membership table.
- Enforcement is triple-layered: navigation hiding, screen gating, and API middleware (`requireAuth`, `requireRole`, and a permission check keyed by user, resource, action, and garage). Client gating controls display only.
- Separation of duties is enforced in the workshop lifecycle (repair versus QC), purchasing (raise versus approve), and accounting (post versus approve).

Customer-portal endpoints for vehicles, service reminders, chat, reviews, and signatures are scoped server-side by customer; appointments, invoices, and job cards were flagged for the same treatment before production `[to confirm]` closure.

## Data and application security

| Layer | Controls |
|---|---|
| Transport | TLS everywhere with HSTS; database connections over SSL; internal mTLS where feasible; Caddy as the only public entry point |
| Storage | Encryption at rest for database, object storage, and backups; backups under separate KMS keys; column-level encryption for sensitive fields where warranted; ZATCA private keys in HSM-equivalent storage |
| Input | Zod validation on every request body; server-owned keys stripped from client input; file upload type and size validation; email and phone format validation |
| Injection and XSS | Drizzle parameterised queries; React JSX auto-escaping with no unsanitised HTML injection; Content Security Policy |
| HTTP hardening | Helmet with CSP, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, HSTS |
| Webhooks | Signature validation for Stripe, PayPal, and Twilio |
| Secrets | Environment variables only (for example `DATABASE_URL`, `SESSION_SECRET`, the OpenAI key, Twilio and Stripe keys); never in code or docs; rotated on exposure |
| Tenancy | Every query filtered by `garageId` at storage, API, session, and database layers; cross-tenant reads return 404 |
| PCI | No card numbers stored; tokenisation through payment partners; quarterly ASV scan if scope grows |
| Endpoints | MDM-managed laptops, disk encryption, anti-malware, no production credentials on workstations |

## Audit trail

Every sensitive operation writes to the append-only `action_history` table: garage, user, action type (LOGIN, LOGOUT, CREATE, UPDATE, DELETE, VIEW, EXPORT, PRINT, plus system events such as WORKFLOW_START, PAYMENT_PROCESSED, INTEGRATION_CALL, BACKUP_CREATED, ERROR), entity, old and new values, metadata, IP, user agent, and session id. Integrity is protected by no-delete policy, checksums, sequential ids, and foreign keys; the compliance plan adds hash chaining validated nightly. Access to the audit log is itself audited and tiered (Super Admin all; Garage Admin garage; Manager department; Staff own). UI at `/action-history` with per-entity history tabs and export.

Retention: financial records 7 to 10 years (10 for ZATCA), customer data 5 years after inactivity, login history 2 years, system events 1 year.

## Vulnerability and vendor management

| Practice | Cadence |
|---|---|
| Software composition analysis (npm audit, Trivy) | Every PR |
| Dynamic scanning (OWASP ZAP) | Nightly |
| Penetration test by a Saudi-licensed firm | Annual, plus third-party GDPR/CCPA-style review |
| Patch SLA | Critical under 7 days; high under 30; medium under 90 |
| Vendor onboarding | PDPL questionnaire, SOC 2 or equivalent attestation, data-processing addendum, data-flow diagram; annual review |

## OWASP Top 10 status

Mitigated: A01 broken access control, A02 cryptographic failures, A03 injection, A06 vulnerable components, A07 identification and authentication, A08 integrity, A10 SSRF. Under review or hardening: A04 insecure design, A05 security misconfiguration, A09 logging and monitoring failures.

## Governance, audits, and training

- The Tech Lead acts as Information Security Officer until a dedicated CISO is justified; the Founder approves material risk acceptances.
- Quarterly internal compliance review reported to leadership; annual external financial audit and security review.
- ISO 27001 path: controls implemented in Year 1, gap assessment mid Year 2, stage 1 audit end Year 2, stage 2 and certification early Year 3 (the governance package targets Q2 2026 for certification).
- Training: acceptable-use policy at onboarding, annual security training for all staff, biannual role-specific sessions, quarterly phishing simulations with policy acknowledgement, clean-desk and clear-screen policies.
- Incident response follows the five-phase model (Detection, Containment, Eradication, Recovery, Review) with 72-hour breach notification where applicable; see section 08.

## Security KPIs

| KPI | Target |
|---|---|
| Critical vulnerability remediation | Under 7 days |
| ZATCA clearance success | 99.5% or higher |
| PDPL subject-request response | Under 30 days |
| Sev-1 security incidents | 0 per quarter |
| Phishing simulation failure rate | Declining quarter over quarter |

## Open items

- Confirm closure of customer-scoping for appointments, invoices, and job-card portal endpoints `[to confirm]`.
- Confirm current status of A04, A05, and A09 hardening `[to confirm]`.
- Decide the password-hashing target (bcrypt today; Argon2id in the SRS).
