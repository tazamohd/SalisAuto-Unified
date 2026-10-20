# Security Hardening Authentication Rbac Monitoring

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/security_hardening_authentication_rbac_monitoring_incident_response_v2.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SalisAuto / SLIS-GMS implements a defense-in-depth security model layered across authentication, session management, RBAC, data validation, audit logging, and infrastructure hardening. Authentication uses Passport.js Local Strategy with bcrypt (10 salt rounds) and PostgreSQL-backed sessions; TOTP-based 2FA is supported via `speakeasy` and mandatory for admins. RBAC spans 24-25 professional roles with system/garage/branch/franchise scopes, 38 permission categories across 141+ resources, 18 actions, and 2,500+ unique permissions, plus per-user permission overrides (with optional expiration). Mobile clients add biometric auth, SSL pinning, encrypted local storage, and keychain-stored tokens. Production monitoring runs on AWS CloudWatch and AWS GuardDuty with real-time alerting; a formal 5-phase incident response covers Detection → Containment → Eradication → Recovery → Review. Audits are quarterly internal and annual third-party.

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/security_hardening_authentication_rbac_monitoring_incident_response_v2.md` as material that belongs in theme `theme_01_saudi_regulatory` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

The platform documents GDPR/CCPA compliance with 72-hour breach notification and a documented backup/DR profile (daily incremental, weekly full, continuous failover) targeting 2-hour RTO and 24-hour RPO maximum. - Auth: Passport.js Local Strategy, email/password, bcrypt 10 salt rounds - Sessions: PostgreSQL-backed via `connect-pg-simple`, 24-hour `maxAge`, `httpOnly`, `secure` in production - 2FA: TOTP via `speakeasy` + `qrcode` (Google Authenticator/Authy compatible); mandatory for admins - RBAC: 24-25 roles × system/garage/branch/franchise scope - 38 permission categories, 141+ resources, 18 actions, 2,500+ unique permissions - Permission overrides: per-user grant/deny with optional expiration; audit-trail tracked - Mobile: JWT + refresh, biometric (Face ID / Touch ID / Fingerprint), SSL pinning, encrypted local storage, keychain-stored tokens - Audit log table `action_history` with garage_id, user_id, action_type, entity_type/id, old_values, new_values, metadata, ip_address, user_agent, session_id; immutable, indexed by garage/user/entity/date - Tracked events: LOGIN, LOGOUT, CREATE, UPDATE, DELETE, VIEW, EXPORT, PRINT + system events (WORKFLOW_START/COMPLETE, NOTIFICATION_SENT, PAYMENT_PROCESSED, INTEGRATION_CALL, BACKUP_CREATED, ERROR) - Retention: financial 7 yrs, customer 5 yrs post-inactive, login history 2 yrs, system events 1 yr - Monitoring stack: AWS CloudWatch + AWS GuardDuty + real-time alerting - Incident response: 5 phases — Detection, Containment, Eradication, Recovery, Review - Audits: quarterly internal + annual third-party (independent GDPR/CCPA review + simulated-attack pentest) - Employee training: annual security best practices, biannual role-specific, quarterly phishing simulations + policy acknowledgment - Backup profile: daily incremental (1-year retention with monthly snapshots), weekly full (archival), continuous failover - RTO 2 hours, RPO max 24 hours; AWS S3 with versioning + multi-zone failover - Saudi compliance: VAT 15%, ZATCA e-invoicing, TRN validation, Hijri calendar, Arabic UI, Zakat 2.5% - Multi-tenant: every tenant query filters by `garageId`; HR module flagged to enforce in production - OWASP Top 10 status tracked: A01/A02/A03/A06/A07/A08/A10 mitigated; A04/A05/A09 under review/hardening - Blockchain-backed audit option available for vehicle service history, smart contracts, payment records, warranty claims - 72-hour breach notification per GDPR/CCPA framework Login flow: `/welcome` → `/login` → POST `/api/login` with Passport LocalStrategy → bcrypt verify → session created → redirect to role-specific portal. Sessions are signed with `SESSION_SECRET` (32+ characters) and stored in PostgreSQL. Logout calls `/api/logout` and destroys the session.

## Connection to the parent theme

RBAC is enforced through `ProtectedRoute`/`RoleGuard` on the frontend and `requireAuth` + `requireRole(['...'])` middleware on the backend, plus a `hasPermission(userId, resource, action, garageId)` check. Users may have different roles at different branches via `userRoleBranch`. The sidebar filters items by `roles` and `minPlan`. Demo accounts (`password123` / `Password123!`) cover the full role catalogue (admin@, owner@, gm@, tech@, finance@, hr@, client@, agent@, marketing@, compliance@, ai.specialist@, etc.).

## Differences from existing wave-1 expansions

Sensitive client-portal endpoints (`/api/vehicles`, `/api/appointments`, `/api/invoices`, `/api/job-cards`) are flagged as requiring server-side `customerId`-scoped replacements before production (vehicles + service reminders + chat + reviews + signatures are already scoped; appointments/invoices/job-cards still pending). Data layer: PostgreSQL over SSL (`?ssl=require`), Drizzle ORM parameterized queries (SQL-injection-safe), credentials in environment variables, Zod schema validation on every API endpoint, file upload type/size validation, email + phone format validation. XSS is prevented through React JSX auto-escaping (no `dangerouslySetInnerHTML` without sanitization). Secrets — `DATABASE_URL`, `SESSION_SECRET`, `AI_INTEGRATIONS_OPENAI_API_KEY`, `TWILIO_*`, `STRIPE_SECRET_KEY` — are managed exclusively via environment variables / Replit Secrets.

## Open questions raised

HTTP is hardened with `helmet` plus CSP directives, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection`, and HSTS. Webhook signature validation is required (Stripe, PayPal IPN, Twilio). Rate limiting (`express-rate-limit`, 100 requests / 15 min) is recommended for production. Mobile-specific hardening: SSL pinning, encrypted local storage, tokens in secure keychain, biometric primary + JWT refresh, 2FA mandatory for managers.

## Recommended next steps

Every sensitive operation writes to `action_history` (invoice creation/modification/voiding, payment processing, role changes, stock adjustments, ZATCA submissions, safety incident reports). Logs are immutable (no DELETE) with checksum integrity, sequential ID verification, timestamp validation, and FK constraints. Audit-log access is itself audited and tiered by role (Super Admin = all, Garage Admin = garage-scoped, Manager = department, Staff = own). UI: filterable history at `/action-history` plus per-entity History tabs with before/after diff view, PDF/Excel/JSON/CSV export.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_01_saudi_regulatory` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/security_hardening_authentication_rbac_monitoring_incident_response_v2.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
