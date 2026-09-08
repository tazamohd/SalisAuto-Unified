# System Architecture

| | |
|---|---|
| **Audience** | Engineers, architects, technical due-diligence reviewers, enterprise security architects |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_design_system_and_ux.md](02_design_system_and_ux.md) · [03_data_model.md](03_data_model.md) · [../08_Deployment_Maintenance_DevOps/02_deployment_runbook.md](../08_Deployment_Maintenance_DevOps/02_deployment_runbook.md) · [../09_Security_Compliance_and_Governance/01_security_program.md](../09_Security_Compliance_and_Governance/01_security_program.md) |

## Summary

SALIS AUTO ships as a monolithic full-stack TypeScript application: a React 18 + Vite single-page app, an Express + Node 20 API, and PostgreSQL through Drizzle ORM, served from one port. This document describes the production stack, repository layout, hybrid routing and service layers, multi-tenant isolation, portal architecture, real-time layer, performance and SLA targets, and how the shipped architecture relates to earlier whitepaper proposals.

## Production stack

| Layer | Technology |
|---|---|
| Frontend | React 18.3, TypeScript 5.6 (strict), Vite 5.4, wouter routing, TanStack Query v5, shadcn/ui on Radix, Tailwind 3.4, Framer Motion, i18next, Recharts, react-big-calendar, dnd-kit, jsPDF, zxing |
| Backend | Express 4.21 on Node.js 20, Passport.js Local Strategy, bcrypt and scrypt, express-session with connect-pg-simple, ws (WebSockets), speakeasy and qrcode (TOTP 2FA), express-rate-limit, Helmet, OpenAI SDK, BullMQ |
| Data | PostgreSQL 14+ (Neon serverless or node-postgres, auto-selected from the connection string), Drizzle ORM, Redis for rate limiting and queues |
| Validation | Zod schemas shared between client and server; drizzle-zod generates insert schemas from tables |
| Production stack | Docker Compose: Caddy (only public entry point), app on port 5000, Postgres 16, Redis 7, Uptime Kuma |

Type safety is end to end: `npm run check` runs the TypeScript compiler with a zero-error target across 100% TypeScript coverage.

## Repository layout

```
client/    React SPA — App.tsx route table (~1,850 lines), ~200 page components, components/ui, components/layouts, config/navigation.ts, i18n/locales (en, ar, fr, es, de, zh, hi)
server/    Express API — routes/ (modular domain files), routes.ts (legacy monolith), storage/ (repository layer), *-service.ts, db.ts, index.ts, scripts/
shared/    Drizzle schema (schema.ts, ~11,000 lines, 407 tables; barrel split into schema/), Zod types, vatUtils.ts, zatcaUtils.ts, hijriUtils.ts
migrations/ Versioned SQL 0001–0009 (baseline through ZATCA clearance)
```

Vite serves the frontend in development; Express serves the built static bundle in production. Both use port 5000.

## Hybrid router and service layer

The backend loads new modular route files in `server/routes/` with priority and falls back to the legacy `server/routes.ts` monolith (about 22,000 lines and roughly 1,100 to 1,198 endpoints depending on the audit) while endpoints migrate. The modular catalog currently spans about 483 endpoints across about 110 route files.

Modular domains include auth, customers, vehicles, job cards, fleet, financial, HR, AI insights, IoT, franchise, customer portal, technician mobile, workflow, command center, mobile, integrations, pricing, analytics, security, notifications, chat, call center, nextgen, emerging tech, health, docs, public, and settings. The largest by endpoint count are HR (77), nextgen (61), fleet (37), AI insights (26), call center (25), security (21), and notifications (21).

Layers, top to bottom:

1. **Middleware.** Passport authentication, RBAC middleware against a role configuration, Helmet headers, rate limiting, audit logging, request-id tagging.
2. **Routes.** Thin handlers that validate with Zod and call services or storage.
3. **Services.** Business logic in `*-service.ts` modules (AI, analytics, integrations, customer experience, operations, compliance, hardware, workflow engine with BullMQ and an event bus).
4. **Storage.** An `IStorage` interface with a database implementation; every method is scoped by `garageId`. Handlers call named storage methods rather than issuing queries inline.

## Multi-tenant isolation

Tenancy is enforced at four layers, all keyed on `garageId` (older tables use `tenant_id`):

| Layer | Enforcement |
|---|---|
| Storage | Every repository method accepts and filters by `garageId` |
| API | Handlers read `garageId` from the authenticated session, never from the client |
| Session | express-session with a PostgreSQL store binds user to garage |
| Database | Every multi-tenant table carries and indexes `garageId` |

Branch-level scoping adds a `branchId` and a `user_role_branch` membership table so a user can hold different roles at different branches. Rate limits: 200 requests per 15 minutes globally, 10 per 15 minutes on auth endpoints, with a stricter limit on the login route.

## Portal architecture

One backend serves several frontend shells:

| Portal | Layout | Audience |
|---|---|---|
| Main dashboard | `Layout` | Staff and admins; 156 modules in 18 role-filtered groups; resizable sidebar 200 to 400 px |
| Technician | `TechnicianLayout`, `TechnicianMobileLayout` | Jobs, time clock, parts, guides, attendance |
| Customer portal | `CustomerPortalLayout`, `CustomerMobileLayout` | Vehicles, appointments, invoices, history, live tracking, reviews |
| VIP client | `ClientLayout` | B2B corporate and fleet with consolidated billing |
| Purchase agent | `PurchaseAgentLayout` | Orders, quotes, suppliers, prices, tracking |
| Parts network | `PartsNetworkLayout` | B2B parts sharing |
| Vendor/Supplier, public tracking, kiosk | Dedicated routes | Suppliers, no-login tracking by token, walk-in tablet |

Client-side gates (`ProtectedRoute`, `RoleGate`, `PlanGate`) control display only; the API independently enforces authentication, roles, and permissions.

## Real-time layer

Session-authenticated WebSocket endpoints at `/ws/chat` and `/ws/notifications` carry chat messages, bay updates, notifications, job status, call-center events, typing, read receipts, and presence. Broadcast is in-memory with polling fallback for clients that cannot hold a connection.

## Performance, capacity, and SLA targets

| Target | Value |
|---|---|
| Initial load | < 3 s (mobile PWA < 2 s on 3G) |
| API response | < 200 ms average, < 100 ms on hot paths; SLA 95th percentile < 500 ms |
| Bundles | Frontend ~244 KB gzipped; backend ~229 KB |
| Uptime | 99.5% baseline; 99.9% Standard; 99.95% Premium |
| Throughput | 10K transactions per minute |
| Recovery | RTO 2 h; RPO 15 min (Neon PITR gives under 1 min) |
| Backups | Daily incremental, weekly full, continuous failover |

## Whitepaper-era architecture versus production

Earlier strategy documents proposed Node.js with MongoDB on AWS microservices, Lambda triggers, an enterprise service bus, API management, Kafka streaming, and BI tools. The shipped product consolidated all of that into the monolith above, and the earlier three-system split (GMS, Spare Parts, Clients) into one codebase. The whitepaper integration roadmap (GraphQL, regional payment gateways, WhatsApp, AI diagnostics, IoT sensors) is partly delivered through the modular routes and service layer.

## Hosting options

Reference target is a self-hosted VPS with the Docker Compose stack. Platform configs also exist for Railway, Render, and a project descriptor; Replit was the earlier primary target. Vercel is not recommended because it lacks long-running Express support. A Neon connection string auto-selects the serverless driver.

## Open items

- Completion date for decommissioning the legacy route monolith `[to confirm]`.
- Whether the SRS target of stateless JWT verification replaces PostgreSQL sessions in a future release `[to confirm]`.
