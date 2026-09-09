# Architecture

| | |
|---|---|
| **Audience** | Engineers, solutions architects, technical due-diligence reviewers, DevOps |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_api_reference_orientation.md`, `03_database_reference.md`, `04_deployment_and_operations.md`, `../05_Architecture & Design/01_solution_architecture.md` |

## Summary

SALIS AUTO ships as a monolithic full-stack TypeScript application: a React 18 and Vite single-page app served by the same Express process that exposes the API, on one port, backed by PostgreSQL through Drizzle ORM. This document describes the production architecture as it exists, the layers a request passes through, the portal surfaces, and how the shipped monolith relates to the earlier microservices proposal and the newer rebuild plan.

## Stack

| Layer | Technology | Version noted in sources |
|---|---|---|
| Frontend | React, TypeScript (strict), Vite | 18.3.1, 5.6.3, 5.4.15 |
| Routing and state | wouter, TanStack Query | 3.3.5, v5.60.5 |
| UI | shadcn/ui on Radix, Tailwind, Framer Motion, Recharts, react-big-calendar, dnd-kit, jsPDF, zxing | Tailwind 3.4.17 |
| i18n | i18next and react-i18next, 7 locales | 25.6.0 |
| Backend | Node 20, Express, TypeScript, tsx in development | Express 4.21.2 |
| Data | PostgreSQL 14+ (16 in the production stack), Drizzle ORM, drizzle-zod, Neon serverless or node-postgres | Drizzle 0.39.1 |
| Auth and sessions | Passport.js Local, bcrypt and scrypt, express-session with connect-pg-simple, speakeasy TOTP 2FA | Passport 0.7.0 |
| Real-time and jobs | ws WebSockets, BullMQ, Redis | ws 8.18.0 |
| Security middleware | Helmet, express-rate-limit, Zod validation | |
| AI | OpenAI SDK | 6.3.0 |
| Production runtime | Docker Compose: Caddy, app, Postgres 16, Redis 7, Uptime Kuma | |

## Repository layout

```
client/     React SPA (App.tsx route table ~1,850 lines; ~200 page components; components/ui, layouts; config/navigation.ts; i18n/locales)
server/     Express app (routes/*.ts modular routers; routes.ts legacy monolith; storage/; *-service.ts; db.ts; scripts/migrate.ts)
shared/     Drizzle schema (schema.ts / schema/ barrel), Zod types, vatUtils.ts, zatcaUtils.ts, hijriUtils.ts
migrations/ Versioned SQL 0001 to 0009
infra/      Caddyfile and compose files
```

Vite serves the client in development; Express serves the built `dist/public/` in production. Both modes use port 5000.

## Request lifecycle

1. **Edge.** Caddy terminates TLS and forwards to the app; the app trusts one proxy hop so HTTPS redirects and secure cookies behave.
2. **Middleware.** Helmet headers, rate limiting (200 requests per 15 minutes globally, 10 per 15 minutes on auth, 5 on login in some configurations), body parsing, session lookup from PostgreSQL, Passport deserialisation (which enriches the user with the garage's subscription plan).
3. **Router.** The hybrid router tries the modular files in `server/routes/` first and falls back to the legacy monolith `server/routes.ts` (about 22,000 lines and about 1,100 to 1,198 endpoints at audit).
4. **Guards.** `isAuthenticated`, `requireRole([...])`, `requireAdmin`, `requireManagerOrAbove`, and `requirePlan(...)` decide access; RBAC middleware consults the role and permission configuration.
5. **Validation.** Handlers parse request bodies and queries with Zod schemas shared with the client.
6. **Service layer.** Business logic lives in `*-service.ts` modules (AI, analytics, integrations, customer experience, operations, compliance, hardware, workflow engine).
7. **Storage.** An `IStorage` interface with a `DatabaseStorage` implementation exposes named methods scoped by `garageId`; handlers avoid inline queries when a method exists.
8. **Database.** Drizzle issues parameterised SQL to PostgreSQL; every tenant table carries `garageId` and an index on it.
9. **Side effects.** Audit log writes, WebSocket broadcasts, BullMQ jobs, and outbound integrations (Twilio, Stripe, OpenAI, ZATCA).

## Modular routes and endpoint distribution

About 110 modular route files cover roughly 483 endpoints. Domain families include auth, customers, vehicles, job cards, fleet, financial, HR, AI insights, IoT, franchise, customer portal, technician mobile, workflow, command centre, mobile, integrations, pricing, analytics, security, notifications, chat, call centre, next-gen, emerging tech, health, docs, public, and settings. The largest files by endpoint count at audit: HR (77), next-gen (61), fleet (37), AI insights (26), call centre (25), security (21), notifications (21), mobile (18).

Two known issues are documented in the endpoint catalogue and should be treated as engineering backlog: several modular endpoints are registered without an auth guard (some intentionally public, many not), and several modules define the same path so registration order decides which handler wins.

## Portal surfaces

One backend serves several layouts under `client/src/components/layouts/`.

| Layout | Surface |
|---|---|
| `Layout` | Main dashboard with the 18-group, role-filtered, resizable sidebar |
| `TechnicianLayout`, `TechnicianMobileLayout` | Technician portal, desktop and mobile PWA |
| `CustomerPortalLayout`, `CustomerMobileLayout` | Customer portal and customer mobile PWA |
| `ClientLayout` | VIP client portal for corporate and fleet accounts |
| `PurchaseAgentLayout` | Purchase agent workspace |
| `PartsNetworkLayout` | B2B parts network |
| Public | No-login tracking page and kiosk |

## Real-time

WebSocket endpoints at `/ws/chat` and `/ws/notifications` (the API brief also lists `/ws/service-bays`) are session-cookie authenticated. Event types include chat messages, typing, read, presence, bay updates, job status, notifications, and call-centre events. Broadcasts are in-memory for low latency with a polling fallback for clients that cannot hold a socket. Redis backs multi-process rate limiting and BullMQ queues.

## Multi-tenancy

Isolation by `garageId` is enforced at four layers: storage methods accept and scope by it, API handlers read it from the session, the session binds user to garage, and every tenant table carries and indexes it. Branch-level scoping layers on through the user-role-branch join. The HR module was flagged in the security brief as needing explicit enforcement in production. Details in `../05_Architecture & Design/03_multi_tenant_and_security_design.md`.

## Performance and availability posture

Initial load under 3 s (PWA under 2 s on 3G), API under 200 ms average with hot paths under 100 ms, frontend bundle about 244 KB gzipped, backend about 229 KB, 10,000 transactions per minute, RTO 2 hours, RPO 15 minutes, and a 0 TypeScript error target enforced by `npm run check`.

## Three architectures in the sources

| Architecture | Status | Notes |
|---|---|---|
| Whitepaper-era proposal | Not implemented | Node plus MongoDB plus AWS microservices, Lambda, ESB, Kong or Apigee, Kafka, Tableau or Power BI; GraphQL for cross-source queries |
| Production monolith (this document) | Live | Express, Drizzle, PostgreSQL, single port; partially delivers the whitepaper roadmap (WhatsApp via Twilio, IoT via MQTT, AI via OpenAI) |
| Rebuild target | Planned | Fastify, PostgreSQL 16 with row-level security set per request, Drizzle migrations, shared Zod contracts, JWT access 15 min with rotating 30-day refresh, argon2id, S3-compatible storage adapter, pg-boss jobs, SSE for real-time, money as integer halalas |

The rebuild's client uses React Router 6 and Zustand with a repository seam so screens do not change when the HTTP backend lands. Engineers should confirm which track a task belongs to before starting.

## Open items

- Registration order and duplicate-path consolidation in the modular router `[to confirm]` as an engineering ticket.
- Whether `/ws/service-bays` is a live channel or folded into `/ws/notifications` `[to confirm]`.
- The rebuild track's current progress against its 402-capability registry `[to confirm]`.
