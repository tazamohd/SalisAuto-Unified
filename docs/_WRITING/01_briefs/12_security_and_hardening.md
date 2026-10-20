# Security & Hardening — Authentication, RBAC, Monitoring, Incident Response

## Executive Summary

SalisAuto / SLIS-GMS implements a defense-in-depth security model layered across authentication, session management, RBAC, data validation, audit logging, and infrastructure hardening. Authentication uses Passport.js Local Strategy with bcrypt (10 salt rounds) and PostgreSQL-backed sessions; TOTP-based 2FA is supported via `speakeasy` and mandatory for admins. RBAC spans 24-25 professional roles with system/garage/branch/franchise scopes, 38 permission categories across 141+ resources, 18 actions, and 2,500+ unique permissions, plus per-user permission overrides (with optional expiration). Mobile clients add biometric auth, SSL pinning, encrypted local storage, and keychain-stored tokens. Production monitoring runs on AWS CloudWatch and AWS GuardDuty with real-time alerting; a formal 5-phase incident response covers Detection → Containment → Eradication → Recovery → Review. Audits are quarterly internal and annual third-party. The platform documents GDPR/CCPA compliance with 72-hour breach notification and a documented backup/DR profile (daily incremental, weekly full, continuous failover) targeting 2-hour RTO and 24-hour RPO maximum.

## Key Facts

- Auth: Passport.js Local Strategy, email/password, bcrypt 10 salt rounds
- Sessions: PostgreSQL-backed via `connect-pg-simple`, 24-hour `maxAge`, `httpOnly`, `secure` in production
- 2FA: TOTP via `speakeasy` + `qrcode` (Google Authenticator/Authy compatible); mandatory for admins
- RBAC: 24-25 roles × system/garage/branch/franchise scope
- 38 permission categories, 141+ resources, 18 actions, 2,500+ unique permissions
- Permission overrides: per-user grant/deny with optional expiration; audit-trail tracked
- Mobile: JWT + refresh, biometric (Face ID / Touch ID / Fingerprint), SSL pinning, encrypted local storage, keychain-stored tokens
- Audit log table `action_history` with garage_id, user_id, action_type, entity_type/id, old_values, new_values, metadata, ip_address, user_agent, session_id; immutable, indexed by garage/user/entity/date
- Tracked events: LOGIN, LOGOUT, CREATE, UPDATE, DELETE, VIEW, EXPORT, PRINT + system events (WORKFLOW_START/COMPLETE, NOTIFICATION_SENT, PAYMENT_PROCESSED, INTEGRATION_CALL, BACKUP_CREATED, ERROR)
- Retention: financial 7 yrs, customer 5 yrs post-inactive, login history 2 yrs, system events 1 yr
- Monitoring stack: AWS CloudWatch + AWS GuardDuty + real-time alerting
- Incident response: 5 phases — Detection, Containment, Eradication, Recovery, Review
- Audits: quarterly internal + annual third-party (independent GDPR/CCPA review + simulated-attack pentest)
- Employee training: annual security best practices, biannual role-specific, quarterly phishing simulations + policy acknowledgment
- Backup profile: daily incremental (1-year retention with monthly snapshots), weekly full (archival), continuous failover
- RTO 2 hours, RPO max 24 hours; AWS S3 with versioning + multi-zone failover
- Saudi compliance: VAT 15%, ZATCA e-invoicing, TRN validation, Hijri calendar, Arabic UI, Zakat 2.5%
- Multi-tenant: every tenant query filters by `garageId`; HR module flagged to enforce in production
- OWASP Top 10 status tracked: A01/A02/A03/A06/A07/A08/A10 mitigated; A04/A05/A09 under review/hardening
- Blockchain-backed audit option available for vehicle service history, smart contracts, payment records, warranty claims
- 72-hour breach notification per GDPR/CCPA framework

## Authentication & RBAC

Login flow: `/welcome` → `/login` → POST `/api/login` with Passport LocalStrategy → bcrypt verify → session created → redirect to role-specific portal. Sessions are signed with `SESSION_SECRET` (32+ characters) and stored in PostgreSQL. Logout calls `/api/logout` and destroys the session. RBAC is enforced through `ProtectedRoute`/`RoleGuard` on the frontend and `requireAuth` + `requireRole(['...'])` middleware on the backend, plus a `hasPermission(userId, resource, action, garageId)` check. Users may have different roles at different branches via `userRoleBranch`. The sidebar filters items by `roles` and `minPlan`. Demo accounts (`password123` / `Password123!`) cover the full role catalogue (admin@, owner@, gm@, tech@, finance@, hr@, client@, agent@, marketing@, compliance@, ai.specialist@, etc.). Sensitive client-portal endpoints (`/api/vehicles`, `/api/appointments`, `/api/invoices`, `/api/job-cards`) are flagged as requiring server-side `customerId`-scoped replacements before production (vehicles + service reminders + chat + reviews + signatures are already scoped; appointments/invoices/job-cards still pending).

## Data, Application & Infrastructure Security

Data layer: PostgreSQL over SSL (`?ssl=require`), Drizzle ORM parameterized queries (SQL-injection-safe), credentials in environment variables, Zod schema validation on every API endpoint, file upload type/size validation, email + phone format validation. XSS is prevented through React JSX auto-escaping (no `dangerouslySetInnerHTML` without sanitization). Secrets — `DATABASE_URL`, `SESSION_SECRET`, `AI_INTEGRATIONS_OPENAI_API_KEY`, `TWILIO_*`, `STRIPE_SECRET_KEY` — are managed exclusively via environment variables / Replit Secrets. HTTP is hardened with `helmet` plus CSP directives, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection`, and HSTS. Webhook signature validation is required (Stripe, PayPal IPN, Twilio). Rate limiting (`express-rate-limit`, 100 requests / 15 min) is recommended for production. Mobile-specific hardening: SSL pinning, encrypted local storage, tokens in secure keychain, biometric primary + JWT refresh, 2FA mandatory for managers.

## Audit Trail & Compliance

Every sensitive operation writes to `action_history` (invoice creation/modification/voiding, payment processing, role changes, stock adjustments, ZATCA submissions, safety incident reports). Logs are immutable (no DELETE) with checksum integrity, sequential ID verification, timestamp validation, and FK constraints. Audit-log access is itself audited and tiered by role (Super Admin = all, Garage Admin = garage-scoped, Manager = department, Staff = own). UI: filterable history at `/action-history` plus per-entity History tabs with before/after diff view, PDF/Excel/JSON/CSV export. Regulatory support: GDPR (data access logs, deletion tracking), ZATCA (invoice audit trail), SOX (financial transactions), PCI-DSS (payment data access). Optional blockchain-backed audit available for the highest-trust records.

## Monitoring, Incident Response & DR

Monitoring runs on AWS CloudWatch (performance, errors, API usage) and AWS GuardDuty (automated threat detection). Critical incidents route in real time to the security team. The formal 5-phase response — Detection, Containment, Eradication, Recovery, Review — covers identification through post-incident protocol updates. Suspected-breach protocol: revoke active sessions (clear `sessions` table), rotate `SESSION_SECRET`, review audit logs, reset compromised passwords, notify affected users, document root cause. Backup profile: daily incremental (1 year + monthly snapshots), weekly full (archival), continuous failover to multi-zone AWS S3 with versioning. Targets: RTO 2 hours, RPO max 24 hours. Audit cadence is quarterly internal (system security, compliance, access logs, pentesting, vuln assessment) and annual third-party (independent GDPR/CCPA review + simulated-attack pentest). Employee security training runs annually (best practices), biannually (role-specific for developers/support/data handlers), and quarterly (phishing simulations + policy acknowledgment).

## Additional content - 2026-06-15

The watcher routed 93 source file(s) into this topic on 2026-06-15 - composition: 60 .md, 27 .txt, 4 .json, 2 .html. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/overview/project_scope_and_objectives.md` - **Project Scope and Objectives**. **Project Scope and Objectives**
- `_ORGANIZED/overview/salisauto_audit_logging_middleware_spec_backend_agnostic.md` - **SalisAuto Audit Logging Middleware Spec (Backend-Agnostic)**. For STATUS transitions: - write to status history table - also write to audit_logs with `action=status_change`
- `_ORGANIZED/html_reports/salisauto_executive_brief.html` - **salisauto executive brief**. SalisAuto Executive Brief SalisAuto Documentation Hub HTML Build • 2025-10-17 SalisAuto Executive Brief SalisAuto — Executive Brief (1-Page) ================================================= Purpose ------- SalisAuto is an integrated, cloud-based platform for automotive service c
- `_ORGANIZED/html_reports/salisauto_risk_register.html` - **salisauto risk register**. SalisAuto Risk Register SalisAuto Documentation Hub HTML Build • 2025-10-17 SalisAuto Risk Register Risk Impact Likelihood Mitigation Data migration integrity High Medium Backups, trial migrations, validation checks User adoption resistance Medium Medium Role-based training, in-a
- `_ORGANIZED/overview/title_ai_research_apply_628.txt` - **title_ai_research_apply_628**. Title: AI_Research_apply_628 Date: 1988-12-11 Author: Gabriel Smith Category: AI_Research Physical according career chair fast Mrs cut. Full health trip training. Mr even so parent everybody. Agent small no despite study good range want. Almost my owner standard three oil send. A

Additional 88 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Additional content - 2026-06-15

The watcher routed 1 source file(s) into this topic on 2026-06-15 - composition: 1 .md. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/security_hardening_authentication_rbac_monitoring_incident_response_v3.md` - **Security & Hardening — Authentication, RBAC, Monitoring, Incident Response**. SalisAuto implements a defense-in-depth security model layered across authentication, session management, role-based access control, data validation, audit logging, mobile security, and infrastructure hardening. The authentication system is built on Passport.js LocalStrategy with bcrypt password has...

## Additional content - 2026-06-18

The watcher routed 1 source file(s) into this topic on 2026-06-18 - composition: 1 .md. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/security_hardening_authentication_rbac_monitoring_incident_response_v5.md` - **Security & Hardening — Authentication, RBAC, Monitoring, Incident Response**. SalisAuto implements a defense-in-depth security model layered across authentication, session management, role-based access control, data validation, audit logging, mobile security, and infrastructure hardening. The authentication system is built on Passport.js LocalStrategy with bcrypt password has...

## Additional content - 2026-06-18

The watcher routed 1 source file(s) into this topic on 2026-06-18 - composition: 1 .md. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/security_hardening_authentication_rbac_monitoring_incident_response_v7.md` - **Security & Hardening — Authentication, RBAC, Monitoring, Incident Response**. SalisAuto implements a defense-in-depth security model layered across authentication, session management, role-based access control, data validation, audit logging, mobile security, and infrastructure hardening. The authentication system is built on Passport.js LocalStrategy with bcrypt password has...

## Additional content - 2026-06-19

The watcher routed 3 source file(s) into this topic on 2026-06-19 - composition: 3 .md. The substantive NEW material relative to the existing document, drawn from 3 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/getting_the_code_v2.md` - **Getting The Code V2**. Getting The Code ================= There are two ways to use this library in your applications. Use [Composer](https://getcomposer.org/), or 2.
- `_ORGANIZED/overview/mit_license.md` - **Mit License**. MIT License Copyright (c) 2018 - 2025 Isaac Muse <isaacmuse@gmail.com> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the righ...
- `_ORGANIZED/overview/upgrading_from_version_1_2_v2.md` - **Upgrading From Version 1 2 V2**. Upgrading From Version 1.2 =========================== With version 2.0.0 of this library came major changes to the ciphertext format, algorithms used for encryption, and API. In version 1.2, keys were represented by 16-byte string variables.

## Additional content - 2026-06-23

The watcher routed 8 source file(s) into this topic on 2026-06-23 - composition: 8 .json. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/technical/config.json` - **config**. { "project_name": "SalisAuto", "base_dir": "M:\\Salisengine", "language": "english", "folders": { "raw_inbox": "0_Raw_Inbox", "staging": "0_Raw_Staging", "knowledge_base": "SalisAuto_KnowledgeBase", "duplicates": "5_Archives/_Duplicates", "archives": "5_Archives/_OldVersions", "logs": "6_Automation_...
- `_ORGANIZED/technical/package_1768965342.json` - **package_1768965342**. { "name": "@babel/helper-compilation-targets", "version": "7.25.9", "author": "The Babel Team (https://babel.dev/team)", "license": "MIT", "description": "Helper functions on Babel compilation targets", "repository": { "type": "git", "url": "https://github.com/babel/babel.git", "directory": "package...
- `_ORGANIZED/technical/package_1768965724.json` - **package_1768965724**. { "name": "bcrypt", "description": "A bcrypt library for NodeJS.", "keywords": [ "bcrypt", "password", "auth", "authentication", "encryption", "crypt", "crypto" ], "main": "./bcrypt", "version": "6.0.0", "author": "Nick Campbell (https://github.com/ncb000gt)", "engines": { "node": ">= 18" }, "reposi...
- `_ORGANIZED/technical/package_1768965738.json` - **package_1768965738**. { "name": "browserslist", "version": "4.24.2", "description": "Share target browsers between different front-end tools, like Autoprefixer, Stylelint and babel-env-preset", "keywords": [ "caniuse", "browsers", "target" ], "funding": [ { "type": "opencollective", "url": "https://opencollective.com/bro...
- `_ORGANIZED/technical/salisauto_general_document_composer_v001_20251010_2.json` - **salisauto_general_document_composer_v001_20251010_2**. { "name": "paragonie/sodium_compat", "description": "Pure PHP implementation of libsodium; uses the PHP extension if it exists", "keywords": [ "PHP", "cryptography", "elliptic curve", "elliptic curve cryptography", "Pure-PHP cryptography", "side-channel resistant", "Curve25519", "X25519", "ECDH", "E...

Additional 3 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Sources

- `_ORGANIZED/security_compliance/security_audit_and_hardening.md`
- `_ORGANIZED/security_compliance/authentication_and_rbac.md`

## Audiences

- Security engineers and CISO-level reviewers preparing audits
- DevOps / SRE leads owning monitoring and DR
- Compliance officers managing GDPR / CCPA / ZATCA evidence bundles
- Backend engineers implementing RBAC middleware and customer-scoped endpoints
