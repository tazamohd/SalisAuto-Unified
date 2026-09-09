# Architecture Summary

| | |
|---|---|
| **Audience** | Engineers joining the project, architects, technical reviewers, integration partners |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_database_and_api_reference_guide.md](02_database_and_api_reference_guide.md) · [03_deployment_guide.md](03_deployment_guide.md) · `../../2/architecture.md` · `../../2/MASTER_ARCHITECTURE.md` · `../../2/MASTER_RBAC_MATRIX.md` |

## Summary

SALIS AUTO ships as a monolithic full-stack TypeScript application: a React 18 single-page app and an Express API served from one port, backed by PostgreSQL through Drizzle ORM. This summary describes the production architecture as documented by the engineering guides in `/c/DOCWRITR` and the platform architecture brief. It is the orientation document; the detailed reference for data and endpoints is in the sibling guide.

## Stack at a glance

| Layer | Technology |
|---|---|
| Frontend | React 18.3 + TypeScript 5.6 (strict) + Vite 5.4; wouter routing; TanStack Query v5; shadcn/ui on Radix; Tailwind 3.4; Framer Motion; i18next; Recharts; react-hook-form + Zod |
| Backend | Node 20 + Express 4.21 + TypeScript (`tsx` in dev, esbuild bundle in prod) |
| Data | PostgreSQL 14+ (16 in the Docker stack); Drizzle ORM 0.39; Neon serverless or node-postgres driver auto-selected from `DATABASE_URL` |
| Sessions and auth | Passport.js local strategy; express-session with connect-pg-simple; bcrypt/scrypt; TOTP 2FA via speakeasy |
| Real-time | `ws` WebSockets at `/ws/chat` and `/ws/notifications`, session-cookie authenticated, polling fallback |
| Queues and cache | Redis 7 (rate limiting, queues); BullMQ workflow engine and event bus |
| AI | OpenAI SDK (GPT-4o / GPT-5) plus custom ML services |
| Security middleware | Helmet headers, express-rate-limit (200 requests per 15 min global, 10 per 15 min on auth), RBAC middleware, audit logging |
| Validation | Zod schemas in `shared/`, generated from tables via drizzle-zod, used by both client forms and server handlers |

The whitepaper-era design (Node + MongoDB + AWS microservices with GraphQL) was consolidated into this monolith and is not the shipped architecture.

## Repository layout

```
client/     React SPA (App.tsx route table ~1,850 lines, ~200 page components)
server/     Express API, server/routes/*.ts modular routers, server/routes.ts legacy monolith,
            server/storage.ts data-access layer, *-service.ts business logic
shared/     Drizzle schema (shared/schema.ts, 407 tables), Zod types,
            vatUtils.ts, zatcaUtils.ts, hijriUtils.ts
migrations/ Versioned SQL 0001..0009 plus drizzle-kit meta snapshots
infra/      Caddyfile and compose assets
```

Vite serves the client in development; in production Express serves the built `dist/public/` on the same port (5000).

## Request lifecycle

1. Caddy terminates TLS and forwards to Express on port 5000 (production).
2. Helmet, rate limiting and the session middleware run; the session store re-hydrates the user from the `sessions` table (one-week TTL).
3. The hybrid router resolves the path: modular files in `server/routes/` are registered first and take priority; the legacy `server/routes.ts` monolith is the fallback while endpoints migrate.
4. Guards run: `isAuthenticated`, optional `requireRole`, and garage-scope middleware that binds `garageId` from the session.
5. Handlers validate input with Zod, call named methods on `storage` (the `IStorage` interface over Drizzle), and return `{ message }` errors with 400/401/403/404/429/500 statuses.
6. List endpoints use a shared pagination helper and return a paginated envelope.
7. Every response carries `x-request-id`; request logs record method, path, status, id and duration.

## Multi-tenancy and authorisation

Tenant isolation is enforced by `garageId` at four layers: every repository method scopes by it, handlers read it from the session rather than the request, the session store binds user to garage, and every multi-tenant table carries and indexes the column. Branch-level scoping layers on top through user-role-branch joins. RBAC covers 24 professional roles defined in `rbac-config.ts` and enforced in `rbac-middleware.ts`; the full matrix is in `../../2/MASTER_RBAC_MATRIX.md`. Frontend navigation is role-filtered, but the server is the security boundary.

## Portal architecture

One backend serves several frontend shells under `client/src/components/layouts/`.

| Portal | Layout | Audience |
|---|---|---|
| Main dashboard | `Layout` | Staff and admin; 156 modules, 18-group role-filtered sidebar |
| Technician | `TechnicianLayout`, `TechnicianMobileLayout` | Technicians, desktop and mobile |
| Customer portal | `CustomerPortalLayout`, `CustomerMobileLayout` | End customers, PWA |
| VIP client | `ClientLayout` | B2B corporate and fleet with consolidated billing |
| Purchase agent | `PurchaseAgentLayout` | Procurement staff |
| Parts network | `PartsNetworkLayout` | B2B parts marketplace |
| Vendor/supplier, public tracking, kiosk | route-level | Suppliers, anonymous tracking, walk-in check-in |

Page-level layouts (`StandardPageLayout`, `StandardTablePage`, `DashboardPage`, `AnalyticsPage`, `FormPage`, `TabsPageLayout`, `MobileCardPage`) give consistent headers and responsive behaviour.

## Modules and scale

| Measure | Value |
|---|---|
| Modules | 156+ across 14 engineering phases (an 8-phase business view also exists) |
| UI pages | 235 |
| Database tables | 407 in the current schema (older docs say 320+) |
| API endpoints | ~483 across ~110 modular route files; ~1,198 including the legacy monolith |
| Roles | 24 |
| Languages | 7, Arabic RTL primary, 2,000+ keys |

Top modular route files by endpoint count: HR (77), next-gen (61), fleet (37), AI insights (26), call centre (25), security (21), notifications (21), mobile (18).

## Non-functional targets

| Target | Value |
|---|---|
| Initial load | < 3 s; mobile PWA < 2 s on 3G |
| API latency | < 200 ms average, < 100 ms on hot paths, P95 < 500 ms |
| Uptime | 99.5% baseline; tiered SLA up to 99.95% |
| Throughput | 10K transactions per minute |
| Recovery | RTO 2 hours, RPO 15 minutes |
| Bundles | ~244 KB gzipped client, ~229 KB server |
| Type safety | 0 TypeScript errors on `npm run check` |

## Known architectural debts

- The legacy monolith (~22,000 lines) is still the fallback router and is being decomposed.
- Several modular files mount the same path (customers, job cards, appointments, spare parts, VIN decode); registration order decides the winner.
- The endpoint catalog flags a set of modular endpoints registered without an auth guard; see the API guide for the affected prefixes.
- Two schema layouts are described (single `shared/schema.ts` vs a split `shared/schema/` folder); confirm which the active branch uses.

## Open items

- Confirm the active schema layout (single file vs split folder) on the release branch.
- Confirm hosting target for the next release: self-hosted Docker Compose VPS (reference) vs Replit, Railway or Render.
- Record ADRs for the hybrid router retirement plan and the duplicate-path consolidation.
