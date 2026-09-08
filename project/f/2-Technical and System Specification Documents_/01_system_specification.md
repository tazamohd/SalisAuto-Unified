# System Specification

| | |
|---|---|
| **Audience** | Technical evaluators, architects, engineering leads, due-diligence teams |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_api_and_integration_specification.md`, `03_security_and_compliance_specification.md`, `../../a/03_Architecture/`, `../../a/04_Data/` |

## Summary

SALIS AUTO is a single full-stack TypeScript application serving a React client and an Express API from one origin, backed by PostgreSQL and Redis, deployed as a container behind a reverse proxy. This document specifies the runtime, the data layer, the tenancy model, and the performance envelope. It is the technical answer to "what am I actually buying".

## Architecture

The shipped system is a modular monolith, not a microservice estate. The earliest planning material proposed three services, garage management, spare parts, and clients, communicating over internal REST. The delivered product collapses these into one deployable unit, which removes cross-service consistency problems in a domain where a job card, its parts, and its invoice must stay in step.

| Concern | Implementation |
|---|---|
| Client | React 18 and TypeScript, bundled by Vite, single-page application |
| Client routing | wouter, chosen for a minimal bundle and instant transitions |
| Server state | TanStack Query version 5, which keeps server state out of client state and caches aggressively |
| Component library | shadcn/ui over Tailwind, extended by the internal design system version 14.0.0 |
| Server | Node with Express, TypeScript throughout |
| Validation | Zod schemas at every boundary, shared between client and server where the shape is the same |
| Data access | Drizzle ORM against PostgreSQL, parameterised by construction |
| Cache and sessions | Redis |
| Realtime | WebSocket channel for bay occupancy, job status, and notification push |

### Route organisation

The API began as a single large route file carrying roughly 1,100 endpoints and is being decomposed into modular domain route files. About 483 endpoints across roughly 110 files have been moved into the modular catalogue, grouped into nine domains: authentication and platform, customers and vehicles, operations, inventory and purchasing, sales and finance, technicians and HR, AI and IoT, marketing and notifications, and compliance, fleet, and miscellaneous. Both surfaces are documented; the modular catalogue is the target state.

## Data layer

| Aspect | Detail |
|---|---|
| Engine | PostgreSQL, driver selected between the serverless and standard clients by environment |
| Schema | Defined in a single shared TypeScript schema module, currently 407 tables |
| Access | A storage layer sits between routes and the ORM so that route handlers never build queries directly |
| Migrations | A migration runner exists in the server scripts directory. The container and compose stack invoke a migrate script that must be present in the package manifest before the next production image build |
| Sessions | Persisted in a dedicated sessions table rather than in memory, so restarts do not sign users out |

## Tenancy

Every tenant is a garage. Isolation is enforced at four layers rather than one:

1. **Storage layer.** Every query carries the tenant's garage identifier; the layer refuses queries that omit it.
2. **API layer.** Route handlers resolve the tenant from the session, never from client-supplied input.
3. **Session layer.** The signed-in session binds user, role, and tenant together.
4. **Database layer.** Tenant-scoped foreign keys and constraints prevent cross-tenant references.

White-label tenants add theming, custom domain via CNAME, branded invoice output, and their own colour, logo, typography, and favicon.

## Performance envelope

| Target | Value |
|---|---|
| Initial page load | Under 3 seconds |
| Average API response | Under 200 milliseconds |
| 95th percentile API response | Under 500 milliseconds |
| 99th percentile database query | Under 2 seconds |
| Synchronisation latency | 5 seconds maximum |
| Headroom on processor, memory, and disk | 30 percent provisioned |
| Uptime | 99.5 to 99.95 percent by tier |

Scaling is vertical first, then horizontal behind the proxy, with the database scaled independently. Caching is layered: TanStack Query on the client, Redis on the server, and the proxy in front.

## Deployment topology

A Docker Compose production stack runs four services: Caddy as reverse proxy and automatic TLS, the application container, PostgreSQL, Redis, and Uptime Kuma for external availability checking. Configuration is entirely environment-variable driven; variables are referenced by name in all documentation and never by value. Platform-as-a-service deployment is also supported for smaller installations.

## Internationalisation

Seven interface languages: English, Arabic, French, Spanish, German, Chinese, and Hindi. Arabic is the primary right-to-left locale and drives layout mirroring, numeral handling, and date presentation, including Hijri alongside Gregorian. Over 2,000 translation keys cover the full interface.

## Open items

- Add the migrate script to the package manifest so the container and compose stack stop referencing a script that is not defined.
- Route decomposition is partially complete. Track the remaining legacy endpoints against the modular catalogue.
- Confirm whether horizontal scaling of the application container has been exercised under load in production. `[to confirm]`
