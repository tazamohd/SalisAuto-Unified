# Security Hardening Authentication Rbac Monitoring

_Wave-2 discovery doc drafted on 2026-06-18 for theme `theme_03_devops_engineering`. Source: `_ORGANIZED/overview/security_hardening_authentication_rbac_monitoring_incident_response_v5.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SalisAuto implements a defense-in-depth security model layered across authentication, session management, role-based access control, data validation, audit logging, mobile security, and infrastructure hardening. The authentication system is built on Passport.js LocalStrategy with bcrypt password hashing (10 salt rounds) and PostgreSQL-backed sessions via `connect-pg-simple`; sessions are httpOnly + secure (in production) with a 24-hour `maxAge`. Two-factor authentication via TOTP (using `speakeasy` and `qrcode`, compatible with Google Authenticator and Authy) is supported across the platform and mandatory for administrator and manager accounts. The RBAC system catalogues 24-25 professional roles with system/garage/branch/franchise scopes across 38 permission categories, 141+ resources, 18 actions, and 2,500+ unique permissions, plus per-user permission overrides with optional expiration tracked through the audit trail. Mobile clients add biometric authentication (Face ID / Touch ID / F

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/security_hardening_authentication_rbac_monitoring_incident_response_v5.md` as material that belongs in theme `theme_03_devops_engineering` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

Production monitoring runs on AWS CloudWatch (performance, errors, API usage) plus AWS GuardDuty (automated threat detection) with real-time alerting. A formal 5-phase incident response process covers Detection, Containment, Eradication, Recovery, and Review. Audits run quarterly internally and annually by independent third parties (GDPR/CCPA review plus simulated-attack pentesting). Employee security training is annual (best practices), biannual (role-specific), and quarterly (phishing simulations and policy acknowledgment).

## Connection to the parent theme

The backup profile is daily incremental (1-year retention with monthly snapshots), weekly full (archival), and continuous failover with RTO 2 hours and RPO 24 hours, on AWS S3 with versioning and multi-zone deployment. GDPR/CCPA compliance includes a 72-hour breach-notification commitment. The Defense-in-Depth Model 2. Authentication — Passport.js + bcrypt + Sessions 3.

## Differences from existing wave-1 expansions

Two-Factor Authentication 4. Role-Based Access Control (RBAC) 5. The 24-25 Role Catalogue 6. Permission Overrides 7.

## Open questions raised

Mobile-Specific Hardening 8. Data Layer Security 9. Application Security 10. HTTP Hardening & Security Headers 11.

## Recommended next steps

The Audit Trail (`action_history`) 12. Multi-Tenant Isolation 13. Monitoring Stack (CloudWatch + GuardDuty) 14. Incident Response — The 5 Phases 15.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_03_devops_engineering` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/security_hardening_authentication_rbac_monitoring_incident_response_v5.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_03_devops_engineering/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_03_devops_engineering/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
