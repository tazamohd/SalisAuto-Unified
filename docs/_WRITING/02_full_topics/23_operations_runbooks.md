# Operations Runbooks

## Executive Summary

The SalisAuto operations runbooks codify the platform's production contract — how it gets deployed, how it gets monitored, how it gets backed up, and how it gets released. Four master documents anchor the runbook set: a deployment guide spanning Replit (primary), Docker, Render, Railway, and Neon serverless Postgres, with custom domain setup wired through a single DNS CNAME plus an automatically-issued SSL certificate; a monitoring and logging guide that combines Replit's built-in CPU/memory/network metrics with a planned three-phase upgrade through Winston structured logging, Sentry error tracking, and centralized log aggregation; a backup and recovery procedure built on Neon continuous point-in-time recovery plus daily manual exports, with documented RTO (1–2 hours for full failure, 15–30 minutes for recent data loss) and RPO (under 1 minute on PITR); and a chronological release notes document tracking 30+ versions between v0.1.0 (October 2024) and v14.0.0 (March 2026), with the v10.0.0 / v1.0.0 production milestone in November 2025 delivering 151+ modules, 290+ tables, 24 roles, and 174 UI pages. The 99.5% uptime target, the 10-year ZATCA financial-record retention rule, and the five-category KPI framework (Adoption, Operational, Satisfaction, Financial, Platform Health) together define the platform's operational contract.

## Table of Contents

1. Deployment Guide
2. Environment Configuration and Secrets
3. Database Management and Seeding
4. Health Checks and Verification
5. Custom Domain Setup
6. Monitoring and Logging
7. KPI Framework (5 Categories)
8. Backup and Disaster Recovery
9. Release Notes Chronology
10. Performance Optimization
11. Incident Response
12. Cross-References and Sources

## 1. Deployment Guide

SalisAuto is a Node.js + React full-stack application. The Express API and Vite-built React frontend run as a single Node process on port 5000 by default. The deployment surface spans five supported targets, with Replit as the primary production target.

### 1.1 Local Development Bootstrap

The canonical local-development sequence:

```bash
git clone <repo-url> && cd SLIS-GMS
npm install
cp .env.example .env
# Edit .env: set DATABASE_URL and SESSION_SECRET at minimum
npm run db:push
npm run db:seed
npm run dev
# App: http://localhost:5000
```

The repository ships `embedded-postgres` as a dev dependency, so a developer can boot a fully working local instance without installing PostgreSQL separately. Data persists in `./pg-data/` across restarts.

### 1.2 Replit (Primary Production Target)

The Replit deployment is the path of least resistance for production. The five-step deployment:

1. Open Replit Secrets, add all required environment variables.
2. Push schema: `npm run db:push`.
3. Verify build: `npm run build`.
4. Click Publish / Deploy. Choose Reserved VM or Autoscale. Configure custom domain (optional). Enable always-on for 24/7 production.
5. Verify the app is available at `https://[repl-name].replit.app` and that `curl https://your-domain.replit.app/api/health` returns `{"status":"ok"}`.

### 1.3 Docker

Docker is the path for self-hosted production. A single-container deploy against an external Postgres:

```bash
docker build -t slis-gms .
docker run -p 5000:5000 \
  -e DATABASE_URL="postgresql://user:pass@host:5432/slis_gms" \
  -e SESSION_SECRET="your-random-64-char-string" \
  -e NODE_ENV=production \
  slis-gms
```

Docker Compose ships with Postgres 16 plus a healthcheck. The app waits for DB readiness before starting. After first start, `docker-compose exec app sh` followed by `npm run db:push && npm run db:seed`.

### 1.4 Render

The repository includes `render.yaml` for Blueprint deploys. Render auto-provisions the web service (`slis-gms`) plus a PostgreSQL DB (`slis-gms-db`). After deploy, use Render Shell to run `npm run db:push && npm run db:seed`.

### 1.5 Railway

The repository includes `railway.json` with the Nixpacks builder and a `/api/health` healthcheck. Bootstrap:

```bash
npm install -g @railway/cli
railway login
railway init
railway add --plugin postgresql
railway variables set SESSION_SECRET="your-random-64-char-string"
railway up
railway run npm run db:push
railway run npm run db:seed
```

### 1.6 Neon (Recommended Staging/Production DB)

Neon serverless Postgres is the recommended DB layer because `server/db.ts` auto-detects Neon URLs and uses the serverless WebSocket driver, which scales transparently. Branching in Neon lets a team clone the production schema and data instantly for a staging branch — a workflow that's prohibitively expensive on traditional Postgres providers.

### 1.7 Vercel — Not Recommended

Vercel is optimized for serverless and edge functions and does not natively support a long-running Express server. The runbook explicitly recommends against it; if Vercel is required, the path is to deploy the Vite frontend on Vercel and host the Express API separately.

### 1.8 Deployment Target Summary

```
+-------------+----------------+-------------+------------------+
| Target      | Primary use    | DB option   | Always-on?       |
+-------------+----------------+-------------+------------------+
| Replit      | Production     | Neon (auto) | Yes (Reserved VM)|
| Docker      | Self-hosted    | External PG | Yes              |
| Render      | Production     | Render PG   | Yes (Blueprint)  |
| Railway     | Production     | Railway PG  | Yes              |
| Neon        | DB only        | -           | -                |
| Vercel      | Not supported  | -           | -                |
+-------------+----------------+-------------+------------------+
```

## 2. Environment Configuration and Secrets

The platform's environment variable contract is intentionally minimal. Only two variables are required; every other integration is optional and degrades gracefully when unset.

### 2.1 Required Variables

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `SESSION_SECRET` | Random 32+ char string (64+ preferred) for signing session cookies |

### 2.2 Optional Integration Variables

The full integration surface:

| Variable | Integration |
|---|---|
| `NODE_ENV` | `development` / `production` |
| `PORT` | Server port (default 5000) |
| `APP_URL` | Public URL for callbacks/links |
| `CORS_ORIGIN` | Allowed CORS origin in production |
| `AUTH_BYPASS` | Skip auth (DEV ONLY) |
| `STRIPE_SECRET_KEY` / `STRIPE_PUBLISHABLE_KEY` | Payment processing |
| `PAYPAL_CLIENT_ID` / `PAYPAL_CLIENT_SECRET` | PayPal payments |
| `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_PHONE_NUMBER` | SMS/WhatsApp |
| `OPENAI_API_KEY` | AI features (chatbot, sentiment, etc.) |
| `AI_INTEGRATIONS_OPENAI_BASE_URL` / `AI_INTEGRATIONS_OPENAI_API_KEY` | Custom OpenAI-compatible endpoint |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google APIs (Calendar, Gmail) |
| `GETRESPONSE_API_KEY` | Email marketing |
| `TECDOC_API_URL` / `TECDOC_API_KEY` | TecDoc parts catalog |
| `ZATCA_API_URL` / `ZATCA_CSID` | ZATCA e-invoicing (Saudi tax) |

### 2.3 Secrets Management

In production, secrets live in the deployment platform's secret manager — Replit Secrets, Render Environment, Railway Variables, or Docker secret files. The runbook prohibits hardcoded secrets in code, mandates a strong `SESSION_SECRET` (32+ characters, 64+ preferred), and requires the `AUTH_BYPASS` flag to be unset or false in production.

### 2.4 Pre-Deployment Checklist

The pre-deployment checklist that every release goes through:

- All required environment variables configured in the secret manager
- `AUTH_BYPASS` removed or set to `false`
- Strong `SESSION_SECRET` (32+ random chars)
- `NODE_ENV=production`
- No hardcoded secrets in code
- Test credentials changed or removed
- Database provisioned (Neon recommended)
- `npm run db:push` executed against production DB
- Initial seed run if needed
- Backup created before deploy
- HTTPS enabled (automatic on Replit)
- Secure cookie flags set
- All tests pass (`npm test`)
- No LSP/TypeScript errors (`npm run check`)
- Build succeeds (`npm run build`)
- Critical user flows tested

## 3. Database Management and Seeding

### 3.1 Schema Migrations

Schema management uses Drizzle. The relevant commands:

```bash
npm run db:push       # Push Drizzle schema to DB
npm run db:generate   # Generate migration files
npm run db:studio     # Open Drizzle Studio
npm run db:verify     # Verify tables exist
```

In production, `db:push` is run once at deploy time. For zero-downtime schema changes against a live database, the practice is to generate migrations (`db:generate`), review them, and apply them through a controlled migration tool.

### 3.2 Data Seeding (`npm run db:seed`)

`npm run db:seed` populates the database with the demo data set used for training, sales demos, and development:

- 141+ modules wired up across the navigation
- 6,250+ sample records — customers, vehicles, job cards, invoices, parts, transactions
- 70 staff users distributed across 24 professional roles
- 200 customer accounts for portal testing
- 35+ stock images for vehicles, parts, and facilities
- Sample inventory with 15% Saudi VAT applied
- Sample garages and branches

The seed is idempotent in the sense that it can be re-run on a fresh schema to reset the demo state. It is not destructive against production data — production deployments typically skip the seed step entirely, or run it once at first deploy.

### 3.3 Default Seeded Credentials

| Role | Email | Password |
|---|---|---|
| Admin | `admin@slis.sa` | `admin123` |
| Admin (alt) | `admin@salisauto.com` | `admin123` |
| Technician | `tech@salisauto.com` | `tech123` |

Production deployments rotate these immediately on first login.

## 4. Health Checks and Verification

The platform exposes four endpoints for health verification:

| Endpoint | Purpose | Expected response |
|---|---|---|
| `GET /api/health` | Basic health + uptime + version | `{"status":"ok"}` |
| `GET /api/health/ready` | DB connectivity check | `{"ready":true,"db":"connected"}` |
| `GET /api/health/live` | Liveness probe | `{"alive":true}` |
| `GET /openapi.json` | API spec (server-up check) | OpenAPI 3.0 JSON |

For uptime monitoring (UptimeRobot, Pingdom), the recommended configuration is to ping `/api/health` every 5 minutes with a 30-second timeout, expecting a 200 response.

### 4.1 Post-Deployment Verification Checklist

After every production deploy:

- App accessible at production URL
- User login works (admin + test credentials)
- Database connections stable
- `/api/health` returns 200
- Payment processing functional (Stripe / PayPal)
- SMS notifications sending (Twilio)
- Email delivery working (Gmail / SMTP)
- AI features operational (OpenAI key valid)
- Mobile portals accessible
- No console errors
- Acceptable performance metrics (<2s page load, <500ms API)
- Backup verified
- Monitoring active

## 5. Custom Domain Setup

Custom domain setup on Replit is intentionally simple: two DNS records, automatic DNS verification, automatic SSL issuance.

### 5.1 Step-by-Step

```
1. Click Publish on the Replit app.
2. Deployments -> Settings -> "Link a domain".
3. Enter your domain (e.g. salisauto.net).
4. Copy the two DNS records Replit generates:
     A    @  [Replit IP]      TTL 3600
     TXT  @  [Verification]   TTL 3600
5. Add records at your registrar (GoDaddy / Namecheap / Cloudflare / ...).
   - For Cloudflare: keep proxy as "DNS only" (gray cloud) during verification.
6. Wait for DNS propagation: 15 min - 48 h, usually 15-30 min.
   Verify at https://dnschecker.org.
7. Refresh Replit Deployments page until domain shows "Verified".
8. Test https://your-domain/ and key paths.
```

### 5.2 Subdomain Mapping (Optional)

For tenants that want different subdomains for different portals:

| Subdomain | Purpose |
|---|---|
| `customers.salisauto.net` | Customer Portal |
| `tech.salisauto.net` | Technician Portal |
| `admin.salisauto.net` | Admin Dashboard |
| `app.salisauto.net` | Mobile App |

Each subdomain is added in Replit's deployment settings with its own A record at the registrar.

### 5.3 SSL and HTTPS

SSL certificates are auto-issued by Replit after DNS verification, typically within 15–30 minutes. HTTP → HTTPS redirects are automatic. HSTS headers are active. Auto-renewal is automatic.

### 5.4 Timeline

| Step | Time |
|---|---|
| Add DNS records | 5 min |
| DNS propagation | 15 min – 48 h (usually 30 min) |
| Domain verification | Auto after DNS |
| SSL cert issued | 15–30 min after verification |
| **Total** | **1–48 h** |

### 5.5 Cost

- Replit custom domain: free
- Domain registration: ~$10–15/year at the registrar
- SSL certificate: free (Replit auto-issues)
- DNS management: free

## 6. Monitoring and Logging

The platform's monitoring story has three phases: today's baseline (Replit built-in metrics), the immediate upgrade (Winston structured logging plus Sentry), and the medium-term centralized observability stack.

### 6.1 Current Setup — Replit Built-In

Replit's metrics dashboard surfaces CPU usage, memory usage, network traffic, deployment status, and workflow status. Access is at the Repl's Metrics tab.

### 6.2 Alert Thresholds

| Metric | Normal | Alert |
|---|---|---|
| CPU usage | 10–40% | >80% |
| Memory usage | 200–500 MB | >800 MB |
| Response time | <200 ms | >1000 ms |
| Error rate | <0.1% | >1% |
| Active connections | 10–50 | >100 |

### 6.3 Logging Discipline

The runbook prescribes hard rules about what to log and what not to log.

DO log:

- API requests (method, path, status, duration)
- Auth events (login, logout, failures)
- Database errors
- External API failures
- Security events (failed auth, permission denied)
- Business logic errors
- Performance bottlenecks

DON'T log:

- Passwords or credentials
- API keys or secrets
- Credit card numbers
- Personal sensitive data (national IDs, etc.)
- Session tokens
- Full request bodies containing sensitive data

### 6.4 Structured Log Format

The recommended Winston JSON format:

```json
{
  "timestamp": "2025-11-03T14:30:00Z",
  "level": "error",
  "message": "Database connection failed",
  "context": {
    "userId": "uuid-here",
    "requestId": "req-123",
    "endpoint": "/api/customers",
    "error": "Connection timeout"
  }
}
```

### 6.5 Severity Tiers

- **Critical (immediate page):** app down, DB connection lost, error rate >5%, payment processing failures, security breach detected.
- **Warning (monitor):** error rate >1%, slow response >1 s, memory usage >80%, DB connection pool exhausted, disk space <10%.
- **Info:** deployment completed, daily backup completed, scheduled maintenance.

### 6.6 Three-Phase Upgrade Plan

Phase 1 (immediate):

- Set up structured logging (Winston)
- Implement `/api/health` endpoint (done)
- Configure error tracking (Sentry)

Phase 2 (Month 1):

- Set up external monitoring (UptimeRobot)
- Create performance dashboard
- Configure alerts

Phase 3 (Month 2):

- Implement log aggregation (CloudWatch, Datadog, or Loggly)
- Set up APM (New Relic or equivalent)
- Create per-incident runbooks

### 6.7 Log Rotation

Winston Daily Rotate File handles rotation:

```typescript
const transport = new winston.transports.DailyRotateFile({
  filename: 'application-%DATE%.log',
  datePattern: 'YYYY-MM-DD',
  maxSize: '20m',
  maxFiles: '14d'
});
```

Centralized log destinations retention: 30–90 days.

## 7. KPI Framework (5 Categories)

The platform tracks operational health through a five-category KPI framework. Each category has a defined set of metrics with target values used in monthly reviews.

### 7.1 Category 1 — User Adoption and Engagement

| Metric | Target |
|---|---|
| New User Sign-Ups | Monthly growth of 10% |
| Onboarding Completion Rate | 90% within first week |
| Daily Active Users (DAU) | 60% of registered |
| Monthly Active Users (MAU) | 80% of registered |
| User Retention Rate | 85% over 3 months |
| Feature Adoption Rate | 70% within 3 months |
| Time Spent on Platform | >20 minutes per visit |

### 7.2 Category 2 — Operational Efficiency

| Metric | Target |
|---|---|
| Job Order Turnaround Time | Under 24 hours |
| Inventory Accuracy | >95% |
| Automated Reorder Rate | 85% |
| Fleet Maintenance Compliance | 90% |
| System Uptime | 99.5% |
| Avg Support Response Time | <4 hours |
| Avg Support Resolution Time | <8 hours |

### 7.3 Category 3 — Customer Satisfaction

| Metric | Target |
|---|---|
| CSAT | ≥85% |
| NPS | +50 |
| Feature Feedback Score | 4.5/5 |
| User Churn Rate | <5% per month |
| Feedback Completion Rate | 60% survey participation |
| Support Ticket Reopen Rate | <10% |

### 7.4 Category 4 — Financial Performance

| Metric | Target |
|---|---|
| Monthly Recurring Revenue (MRR) | +10% MoM growth |
| Customer Acquisition Cost (CAC) | Under $200 |
| Customer Lifetime Value (CLTV) | $2,000 |
| CLTV : CAC | 10:1 |
| Net Profit Margin | 25% by end Year 3 |
| Churned Revenue | <3% of MRR |

### 7.5 Category 5 — Platform Health and Security

| Metric | Target |
|---|---|
| System Uptime | 99.5% |
| Response Time for Core Features | <2 seconds |
| Incident Response Time | <1 hour |
| Bug Resolution Rate | 95% within 24h |
| Data Backup Success Rate | 100% |
| Data Security Compliance | 100% (GDPR, CCPA, PCI-DSS) |
| System Alert Frequency | <5 critical alerts/month |

### 7.6 Dashboard Structure

```
+----------------------------------------------------+
| EXECUTIVE DASHBOARD (top-level)                    |
| MRR | CSAT | Uptime                                |
+----------------------------------------------------+
| Detailed KPI panels by category:                   |
|   Adoption | Operations | Satisfaction |           |
|   Financial | Platform Health                      |
+----------------------------------------------------+
| Interactive features:                              |
|   Time filtering, segmentation, goal tracking      |
|   Visualizations: line, bar, gauge, heatmap        |
|   Alerts: automated thresholds, team notifications |
+----------------------------------------------------+
```

## 8. Backup and Disaster Recovery

The backup strategy is layered across three storage tiers and is tested quarterly to validate the documented recovery objectives.

### 8.1 Backup Schedule

| Type | Frequency | Retention | Owner |
|---|---|---|---|
| Continuous (Neon PITR) | Real-time | 7–30 days | Automatic |
| Daily Manual | Daily | 90 days | DevOps |
| Weekly Archive | Weekly | 1 year | Admin |
| Monthly Archive | Monthly | 3 years | Compliance |
| Pre-Migration | As needed | Until verified | DevOps |

### 8.2 Storage Tiers

1. **Primary:** Neon automatic backups (AES-256 at rest).
2. **Secondary:** Manual `pg_dump` exports to AWS S3 or Google Cloud Storage.
3. **Tertiary:** Local encrypted storage for high-value snapshots.

### 8.3 Recovery Objectives

| Scenario | RTO | RPO |
|---|---|---|
| Recent data loss (within PITR window) | 15–30 min | <1 min |
| Complete database failure | 1–2 h | Last backup (<24 h) |
| Partial corruption | 30 min – 1 h | Last backup |
| Accidental deletion | 15–30 min | Real-time (via audit logs) |
| Replit platform failure | 4–8 h | Latest backup |
| Region failure | 2–4 h | Latest backup |

### 8.4 Recovery Procedures

**Scenario 1 — Recent data loss (Neon PITR):**

1. Identify the recovery point — the exact time before loss.
2. In Neon dashboard → Backups & Recovery → Point-in-time Recovery, select the timestamp and restore to a new branch (5–10 min).
3. Update the app's `DATABASE_URL` to point at the new branch, restart.
4. Verify data integrity, confirm app connects, test critical functions, notify users.

**Scenario 2 — Complete database failure:**

1. Assess via Neon status dashboard, rule out a transient connection issue.
2. Provision a new database (Neon dashboard or CLI).
3. Restore: `psql $NEW_DATABASE_URL < backup_latest.sql` or Neon PITR to the latest timestamp.
4. Update app's `DATABASE_URL` in Replit Secrets, restart workflow.
5. Verify table counts, FK constraints, app functions.

**Scenario 3 — Partial corruption:**

1. Identify affected tables.
2. Restore specific tables: `pg_restore -t customers -t vehicles backup_latest.sql | psql $DATABASE_URL`.
3. Verify with `SELECT COUNT(*)` against expectations.

**Scenario 4 — Accidental deletion:**

1. Stop further damage — identify the source, prevent more operations.
2. PITR to a pre-deletion timestamp on a temporary branch.
3. Export deleted records: `psql $TEMP_DB_URL -c "COPY (SELECT * FROM customers WHERE id IN (...)) TO STDOUT" > deleted.csv`.
4. Import to production.
5. Audit-log check to confirm the recovered scope matches what was deleted.

### 8.5 Backup Architecture Diagram

```
+----------------------------------------+
|  PRIMARY: Neon continuous PITR         |
|  AES-256 at rest, 7-30 day retention   |
+----------------------------------------+
                  |
                  v
+----------------------------------------+
|  SECONDARY: Daily pg_dump -> S3/GCS    |
|  90-day retention, compressed          |
+----------------------------------------+
                  |
                  v
+----------------------------------------+
|  TERTIARY: Weekly + Monthly archives   |
|  1-year + 3-year retention             |
|  Encrypted local storage               |
+----------------------------------------+
                  |
                  v
+----------------------------------------+
|  COMPLIANCE: 10 years for ZATCA        |
|  financial records (Saudi VAT law)     |
+----------------------------------------+
```

### 8.6 Quarterly Drill

On the first Monday of each quarter, the DevOps team runs the full backup-and-recovery drill:

1. Restore the latest automatic backup to a test database.
2. Verify table count matches production.
3. Verify row counts match production.
4. Test application connection against the restored DB.
5. Run sample queries.
6. Time the full restoration and document achieved RTO vs target.
7. Checksum verification, FK constraint validation, orphan check.

Test report template:

```
Date: [Date]
Tested By: [Name]
Backup Date: [Timestamp]
Restore Duration: [Minutes]
Data Integrity: [Pass / Fail]
Issues: [Description]
```

### 8.7 DR Team Roles

| Role | Responsibility |
|---|---|
| Incident Commander | Owns the incident, coordinates response |
| Database Lead | Executes recovery procedures |
| Application Lead | Verifies app functionality after restore |
| Communications Lead | Notifies stakeholders, posts status updates |

### 8.8 Saudi Retention Compliance

The runbook explicitly codifies the ZATCA 10-year retention rule for financial records. This is non-negotiable for Saudi tenants and the backup retention policy is built to satisfy it: monthly archives extend to 3 years, with cold-storage archives extending the relevant financial tables to 10 years.

## 9. Release Notes Chronology

The platform's release history spans 30+ versions from v0.1.0 (October 2024) through v14.0.0 (March 2026). Two version schemes coexist — a major-version scheme (v1.0.0 → v14.0.0) tracking platform phases, and a legacy 0.x scheme used in earlier documentation.

### 9.1 Production Milestone — v10.0.0 / v1.0.0 (November 2025)

The November 2025 release was the production milestone. It shipped:

- 151+ comprehensive modules across 14 phases
- 290+ database tables with full referential integrity
- 24 professional roles with granular permissions
- 174 UI pages with consistent design system
- 70 staff users seeded across departments
- Quick Actions System — 19 actions via Ctrl/Cmd+K (8 core + 6 AI + 5 Customer Portal)
- Design System Overhaul — 7 page archetype wrappers, 138 pages migrated, dark theme, WCAG 2.1 AA
- Navigation Reorganization — 18 workflow-based navigation groups, 100+ routes

### 9.2 Current Version — v14.0.0 (March 2026)

The current release ships eight headline features:

- **Real-Time Service Bay Occupancy Dashboard** — WebSocket-powered live bay monitoring with transactional row locking
- **Automated Inventory Reordering** — AI-driven demand forecasting with auto-generated purchase orders
- **Customer Loyalty Program** — Tiered rewards (Bronze/Silver/Gold/Platinum) with points engine
- **Interactive Workshop Calendar** — Drag-and-drop scheduling using react-big-calendar plus @dnd-kit
- **AR Overlay for Mechanics (Phase 2)** — Enhanced AR overlays for live repair guidance
- **Predictive Demand Forecasting** — ML model for 30/90-day parts demand
- **Customer LTV Analysis** — Lifetime value analytics with churn prediction
- **Business Heat Maps** — Temporal and geographic performance visualization

Technical improvements in v14: WebSocket connection for real-time bay dashboard, chat, and notifications; transactional row locking in `startBaySession` to prevent race conditions; new Phase 14 tables (`serviceBays`, `inventoryReorderRules`, `demandForecasts`, `loyaltyPrograms`, `workshopCalendarEvents`).

### 9.3 Recent Major Releases

| Version | Month | Headline |
|---|---|---|
| v14.0.0 | March 2026 | Real-time bay dashboard, auto reordering, loyalty, workshop calendar |
| v13.0.0 | February 2026 | Franchise Command Center, globalization, multi-location |
| v12.0.0 | January 2026 | IoT, AR/VR, blockchain, drone, edge, quantum, sustainability |
| v11.0.0 | December 2025 | Marketing Hub, automation, GMB, loyalty Phase 1, video |
| v10.0.0 | November 2025 | Client Portal, mobile apps, public tracking — PRODUCTION |
| v9.0.0 | October 2025 | B2B Parts Network, Purchase Agent Portal, Vendor Portal |
| v8.0.0 | September 2025 | ZATCA e-invoicing, Arabic/RTL, Saudi compliance |
| v7.0.0 | August 2025 | AI suite (chatbot, predictive maintenance, voice) |
| v6.0.0 | July 2025 | HR Management, payroll, LMS, wearables |
| v5.0.0 | June 2025 | Accounting (GL, P&L, BS, AR/AP, budget) |
| v4.0.0 | May 2025 | Technician Portal, time clock, leaderboards |
| v3.0.0 | April 2025 | Parts Catalog, inventory, PO, suppliers |
| v2.0.0 | March 2025 | Vehicle registration, service history, fleet |
| v1.0.0 | February 2025 | Auth, RBAC, job cards, invoicing (initial) |

### 9.4 Legacy 0.x Releases

The legacy 0.x scheme covers the project's pre-production phase from October 2024 through October 2025:

| Version | Month | Highlight |
|---|---|---|
| v0.13.0 | October 2025 | Phase 13 operational modules |
| v0.12.0 | September 2025 | Mobile web apps, comprehensive RBAC |
| v0.11.0 | August 2025 | AI & Blockchain |
| v0.10.0 | July 2025 | Customer Experience enhancements |
| v0.9.0 | June 2025 | Saudi Arabia compliance |
| v0.8.0 | May 2025 | Mobile API foundation |
| v0.7.0 | April 2025 | Advanced analytics |
| v0.6.0 | March 2025 | Hardware integrations |
| v0.5.0 | February 2025 | Operations expansion |
| v0.4.0 | January 2025 | Enterprise features |
| v0.3.0 | December 2024 | Core modules |
| v0.2.0 | November 2024 | Foundation |
| v0.1.0 | October 2024 | Project scaffolding |

### 9.5 Upgrade Notes

Upgrades to a new major version typically require:

1. Run database migrations: `npm run db:push`
2. Re-seed if applicable: `npm run db:seed`
3. Clear browser cache for new UI assets
4. Review RBAC settings if new roles are introduced

The v1.0.0 release shipped with no breaking changes (fully backward compatible). Most major releases preserve backward compatibility at the database and API levels.

## 10. Performance Optimization

### 10.1 Database Connection Pool

The production connection pool configuration:

```typescript
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});
```

### 10.2 Frontend Optimization

Vite handles these automatically:

- Code splitting by route
- Tree shaking
- Asset optimization and gzip compression
- Lazy loading

### 10.3 Caching

- Static assets: 1 year cache (with content hash)
- API responses: no cache or short TTL
- Optional: Redis for expensive query caching

### 10.4 Rate Limiting

```typescript
import rateLimit from 'express-rate-limit';
const limiter = rateLimit({ windowMs: 15*60*1000, max: 100 });
app.use('/api/', limiter);
```

### 10.5 Optimization Checklist

- DB indexes on foreign keys
- Query result caching
- API response caching
- Image optimization (covered by Vite asset pipeline)
- Frontend code splitting (Vite default)
- Lazy-loaded components
- DB connection pooling (configured above)
- CDN for static assets
- Background sync for offline mobile flows

### 10.6 Scaling Guidance

| Scenario | Recommendation |
|---|---|
| <50 concurrent users | Single instance (Replit default) |
| 50–200 concurrent users | Upgrade Replit Reserved VM |
| 200+ concurrent users | Microservices + load balancer |
| Read-heavy workload | Neon read replicas |
| Real-time at scale | Redis for WebSocket state |
| Large parts catalog | Elasticsearch for search |

## 11. Incident Response

### 11.1 During Incidents

1. Check `/api/health` endpoint.
2. Review error logs (last 15 min).
3. Check database connections.
4. Verify external services (Stripe, Twilio, OpenAI).
5. Check resource usage (CPU, memory).
6. Review recent deployments — most incidents correlate with the last deploy.

```bash
curl https://your-domain.replit.app/api/health
tail -n 100 error.log | grep ERROR
psql $DATABASE_URL -c "SELECT 1;"
```

### 11.2 Post-Incident Analysis

Every incident produces a written post-mortem documenting:

- Timeline of events
- Root cause
- Impact (users affected, duration)
- Resolution steps
- Preventive measures
- Lessons learned

### 11.3 Rollback Procedures

**Application rollback via Replit:**

1. Deployments tab → select previous deployment → Rollback to this version.

**Application rollback via Git:**

```bash
git revert HEAD
git push   # Replit auto-deploys
```

**Database rollback — point-in-time recovery (Neon):**

1. Neon dashboard → select recovery timestamp.
2. Create new branch.
3. Update `DATABASE_URL` to new branch.
4. Restart app.

## 12. Cross-References and Sources

### Cross-References

- For test reports and QA findings that feed the bug fix component of release notes, see `24_testing_and_qa.md`.
- For the white-label custom domain CNAME workflow (which sits alongside the staff custom domain A-record workflow described here), see `19_white_label_multi_tenant.md`.
- For the security hardening details referenced in the pre-deployment checklist, see `12_security_and_hardening.md`.
- For the ZATCA / Saudi VAT compliance details that drive the 10-year retention rule, see `09_saudi_localization_and_compliance.md`.

### Additional content - 2026-06-15

The watcher routed 31 source file(s) into this topic on 2026-06-15 - composition: 27 .md, 4 .txt. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/overview/step_13_alerts_incident_runbook_ops_playbook.md` - **STEP 13 — Alerts → Incident Runbook (Ops Playbook)**. ---
- `_ORGANIZED/overview/erp_implementation_packs_salisauto_enterprise_edition.md` - **ERP Implementation Packs - SalisAuto Enterprise Edition**. **Version:** 14.0.0 **Last Updated:** April 2026 **Document Type:** Enterprise Implementation Guide
- `_ORGANIZED/overview/title_it_infrastructure_quotation_summary.md` - **IT Infrastructure Quotation Summary**. --- title: "IT Infrastructure Quotation Summary" date: 2024-11-26 tags: [Strategy] priority: Normal source_file: "SalisAuto_General_Document_conversations_V001_20251012_1766962241.json" ---
- `_ORGANIZED/overview/8_bundle_purchases_from_vendors.txt` - **8_bundle_purchases_from_vendors**. 8. Bundle Purchases from Vendors Strategy: Purchase all hardware (server, networking, UPS) from one vendor like Dell or HP to: Get discounts on bulk purchases. Reduce shipping costs. Ensure compatibility across devices.
- `_ORGANIZED/overview/step_13_alerts_incident_runbook_ops_playbook_v2.md` - **STEP 13 — Alerts → Incident Runbook (Ops Playbook)**. ---

Additional 26 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Additional content - 2026-06-15

The watcher routed 2 source file(s) into this topic on 2026-06-15 - composition: 2 .md. The substantive NEW material relative to the existing document, drawn from 2 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/operations_runbooks_v2.md` - **Operations Runbooks**. SALIS AUTO ships four production operations runbooks: a deployment guide spanning Replit/Docker/Render/Railway/Neon with custom-domain setup; a monitoring & logging guide that combines Replit built-in metrics with future Sentry/CloudWatch plans; a backup & recovery procedure with continuous Neon PIT...
- `_ORGANIZED/overview/operations_runbooks_v3.md` - **Operations Runbooks**. The SalisAuto operations runbooks codify the platform's production contract — how it gets deployed, how it gets monitored, how it gets backed up, and how it gets released. Four master documents anchor the runbook set: a deployment guide spanning Replit (primary), Docker, Render, Railway, and Neon se...

## Additional content - 2026-06-18

The watcher routed 3 source file(s) into this topic on 2026-06-18 - composition: 3 .md. The substantive NEW material relative to the existing document, drawn from 3 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/operations_runbooks_v4.md` - **Operations Runbooks**. SALIS AUTO ships four production operations runbooks: a deployment guide spanning Replit/Docker/Render/Railway/Neon with custom-domain setup; a monitoring & logging guide that combines Replit built-in metrics with future Sentry/CloudWatch plans; a backup & recovery procedure with continuous Neon PIT...
- `_ORGANIZED/overview/operations_runbooks_v5.md` - **Operations Runbooks**. The SalisAuto operations runbooks codify the platform's production contract — how it gets deployed, how it gets monitored, how it gets backed up, and how it gets released. Four master documents anchor the runbook set: a deployment guide spanning Replit (primary), Docker, Render, Railway, and Neon se...
- `_ORGANIZED/overview/operations_runbooks_v7.md` - **Operations Runbooks**. _Wave-1 expansion drafted on 2026-06-15 for theme `theme_12_dr_bcp_tabletop`. Source: `_ORGANIZED/overview/operations_runbooks_v3.md`.

## Additional content - 2026-06-18

The watcher routed 4 source file(s) into this topic on 2026-06-18 - composition: 4 .md. The substantive NEW material relative to the existing document, drawn from 4 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/operations_runbooks_v8.md` - **Operations Runbooks**. SALIS AUTO ships four production operations runbooks: a deployment guide spanning Replit/Docker/Render/Railway/Neon with custom-domain setup; a monitoring & logging guide that combines Replit built-in metrics with future Sentry/CloudWatch plans; a backup & recovery procedure with continuous Neon PIT...
- `_ORGANIZED/overview/operations_runbooks_v9.md` - **Operations Runbooks**. The SalisAuto operations runbooks codify the platform's production contract — how it gets deployed, how it gets monitored, how it gets backed up, and how it gets released. Four master documents anchor the runbook set: a deployment guide spanning Replit (primary), Docker, Render, Railway, and Neon se...
- `_ORGANIZED/overview/security_hardening_authentication_rbac_monitoring_v3.md` - **Security Hardening Authentication Rbac Monitoring**. _Wave-2 discovery doc drafted on 2026-06-18 for theme `theme_03_devops_engineering`. Source: `_ORGANIZED/overview/security_hardening_authentication_rbac_monitoring_incident_response_v5.md`.
- `_ORGANIZED/overview/operations_runbooks_v10.md` - **Operations Runbooks**. _Wave-2 discovery doc drafted on 2026-06-18 for theme `theme_12_dr_bcp_tabletop`. Source: `_ORGANIZED/overview/operations_runbooks_v5.md`.

## Additional content - 2026-06-23

The watcher routed 1 source file(s) into this topic on 2026-06-23 - composition: 1 .json. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/technical/salisauto_general_document_detailed_processing_report_20250911_1857_v001_2025101.json` - **salisauto_general_document_detailed_processing_report_20250911_1857_v001_2025101**. { "session_info": { "start_time": "2025-09-11T18:46:27.366316", "end_time": "2025-09-11T18:57:04.335994", "duration": "0:10:36.969678", "total_folders": 815, "total_files": 79192 }, "folder_details": {}, "action_summary": { "remove_duplicates": 560 }, "file_movements": {}, "error_log": [ "Error proc...

## Sources

- `_ORGANIZED/operations/deployment_guide.md`
- `_ORGANIZED/operations/monitoring_and_logging.md`
- `_ORGANIZED/operations/backup_and_recovery.md`
- `_ORGANIZED/operations/release_notes.md`

### Audiences

- DevOps and SRE engineers
- Engineering managers and on-call rotation owners
- Compliance officers (retention policy)
- Customer Success teams tracking SLA performance
- Implementation consultants doing first-deploy work
