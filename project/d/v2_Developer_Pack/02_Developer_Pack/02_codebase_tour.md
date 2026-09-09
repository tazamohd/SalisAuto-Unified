# Codebase Tour

| | |
|---|---|
| **Audience** | Engineers in their first week; reviewers who need a map of the repository |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_developer_onboarding.md](01_developer_onboarding.md), [03_local_setup_and_conventions.md](03_local_setup_and_conventions.md), `../Developer_Pack/02_module_development_guide.md`, `../../v1_Foundations/01_Foundations/02_core_concepts_and_domain_model.md` |

## Summary

This is a guided walk through the SALIS AUTO repository: where the client lives, where the server lives, how a request travels between them, and where the schema and data-access code sit. It is a map, not a reference; the endpoint catalog and the schema file are the references. Read it once end to end, then keep it open while tracing your first request.

## Top-level layout

```
client/src/          React 18 + Vite single-page app
server/              Express API, storage layer, scripts
  routes/            ~110 modular route files (about 483 endpoints)
  routes.ts          Legacy monolith (~22,000 lines, about 1,100 endpoints), being decomposed
  storage.ts         Data-access layer (split into server/storage/ with barrel re-exports)
  db.ts              Drizzle + driver selection
  index.ts           Boot, middleware, health route registration
  scripts/           Migration runner and utilities
shared/schema.ts     Single source of truth for tables and Zod schemas (~11,000 lines, 407 tables; split into shared/schema/)
migrations/          Versioned SQL, 0001 to 0009, plus drizzle-kit meta/ snapshots
infra/               Caddyfile and production infrastructure
docker-compose.prod.yml, Dockerfile, railway.json, render.yaml
```

The client and server are one process on port 5000. `@shared/*` is a path alias so both sides type-check against the same schema.

## Client

**Stack.** React 18, Vite, `wouter` for routing, TanStack Query v5 for server state, shadcn/ui on Radix for primitives, Tailwind (with animate and merge plugins), `lucide-react` icons, `recharts`, `react-hook-form` with Zod resolvers, `i18next`, `framer-motion`, plus `date-fns`, `@dnd-kit`, `embla-carousel`, `cmdk`, and `vaul`.

**Structure.**

| Path | Contents |
|---|---|
| `App.tsx` | The central route table (~1,850 lines). Every one of the ~200 screens is imported and mapped here; treat it as the routing index |
| `main.tsx` | Entry: mounts App, providers, i18n |
| `pages/` | Page components, with `technician/`, `mobile/`, and `parts-network/` sub-areas |
| `components/ui/` | shadcn/ui primitives plus project extensions such as `brand-card` and `chart-card` |
| `components/layouts/` | Page-level layouts |
| `components/customer/` | Customer-portal dialogs |
| `config/navigation.ts` | Role-aware sidebar config: groups → items with `title`, `href`, `icon`, optional `roles` |
| `contexts/`, `hooks/` | Providers and hooks, including `useAuth` |
| `i18n/config.ts`, `i18n/locales/` | i18next init and one JSON file per language (en, ar, fr, es, de, zh, hi) |
| `lib/` | Shared `queryClient` and utilities |

**Routing.** `wouter`'s `Switch` / `Route` / `Redirect` in `App.tsx`. To find a screen, search the path string there.

**Layouts.** Two layers. Surface layouts wrap whole areas and provide chrome: `Layout` (main staff app), `TechnicianLayout` and `TechnicianMobileLayout`, `CustomerPortalLayout` and `CustomerMobileLayout`, `PurchaseAgentLayout`, `PartsNetworkLayout`. Page layouts compose inside a surface: `StandardPageLayout`, `StandardTablePage`, `DashboardPage`, `AnalyticsPage`, `FormPage`, `TabsPageLayout`, `MobileCardPage`. Reuse them instead of hand-rolling headers and spacing.

**Auth and gating.** `AuthProvider` / `useAuth` expose the user. `ProtectedRoute` requires authentication; `RoleGate` and `RoleBadge` scope by role; `PlanGate` scopes by subscription plan. Gating controls display only; the API enforces access on its own.

**Server state.** All server data goes through the shared `queryClient`. Never copy it into component state or a client store, always send `credentials: 'include'` so the session cookie travels, use mutations for writes and invalidate the affected query keys, and derive computed values during render. A past production bug came from building query keys by joining an array that contained an object, which flattened to `[object Object]`; keep query keys to primitives.

**Internationalisation.** Seven languages, Arabic as the primary RTL locale. On load and on language change the document `dir` and `lang` attributes are set, so RTL flips automatically. Choice persists in browser storage under `preferred-language`; detection order is stored choice then browser, fallback `en`. Every new string goes into all seven locale files.

**Theming.** `next-themes` for light and dark with a `ThemeToggle`; design tokens in `tailwind.config.ts` and `index.css`.

## Server

**Boot.** `server/index.ts` configures Express, session middleware (Passport local strategy, sessions in Postgres via `connect-pg-simple`, one-week TTL, session stores only the user id), trust-proxy for one hop behind Caddy, request-id and request logging, and registers health routes. `SESSION_SECRET` must be set and at least 32 characters or the process refuses to start in production; `DATABASE_URL` must be set or boot throws.

**Routing.** `server/routes/index.ts` mounts each modular router, almost always at `/api` (a few at subpaths such as `/api/public` or `/api/notification-center`). Express takes the first matching handler, so where two modules define the same path (this happens for `/api/customers`, `/api/job-cards`, `/api/appointments`, `/api/spare-parts`, `/api/vin-decode`, `/api/service-templates`) registration order decides the winner. The legacy monolith holds many write endpoints that have not yet been moved into modules; if a `POST` or `PATCH` is missing from a modular file, search there.

**Request lifecycle for a typical read.**

1. Guard middleware: `isAuthenticated`, then `requireRole([...])`, `requireAdmin`, or `requireManagerOrAbove` as needed, then garage-scope resolution.
2. Validation: Zod schema derived from the table via `createInsertSchema`.
3. Pagination: `parsePagination(req)` from `server/routes/pagination.ts`.
4. Data: `Promise.all([storage.getXPaginated(...), storage.countX(...)])`.
5. Response: `sendPaginated(...)` envelope, or `{ "message": "..." }` on error with status 400/401/403/404/429/500.

**Storage layer.** A single `PgStorage` class with one named method per business operation (`getUserByEmail`, `getJobCardsPaginated`, `countJobCards`, ...). Handlers call `storage.<method>` rather than writing Drizzle queries inline. Some handlers still query `db` directly for simple reads; when a query is reused, promote it to a storage method.

**Real-time.** Three WebSocket channels: `/ws/chat` (messages, typing, presence), `/ws/service-bays` (bay updates, session start and end, feeding the Service Bay Monitor), and `/ws/notifications` (notifications and alerts).

**Background and infra.** Redis backs multi-process rate limiting and queues. Health endpoints: `/api/health` (general), `/api/health/ready` (DB connectivity, used by the container healthcheck), `/api/health/live` (process up, used by Uptime Kuma); root-level `/health/*` variants also exist.

## Schema and data

`shared/schema.ts` defines every table with `pgTable`, exports `createInsertSchema` Zod validators, and exports two types per table: the row type (`$inferSelect`) and the insert type. Drizzle bridges camelCase in code to snake_case in Postgres. Search the file by entity name (`pgTable("job_cards"`) rather than reading top to bottom.

`server/db.ts` selects the driver by inspecting the connection string: a Neon host uses the Neon serverless pool over WebSockets; anything else uses node-postgres. Application code only ever imports `db`.

Migrations: `npm run db:push` syncs the schema locally; production replays `migrations/0001` to `0009` (baseline, iterations, drift catch-up, performance indexes, payment gateway columns, tax config, gate passes, ZATCA clearance) through the `migrate` service before the app starts. Never edit a shipped migration; change the schema and add a new one.

## Tracing your first request

Pick job cards. Open `client/src/App.tsx` and find the `/job-cards` route to get the page component. In the page, find the `useQuery` key that hits `/api/job-cards`. Open `server/routes/job-cards.ts`: five read endpoints (`/api/job-cards`, `/:id`, `/:id/details`, `/:jobCardId/parts`, `/:jobCardId/tasks`), all behind `isAuthenticated`. Follow `storage.getJobCardsPaginated` into the storage layer, then `pgTable("job_cards"` in the schema. You have now touched every layer.

## Open items

- Confirm how much of the legacy monolith remains after the current decomposition sprint `[to confirm]`.
- Confirm whether the storage split into `server/storage/` and schema split into `shared/schema/` are complete on `main`.
- The `db:migrate` script referenced by the Docker entrypoint was missing from `package.json` at the time of the deployment guide; confirm it exists before relying on it locally.
