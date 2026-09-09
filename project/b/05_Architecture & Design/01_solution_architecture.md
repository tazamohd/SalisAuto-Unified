# Solution Architecture

| | |
|---|---|
| **Audience** | Solutions architects, senior engineers, technical buyers, integration partners |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_design_system.md`, `03_multi_tenant_and_security_design.md`, `../03_Technical Docs/01_architecture.md`, `../../2/MASTER_ARCHITECTURE.md` |

## Summary

This document describes SALIS AUTO as a solution rather than as code: which business capabilities it delivers, how they map onto architectural layers and portals, how the three original systems (GMS, SP, CRM) flow into one another, what the platform integrates with, and how it is hosted. It closes by reconciling the live production architecture with the rebuild target so that architects can reason about both.

## Capabilities and layers

| Layer | Responsibility | Realised by |
|---|---|---|
| Experience | Role-specific portals and layouts in seven languages with Arabic RTL primary | React 18 SPA with wouter routing; nine portal layouts; Design System v14.0.0 |
| Application | Business workflows, validation, authorisation, orchestration | Express hybrid router (modular files first, legacy monolith fallback); Zod contracts; RBAC middleware; BullMQ workflow engine and event bus |
| Domain services | AI, analytics, integrations, customer experience, operations, compliance, hardware | `*-service.ts` modules per domain and phase |
| Data | Tenant-scoped persistence, sessions, queues, cache | PostgreSQL through Drizzle; Redis; storage layer scoped by `garageId` |
| Integration | Payments, messaging, calendar, accounting export, vehicle data, AI, devices, government | Provider SDKs and signed webhooks |
| Platform | TLS, health, monitoring, backups, secrets | Caddy, Uptime Kuma, Docker Compose, environment configuration |

## Logical view

```
Customers, VIP clients, technicians, staff, purchase agents, vendors, parts-network members
        |            |             |            |             |
   Customer      Technician     Main        Purchase      Vendor / Parts
   Portal + PWA  Portal + PWA   Dashboard   Agent Portal  Network Portals
        \___________|_____________|____________|_____________/
                              |
                  React SPA served by Express (port 5000)
                              |
        Middleware: Helmet, rate limit, session, Passport, RBAC, Zod
                              |
        Hybrid router: server/routes/*.ts  ->  server/routes.ts (legacy)
                              |
        Domain services: AI, analytics, CX, operations, compliance, hardware, workflow
                              |
        Storage layer (IStorage / DatabaseStorage, garageId-scoped)
             |                 |                    |
        PostgreSQL         Redis (limits,     WebSockets (/ws/chat,
        (Drizzle, 407      BullMQ queues)     /ws/notifications)
         tables)
```

## The GMS, SP, and CRM flow

The three original systems survive as an integrated data flow rather than as separate services:

1. Customer request (CRM) becomes an appointment (GMS) through walk-in, phone, portal, or WhatsApp booking.
2. Vehicle check-in (GMS): plate recognition, digital walkaround, AI damage assessment, customer signature.
3. Job card creation (GMS) with smart technician assignment.
4. Parts requirement check (SP): reserve from stock or query multiple suppliers and raise a purchase order.
5. Service execution and quality control (GMS), including computer-vision QC.
6. Invoice and payment (GMS and CRM): VAT 15%, ZATCA QR and clearance, Stripe, PayPal, Mada, cash.
7. Customer feedback and sentiment (CRM), loyalty update (CRM), and a hash-chained blockchain service record.

Cross-cutting layers: predictive maintenance consumes service history (GMS) and parts wear (SP) to push recommendations through CRM channels; marketing segmentation (CRM) drives campaigns that convert into GMS appointments.

## Integration landscape

| Category | Providers and mechanism |
|---|---|
| Payments | Stripe (intents and signed webhook), PayPal (order create and capture), Mada, Apple Pay, Google Pay; STC Pay planned |
| Messaging | WhatsApp Business templates, Twilio SMS and voice with +966 enforcement, Gmail |
| Calendar | Google Calendar sync for appointments |
| Accounting export | QuickBooks, Xero, Sage, FreshBooks; standardised JSON and ZATCA-compatible XML planned |
| Vehicle data | NHTSA VIN decode, TecDoc catalogue |
| AI | OpenAI GPT-4o, GPT-4o-mini, Whisper; custom ML for predictive maintenance, fraud, demand |
| Devices | MQTT sensors, OBD, barcode and QR through the browser camera, digital signage, kiosk, LPR cameras |
| Government | ZATCA Fatoorah Phase 1 QR and Phase 2 clearance API; gate passes tied to paid invoices |
| Observability | Sentry (optional), Uptime Kuma, request ids |

Planned but not delivered from the whitepaper era: GraphQL for cross-source queries, an API gateway (Kong or Apigee), Kafka streaming, ESB mediation, Tableau or Power BI.

## Real-time and asynchronous work

WebSocket channels carry chat, presence, notifications, bay updates, and job status to connected clients with in-memory broadcast and polling fallback. BullMQ on Redis runs the workflow engine and event bus for notifications, reminders, reports, and integration retries. The rebuild target replaces these with pg-boss jobs and server-sent events to avoid an extra broker.

## Hosting topology

Reference deployment is a single VPS running Docker Compose: Caddy (public, TLS), app (private), Postgres 16 (private, KSA data residency), Redis 7 (private), Uptime Kuma (status subdomain), and an optional backup sidecar. PaaS descriptors exist for Railway, Render, and Replit. See `../03_Technical Docs/04_deployment_and_operations.md`.

Availability targets: 99.5% to 99.95% by tier, RTO 2 hours, RPO 15 minutes (24 hours maximum in the security brief), 10,000 transactions per minute.

## Architecture decisions on record

| Decision | Rationale |
|---|---|
| Monolith over microservices | Shipped faster; one language, one deployment; decomposition happens inside the monolith through modular routes |
| Hybrid router | Migrate the 22,000-line legacy route file endpoint by endpoint without a big-bang rewrite |
| Shared Zod schemas | One schema is the API type, the server guard, and the form validator |
| Tenant key on every row | Isolation enforced at the data layer, not only in application code |
| Dark-first design system | Workshops run long shifts; dark UI at a bay terminal is easier on the eyes |
| Advisory-only AI | Mandatory human approval keeps the platform's AI risk at low-to-medium |
| Money as integer halalas (rebuild) | No floating-point drift; nothing financial computed in the browser and trusted |

## Live monolith and rebuild target compared

| Concern | Live production | Rebuild target |
|---|---|---|
| Backend | Express, hybrid router | Fastify, schema-first |
| Auth | Passport sessions in Postgres; JWT for mobile | JWT access 15 min plus rotating 30-day refresh with reuse detection; argon2id |
| Tenancy | `garageId` column plus storage scoping | `org_id` and `branch_id` on every table enforced by PostgreSQL row-level security set per request |
| Validation | Zod in `shared/` | Zod in a contract package imported by both sides |
| Files | Local and S3 | S3-compatible behind a storage adapter, MinIO in development |
| Jobs and real-time | BullMQ and WebSockets | pg-boss and SSE |
| Client routing and state | wouter, TanStack Query | React Router 6, TanStack Query, Zustand for session |
| Inventory of scope | Documented counts | Generated master screen registry; 402 capabilities from 191 desktop plus 113 mobile designs and 235 spec screens |

The rebuild's repository seam means screens do not change when the HTTP backend lands. Architects should record which track a change targets and avoid mixing assumptions.

## Open items

- Whether the rebuild target will replace the live monolith or coexist as a second product line `[to confirm]`.
- Formal architecture decision records exist only as prose in several documents; a numbered ADR log is recommended.
