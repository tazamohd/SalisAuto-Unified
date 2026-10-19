# Operations Runbooks

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_03_devops_engineering`. Source: `_ORGANIZED/overview/operations_runbooks_v2.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SALIS AUTO ships four production operations runbooks: a deployment guide spanning Replit/Docker/Render/Railway/Neon with custom-domain setup; a monitoring & logging guide that combines Replit built-in metrics with future Sentry/CloudWatch plans; a backup & recovery procedure with continuous Neon PITR plus manual export tiers; and a chronological release notes document tracking v1.0.0 → v14.0.0 across 30+ versions. Together they encode the platform's operational contract: 99.5% uptime baseline, RTO 1–2 hours, RPO under 1 minute on PITR, daily/weekly/monthly/quarterly health rituals, and 10-year ZATCA-mandated financial-record retention. - Primary deployment target: Replit; secondary supported targets Docker, Render, Railway, Neon serverless Postgres. - Runtime: Node.js 20+, npm 9+, PostgreSQL 15+, default port 5000, single Node process serving Express API + Vite-built React frontend. - Required env vars (only two): `DATABASE_URL`, `SESSION_SECRET` (32+ chars, 64+ preferred). - Optional 

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/operations_runbooks_v2.md` as material that belongs in theme `theme_03_devops_engineering` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

- Health endpoints: `GET /api/health` (basic), `/api/health/ready` (DB connectivity), `/api/health/live` (liveness), `/openapi.json` (server-up check). - Default seeded admin: `admin@slis.sa` / `admin123`; technician `tech@salisauto.com` / `tech123`. - Custom domain: `salisauto.net` set up via A + TXT records, total cutover 1–48 hours, FREE Replit-issued SSL. - Subdomain mapping pattern: `customers.salisauto.net`, `tech.salisauto.net`, `admin.salisauto.net`, `app.salisauto.net`.

## Connection to the parent theme

- Built-in metrics tracked on Replit dashboard: CPU, memory, network, deployment status, workflow status. - Alert thresholds: CPU >80%, memory >800 MB, response time >1000 ms, error rate >1%, active connections >100. - Recommended logging stack: Winston (JSON structured) + winston-daily-rotate-file (20 MB/14 days) + Sentry for error tracking. - Centralized log destinations evaluated: CloudWatch, Datadog, Loggly (retention 30–90 days).

## Differences from existing wave-1 expansions

- External uptime monitoring: UptimeRobot (free, 5-min ping, 30 s timeout, expect 200), Pingdom, StatusPage. - Backup strategy: Neon continuous PITR (7-day free / 30-day paid retention) + daily manual (90 days) + weekly archive (1 year) + monthly archive (3 years). - Recovery objectives: Scenario 1 (recent loss) RTO 15–30 min / RPO <1 min; Scenario 2 (complete DB failure) RTO 1–2 h; Scenario 3 (partial corruption) RTO 30 min–1 h. - Disaster recovery scenarios: Replit platform failure RTO 4–8 h; region failure RTO 2–4 h.

## Open questions raised

- ZATCA / Saudi VAT retention rule: 10 years for financial records; general industry compliance: 3 years. - Quarterly backup test cadence: 1st Monday of each quarter, full restore-and-time drill. - Current platform version: v14.0.0 (March 2026); 30+ versions tracked between v0.1.0 (October 2024) and v14.0.0. - Production launch milestone: v1.0.0 / v10.0.0 in November 2025 with 151+ modules, 290+ tables, 24 roles, 174 UI pages.

## Recommended next steps

- KPI framework reference: 5 categories — Adoption · Operational · Satisfaction · Financial · Platform Health. Local dev starts with `git clone → npm install → cp .env.example .env → npm run db:push → npm run db:seed → npm run dev`. The repo ships `embedded-postgres` so a developer can run with zero external DB setup. Replit is the primary production target: Publish → choose Reserved VM or Autoscale → enable always-on → custom domain.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_03_devops_engineering` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/operations_runbooks_v2.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_03_devops_engineering/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_03_devops_engineering/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
