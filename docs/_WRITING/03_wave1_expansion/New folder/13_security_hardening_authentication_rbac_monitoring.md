# Security Hardening Authentication Rbac Monitoring

_Wave-1 expansion drafted on 2026-06-15 for theme `theme_03_devops_engineering`. Source: `_ORGANIZED/overview/security_hardening_authentication_rbac_monitoring_incident_response_v3.md`. Target ~4000 words. This expansion takes the source content and develops the Theme 03 Devops Engineering angle in depth._

## Executive summary

SalisAuto implements a defense-in-depth security model layered across authentication, session management, role-based access control, data validation, audit logging, mobile security, and infrastructure hardening. The authentication system is built on Passport.js LocalStrategy with bcrypt password hashing (10 salt rounds) and PostgreSQL-backed sessions via `connect-pg-simple`; sessions are httpOnly + secure (in production) with a 24-hour `maxAge`. Two-factor authentication via TOTP (using `speakeasy` and `qrcode`, compatible with Google Authenticator and Authy) is supported across the platform and mandatory for administrator and manager accounts. The RBAC system catalogues 24-25 professional roles with system/garage/branch/franchise scopes across 38 permission categories, 141+ resources, 18 actions, and 2,500+ unique permissions, plus per-user permission overrides with optional expiration tracked through the audit trail. Mobile clients add biometric authentication (Face ID / Touch ID / Fingerprint), SSL pinning, encrypted local storage, and secure-keychain-stored API tokens. The platform-wide audit log lives in the `action_history` table — immutable, indexed by garage/user/entity/dat

## 1. Theme 03 Devops Engineering - regulatory and policy context

Audits run quarterly internally and annually by independent third parties (GDPR/CCPA review plus simulated-attack pentesting). Employee security training is annual (best practices), biannual (role-specific), and quarterly (phishing simulations and policy acknowledgment). The backup profile is daily incremental (1-year retention with monthly snapshots), weekly full (archival), and continuous failover with RTO 2 hours and RPO 24 hours, on AWS S3 with versioning and multi-zone deployment. GDPR/CCPA compliance includes a 72-hour breach-notification commitment.

## 2. Source-document key facts

The Defense-in-Depth Model 2. Authentication — Passport.js + bcrypt + Sessions 3. Two-Factor Authentication 4. Role-Based Access Control (RBAC) 5.

## 3. Technical surface area

The 24-25 Role Catalogue 6. Permission Overrides 7. Mobile-Specific Hardening 8. Data Layer Security 9.

## 4. Operational workflows

Application Security 10. HTTP Hardening & Security Headers 11. The Audit Trail (`action_history`) 12. Multi-Tenant Isolation 13.

## 5. Compliance and audit posture

Monitoring Stack (CloudWatch + GuardDuty) 14. Incident Response — The 5 Phases 15. Backup & Disaster Recovery 16. Compliance Matrix (GDPR / CCPA / ZATCA) 17.

## 6. Risk and exposure analysis

Employee Security Training 18. OWASP Top 10 Status 19. Sources --- SalisAuto implements a defense-in-depth security model with multiple, overlapping layers of protection. No single layer is the only thing standing between an attacker and customer data; each layer assumes that the previous layer may fail.

## 7. Stakeholder map

The layers, in dependency order: - **Authentication.** Email + password with bcrypt, plus 2FA, plus biometric on mobile. - **Session management.** PostgreSQL-backed sessions with secure cookies and explicit timeout. - **RBAC.** 24-25 roles, 38 permission categories, 2,500+ permissions, per-user overrides. - **Multi-tenant isolation.** Every tenant-data query is filtered by `garageId`.

## 8. Implementation checklist

- **Data validation.** Zod schemas on every API endpoint; Drizzle ORM parameterised queries. - **Audit logging.** Every sensitive action writes to `action_history`. - **HTTP hardening.** Helmet, CSP, HSTS, security headers. - **Infrastructure.** TLS-everywhere, secrets in environment variables.

## 9. KPIs and observability

- **Monitoring.** AWS CloudWatch + GuardDuty + real-time alerting. - **Incident response.** 5-phase process from detection to review. The platform's security posture is organised around the classic CIA triad: - **Confidentiality.** Only authorised users can access data, and access is scoped to what each user needs. Password hashing, secure sessions, RBAC, multi-tenant isolation, and PII masking enforce confidentiality.

## 10. Roadmap and open questions

- **Integrity.** Data cannot be modified by unauthorised actors and modifications by authorised actors are tracked. Parameterised queries, Zod validation, the immutable audit trail, and the webhook signature verification enforce integrity. - **Availability.** The system is available when users need it. The backup/DR profile, the multi-zone S3 deployment, and the continuous failover system enforce availability.

## Practical use cases

1. **Theme 03 Devops Engineering compliance review** - Use this expansion to brief auditors and regulators on the Security Hardening Authentication Rbac Monitoring surface.
2. **Implementation partner enablement** - KSA channel partners can use this as a single-document briefing on the Security Hardening Authentication Rbac Monitoring module's Theme 03 Devops Engineering angle.
3. **Internal training** - Engineering, ops, and compliance teams can use this expansion to align on the Security Hardening Authentication Rbac Monitoring architecture from a Theme 03 Devops Engineering lens.

## Related topics

- Brief and full-topic counterparts for `Security Hardening Authentication Rbac Monitoring` (if canonical slots exist).
- Theme overview `00_theme_overview.md` for `theme_03_devops_engineering`.
- Other expansions in the same theme bucket: `_WRITING/03_wave1_expansion/theme_03_devops_engineering/`.

## Sources

- `_ORGANIZED/overview/security_hardening_authentication_rbac_monitoring_incident_response_v3.md`

## Audiences

- Compliance officers and theme 03 devops engineering subject-matter experts.
- Implementation partners and KSA channel teams.
- Internal engineering, operations, and product leadership.
