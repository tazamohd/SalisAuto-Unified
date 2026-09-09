# System Architecture Overview

| | |
|---|---|
| **Audience** | Engineers, architects, technical buyers, due-diligence reviewers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_backend_and_api_architecture.md](02_backend_and_api_architecture.md) · [03_frontend_architecture.md](03_frontend_architecture.md) · [04_deployment_and_infrastructure.md](04_deployment_and_infrastructure.md) · `../04_Data/` · `../../2/MASTER_ARCHITECTURE.md` |

## Summary

This document describes the production architecture of SALIS AUTO as one picture: a monolithic full-stack TypeScript application serving a React single-page app and an Express API from a single port, backed by PostgreSQL and Redis, isolated per tenant by `garageId`, and extended by WebSockets, AI services and a family of portals. It also records the two earlier architecture proposals so readers do not mistake them for what is running.

## The platform in one diagram

```
Browsers / PWAs / Kiosk
        |
   Caddy (TLS, HTTP/3)            <- only public entrypoint in production
        |
   Express + Node 20 (port 5000)
   |- static React SPA (dist/public)
   |- REST API  /api/*  (modular routes + legacy monolith fallback)
   |- WebSockets /ws/chat, /ws/service-bays, /ws/notifications
   |- services: AI, analytics, integrations, CX, operations, compliance, hardware, workflow
   |- middleware: Passport sessions, RBAC, Helmet, rate limits, audit
        |                    |                     |
   PostgreSQL (Drizzle)   Redis (rate limits,   External APIs (OpenAI, Stripe,
   407-table schema        queues, BullMQ)       PayPal, Twilio, ZATCA Fatoora,
   sessions via pg                               Google, TecDoc, NHTSA)
```

## Production stack

| Layer | Technology |
|---|---|
| Frontend | React 18.3, TypeScript 5.6 strict, Vite 5.4, wouter routing, TanStack Query v5, shadcn/ui on Radix, Tailwind 3.4, Framer Motion, i18next, Recharts |
| Backend | Node.js 20, Express 4.21, TypeScript, `tsx` in development, esbuild bundle in production |
| Data | PostgreSQL 14+ (Neon-serverless compatible; Postgres 16 in the compose stack), Drizzle ORM 0.39, Redis 7 |
| Auth | Passport.js local strategy, express-session with `connect-pg-simple`, bcrypt/scrypt hashing, TOTP 2FA (speakeasy), JWT bearer for mobile and API clients |
| Real time | `ws` 8.18 WebSocket server, session-cookie authenticated, polling fallback |
| Validation | Zod schemas in `shared/`, `drizzle-zod` generated from tables, used by client forms and server handlers |
| AI | OpenAI SDK (GPT-4o / GPT-5), custom ML services, BullMQ job queues |
| Security | Helmet headers, express-rate-limit, RBAC middleware, audit logging |

Repository layout is a three-part monorepo: `client/` (SPA), `server/` (API and services), `shared/` (Drizzle schema split from a former 10,680-line file, Zod types, and VAT, ZATCA and Hijri utilities). One `npm run build` produces `dist/` containing the client bundle and server bundle.

## Architectural principles

1. **Single deployable, many surfaces.** One process serves the staff dashboard, technician, customer, VIP, purchase-agent, vendor, parts-network, kiosk and public-tracking surfaces through distinct layout shells.
2. **Tenant isolation everywhere.** `garageId` is enforced at storage (every repository method scopes by it), API (read from the authenticated session), session (user to garage binding in PostgreSQL) and database (every tenant table carries and indexes it). Branch scoping layers on top through user-role-branch joins.
3. **End-to-end types.** The Drizzle schema, the Zod validators and the API types are the same source; `tsc --noEmit` runs with a zero-error target.
4. **Hybrid routing during decomposition.** New modular route files under `server/routes/` take priority; the legacy `server/routes.ts` monolith (about 22,000 lines and 1,198 endpoints) is the fallback being deleted incrementally.
5. **Real time by default.** Bay occupancy, job status, chat, notifications and call-centre events push over WebSockets.
6. **Compliance is structural.** VAT, ZATCA and Hijri logic live in shared utilities used by every surface, not in individual screens.

## Scale reference

| Dimension | Value |
|---|---|
| Modules | 156+ across 14 engineering phases |
| UI pages | 235 |
| Database tables | 320+ (current schema 407) |
| API endpoints | 1,000+ (legacy monolith ~1,100; modular catalogue ~483 across ~110 route files) |
| Roles | 24 professional roles, 2,500+ permissions |
| Navigation groups | 18 |
| UI languages | 7 |
| Translation keys | 2,000+ |

## Targets and limits

| Target | Value |
|---|---|
| Initial load | under 3 s (PWA under 2 s on 3G) |
| API latency | under 200 ms average, under 100 ms on hot paths, 95th percentile under 500 ms |
| Uptime | 99.5% baseline; 99.9% Standard; 99.95% Premium |
| Throughput | 10,000 transactions per minute |
| RTO / RPO | 2 hours / 15 minutes (architecture brief); SRS states 4 hours / 1 hour |
| Bundles | frontend about 244 KB gzipped, backend about 229 KB |
| Rate limits | 200 requests per 15 minutes global; 10 per 15 minutes on auth; 5 per 15 minutes on login |

## Earlier and parallel architectures

| Generation | What it proposed | Status |
|---|---|---|
| Whitepaper era | Node plus MongoDB microservices on AWS, Lambda triggers, ESB (MuleSoft or Apache Camel), API management (Kong or Apigee), Kafka streaming, Tableau or Power BI | Consolidated into the production monolith; GraphQL, Kong/Apigee, Kafka and Tableau remain roadmap ideas |
| Three-system era | GMS, SP and Clients as separate systems over internal REST | Merged into one platform |
| PMO design prototype (`MASTER_ARCHITECTURE.md`) | Client-only `app/` prototype with React Router 6, Zustand session, generated RBAC (14 by 28), 191 designed screens, fixtures behind a repository seam; planned Fastify server with RLS and JWT | A design-system and RBAC reference; the production system described here is the shipped one |

The prototype's own note applies: a client-side RBAC engine is convenience, not a security boundary. In production the API enforces authentication, roles and permissions independently of the UI.

## Open items

- Endpoint counts vary by counting method (1,198 in the monolith audit, about 483 in the modular catalogue, 1,000+ marketing figure). Publish one generated inventory from the router `[to confirm]`.
- Decide whether the PMO prototype's Fastify plus RLS target replaces or informs the Express production backend `[to confirm]`.
