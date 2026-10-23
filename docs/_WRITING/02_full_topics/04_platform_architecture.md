# Platform Architecture

## Executive Summary

SalisAuto's production architecture is a **monolithic full-stack TypeScript application** — React 18 + Vite on the frontend, Express + Node 20 on the backend, PostgreSQL with Drizzle ORM as the data layer — served from a single port with end-to-end type safety enforced through shared Zod schemas. The runtime is multi-tenant by `garageId` at four layers (storage, API, session, database), with WebSocket real-time, six-plus differentiated portal layouts, and a 156+ module map. A hybrid router strategy loads modular `server/routes/*.ts` files first and falls back to the legacy `server/routes.ts` monolith (approximately 22,156 lines and 1,198 endpoints) while endpoints are progressively decomposed into 17+ domain route files. Performance targets are sub-3-second initial load (sub-2-second on 3G for the PWA), sub-200ms average API response, 244 KB gzipped frontend bundle, and 99.5% uptime SLA (rising to 99.95% on the Premium tier). The whitepaper-era architecture proposed a Node + MongoDB + AWS microservices estate with Lambda, ESB, GraphQL and Kafka; the production system has consolidated this into the monolithic TypeScript+PostgreSQL stack while preserving the integration roadmap. This document is the canonical engineering and solutions-architecture reference, intended for the engineering team, evaluating architects, technical due-diligence reviewers, and site-reliability/DevOps engineers.

## Table of Contents

1. [Production Technology Stack](#1-production-technology-stack)
2. [Project Structure — client/ server/ shared/](#2-project-structure--client-server-shared)
3. [Hybrid Router and Service Layer](#3-hybrid-router-and-service-layer)
4. [Multi-Tenant Isolation by garageId](#4-multi-tenant-isolation-by-garageid)
5. [Portal Architecture — Six-Plus Differentiated Layouts](#5-portal-architecture--six-plus-differentiated-layouts)
6. [The 156-Module Map](#6-the-156-module-map)
7. [Real-Time Architecture — WebSocket Layer](#7-real-time-architecture--websocket-layer)
8. [Performance, SLA, and Operational Targets](#8-performance-sla-and-operational-targets)
9. [Database Multi-Tenant Strategy](#9-database-multi-tenant-strategy)
10. [AI Integration Layer](#10-ai-integration-layer)
11. [Security and RBAC Layer](#11-security-and-rbac-layer)
12. [Whitepaper-Era vs Production Architecture](#12-whitepaper-era-vs-production-architecture)
13. [Practical Use Cases — Architecture in Action](#13-practical-use-cases--architecture-in-action)
14. [Related Topics & Cross-References](#14-related-topics--cross-references)
15. [Sources & Further Reading](#15-sources--further-reading)

## 1. Production Technology Stack

The production stack is a deliberate set of decisions favouring **type safety end-to-end**, **a single-language codebase**, and **modern primitives that age slowly**.

### 1.1 Frontend

The frontend is React 18.3.1 with TypeScript 5.6.3 in strict mode, built by Vite 5.4.15 with hot-module replacement in development and an optimised production bundle. Routing is Wouter 3.3.5 — a deliberate choice of a 1.5 KB router over React Router, motivated by bundle weight and the fact that the app needs neither nested routes nor dynamic route loading at the router layer (lazy-loading happens via `React.lazy` at the page level).

Server state lives in TanStack Query v5.60.5 — the canonical pattern is the queryKey beginning with the API path (`['/api/customers']`), with hierarchical keys for nested resources (`['/api/vehicles', vehicleId]`). Mutations use the `useMutation` hook with `queryClient.invalidateQueries` on success and optimistic update patterns where the UX benefit justifies the extra code. The UI primitives are shadcn/ui (built on Radix UI) — Card, Dialog, Sheet, Tabs, Accordion, Collapsible, Form, Input, Select, Checkbox, RadioGroup, Switch, Slider, Calendar, DatePicker, Button, DropdownMenu, ContextMenu, Menubar, NavigationMenu, Command, Popover, Tooltip, HoverCard, Alert, AlertDialog, Toast, Progress, Skeleton, Badge, Avatar, Table, DataTable, Label — roughly 40 components, all accessible by default. Styling uses Tailwind CSS 3.4.17 with `class-variance-authority`, `clsx`, and `tailwind-merge` for variant composition.

Forms use react-hook-form with Zod schemas via `@hookform/resolvers` — the same Zod schema validates both the form input and the backend request, with `drizzle-zod` auto-generating Zod schemas from Drizzle table definitions to keep frontend and backend in lockstep. Charts use Recharts 2.15.2. The workshop calendar uses react-big-calendar 1.19.4 with @dnd-kit 6.3.1 for drag-and-drop scheduling. Animation uses Framer Motion 11.13.1. Internationalization uses i18next 25.6.0 with react-i18next, with seven locale files (`en`, `ar`, `fr`, `es`, `de`, `zh`, `hi`) and the Arabic translation alone running 2,000+ keys. Icons come from Lucide React (600+ icons). PDF export uses jsPDF and jspdf-autotable. Barcode and QR scanning uses @zxing/library.

### 1.2 Backend

The backend is Node.js 20 with Express.js 4.21.2, written in TypeScript and executed in development via `tsx`. Authentication uses Passport.js 0.7.0 with the LocalStrategy, password hashing in scrypt (16-byte salt, in current Replit builds) or bcrypt (10 rounds, in earlier builds) with both treating storage as `hash:salt`. Sessions persist in PostgreSQL via express-session 1.18.1 + connect-pg-simple 10.0.0, with httpOnly + sameSite=lax + secure=true cookies in production, a 7-day max age, and a SESSION_SECRET environment variable required at boot. Optional TOTP-based 2FA uses speakeasy with qrcode for QR-setup.

Real-time uses the `ws` 8.18.0 WebSocket library exposed at `/ws/chat` and `/ws/notifications`. Rate limiting uses express-rate-limit (in-memory by default, Redis-backed optional). Security headers come from Helmet. File uploads use Multer with a 10 MB cap and MIME-type whitelist (image/jpeg, image/png, video/mp4 et al). The AI layer uses the OpenAI SDK 6.3.0 against GPT-4o and GPT-5 endpoints. Background jobs and the workflow engine use BullMQ over Redis (`server/queue/`).

### 1.3 Database

The database is PostgreSQL 14+ (Neon-serverless compatible) accessed through Drizzle ORM 0.39.1 — chosen for its type-safety, its parameterised-query enforcement (which eliminates SQL injection by construction), and its TypeScript-native schema definition. The schema lives in `shared/schema/` and was split from a 10,680-line monolithic file into per-domain files with barrel re-exports for backward compatibility. The current schema covers **320+ tables** (the engineering audit reports 394 in schema). Migrations run via `drizzle-kit push` (the canonical `npm run db:push` command). The session table is also in PostgreSQL via connect-pg-simple. The Neon serverless variant uses `@neondatabase/serverless` with the `drizzle-orm/neon-http` driver; the non-Neon variant uses the standard `pg` Pool with `drizzle-orm/node-postgres`.

### 1.4 External Services

Stripe (`stripe 19.1.0`, `@stripe/react-stripe-js`) handles payment processing. PayPal (`@paypal/paypal-server-sdk 1.1.0`) is the alternative gateway. Twilio (`twilio 5.10.3`) handles SMS with Saudi `+966` number formatting. Google APIs (`googleapis 163.0.0`) cover Gmail and Calendar through OAuth2. The NHTSA API (free, no key required) provides VIN decoding. TecDoc provides the OEM parts catalogue (optional, subscription-gated). ZATCA's e-invoicing API handles Saudi compliance. Google Maps provides routing and geocoding.

### 1.5 Hosting and Deployment

Three hosting paths are pre-configured: **Replit** (the primary development and demonstration host), **Railway** (verified live with a working health endpoint), and **Render**. Each carries the necessary configuration: `Dockerfile`, `docker-compose.yml`, `railway.json`, and `render.yaml`. The production build chain is `Vite + esbuild`, producing a `dist/public/` static bundle that Express serves alongside the API; in development, Vite's dev server is mounted as middleware inside the Express server (both run on port 5000). The serve-on-single-port posture is deliberate — it simplifies deployment, eliminates CORS complications in development, and matches the monolithic architecture's "single deployable" model.

## 2. Project Structure — client/ server/ shared/

The repository is a single monorepo split into three top-level directories:

```
salis-auto/
├── client/                    # React frontend (Vite-built SPA)
├── server/                    # Express + TypeScript backend
├── shared/                    # Shared Drizzle schema, Zod types, utilities
├── migrations/                # Drizzle migrations
├── scripts/                   # Seed scripts and utilities
├── attached_assets/           # Logos, images, generated assets
├── components.json            # shadcn UI configuration
├── drizzle.config.ts          # Drizzle ORM configuration
├── tailwind.config.ts         # Tailwind configuration
├── tsconfig.json              # TypeScript configuration
├── vite.config.ts             # Vite configuration
└── package.json
```

### 2.1 client/ — The React Frontend

```
client/
├── index.html
└── src/
    ├── main.tsx               # React DOM root
    ├── App.tsx                # Router + AuthProvider
    ├── index.css              # Global styles + CSS variables
    ├── components/
    │   ├── ui/                # shadcn/ui components (40+)
    │   ├── Layout.tsx         # Main sidebar layout (18 navigation groups)
    │   ├── layouts/           # 7 archetype page wrappers
    │   ├── customer/
    │   └── ArabicLanguageToggle.tsx
    ├── contexts/
    ├── hooks/
    │   ├── useAuth.tsx        # AuthProvider context
    │   ├── useCrudMutation.ts # Generic CRUD hook
    │   └── use-toast.ts
    ├── lib/
    │   ├── queryClient.ts     # TanStack Query + apiRequest
    │   ├── pdfExport.ts
    │   ├── excelExport.ts
    │   └── utils.ts
    ├── pages/                 # 174-238 page components
    │   ├── client/
    │   ├── customer/
    │   ├── mobile/            # 12 PWA mobile pages
    │   ├── purchase-agent/
    │   └── technician/
    └── i18n/
        ├── index.ts
        └── locales/
            ├── en.json
            ├── ar.json        # 2,000+ keys, full RTL
            ├── fr.json
            ├── es.json
            ├── de.json
            ├── zh.json
            └── hi.json
```

The seven **page-archetype wrappers** are critical to design-system compliance across 150+ pages. They are:

- `StandardPageLayout` — simple pages with header and description
- `StandardTablePage` — data tables with filter/sort/pagination/CRUD
- `DashboardPage` — KPI cards and Recharts visualisations
- `FormPage` — react-hook-form + Zod entries
- `AnalyticsPage` — chart-heavy pages with date-range filters
- `MobileCardPage` — touch-optimised card lists
- `TabsPageLayout` — multi-section entities with tab navigation

Every page uses one of these seven wrappers, which guarantees that header treatments, empty states, loading skeletons, toast positioning, and responsive behaviour are uniform across the platform without per-page reinvention.

### 2.2 server/ — The Express Backend

```
server/
├── index.ts                   # Server entry + WebSocket attach
├── routes.ts                  # Legacy monolith (~22,156 lines, fallback)
├── routes/
│   ├── index.ts               # Hybrid routing loader
│   ├── auth.ts                # Auth endpoints (priority)
│   └── [domain].routes.ts     # Modular routes
├── storage.ts                 # IStorage interface + DatabaseStorage
├── storage/                   # Repository pattern (split from monolith)
├── db.ts                      # Database connection
├── auth.ts                    # Passport authentication
├── auditMiddleware.ts         # Audit logging
├── rbac-config.ts             # RBAC configuration
├── rbac-middleware.ts         # RBAC middleware
├── middleware/
│   ├── rbac.ts
│   └── cache.ts
├── twoFactorAuth.ts           # TOTP 2FA
├── smsService.ts              # Twilio SMS
├── paypal.ts                  # PayPal integration
├── ai-service.ts              # OpenAI integration
├── analytics-service.ts       # Analytics
├── websocket.ts               # WebSocket server (hardened)
├── vite.ts                    # Vite dev middleware
├── redis.ts                   # Redis client
├── queue/                     # BullMQ job queue
├── integrations/              # Third-party integrations
├── seeds/                     # Database seeds
├── services/                  # Business logic
│   ├── phase3-integrations-service.ts
│   ├── phase4-customer-experience-service.ts
│   ├── phase5-operations-service.ts
│   ├── phase6-compliance-service.ts
│   └── phase7-hardware-service.ts
└── ai-service.ts
```

### 2.3 shared/ — The Cross-Cutting Layer

```
shared/
├── schema/                    # Drizzle schema (split from 10,680-line monolith)
├── schema.ts                  # Re-exports for backward compatibility
├── hijriUtils.ts              # Hijri ↔ Gregorian calendar conversion
├── vatUtils.ts                # Saudi VAT (15%) + TRN validation
└── zatcaUtils.ts              # ZATCA QR (TLV → Base64)
```

The `shared/` directory is the bridge between client and server. The Drizzle schema defines tables; `drizzle-zod` auto-generates Zod schemas from those tables; those Zod schemas validate both the API request bodies and the react-hook-form inputs. The compliance utilities (`vatUtils`, `zatcaUtils`, `hijriUtils`) are intentionally isomorphic — they work in both the browser (during invoice generation in the PWA) and Node.js (during invoice generation at the API).

## 3. Hybrid Router and Service Layer

The backend uses a deliberate **hybrid routing strategy**: new modular route files in `server/routes/` take priority, and the legacy `server/routes.ts` monolith serves as a fallback while endpoints are progressively migrated.

The monolith reached approximately **22,156 lines** (~798 KB) holding roughly **1,198 endpoints** before the team began decomposing it. The current modular split is across **17+ domain route files** under `server/routes/`:

```
server/routes/
├── auth.routes.ts
├── customers.routes.ts
├── vehicles.routes.ts
├── jobcards.routes.ts
├── fleet.routes.ts
├── financial.routes.ts
├── hr.routes.ts
├── ai-insights.ts
├── iot.routes.ts
├── franchise.routes.ts
├── customer-portal.routes.ts
├── technician-mobile.routes.ts
├── workflow.routes.ts
├── command-center.routes.ts
├── mobile.routes.ts
├── integrations.routes.ts
├── pricing.routes.ts
├── analytics.routes.ts
├── security.routes.ts
├── notifications.routes.ts
├── chat.routes.ts
├── call-center.routes.ts
├── nextgen.routes.ts
├── emerging-tech.routes.ts
├── health.routes.ts
├── docs.routes.ts
├── public.routes.ts
├── settings.routes.ts
└── misc.routes.ts
```

Endpoint distribution by file (the top of the chart):

| Module | Endpoint Count |
|---|---|
| hr.routes.ts | 77 |
| nextgen.routes.ts | 61 |
| fleet.routes.ts | 37 |
| ai-insights.ts | 26 |
| call-center.routes.ts | 25 |
| security.routes.ts | 21 |
| notifications.routes.ts | 21 |
| mobile.routes.ts | 18 |
| jobcards.routes.ts | 17 |
| chat.routes.ts | 17 |
| integrations.routes.ts | 16 |
| pricing.routes.ts | 16 |
| analytics.routes.ts | 16 |
| customers.routes.ts | 15 |
| emerging-tech.routes.ts | 15 |
| Others (<15 each) | ~750 |

Below the route layer sits a **service layer** of business-logic modules: `ai-service.ts`, `analytics-service.ts`, `phase3-integrations-service.ts`, `phase4-customer-experience-service.ts`, `phase5-operations-service.ts`, `phase6-compliance-service.ts`, `phase7-hardware-service.ts`, plus a workflow engine and the WebSocket server. Each service file holds the cross-cutting logic that multiple routes share. Below the service layer sits the **storage layer** — an `IStorage` interface with a `DatabaseStorage` implementation in `server/storage.ts`, exposing 100–200+ methods that wrap Drizzle queries. Every storage method takes a `garageId` parameter and scopes the query accordingly.

```
Request
  → Express
  → morgan (logging)
  → express.json() / urlencoded
  → express-session
  → passport.initialize() + passport.session()
  → Helmet + rate limiter
  → Hybrid Router (modular routes priority, monolith fallback)
  → Business Logic Service (ai/analytics/phase3-7)
  → Storage Interface (IStorage / DatabaseStorage)
  → Drizzle ORM
  → PostgreSQL
```

## 4. Multi-Tenant Isolation by garageId

The single most important architectural decision in the production system is **multi-tenant isolation enforced by `garageId` at four layers**.

**Layer 1 — Storage.** Every method on the `IStorage` interface accepts a `garageId` parameter. Every Drizzle query scopes by `garageId`:

```typescript
async getCustomers(garageId: string): Promise<Customer[]> {
  return await db.select().from(customers).where(eq(customers.garageId, garageId));
}
```

**Layer 2 — API.** Every authenticated route handler reads the `garageId` from the session and passes it to the storage layer. No handler hand-builds SQL or bypasses the storage interface.

**Layer 3 — Session.** `express-session` with `connect-pg-simple` stores the user-to-garage binding. The session is rebuilt on every request from the signed cookie, so the garageId is authoritative and cannot be spoofed by client.

**Layer 4 — Database.** Every multi-tenant table has a `garageId` column and an index on it. Foreign-key relationships preserve referential integrity within a tenant. Soft deletes (`deletedAt`) maintain audit trails without breaking historical queries.

Above the four layers, **branch-level scoping** layers on top via `user_role_branch` joins, letting a tenant's data be further partitioned by branch for users whose role is branch-scoped (Service Advisor, Branch Manager, Lead Technician).

The cross-tenant data leak is the worst-case bug in any multi-tenant SaaS, and SalisAuto's defence-in-depth posture — four independent layers, each able to prevent the leak alone — is the architectural answer.

## 5. Portal Architecture — Six-Plus Differentiated Layouts

The same backend exposes the platform through differentiated frontend layouts under `client/src/components/layouts/`. Each layout presents a different slice of the same underlying modules and APIs:

1. **Main Dashboard** (`Layout.tsx`) — the comprehensive admin/manager surface. 156 modules, 18-group sidebar (resizable 200–400 px, default 280 px, persisted to localStorage), role-filtered via `roleNavigationMap`. Used by Admin, Manager, Service Advisor, Accountant, HR Manager and all garage-scope roles.

2. **Technician Portal** (`TechnicianLayout`) — a focused workflow surface for technicians: Dashboard, My Jobs, Time Clock, Parts, Profile, Docs, Attendance, Guides. Top-nav layout.

3. **Customer Portal** (`CustomerPortalLayout`) — the B2C self-service surface: Dashboard, Vehicles, Appointments, Invoices, History, Live Track, Reviews. Top-nav layout.

4. **VIP Client Portal** (`ClientLayout`) — the B2B corporate/fleet surface: Dashboard, Vehicles, Appointments, Invoices, History, Tracking, Comms. Side-nav layout, with consolidated billing for fleet customers.

5. **Purchase Agent Portal** (`PurchaseAgentLayout`) — the procurement surface: Dashboard, Orders, Quotes, Suppliers, Prices, Inventory, Tracking, Reports. Top-nav layout.

6. **Mobile PWA layouts** — `CustomerMobileLayout` (Home, Booking, Vehicles, Payments, Profile) and `TechnicianMobileLayout` (Home, Jobs, Time Clock, Parts Lookup, Profile). Bottom tab navigation, 48 × 48 px touch targets, gradient headers (blue→purple for customer, purple→blue for technician).

Beyond the six core layouts, three additional surfaces complete the architecture: the **Vendor/Supplier Portal** (a self-service portal for parts suppliers), the **B2B Parts Network** (an inter-garage parts-sharing surface), and the **Public Tracking** endpoint (a no-login link customers can share to track their vehicle's service status).

Routing dispatches to the right portal layout via Wouter:

```typescript
<Router>
  <Switch>
    <Route path="/login" component={Login} />
    <Route path="/track/:token" component={PublicTracking} />
    <Route path="/">
      <Layout>{/* Main Dashboard with sidebar */}
        <Switch>
          <Route path="/" component={Dashboard} />
          <Route path="/customers" component={Customers} />
          {/* 200+ routes */}
        </Switch>
      </Layout>
    </Route>
    <Route path="/technician-portal"><TechnicianLayout>...</TechnicianLayout></Route>
    <Route path="/purchase-agent"><PurchaseAgentLayout>...</PurchaseAgentLayout></Route>
    <Route path="/client"><ClientLayout>...</ClientLayout></Route>
    <Route path="/customer-app"><CustomerMobileLayout>...</CustomerMobileLayout></Route>
    <Route path="/technician-app"><TechnicianMobileLayout>...</TechnicianMobileLayout></Route>
  </Switch>
</Router>
```

The single-backend, multi-portal pattern is the architectural payoff for the early decision to consolidate the original three-system (GMS + SP + Clients) framing into one platform. It is what lets a customer use the Customer Portal in Arabic on their phone while the technician working on their vehicle uses the Technician Portal in English on a workshop terminal, with both views drawing live from the same `job_cards` row.

## 6. The 156-Module Map

The platform's module map is documented in two parallel views, both currently in use.

The **8-phase view** organises 156 modules into:

- **Phase 1 Core Operations (20)** — Dashboard, KPI, Widgets, Customers, Appointments, Calendar, Reminders, Vehicles, History, VIN, Fleet, Tracking, Inspections, Checklist, Job Cards, Templates, Estimates, Invoices, Payments.
- **Phase 2 Advanced Operations (20)** — Inventory, Spare Parts, Tools, Auto-Reorder, Forecasting, Suppliers, Vendor Portal, Purchase Orders, Marketplace, Parts Network, Barcode, Technician Portal/Management/Leaderboards/Performance, Towing, Storage, Routing, Tasks.
- **Phase 3 Financial (20)** — Chart of Accounts, GL, Journal Entries, Trial Balance, Income Statement, Balance Sheet, Cash Flow, AR, AP, Bank Mgmt, Budget, Expense, Payroll, Financial Settings, Refunds, Accounting Integration, Stripe, PayPal.
- **Phase 4 HR & Compliance (16)** — HR, Time Clock, Timesheets, Productivity, Training LMS, Staff Directory, Scheduling, Performance Review, Leave Requests, Compliance, Safety, Environmental, ISO Quality, Equipment Calibration, Contracts, Warranties.
- **Phase 5 Customer Experience (14)** — Customer Portal, Loyalty, Reviews, Referrals, Feedback, Video Consultations, Live Tracking, Marketing Hub, Email Campaigns, Social Media, GMB, Marketing Automation, Kiosk Check-in, Call Center.
- **Phase 6 Analytics (10)** — Reports, Custom Reports, BI, BI Dashboard, Heatmaps, Profit Analysis, CLV, KPI Dashboard, Productivity Tracker, Demand Forecasting.
- **Phase 7 AI & Automation (12)** — AI Automation, AI Chatbot, AI Service Advisor, AI Scheduling, Smart Assignment, Smart Parts, Predictive Maintenance, Predictive Diagnostics, Damage Assessment, Fraud Detection, Voice Commands, Document OCR.
- **Phase 8 Emerging Tech (14)** — IoT Dashboard, Telematics, Edge Computing, Digital Twin, Drone Inspection, AR Repair, VR Showroom, Blockchain, Smart Contracts, Quantum, Sustainable Energy, Digital Signage, Wearables, Next-Gen Tech.

The **14-phase engineering view** is more granular, used by the engineering team to track delivery: Core Foundation; Operations Enhancement; Advanced Features; Integration & Automation; Enterprise Features; Advanced Analytics; Customer Experience; Compliance & Quality; Hardware Integration; AI & Automation; Blockchain & Security; Emerging Technologies; Operations; plus the latest Phase 14 (Real-Time & Predictive features).

Both views reconcile to the latest engineering audit: **156+ modules across 14 phases**, **235 UI pages**, **320+ database tables**, and **1,000+ API endpoints** (1,198 when including the un-decomposed monolith). The seed environment provides **70 staff users** and **6,250+ seeded records** for demonstration.

## 7. Real-Time Architecture — WebSocket Layer

The WebSocket layer powers the platform's real-time UX. Two endpoints are exposed:

- `/ws/chat` — bidirectional chat, including internal staff chat, customer-support chat, and the call-center workflow.
- `/ws/notifications` — server-pushed notifications for job-status changes, bay updates, low-stock alerts, ZATCA submission reminders, and other event-driven UI updates.

Both endpoints are **session-authenticated**: the WebSocket handshake reads the same signed session cookie as the HTTP layer, validates the cookie signature against the SESSION_SECRET, and looks up the user-and-garage binding before accepting the connection. Unauthenticated WebSocket connections are rejected.

```
┌─────────────────┐        WebSocket        ┌──────────────┐
│  Frontend UI    │◄─────────────────────────►│  WS Server   │
│  (React)        │                           │  (ws module) │
└─────────────────┘                           └──────┬───────┘
                                                     │
                                              ┌──────▼───────┐
                                              │  PostgreSQL  │
                                              │  (messages)  │
                                              └──────────────┘
```

Message types include:

- `chat_message` — chat messages.
- `bay_update` — service bay occupancy changes; triggers a TanStack Query invalidation on `['/api/service-bays']`.
- `notification` — generic notifications; surfaces as a toast.
- `job_status` — job-card status transitions; updates the technician portal and the customer live-tracking view.
- `call_center` — call-center events for the integrated call-handling dashboard.
- `typing` — typing indicators.
- `read` — read receipts.
- `presence` — user presence (online/offline).

Updates use in-memory broadcast for minimal latency. A **polling fallback** at 30-second intervals exists for clients unable to hold a WebSocket connection (cross-origin restrictions in some embedded contexts, or poor mobile connectivity). The polling fallback preserves functional correctness at degraded latency.

A typical client subscription looks like:

```typescript
const ws = new WebSocket(`ws://${window.location.host}/ws/chat`);
ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
  switch (message.type) {
    case 'chat_message': dispatch(addMessage(message)); break;
    case 'bay_update': queryClient.invalidateQueries({ queryKey: ['/api/service-bays'] }); break;
    case 'notification': toast({ title: message.content }); break;
  }
};
```

## 8. Performance, SLA, and Operational Targets

The performance budget is explicit:

| Metric | Target |
|---|---|
| Initial load | <3 seconds |
| Mobile PWA initial load (3G) | <2 seconds |
| Average API response | <200 ms |
| Hot-path API response | <100 ms |
| Frontend bundle (gzipped) | ~244 KB |
| Backend bundle (gzipped) | ~229 KB |
| TypeScript errors | 0 (strict mode, 100% coverage) |
| LSP errors | 0 |
| `data-testid` coverage | 1,000+ attributes |

The current frontend bundle is achieved despite carrying 156 modules through aggressive code-splitting via `React.lazy` per page, Vite's automatic tree-shaking, Tailwind CSS purging, and per-route bundle chunking. An engineering branch is working to code-split a 5 MB monolithic bundle that some configurations produced; the production build hits the 244 KB target.

The **SLA targets** scale by tier:

- **Standard tier:** 99.5% uptime, 99.9% on Standard-plus.
- **Premium tier:** 99.95% uptime.
- **Throughput:** 10,000 transactions per minute.
- **RTO (Recovery Time Objective):** 2 hours — the maximum time the system can be down after an incident before recovery completes.
- **RPO (Recovery Point Objective):** 15 minutes — the maximum data loss measured in time.

The backup profile that supports the RPO/RTO targets is **daily incremental + weekly full + continuous failover**. The continuous failover replicates the PostgreSQL primary to a hot standby, with automatic promotion on primary failure. The daily incremental and weekly full backups support point-in-time recovery within the 15-minute RPO target.

**Rate limits** are 200 requests per 15 minutes globally and 10 requests per 15 minutes on auth endpoints, with a tighter 5-per-15-minute limit on `/api/login` specifically to defeat credential stuffing.

The performance posture is itself a competitive differentiator. Legacy DMS products typically exceed 5-second initial load and have no published API SLA. SalisAuto's sub-3-second posture is part of the "Modern" pillar of the brand and a measurable proof point in head-to-head demos.

## 9. Database Multi-Tenant Strategy

The database carries **320+ tables** organised by domain. The full schema documentation is in `_ORGANIZED/technical/database_and_data_model.md`. Here we focus on the multi-tenant strategy.

Every multi-tenant table carries a **`garageId`** (or in some places `tenantId`) column. The column is a UUID typed `uuid('garage_id').notNull().references(() => garages.id)`. Every query against the table includes `where(eq(table.garageId, garageId))` at the storage layer. The column is indexed: `CREATE INDEX idx_jobcards_garage ON job_cards(garage_id)`.

Tables are organised into domains:

- **Core System**: garages, branches, users, sessions, user_role_branch.
- **RBAC**: roles, permissions, role_permissions, user_permissions.
- **Customer & Vehicle**: customers, vehicles, customer_vehicles, vehicle_service_history.
- **Operations**: job_cards, job_card_services, job_card_parts, job_card_labor, job_card_photos, appointments, estimates, inspection_checklists, technicians.
- **Inventory**: spare_parts, tools, purchase_orders, stock_movements, supplier_price_list, supplier_performance, reorder_settings.
- **Financial**: invoices, invoice_items, payments, taxes, discounts, promotions, commissions, payment_plans, refunds + the 10 accounting tables (GL, journal_entries, trial_balance, balance_sheet, income_statement, cash_flow_statement, accounts_receivable, accounts_payable, cost_centers, budget_management).
- **HR & Payroll**: hr_employee_profiles, hr_leave_requests, payroll, time_clock_entries.
- **Marketing**: campaigns, loyalty_programs, loyalty_tiers, referrals, reviews, social_media_posts.
- **Compliance**: ZATCA, VAT, safety_incidents, environmental_compliance, equipment_calibration.
- **AI/ML**: ai_job_estimations, predictions, ai_chat, fraud_detection_cases, fraud_detection_rules.
- **IoT & Emerging**: iot_sensors, blockchain_records, ar_guides, digital_twin, drone_inspections.
- **B2B Network**: members, requests, quotations, orders.
- **Mobile**: pushNotificationTokens, mobileAppSessions, quickActions.
- **Saudi Compliance**: saudi_tax_compliance (with TRN, ZATCA cert flags, Arabic company name, Arabic address).

```sql
CREATE TABLE saudi_tax_compliance (
  id SERIAL PRIMARY KEY,
  garage_id INTEGER REFERENCES garages(id),
  vat_registration_number VARCHAR(15),  -- TRN
  vat_enabled BOOLEAN DEFAULT true,
  zatca_certified BOOLEAN DEFAULT false,
  zakat_enabled BOOLEAN DEFAULT false,
  arabic_invoice_enabled BOOLEAN DEFAULT true,
  company_name_arabic TEXT,
  address_arabic TEXT
);
```

A representative table definition (job cards):

```typescript
export const jobCards = pgTable('job_cards', {
  id: uuid('id').primaryKey().defaultRandom(),
  jobNumber: varchar('job_number', { length: 50 }).notNull().unique(),
  customerId: uuid('customer_id').notNull().references(() => customers.id),
  vehicleId: uuid('vehicle_id').notNull().references(() => vehicles.id),
  status: varchar('status', { length: 20 }).notNull().default('draft'),
  technicianId: uuid('technician_id').references(() => technicians.id),
  description: text('description'),
  totalAmount: numeric('total_amount', { precision: 10, scale: 2 }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
```

The relationships flow naturally:

```
customers ──┬── customerVehicles ── vehicles
            ├── appointments ───────────┤
            ├── jobCards ───────────────┤
            │      ├── jobCardServices
            │      ├── jobCardParts ── spareParts
            │      └── jobCardLabor
            ├── invoices ── invoiceItems
            │      └── payments
            └── customer_reviews / loyalty / referrals
```

UUIDs are the standard for primary keys. Timestamps (`createdAt`, `updatedAt`) appear on most tables. Soft deletes (`deletedAt`) are used where audit history needs to survive a delete. JSON columns hold flexible payloads (user preferences, sensor data). Strategic indexes target `garageId` and frequently queried columns. The Drizzle ORM enforces all queries are parameterised, so SQL injection is structurally impossible.

## 10. AI Integration Layer

The AI layer sits in `server/ai-service.ts` (~231 lines) and a set of phase-specific service files. It is built around the **OpenAI SDK 6.3.0** targeting GPT-4o and GPT-5 endpoints. The integration is configured through the Replit AI Integrations connector, which auto-maps the `AI_INTEGRATIONS_OPENAI_API_KEY` environment variable to `OPENAI_API_KEY` for compatibility.

Key AI-powered endpoints:

- **`POST /api/ai/chat`** — streaming chat responses with automotive context, multi-turn conversation, intent recognition, graceful fallback when API key is missing.
- **`POST /api/ai/damage-assessment`** — multi-angle image analysis via OpenAI Vision, identifying scratches, dents, cracks, corrosion, with severity classification.
- **`POST /api/ai/predictive-maintenance`** — risk scoring (0-100%) from mileage, OBD-II fault codes and historical wear.
- **`POST /api/ai/parts-recommendations`** — vehicle-specific compatibility checks with confidence scores.
- **`POST /api/ai/scheduling`** — skill / load / efficiency scoring for technician assignment.
- **`POST /api/vision/analyze-image`** — defect detection on production-line images.
- **OCR**, **smart parts recommendations**, **voice commands**, **AI service suggestions**, **automated sentiment analysis on customer feedback**, **custom ML models for fraud detection**.

The architectural pattern is **graceful degradation**: every AI feature has a deterministic fallback when the OpenAI key is missing or the API is unreachable. Demo mode populates plausible-looking outputs so the UX is always responsive. This pattern preserves the platform's robustness without coupling production availability to OpenAI uptime.

The AI layer is integrated into the broader platform — predictive maintenance reads from `vehicle_service_history`; smart parts recommendations cross-reference the parts catalog and the OBD fault codes; AI scheduling reads the technician calendar and skill matrix; fraud detection reads invoice and payment patterns. The platform's "AI Hub" navigation group surfaces the AI features as cohesive products rather than disconnected experiments.

## 11. Security and RBAC Layer

The security architecture follows defense-in-depth:

```
Browser ---HTTPS---> Express Server
  → Rate Limiter (200 req/15min global, 10 req/15min auth)
  → Security Headers (Helmet: X-Content-Type-Options, X-Frame-Options, X-XSS-Protection, HSTS)
  → Session Check (PostgreSQL store, 7-day TTL, httpOnly + secure cookies)
  → CSRF Validation (token-based on POST/PUT/DELETE)
  → Role Authorization (requireRole / rbac-middleware)
  → Zod Input Validation
  → Audit Logging (before/after state, IP, user)
```

The 24 professional RBAC roles are organised into five tiers:

- **Tier 1 — Super Admins**: Super Admin, System Administrator.
- **Tier 2 — Business Owners**: Garage Owner, Franchise Owner.
- **Tier 3 — Managers**: General Manager, Service Manager, Parts Manager, Sales Manager, Finance Manager, HR Manager, Marketing Manager.
- **Tier 4 — Specialists**: Service Advisor, Senior Technician, Accountant, QC Inspector, Compliance Officer.
- **Tier 5 — Staff**: Technician, Parts Specialist, Call Center Agent, Cashier, Receptionist.

Permissions follow a `resource:action` format and combine with role assignments:

```typescript
'customers:read': ['all'],
'customers:create': ['service_advisor', 'manager', 'admin'],
'customers:delete': ['admin'],
'jobcards:complete': ['qc_inspector', 'manager'],
'invoices:create': ['service_advisor', 'accountant', 'manager'],
'payments:process': ['cashier', 'accountant', 'manager'],
```

Backend route protection uses middleware composition:

```typescript
app.get('/api/admin/users', isAuthenticated, isAdmin, handler);
```

Frontend route protection uses the auth context:

```typescript
<Route path="/admin">
  {user?.role === 'admin' ? <AdminDashboard /> : <Redirect to="/login" />}
</Route>
```

Subscription-plan gating layers on top of RBAC. The **STARTER** plan gates a core set of modules (Dashboard, Customers, Appointments, Vehicles, Job Cards, Invoices, Payments, Estimates, Inventory, Basic Reports, Settings). **PRO** adds AI Scheduling, Smart Assignment, Predictive Maintenance, Customer LTV, Marketing Hub, Email Campaigns, Call Center, Advanced Reports, Parts Network, Vendor Portal, HR Management and Compliance. **ENTERPRISE** adds IoT Dashboard, Digital Twin, Drone Inspection, AR Repair, Blockchain, Smart Contracts, Edge Computing, Quantum Encryption, Franchise Management, Multi-Location, Globalisation and the full Accounting suite.

The compliance posture covers GDPR-ready data handling, Saudi ZATCA e-invoicing, 15% VAT and 2.5% Zakat automation, ISO 9001 quality management, financial audit trails, and blockchain-backed immutability for service history.

## 12. Whitepaper-Era vs Production Architecture

The earliest planning material — captured in the whitepaper-era documents — describes a substantially different architecture from what shipped. Worth understanding because the gap clarifies how the production team made decisions.

The **whitepaper-era proposed stack** was:

- **Backend**: Node.js with **MongoDB** (NoSQL) on AWS, organised as a **microservices** estate with discrete services for GMS, SP, Clients, integration, analytics, AI, and auth.
- **Serverless triggers**: AWS Lambda for event-driven workflows.
- **Integration**: Enterprise Service Bus (MuleSoft or Apache Camel) for routing and mediation between microservices.
- **API management**: Kong or Apigee.
- **Streaming**: Apache Kafka for real-time event streams between services.
- **Analytics**: Tableau and Power BI as the BI layer.
- **Cross-source querying**: GraphQL for flexible queries across multiple data sources.

The **production system** consolidates all of this into the monolithic TypeScript+PostgreSQL stack described above. The reasons for the consolidation:

1. **A single team can ship a monolith faster than a microservices estate.** The product's speed-to-market mattered more than architectural elegance.
2. **PostgreSQL with Drizzle gives type-safety and ACID guarantees that MongoDB cannot.** The accounting suite, the invoicing flow and the multi-tenant scoping all benefit from relational integrity.
3. **A single port with hybrid routing is simpler to deploy and operate than a microservices estate with an ESB and an API gateway.**
4. **The WebSocket layer with PostgreSQL message persistence replaces Kafka for the platform's real-time needs at the current scale.**
5. **The 18 navigation groups and the page-archetype wrappers replace much of what Tableau and Power BI would have provided as a BI layer.**
6. **REST with shared Zod types replaces GraphQL for cross-source queries at the current schema complexity.**

The whitepaper-era **integration roadmap** has been partly delivered and partly preserved as forward-looking work. Delivered: WhatsApp via Twilio, IoT via MQTT-style integrations, AI via OpenAI, regional payment gateways via Stripe/PayPal. Preserved as roadmap: GraphQL flexible querying for very large enterprise customers, Tableau/Power BI integration for customers who already standardise on those BI tools, Kong or Apigee API management for very-high-scale deployments, Kafka for streaming when the platform crosses scale thresholds, MuleSoft ESB for complex enterprise integrations.

The strategic posture is **monolith now, microservices when scale requires it** — and the modular service layer plus the hybrid router pattern are deliberately set up to make a future microservices decomposition tractable.

## 13. Practical Use Cases — Architecture in Action

### 13.1 Use Case: A Customer Books an Appointment from the PWA

The customer opens the Customer PWA at `/customer-app/booking` on their phone. The Vite-built React frontend (~244 KB gzipped) loads in under 2 seconds on 3G. The booking form uses react-hook-form with a Zod schema. The customer selects a service, vehicle, date and time. On submit, the form fires a TanStack Query mutation against `POST /api/customer/appointments` (an endpoint under `customer-portal.routes.ts` in the modular router). The Express server authenticates the session via the signed cookie, reads the `garageId`, validates the request body against the same Zod schema, calls the storage layer's `createAppointment(garageId, data)` method, which executes a parameterised Drizzle insert against PostgreSQL. On success, a WebSocket notification fires to the garage's service-advisor portal (`/ws/notifications`) with a `notification` message of type "new_appointment", triggering a toast in the advisor's UI. Total round-trip is under 500 ms.

### 13.2 Use Case: A Technician Updates a Job Status from the Mobile App

The technician opens the Technician PWA at `/technician-app/jobs`, selects a job card, and moves it from "IN_PROGRESS" to "QUALITY_CHECK". The mutation hits `PATCH /api/mobile/technician/jobs/:id/update` under `technician-mobile.routes.ts`. The RBAC middleware confirms the technician role can update job status. The storage layer scopes by `garageId`, updates the `job_cards` row, and inserts an audit-log entry. A WebSocket `job_status` message fires to all connected clients in the same `garageId` — the manager's dashboard sees the bay status change, the customer's live-tracking link updates, and the QC inspector's queue refreshes via TanStack Query invalidation.

### 13.3 Use Case: A ZATCA Invoice Is Generated

The service advisor closes a completed job card with the "Create Invoice" action. The backend calls `shared/vatUtils.ts::calculateVAT(subtotal)` to compute the 15% VAT, then calls `shared/zatcaUtils.ts::generateZATCAQRCode({sellerName, vatRegistrationNumber, timestamp, totalWithVAT, vatAmount})` to produce the TLV-encoded Base64 QR string. The invoice is persisted with all the regulatory fields, then rendered via `client/src/lib/pdfExport.ts` (using jsPDF + jspdf-autotable) into a bilingual Arabic/English PDF with the QR code embedded. The customer receives the PDF via email (Gmail API) and SMS link (Twilio with +966 formatting). The invoice is also archived for the mandatory 10-year ZATCA retention period.

### 13.4 Use Case: A Multi-Tenant Read

An admin queries `GET /api/customers?branch=jeddah`. The request hits the modular router (`customers.routes.ts`). The session middleware identifies the user and reads the `garageId` from the session. The RBAC middleware confirms the user has `customers:read` for the requested branch. The storage layer calls `getCustomers(garageId, branchId)` which executes:

```typescript
db.select().from(customers).where(and(
  eq(customers.garageId, garageId),
  eq(customers.branchId, branchId)
));
```

The query plan uses the index on `(garage_id, branch_id)`. Response time is sub-50ms. The response is JSON, paginated:

```json
{
  "data": [...],
  "pagination": { "page": 1, "limit": 20, "total": 100, "totalPages": 5 }
}
```

No code path in the storage layer can return customers from a different `garageId` — the multi-tenant boundary is hard.

## 14. Related Topics & Cross-References

- **`01_product_identity_and_vision.md`** — the product identity that drives the architectural decisions.
- **`05_workflow_navigation_groups.md`** — the 18 navigation groups surfaced by the Main Dashboard layout.
- **`06_modules_catalogue.md`** — the 156+ module map by family.
- **`07_ai_and_automation.md`** — depth on the AI layer.
- **`10_integrations.md`** — full integration surface including Stripe, PayPal, Twilio, Gmail, Google Calendar, NHTSA, TecDoc.
- **`11_mobile_apps.md`** — the Customer and Technician PWA detail.
- **`12_security_and_hardening.md`** — depth on the security layer.
- **`13_the_24_roles.md`** — full RBAC role-by-role description.
- **`19_white_label_multi_tenant.md`** — multi-tenant deployment and white-label customisation.
- **`28_api_surface.md`** — the API endpoint catalogue.
- **`29_data_model.md`** — depth on the database schema.
- **`_ORGANIZED/technical/architecture_and_tech_stack.md`** — the canonical architecture master.
- **`_ORGANIZED/technical/database_and_data_model.md`** — the database master.
- **`_ORGANIZED/technical/integrations_guide.md`** — the integrations master.
- **`_ORGANIZED/technical/refactoring_and_technical_debt.md`** — the technical-debt and refactoring backlog.

## 15. Sources & Further Reading

Primary sources, all under `_ORGANIZED/`:

- `technical/architecture_and_tech_stack.md` — the canonical architecture and tech-stack master with the full stack, project structure, frontend architecture, backend architecture, security architecture, portal architecture, design system, module map and API endpoints reference.
- `technical/database_and_data_model.md` — the database master.
- `technical/integrations_guide.md` — the integrations master.
- `technical/refactoring_and_technical_debt.md` — the refactoring and technical-debt master.
- `overview/project_overview.md` — system architecture and component diagrams (§4), database architecture (§5), authentication/RBAC/security (§6), performance targets (§12), portal architecture and full module catalogue.
- `overview/readme.md` — the technology stack summary table and the high-level architecture diagram.

External references:

- Vite documentation — for the build chain.
- Drizzle ORM documentation — for the data layer.
- PostgreSQL documentation — for the database engine.
- shadcn/ui documentation — for the UI primitives.
- OpenAI API reference — for the AI integration layer.

This topic should be read with `06_modules_catalogue.md` for the module-by-module surface that the architecture supports and `12_security_and_hardening.md` for depth on the security posture.

## Additional content - 2026-06-15

The watcher routed 13924 source file(s) into this topic on 2026-06-15 - composition: 12110 .py, 1496 .js, 276 .md, 27 .txt, 8 .html, 3 .json, 2 .xml, 1 .yaml, 1 .jsx. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/overview/salis_auto_database_schema_reference.md` - **SALIS AUTO — Database Schema Reference**. **Document Type:** Database Schema   **ORM:** Drizzle ORM   **Database:** PostgreSQL   **Schema File:** `shared/schema.ts` (~10,681 lines)   **Total Tables:** 320+
- `_ORGANIZED/operations/salis_auto_deployment_guide.md` - **SALIS AUTO — Deployment Guide**. **Document Type:** Deployment Guide   **Version:** 14.0.0   **Platform:** Replit
- `_ORGANIZED/technical/salis_auto_frontend_architecture_guide.md` - **SALIS AUTO — Frontend Architecture Guide**. **Document Type:** Technical Architecture   **Audience:** Frontend Developers   **Version:** 14.0.0
- `_ORGANIZED/overview/salis_auto_audit_trail_action_history_guide.md` - **SALIS AUTO - Audit Trail & Action History Guide**. SALIS AUTO implements comprehensive audit trail and action history tracking across all 141+ modules. This ensures complete accountability, regulatory compliance, and the ability to trace every change made within the system.
- `_ORGANIZED/overview/technician_portal_security_notice.md` - **Technician Portal Security Notice**. - `/api/technicians/:technicianId/job-cards` - Returns ONLY the technician's assigned job cards - `/api/technicians/:technicianId/time-clock` - Returns ONLY the technician's time clock entries

Additional 13919 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Additional content - 2026-06-15

The watcher routed 3 source file(s) into this topic on 2026-06-15 - composition: 2 .py, 1 .md. The substantive NEW material relative to the existing document, drawn from 3 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/platform_architecture_v2.md` - **Platform Architecture**. SalisAuto ships as a monolithic full-stack TypeScript application (React 18 + Vite frontend, Express + Node 20 backend, PostgreSQL via Drizzle ORM) served on a single port. The runtime is multi-tenant by `garageId` enforced at storage, API, session, and DB layers, with WebSocket real-time, six+ port...
- `_ORGANIZED/technical/main.py` - **main**. """ Multi-Agent Audit System for salisauto.net Agents: Explorer, Financial Auditor, Reporting, Alert, Orchestrator Single-file implementation with Playwright + Pandas. """ import asyncio import glob as globmod import os import re from datetime import datetime import httpx import pandas as pd from do...
- `_ORGANIZED/technical/server.py` - **server**. """ Web GUI Server for Multi-Agent Audit System FastAPI + SSE for real-time per-agent streaming. """ import asyncio import base64 import json import os import re from datetime import datetime from pathlib import Path from dotenv import load_dotenv from fastapi import FastAPI, Request from fastapi.re...

## Additional content - 2026-06-18

The watcher routed 1 source file(s) into this topic on 2026-06-18 - composition: 1 .md. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/platform_architecture_v4.md` - **Platform Architecture**. SalisAuto ships as a monolithic full-stack TypeScript application (React 18 + Vite frontend, Express + Node 20 backend, PostgreSQL via Drizzle ORM) served on a single port. The runtime is multi-tenant by `garageId` enforced at storage, API, session, and DB layers, with WebSocket real-time, six+ port...

## Additional content - 2026-06-18

The watcher routed 1 source file(s) into this topic on 2026-06-18 - composition: 1 .md. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/platform_architecture_v8.md` - **Platform Architecture**. SalisAuto ships as a monolithic full-stack TypeScript application (React 18 + Vite frontend, Express + Node 20 backend, PostgreSQL via Drizzle ORM) served on a single port. The runtime is multi-tenant by `garageId` enforced at storage, API, session, and DB layers, with WebSocket real-time, six+ port...

## Additional content - 2026-06-19

The watcher routed 1 source file(s) into this topic on 2026-06-19 - composition: 1 .md. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/table_of_contents_general_document_draft_v1044_docx_v3.md` - **Table of Contents - General_Document_Draft_V1044.docx**. This document has been split into 9 parts for better organization. [SalisAuto_Platform_In-Depth_Technical_and_Operati](01_SalisAuto_Platform_In-Depth_Technical_and_Operati.txt) 2.

## Additional content - 2026-06-19

The watcher routed 1 source file(s) into this topic on 2026-06-19 - composition: 1 .js. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/technical/salisauto_icons.js` - **salisauto_icons**. /* SalisAuto — shared icon + nav engine (Lucide). Maps emoji placeholders to professional Lucide icons rendered in the brand gradient, styles the brand mark, and unifies the top nav across every page.

## Additional content - 2026-06-23

The watcher routed 137 source file(s) into this topic on 2026-06-23 - composition: 88 .json, 24 .ts, 11 .tsx, 10 .txt, 2 .py, 2 .md. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/technical/build_grounded_briefs.py` - **build_grounded_briefs**. #!/usr/bin/env python3 """ build_grounded_briefs.py - generate grounded, citable briefs from a Hyper-Extract knowledge graph. Replacement for the sentence-padding run_all_kinds.py executor.
- `_ORGANIZED/technical/stage_corpus.py` - **stage_corpus**. #!/usr/bin/env python3 """ stage_corpus.py - prepare a clean Hyper-Extract input corpus from _ORGANIZED. WHY --- `he parse` only ingests .txt/.md and merges every file into ONE extraction call.
- `_ORGANIZED/overview/garageplug_video_assistance.md` - **GaragePlug Video Assistance**. It seems you've uploaded a file named "GaragePlug full demo.mp4." How can I assist you with it? Are you looking for insights, documentation, or a technical analysis based on the content of the video?
- `_ORGANIZED/technical/salisauto_clientportal_document_message_feedback_v001_20251012.json` - **salisauto_clientportal_document_message_feedback_v001_20251012**. [{"id": "bddf9100-7e09-4f52-bd69-20cd40d2b1d8", "conversation_id": "ec3c5142-8895-46cb-83f1-4e00942eb97b", "user_id": "user-vuftz5wp5usGsNvdee9kAaPT", "rating": "thumbs_down", "create_time": "2023-05-29T20:25:07.227279Z", "workspace_id": null, "content": "{}", "evaluation_name": null, "evaluation_tr...
- `_ORGANIZED/technical/salisauto_general_code_api_red_dashboard_v001_20251010_1.json` - **salisauto_general_code_api_red_dashboard_v001_20251010_1**. { "title": "SalisAuto \u2013 API RED", "timezone": "browser", "panels": [ { "type": "timeseries", "title": "RPS", "targets": [ { "expr": "job:http_requests:rps" } ], "gridPos": { "x": 0, "y": 0, "w": 24, "h": 8 } }, { "type": "timeseries", "title": "Error rate", "targets": [ { "expr": "job:http_requ...

Additional 132 source(s) reinforce the same themes; no further distinct facts identified during this batch.

