# Platform Architecture

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/platform_architecture_v2.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SalisAuto ships as a monolithic full-stack TypeScript application (React 18 + Vite frontend, Express + Node 20 backend, PostgreSQL via Drizzle ORM) served on a single port. The runtime is multi-tenant by `garageId` enforced at storage, API, session, and DB layers, with WebSocket real-time, six+ portal layouts, and a 156+ module map. Whitepaper-era documentation also describes a proposed Node + MongoDB + AWS microservices architecture which the production system has consolidated rather than implemented. - **Production stack:** React 18.3.1 + TypeScript 5.6.3 (strict) + Vite 5.4.15 + Express.js 4.21.2 + Node.js 20 + PostgreSQL 14+ + Drizzle ORM 0.39.1. - **Frontend libs:** Wouter 3.3.5 routing, TanStack Query v5.60.5, shadcn/ui + Radix, Tailwind 3.4.17, Framer Motion 11.13.1, i18next 25.6.0, @dnd-kit 6.3.1, Recharts 2.15.2, react-big-calendar 1.19.4, jsPDF, @zxing/library. - **Backend libs:** Passport.js 0.7.0 (Local), bcrypt + scrypt, express-session 1.18.1 + connect-pg-simple 10.0.0, w

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/platform_architecture_v2.md` as material that belongs in theme `theme_01_saudi_regulatory` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

- **Database:** 320+ tables, schema in `shared/schema/` (split from 10,680-line monolith); Neon-serverless compatible; sessions in PG via `connect-pg-simple`. - **Monorepo layout:** `client/` (React SPA) · `server/` (Express + TS) · `shared/` (Drizzle schema + Zod types + `vatUtils.ts` / `zatcaUtils.ts` / `hijriUtils.ts`). - **Hybrid router:** new modular files in `server/routes/*.ts` take priority; legacy `server/routes.ts` (~22,156 lines, 1,198 endpoints) is fallback being decomposed. - **17+ modular domain routes:** auth, customers, vehicles, jobcards, fleet, financial, hr, ai-insights, iot, franchise, customer-portal, technician-mobile, workflow, command-center, mobile, integrations, pricing, analytics, security, notifications, chat, call-center, nextgen, emerging-tech, health, docs, public, settings.

## Connection to the parent theme

- **Endpoint distribution (top files):** hr.routes 77 · nextgen.routes 61 · fleet.routes 37 · ai-insights 26 · call-center.routes 25 · security.routes 21 · notifications.routes 21 · mobile.routes 18. - **6+ portal architecture:** Main Dashboard · Technician (TechnicianLayout) · Customer Portal · VIP Client (ClientLayout) · Purchase Agent · Customer Mobile PWA · Technician Mobile PWA · Vendor/Supplier · Parts Network · Public Tracking · Kiosk. - **Module map:** 156+ modules across 14 phases (also 8-phase and 13-phase views in docs). - **WebSocket paths:** `/ws/chat`, `/ws/notifications`; events `chat_message`, `bay_update`, `notification`, `job_status`, `call_center`, `typing`, `read`, `presence`; session-cookie authenticated; polling fallback.

## Differences from existing wave-1 expansions

- **SLA targets:** 99.5% uptime · 10K tx/min · RTO 2 hr · RPO 15 min. - **Performance targets:** initial load <3 s (PWA <2 s on 3G) · API <200 ms avg (<100 ms hot paths) · frontend bundle ~244 KB gzipped · backend bundle ~229 KB · 0 TypeScript errors. - **Rate limits:** 200 req/15 min global · 10 req/15 min auth. - **Hosting:** Replit (primary), Railway (verified live), Render — all with `Dockerfile`, `docker-compose.yml`, `railway.json`, `render.yaml`.

## Open questions raised

- **Whitepaper-era proposed stack:** Node + MongoDB + AWS microservices; AWS Lambda triggers; GraphQL for cross-source queries — consolidated into the production monolith. The shipped platform is a monolithic full-stack TypeScript application served from a single port. The frontend is React 18 + Vite producing a SPA in `client/`; the backend is Express + Node 20 + TypeScript with `tsx` for dev execution. Drizzle ORM gives type-safe, parameterized queries against PostgreSQL (Neon-serverless compatible).

## Recommended next steps

The repo splits into `client/`, `server/`, and `shared/` (which holds the Drizzle schema split from a previous 10,680-line monolithic file plus VAT, ZATCA, and Hijri utility modules). Vite serves the frontend in dev and Express serves static `dist/public/` in production — same port (5000) in both modes. End-to-end type safety is enforced: Zod schemas live in `shared/` and are used by both frontend (react-hook-form via `@hookform/resolvers`) and backend (request validation). `drizzle-zod` auto-generates Zod schemas from the DB tables.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_01_saudi_regulatory` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/platform_architecture_v2.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
