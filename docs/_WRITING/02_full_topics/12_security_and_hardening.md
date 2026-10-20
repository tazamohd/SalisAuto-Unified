# Security & Hardening — Authentication, RBAC, Monitoring, Incident Response

## Executive Summary

SalisAuto implements a defense-in-depth security model layered across authentication, session management, role-based access control, data validation, audit logging, mobile security, and infrastructure hardening. The authentication system is built on Passport.js LocalStrategy with bcrypt password hashing (10 salt rounds) and PostgreSQL-backed sessions via `connect-pg-simple`; sessions are httpOnly + secure (in production) with a 24-hour `maxAge`. Two-factor authentication via TOTP (using `speakeasy` and `qrcode`, compatible with Google Authenticator and Authy) is supported across the platform and mandatory for administrator and manager accounts. The RBAC system catalogues 24-25 professional roles with system/garage/branch/franchise scopes across 38 permission categories, 141+ resources, 18 actions, and 2,500+ unique permissions, plus per-user permission overrides with optional expiration tracked through the audit trail. Mobile clients add biometric authentication (Face ID / Touch ID / Fingerprint), SSL pinning, encrypted local storage, and secure-keychain-stored API tokens. The platform-wide audit log lives in the `action_history` table — immutable, indexed by garage/user/entity/date, capturing IP, user-agent, session ID, and full before/after JSONB payloads. Production monitoring runs on AWS CloudWatch (performance, errors, API usage) plus AWS GuardDuty (automated threat detection) with real-time alerting. A formal 5-phase incident response process covers Detection, Containment, Eradication, Recovery, and Review. Audits run quarterly internally and annually by independent third parties (GDPR/CCPA review plus simulated-attack pentesting). Employee security training is annual (best practices), biannual (role-specific), and quarterly (phishing simulations and policy acknowledgment). The backup profile is daily incremental (1-year retention with monthly snapshots), weekly full (archival), and continuous failover with RTO 2 hours and RPO 24 hours, on AWS S3 with versioning and multi-zone deployment. GDPR/CCPA compliance includes a 72-hour breach-notification commitment.

## Table of Contents

1. The Defense-in-Depth Model
2. Authentication — Passport.js + bcrypt + Sessions
3. Two-Factor Authentication
4. Role-Based Access Control (RBAC)
5. The 24-25 Role Catalogue
6. Permission Overrides
7. Mobile-Specific Hardening
8. Data Layer Security
9. Application Security
10. HTTP Hardening & Security Headers
11. The Audit Trail (`action_history`)
12. Multi-Tenant Isolation
13. Monitoring Stack (CloudWatch + GuardDuty)
14. Incident Response — The 5 Phases
15. Backup & Disaster Recovery
16. Compliance Matrix (GDPR / CCPA / ZATCA)
17. Employee Security Training
18. OWASP Top 10 Status
19. Sources

---

## 1. The Defense-in-Depth Model

### 1.1 The Layers

SalisAuto implements a defense-in-depth security model with multiple, overlapping layers of protection. No single layer is the only thing standing between an attacker and customer data; each layer assumes that the previous layer may fail. The layers, in dependency order:

- **Authentication.** Email + password with bcrypt, plus 2FA, plus biometric on mobile.
- **Session management.** PostgreSQL-backed sessions with secure cookies and explicit timeout.
- **RBAC.** 24-25 roles, 38 permission categories, 2,500+ permissions, per-user overrides.
- **Multi-tenant isolation.** Every tenant-data query is filtered by `garageId`.
- **Data validation.** Zod schemas on every API endpoint; Drizzle ORM parameterised queries.
- **Audit logging.** Every sensitive action writes to `action_history`.
- **HTTP hardening.** Helmet, CSP, HSTS, security headers.
- **Infrastructure.** TLS-everywhere, secrets in environment variables.
- **Monitoring.** AWS CloudWatch + GuardDuty + real-time alerting.
- **Incident response.** 5-phase process from detection to review.

### 1.2 The CIA Framework

The platform's security posture is organised around the classic CIA triad:

- **Confidentiality.** Only authorised users can access data, and access is scoped to what each user needs. Password hashing, secure sessions, RBAC, multi-tenant isolation, and PII masking enforce confidentiality.
- **Integrity.** Data cannot be modified by unauthorised actors and modifications by authorised actors are tracked. Parameterised queries, Zod validation, the immutable audit trail, and the webhook signature verification enforce integrity.
- **Availability.** The system is available when users need it. The backup/DR profile, the multi-zone S3 deployment, and the continuous failover system enforce availability.

---

## 2. Authentication — Passport.js + bcrypt + Sessions

### 2.1 The Mechanism

The authentication mechanism is **session-based via Passport.js LocalStrategy**. The login flow:

```
Login request (POST /api/login with email + password)
            │
            ▼
Passport.js LocalStrategy
            │
            ▼
Email lookup in `users` table
            │
            ▼
bcrypt.compare(password, hashedPassword)
            │
            ▼
Session created (express-session)
            │
            ▼
Session cookie returned to client
            │
            ▼
Redirect to role-specific portal
```

### 2.2 Password Security

Passwords are hashed with **bcrypt at 10 salt rounds** before being stored. Only the hash is stored in `users.password`; plaintext passwords never touch the database. Password reset is admin-only — there is no self-service reset endpoint exposed in the API, which removes a class of attack vectors (forged reset emails, weak reset tokens).

### 2.3 Session Configuration

```ts
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));
```

The `SESSION_SECRET` is a 32-character random string stored in Replit Secrets. The cookie carries the `httpOnly` flag (no JavaScript access — XSS cannot exfiltrate the session) and the `secure` flag in production (HTTPS only). The session store is **PostgreSQL** via `connect-pg-simple` — not memory — which means sessions survive backend restarts and load-balance correctly across multiple instances.

### 2.4 The Authentication Flow

The user-visible flow:

1. User navigates to `/welcome` (the landing page).
2. Clicks "Sign In" to go to `/login`.
3. Enters email and password.
4. POST `/api/login` validates credentials.
5. On success, the user is redirected to their role-specific portal.
6. The session is maintained via Passport.js + express-session.

Logout: the user clicks Logout in the sidebar; the system calls `/api/logout`; the session is destroyed; the user is redirected to `/welcome`.

### 2.5 Development vs Production

A development-only `AUTH_BYPASS=true` environment variable exists to skip authentication checks during local development. The platform documentation states explicitly and repeatedly: **never deploy with `AUTH_BYPASS=true` in production**. The deployment pipeline checks for this variable and blocks promotion if it is set.

---

## 3. Two-Factor Authentication

### 3.1 The Implementation

2FA is implemented as TOTP (Time-based One-Time Password) using the `speakeasy` library for the algorithm and `qrcode` for the QR-code generation. The standard is compatible with Google Authenticator, Authy, 1Password's authenticator, and Microsoft Authenticator.

### 3.2 The Enrolment Flow

1. User opens 2FA settings.
2. The system generates a secret and a QR code containing the otpauth URI.
3. User scans the QR with their authenticator app.
4. User confirms the setup by entering a code from the app.
5. The platform stores the secret (encrypted at rest) and marks 2FA enabled for the account.

### 3.3 Mandatory 2FA

2FA is **mandatory for administrator accounts** (System Administrator, Business Owner roles) and **mandatory for manager accounts on mobile** (General Manager, Service Manager, Branch Manager). Other roles can opt in. The mandatory enforcement is implemented as a precondition on the login flow — a user with mandatory 2FA who has not yet enrolled is forced through enrolment before they can complete login.

### 3.4 Recovery Codes

Each 2FA-enabled account is issued a set of one-time recovery codes at enrolment. The codes can be used to log in if the authenticator device is lost. Recovery codes are single-use and rotate after use. A user who exhausts their recovery codes must go through the admin-managed recovery flow.

---

## 4. Role-Based Access Control (RBAC)

### 4.1 The Scale

The RBAC system is one of the most comprehensive in the platform. The numbers:

- **24-25 professional roles.**
- **System / Garage / Branch / Franchise scopes.**
- **38 permission categories.**
- **141+ permission resources.**
- **18+ permission actions.**
- **2,500+ unique permissions** across all 141+ modules.

### 4.2 The Enforcement Layers

RBAC is enforced at four layers:

- **Frontend route protection.** `ProtectedRoute` and `RoleGuard` components prevent unauthorised users from rendering protected routes.
- **Backend middleware.** `requireAuth` and `requireRole(['ROLE_NAME'])` middleware on every protected route.
- **Permission check.** `hasPermission(userId, resource, action, garageId)` for fine-grained permission evaluation.
- **Sidebar filtering.** The sidebar's navigation items are filtered by `roles` and `minPlan` — users do not see navigation items they cannot access.

### 4.3 Branch Scoping

Users can have different roles at different branches via the `userRoleBranch` table. A user might be a Service Advisor at Branch A and a Lead Technician at Branch B. The active role is determined by the active branch context.

### 4.4 The Permission Check

```ts
// Backend route guard
app.patch('/api/job-cards/:id', requireAuth, requireRole(['MANAGER', 'SERVICE_ADVISOR']),
  async (req, res) => {
    // Plus fine-grained permission
    const canEdit = await hasPermission(req.user.id, 'job_card', 'update', req.user.garageId);
    if (!canEdit) return res.status(403).json({ error: 'Forbidden' });
    // ... handler
  }
);
```

### 4.5 Horizontal and Vertical Privilege Escalation

Both classes of privilege escalation are explicitly defended against:

- **Horizontal escalation** (a user accessing another user's data within the same role): every query that touches user-scoped data is filtered by the authenticated user's identifier, not by a client-supplied identifier.
- **Vertical escalation** (a user gaining a higher role's permissions): roles are evaluated server-side on every request; the client cannot change its own role.

---

## 5. The 24-25 Role Catalogue

### 5.1 The Role Inventory

The role catalogue, organised by family:

**Administrative:**
- System Administrator (Super Admin) — SYSTEM scope
- Business Owner — GARAGE scope
- General Manager — GARAGE scope
- Garage Manager — GARAGE scope
- Branch Manager — BRANCH scope

**Service Operations:**
- Service Manager — BRANCH scope
- Service Advisor — BRANCH scope
- Lead Technician — BRANCH scope
- Technician — BRANCH scope
- Apprentice Technician — BRANCH scope

**Finance & Accounting:**
- Finance Manager — GARAGE scope
- Accountant — GARAGE scope

**Inventory & Purchasing:**
- Parts Manager — BRANCH scope
- Inventory Controller — BRANCH scope
- Purchase Agent — BRANCH scope
- Warehouse Manager — GARAGE scope

**HR & Administrative:**
- HR Manager — GARAGE scope
- Receptionist — BRANCH scope
- Call Center Agent — BRANCH scope
- BDC Specialist — BRANCH scope
- Customer Service Representative — BRANCH scope
- Assistant — BRANCH scope

**Quality & Compliance:**
- Compliance Officer — GARAGE scope
- Quality Control Inspector — BRANCH scope

**Specialised:**
- Marketing Manager — GARAGE scope
- Fleet Manager — GARAGE scope
- Data Analyst / Business Analyst — GARAGE scope
- AI Automation Specialist — GARAGE scope
- Customer Success Manager — GARAGE scope
- Franchise Manager — FRANCHISE scope
- Customer — (own data)

### 5.2 The Convenience Role Groups

For programmatic permission checks, several convenience role groups are defined:

| Group | Roles |
|---|---|
| ADMIN | System Administrator, Business Owner |
| MANAGEMENT | GM, Service Manager, Finance Manager, HR Manager, Garage Manager |
| SERVICE_OPERATIONS | Service Manager, Advisor, Lead Tech, Technician, QC |
| FINANCE | Finance Manager, Accountant, Business Owner |
| HR | HR Manager, GM, Business Owner |
| INVENTORY | Parts Manager, Inventory Controller, Purchase Agent, Warehouse Manager |
| CUSTOMER_FACING | Advisor, CSR, Receptionist, Call Center, BDC, CSM |
| ANALYTICS | Data Analyst, Business Owner, GM |
| COMPLIANCE | Compliance Officer, QC Inspector, Finance Manager |
| TECHNOLOGY | AI Specialist, Data Analyst, System Administrator |

### 5.3 Demo Accounts

The platform ships with seeded demo accounts covering the full role catalogue, with passwords `password123` and `Password123!`. Demo accounts are prefixed by role for clarity: `admin@`, `owner@`, `gm@`, `tech@`, `finance@`, `hr@`, `client@`, `agent@`, `marketing@`, `compliance@`, `ai.specialist@`, etc. Demo accounts are explicitly forbidden in production.

---

## 6. Permission Overrides

### 6.1 The Override Model

Beyond the role-based permission baseline, the platform supports **per-user permission overrides**. A user can be granted or denied a specific permission outside their role's normal scope. The override carries an optional expiration time and is tracked in the audit trail.

### 6.2 Use Cases

- A senior technician is temporarily granted invoice-creation permission to cover for a service advisor on leave.
- An accountant is denied a specific export permission for a sensitive financial period.
- A new manager is granted a phase-in subset of manager permissions, with the full set unlocking after a probationary period.

### 6.3 The Audit Trail

Every permission override — grant, modify, revoke — writes to the `action_history` audit log with the change details, the granting user, the affected user, and the expiration. The audit trail is the system of record for "who could do what when".

---

## 7. Mobile-Specific Hardening

### 7.1 Layered Mobile Security

The mobile apps add four mobile-specific security layers on top of the platform's baseline:

| Layer | Implementation |
|---|---|
| Biometric auth | Face ID / Touch ID (iOS) + Fingerprint (Android) for app unlock |
| SSL pinning | Pinned API certificate fingerprint; reject mismatched certificates |
| Encrypted local storage | iOS Data Protection + Android Encrypted Shared Preferences |
| Secure keychain tokens | Refresh tokens in iOS Keychain Services + Android Keystore |

### 7.2 JWT + Refresh

The mobile auth model is JWT + refresh tokens (rather than the session-cookie model used on the web). The short-lived JWT is held in memory; the long-lived refresh token is stored in the secure keychain. On JWT expiry, the refresh token is exchanged transparently for a new JWT without requiring re-authentication.

### 7.3 Mandatory 2FA on Mobile Manager Accounts

Manager accounts are required to use 2FA on mobile in addition to biometric login. The biometric unlocks the app; the 2FA validates that the user actually has the second factor; both must pass.

### 7.4 Session Timeout Warning

A soft session-timeout warning is surfaced before the JWT expires. The user can tap to extend (which exchanges the refresh token for a fresh JWT) or let the session expire and re-authenticate.

---

## 8. Data Layer Security

### 8.1 Database Connection

The database connection enforces TLS via `?ssl=require` in the `DATABASE_URL`. Credentials are in environment variables — never hard-coded, never in source control. The connection is held by the application server; clients never connect directly to PostgreSQL.

### 8.2 SQL Injection Prevention

Every database query uses Drizzle ORM's parameterised query builder. String concatenation for queries is prohibited and would not survive code review.

```ts
// SAFE — Drizzle parameterised
const customer = await db.select().from(customers)
  .where(eq(customers.id, customerId));

// NEVER do this:
// const result = await db.execute(`SELECT * FROM customers WHERE id = '${customerId}'`);
```

### 8.3 Input Validation

Every API endpoint validates its inputs with Zod:

```ts
const createCustomerSchema = z.object({
  name: z.string().min(1).max(255),
  email: z.string().email(),
  phone: z.string().regex(/^\+?[0-9]{8,15}$/),
});

const body = createCustomerSchema.parse(req.body);
```

If the input fails validation, the request is rejected with a 400 before any database query runs. Raw Zod errors are sanitised before being returned to clients to avoid leaking schema details.

### 8.4 File Upload Validation

File uploads are validated on type, size, and content. Photos are limited to a maximum file size; documents have a separate limit. The MIME type is checked against an allowlist and the file content is validated against the claimed type (a file with a `.png` extension but actually a different format will be rejected).

### 8.5 Email and Phone Validation

Email validation uses the standard RFC-compliant regex with additional sanity checks. Phone validation enforces the E.164 format (`+966XXXXXXXXX` for Saudi numbers).

### 8.6 XSS Prevention

React's JSX automatically escapes content, which prevents the bulk of XSS attacks. `dangerouslySetInnerHTML` is forbidden unless the content has been explicitly sanitised. All user input is validated before storage.

### 8.7 Secrets Management

All sensitive configuration is stored exclusively in environment variables / Replit Secrets:

- `DATABASE_URL` — PostgreSQL connection
- `SESSION_SECRET` — Session signing key (32+ characters)
- `AI_INTEGRATIONS_OPENAI_API_KEY` — OpenAI access
- `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER` — SMS
- `STRIPE_SECRET_KEY` — Payment processing
- `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET` — PayPal
- `ZATCA_CERT`, `ZATCA_UNIT_ID`, `ZATCA_OTP` — Saudi e-invoicing

Secrets are never in version control. The `.env.example` template lists the keys without values for developer onboarding.

---

## 9. Application Security

### 9.1 Code Security

- No secrets in version control; `.env` files in `.gitignore`.
- Dependencies regularly updated.
- `npm audit` run as part of CI.
- TypeScript strict mode enabled.
- ESLint security rules enabled.
- Code review on every change.

### 9.2 API Security

- Rate limiting (`express-rate-limit`, 100 requests / 15 minutes per IP) recommended for production.
- Input sanitisation on all endpoints (Zod).
- Error messages do not leak sensitive info.
- Raw Zod errors not exposed to clients.
- API versioning in place.
- CORS configured strictly.

### 9.3 Webhook Signature Verification

Every incoming webhook is verified against the expected signing secret:

- **Stripe** — signature in the `Stripe-Signature` header; verified with `STRIPE_WEBHOOK_SECRET`.
- **PayPal** — IPN message verified via server-side callback to PayPal.
- **Twilio** — signature verified against the Twilio signing secret.

Unverified webhooks are rejected with a 400.

### 9.4 Frontend Security

- React XSS protection (automatic escaping).
- No `dangerouslySetInnerHTML` usage without explicit sanitisation.
- Content Security Policy headers (in production).
- No inline JavaScript in HTML.
- External scripts from trusted sources only.
- Subresource integrity for CDN assets.
- No sensitive data in `localStorage`.
- Session data in secure cookies only.

---

## 10. HTTP Hardening & Security Headers

### 10.1 The Helmet Stack

HTTP hardening uses `helmet` with explicit configuration:

```ts
import helmet from 'helmet';
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
    }
  }
}));
```

### 10.2 The Required Headers

| Header | Value | Purpose |
|---|---|---|
| `X-Content-Type-Options` | `nosniff` | Prevent MIME-type sniffing |
| `X-Frame-Options` | `DENY` | Prevent clickjacking |
| `X-XSS-Protection` | `1; mode=block` | Legacy XSS filter |
| `Strict-Transport-Security` | `max-age=31536000` | Force HTTPS |
| `Content-Security-Policy` | per-route | Restrict resource loading |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Limit referrer leakage |

### 10.3 TLS Everywhere

HTTPS is enforced for every connection. TLS 1.2+ is required. Server-version headers are removed to avoid disclosing the platform stack. Error pages do not expose stack traces in production.

---

## 11. The Audit Trail (`action_history`)

### 11.1 The Schema

The platform-wide audit log lives in the `action_history` table:

```sql
CREATE TABLE action_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  garage_id UUID NOT NULL REFERENCES garages(id),
  user_id UUID REFERENCES users(id),

  action_type VARCHAR(50) NOT NULL,
  entity_type VARCHAR(100) NOT NULL,
  entity_id UUID,

  description TEXT,
  old_values JSONB,
  new_values JSONB,
  metadata JSONB,

  ip_address INET,
  user_agent TEXT,
  session_id VARCHAR(255),

  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  INDEX idx_action_history_garage (garage_id),
  INDEX idx_action_history_user (user_id),
  INDEX idx_action_history_entity (entity_type, entity_id),
  INDEX idx_action_history_date (created_at)
);
```

### 11.2 Tracked Events

**User actions:** `LOGIN`, `LOGOUT`, `CREATE`, `UPDATE`, `DELETE`, `VIEW`, `EXPORT`, `PRINT`.

**System events:** `WORKFLOW_START`, `WORKFLOW_COMPLETE`, `NOTIFICATION_SENT`, `PAYMENT_PROCESSED`, `INTEGRATION_CALL`, `BACKUP_CREATED`, `ERROR`.

### 11.3 The Sensitive Operations

Every sensitive operation writes to the audit log:

- All invoice creation, modification, and voiding.
- Payment processing.
- User role changes.
- Stock adjustments (also written to `inventory_audit_trail`).
- ZATCA submission events.
- Safety incident reports.

### 11.4 Immutability

Audit logs are **immutable** — no DELETE allowed at the schema level. Each entry has a checksum for integrity; sequential ID verification; timestamp validation; foreign-key constraints. Audit-log access is itself audited (the platform tracks who reads the audit log).

### 11.5 Tiered Access

Access to the audit log is tiered by role:

| Role | Access |
|---|---|
| Super Admin | Full access to all logs |
| Garage Admin | Garage-scoped logs only |
| Manager | Department logs only |
| Staff | Own actions only |

### 11.6 The UI

The audit log is exposed at `/action-history` with filtering by date range, user, action type, and entity. Each entity also surfaces a "History" tab showing the timeline of all changes with before/after diff view. Export formats: PDF (formatted for auditors), Excel (filterable), JSON (machine-readable), CSV (data analysis).

### 11.7 Retention

| Data Type | Retention | Reason |
|---|---|---|
| Financial records | 7 years | Tax compliance |
| Customer data | 5 years post-inactive | GDPR / local laws |
| Login history | 2 years | Security audit |
| System events | 1 year | Performance analysis |

### 11.8 Blockchain-Backed Audit (Optional)

For the highest-trust records, SalisAuto offers blockchain-backed audit trails. The standard audit log entry is supplemented with a blockchain record that creates an immutable hash chain. Blockchain-backed entities:

- Vehicle service history
- Smart contracts
- Payment records
- Warranty claims

---

## 12. Multi-Tenant Isolation

### 12.1 The Rule

Every query that touches tenant-specific data **must** include a `garageId` filter:

```ts
// Correct — always filter by garageId
const jobs = await db.select().from(jobCards)
  .where(eq(jobCards.garageId, req.user.garageId));

// Wrong — exposes all garages' data
const jobs = await db.select().from(jobCards);
```

### 12.2 The Enforcement

The rule is enforced through code review and through automated checks. A pull request that introduces a query without the `garageId` filter on a tenant-scoped table is rejected by CI.

### 12.3 The HR Module Note

The HR module currently uses **optional** garage-based filtering — in development mode without `garageId`, it returns all records. **Production deployments must enforce `garageId` for tenant isolation**, and this is flagged as a high-priority action item.

### 12.4 Client Portal Endpoints

Sensitive client-portal endpoints (`/api/vehicles`, `/api/appointments`, `/api/invoices`, `/api/job-cards`) require server-side `customerId` scoping. The current state: vehicles, service reminders, chat, reviews, and signatures are already scoped; appointments, invoices, and job-cards are pending hardening before production.

---

## 13. Monitoring Stack (CloudWatch + GuardDuty)

### 13.1 The Components

The production monitoring stack runs on AWS:

- **AWS CloudWatch** — performance metrics, error logs, API usage tracking.
- **AWS GuardDuty** — automated threat detection, suspicious-activity alerts.
- **Real-time alerting** — critical incidents route to the security team for immediate response.

### 13.2 What CloudWatch Monitors

- Application performance — latency p50/p95/p99 per endpoint.
- Error rates — 4xx and 5xx per endpoint, with thresholds.
- API usage — request volume per integration, per endpoint, per tenant.
- Database performance — query latency, connection pool, replication lag.
- Resource utilisation — CPU, memory, disk, network.

### 13.3 What GuardDuty Monitors

- Anomalous API calls (volume spikes, geographic anomalies).
- Suspicious authentication patterns (impossible-travel, credential-stuffing signatures).
- Suspicious network behaviour (unusual destinations, unusual data volumes).

### 13.4 Alerting Rules

Alerts are tiered:

| Severity | Routing | Examples |
|---|---|---|
| Critical | Pager to on-call security team | Multiple failed admin logins; unexpected DELETE on financial table; GuardDuty high-severity finding |
| High | Slack + email to security team | Sustained error rate spike; webhook signature mismatch flood |
| Medium | Email digest | Sustained latency degradation; isolated suspicious activity |
| Low | Daily report | Minor anomalies for trend analysis |

---

## 14. Incident Response — The 5 Phases

### 14.1 The Formal Process

The incident response process is formalised in five phases:

| Phase | Description | Actions |
|---|---|---|
| **Detection** | Identify potential security incidents | Real-time monitoring, alerts, user reports |
| **Containment** | Prevent the spread of the incident | Isolate affected systems, revoke sessions |
| **Eradication** | Remove the threat from the environment | Clean affected systems, reset credentials |
| **Recovery** | Restore affected services | System revalidation, data recovery |
| **Review** | Post-incident analysis and improvements | Reporting, protocol updates, runbook revisions |

### 14.2 The Suspected-Breach Protocol

The specific protocol for a suspected breach:

1. Immediately revoke all active sessions (clear the `sessions` table).
2. Rotate `SESSION_SECRET` environment variable.
3. Review audit logs for unauthorised access patterns.
4. Reset compromised user passwords.
5. Notify affected users.
6. Document and analyse root cause.
7. Update incident-response runbooks based on lessons learned.

### 14.3 Preparedness

The incident-response capability is held to a preparedness checklist:

- Incident response plan documented.
- Security contact designated.
- Backup restoration tested (regularly).
- Communication plan in place.
- Legal / compliance contacts identified.
- Breach notification procedures (72-hour GDPR/CCPA commitment).
- Post-incident review process.

### 14.4 The 72-Hour Breach Notification

GDPR and CCPA require breach notification within 72 hours. The platform commits to this window. The notification covers: the nature of the breach, the data affected, the actions taken, the remediation plan, and the contact for affected users.

---

## 15. Backup & Disaster Recovery

### 15.1 The Backup Profile

| Backup type | Frequency | Retention |
|---|---|---|
| Incremental | Daily | 1 year with monthly snapshots |
| Full | Weekly | Retained for archival |
| Failover | Continuous | Immediate activation on failure |

### 15.2 The DR Targets

- **RTO (Recovery Time Objective): 2 hours** — the time from a major incident to restored service.
- **RPO (Recovery Point Objective): max 24 hours** — the maximum tolerable data loss measured backward from the incident.

The platform documentation publishes a tighter 15-minute RPO target for the production tier; the 24-hour figure is the worst-case upper bound.

### 15.3 The Storage

Backups are stored on AWS S3 with versioning enabled and multi-zone deployment. Versioning means that even if a backup file is corrupted or overwritten in error, the previous version is recoverable. Multi-zone deployment means that the loss of a single AWS Availability Zone does not lose the backup.

### 15.4 The Failover

Continuous failover is in place — a hot standby that takes over within seconds of a primary failure. The failover is automatic for infrastructure failures; for data corruption requiring point-in-time recovery, the manual restore procedure applies.

### 15.5 Backup Testing

The backup restoration is tested regularly. A backup that cannot be restored is not a backup. The platform's quarterly internal audit includes a restoration test against a recent backup file.

---

## 16. Compliance Matrix (GDPR / CCPA / ZATCA)

### 16.1 The Regulatory Surface

The platform tracks compliance across multiple regulatory regimes:

| Regulation | Feature Coverage |
|---|---|
| **GDPR** | Data access logs, deletion tracking, 72-hour breach notification, data export, consent management |
| **CCPA** | Same as GDPR plus California-specific opt-out flow |
| **ZATCA** | Invoice audit trail, e-invoicing logs, Phase 1/Phase 2 cryptographic stamping |
| **SOX** | Financial transaction history, audit-trail immutability |
| **PCI-DSS** | Payment data access logs; Stripe handles all card data |
| **Saudi Data & AI Authority** | In-region processing, breach notification, consent |

### 16.2 GDPR / CCPA Specifics

The GDPR / CCPA compliance posture covers:

- **Right to access** — customers can export their data via the customer portal.
- **Right to deletion** — customers can request deletion; the platform tracks the deletion with an audit-log entry.
- **Right to rectification** — customers can correct their own data via the portal.
- **Consent management** — explicit consent captured at registration; granular consent for AI training, marketing, etc.
- **Data minimisation** — only the data needed for the service is collected.
- **72-hour breach notification.**

### 16.3 PCI-DSS

The platform is PCI-DSS compliant by architectural design — Stripe handles all card data; SalisAuto never touches raw card numbers, holder names, expiry dates, or CVV codes. The platform's PCI obligation is therefore limited to ensuring that the Stripe integration is correctly configured and that payment-related audit logs are maintained.

### 16.4 The Saudi Posture

For Saudi deployments, data residency is in-region (PostgreSQL hosted in-region with in-region backups). The Saudi Data & AI Authority's requirements are tracked alongside ZATCA compliance.

---

## 17. Employee Security Training

### 17.1 The Training Cadence

| Training type | Frequency | Audience |
|---|---|---|
| Security best practices | Annually | All employees |
| Role-specific training | Biannually | Developers, support, data handlers |
| Phishing simulations | Quarterly | All employees |
| Policy acknowledgment | Quarterly | All employees |

### 17.2 The Annual Best-Practices Module

The annual module covers the universal security topics: strong passwords, recognising phishing, secure communication, physical security, incident reporting. Every employee completes the module; completion is tracked and reported.

### 17.3 Role-Specific Training

- **Developers** — secure coding practices, OWASP Top 10, the platform's specific patterns (Zod validation, RBAC enforcement, audit logging).
- **Support staff** — handling customer PII, recognising social-engineering attempts, escalation paths.
- **Data handlers** — data classification, retention policies, deletion procedures.

### 17.4 Phishing Simulations

Quarterly phishing simulations send fake phishing emails to employees. Employees who fall for the simulation are routed through a brief remediation training. The aggregate results inform the security team about which attack vectors need more attention in the next training cycle.

### 17.5 Policy Acknowledgment

Quarterly policy acknowledgment — every employee re-confirms that they have read and understood the current security policies, the acceptable-use policy, and the incident-reporting policy.

---

## 18. OWASP Top 10 Status

The platform tracks its status against the OWASP Top 10 (2021):

| Risk | Status | Notes |
|---|---|---|
| A01 — Broken Access Control | Mitigated | RBAC enforced at frontend and backend; multi-tenant isolation |
| A02 — Cryptographic Failures | Mitigated | HTTPS everywhere, bcrypt password hashing |
| A03 — Injection | Mitigated | Drizzle ORM parameterised queries, Zod validation |
| A04 — Insecure Design | Under review | Architectural review ongoing |
| A05 — Security Misconfiguration | Hardening needed | Some headers (CSP) still being finalised in production |
| A06 — Vulnerable Components | Mitigated | `npm audit` in CI |
| A07 — Authentication Failures | Mitigated | bcrypt, secure sessions, 2FA |
| A08 — Software / Data Integrity | Mitigated | Webhook signature verification, immutable audit log |
| A09 — Logging Failures | Enhancement | Logging enhancements in progress |
| A10 — SSRF | Mitigated | No user-controlled URLs in server-side fetches |

### 18.1 The Action Items

The current high-priority action items (next quarter):

- Implement rate limiting at the API gateway.
- Add CSRF protection (CSRF-token cookie + header validation).
- Configure CSP headers in production.
- Implement mandatory 2FA for all admin and manager accounts.
- Enhance logging and monitoring (A09 hardening).
- Complete server-side scoping for the remaining client-portal endpoints (appointments, invoices, job-cards).

### 18.2 The Medium-Priority Items

- Penetration testing (annual cadence).
- Data encryption at rest (currently in transit only).
- Advanced threat detection.
- Security-awareness training expansion.

### 18.3 The Long-Term Items

- Bug-bounty program.
- Security certifications (ISO 27001 evaluation).
- Third-party security audit beyond the annual GDPR/CCPA review.
- Advanced DDoS protection.

---

## 19. Cross-References

- **Topic 04 — Platform Architecture.** Covers the `/api/*` surface that the RBAC middleware protects.
- **Topic 07 — AI & Automation.** Covers the AI-specific audit-trail integration and the human-in-the-loop guarantees.
- **Topic 09 — Saudi Localization.** Covers the ZATCA compliance posture and the Saudi Data & AI Authority requirements.
- **Topic 10 — Integrations.** Covers the webhook signature verification across Stripe, PayPal, and Twilio.
- **Topic 11 — Mobile Apps.** Covers the mobile-specific hardening (biometric, SSL pinning, secure keychain, encrypted local storage).
- **Topic 13 — The 24 Roles.** Goes deeper on the role catalogue and the permission scopes.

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

- `_ORGANIZED/security_compliance/security_audit_and_hardening.md` — Master security audit checklist, audit trail schema, incident response phases, monitoring stack, backup profile, OWASP Top 10 status (v14.0.0).
- `_ORGANIZED/security_compliance/authentication_and_rbac.md` — Authentication system, 24-25 role catalogue, RBAC enforcement, permission overrides, demo credentials (v2.0 post-Replit-Auth migration).

## Audiences

- **Security engineers and CISO-level reviewers** preparing audits — for the full defence-in-depth model, the audit trail schema, the incident response process, and the OWASP Top 10 status.
- **DevOps / SRE leads** owning monitoring and DR — for the CloudWatch + GuardDuty stack, the 5-phase incident response, the backup profile with RTO 2 hours / RPO 24 hours, and the multi-zone S3 deployment.
- **Compliance officers** managing GDPR / CCPA / ZATCA evidence bundles — for the compliance matrix, the 72-hour breach notification, the data retention policy, and the regulatory feature coverage.
- **Backend engineers** implementing RBAC middleware and customer-scoped endpoints — for the enforcement patterns, the convenience role groups, the multi-tenant isolation rule, and the client-portal hardening action items.
