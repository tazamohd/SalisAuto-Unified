# Operations Runbooks

_Wave-2 discovery doc drafted on 2026-06-18 for theme `theme_12_dr_bcp_tabletop`. Source: `_ORGANIZED/overview/operations_runbooks_v5.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

The SalisAuto operations runbooks codify the platform's production contract — how it gets deployed, how it gets monitored, how it gets backed up, and how it gets released. Four master documents anchor the runbook set: a deployment guide spanning Replit (primary), Docker, Render, Railway, and Neon serverless Postgres, with custom domain setup wired through a single DNS CNAME plus an automatically-issued SSL certificate; a monitoring and logging guide that combines Replit's built-in CPU/memory/network metrics with a planned three-phase upgrade through Winston structured logging, Sentry error tracking, and centralized log aggregation; a backup and recovery procedure built on Neon continuous point-in-time recovery plus daily manual exports, with documented RTO (1–2 hours for full failure, 15–30 minutes for recent data loss) and RPO (under 1 minute on PITR); and a chronological release notes document tracking 30+ versions between v0.1.0 (October 2024) and v14.0.0 (March 2026), with the v10.

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/operations_runbooks_v5.md` as material that belongs in theme `theme_12_dr_bcp_tabletop` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

Custom Domain Setup 6. Monitoring and Logging 7. KPI Framework (5 Categories) 8. Backup and Disaster Recovery 9.

## Connection to the parent theme

Release Notes Chronology 10. Performance Optimization 11. Incident Response 12. Cross-References and Sources SalisAuto is a Node.js + React full-stack application.

## Differences from existing wave-1 expansions

The Express API and Vite-built React frontend run as a single Node process on port 5000 by default. The deployment surface spans five supported targets, with Replit as the primary production target. The canonical local-development sequence: ```bash git clone <repo-url> && cd SLIS-GMS npm install cp .env.example .env npm run db:push npm run db:seed npm run dev ``` The repository ships `embedded-postgres` as a dev dependency, so a developer can boot a fully working local instance without installing PostgreSQL separately. Data persists in `./pg-data/` across restarts.

## Open questions raised

The Replit deployment is the path of least resistance for production. The five-step deployment: 1. Open Replit Secrets, add all required environment variables. Push schema: `npm run db:push`.

## Recommended next steps

Verify build: `npm run build`. Click Publish / Deploy. Choose Reserved VM or Autoscale. Configure custom domain (optional).

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_12_dr_bcp_tabletop` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/operations_runbooks_v5.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_12_dr_bcp_tabletop/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_12_dr_bcp_tabletop/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
