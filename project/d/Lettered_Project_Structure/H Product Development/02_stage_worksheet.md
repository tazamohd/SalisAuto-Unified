# Stage H Worksheet — Product Development

| | |
|---|---|
| **Audience** | Tech Lead or Product Manager recording the build plan and quality thresholds |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_stage_checklist.md`, `../../05_Product_Architecture_and_Design`, `../../v2_Developer_Pack/02_Developer_Pack` |

## Summary
Fill in roadmap horizons, cadence, team, stack, environments, and quality thresholds. SALIS AUTO examples come from the product roadmap, the development plan, the platform architecture brief, and the testing brief. The stack column reflects the shipped code base.

## 1. Roadmap horizons

| Horizon | Your features (metric, kill criterion) | SALIS AUTO example |
|---|---|---|
| Now (0 to 3 months) | | Private beta MVP: auth and tenant structure; job-card lifecycle; customer and vehicle master with VIN and plate; parts master; ZATCA B2C and B2B invoices with XML and QR; basic dashboard; customer portal v0; Arabic and English RTL default |
| Next (4 to 9 months) | | Multi-role permissions; appointment scheduling with bay capacity; reorder points and supplier orders; quote to approval to work order via SMS or WhatsApp; photos with EXIF stripping; technician PWA; Mada, Apple Pay, STC Pay; accounting export; reporting v1; service reminders |
| Later (10 to 18 months) | | Multi-branch consolidation; SSO; public REST API and webhooks; insurance claim attachment; parts marketplace; loyalty; AI-assisted estimation; Arabic speech to text; NPS loop |
| Exploratory (18+ months) | | Embedded working-capital lending; insurance partnerships; fleet APIs; cross-border compliance modules |

## 2. Delivery cadence

| Ceremony | Your timing | SALIS AUTO example |
|---|---|---|
| Sprint length | | Two weeks |
| Sprint planning | | Monday week 1, 90 minutes, backlog locked |
| Daily standup | | 15 minutes, async-first |
| Mid-sprint grooming | | Thursday week 1, 60 minutes |
| Sprint review | | Friday week 2, 60 minutes, demo to design partners when relevant |
| Retrospective | | Friday week 2, 45 minutes |
| Release train | | Every four weeks; hot-fix branches off the release tag |

## 3. Team (year one)

| Role | Your headcount | SALIS AUTO example |
|---|---|---|
| Tech Lead / Architect | | 1, reports to Founder |
| Senior full-stack | | 2 |
| Mid full-stack | | 2 |
| Junior full-stack | | 1 |
| QA / test automation | | 1 |
| DevOps / platform | | 1 |
| Product designer (Arabic-fluent) | | 1, reports to Founder |
| Product manager | | 1, reports to Founder |
| Customer success / pilot manager | | 1 |
| Total engineering and product | | 11 including Founder |

## 4. Stack (shipped)

| Layer | Your choice | SALIS AUTO example |
|---|---|---|
| Frontend | | React 18, TypeScript, Vite, shadcn/ui on Tailwind, wouter routing, TanStack Query v5 |
| Backend | | Node/Express, Zod validation, Passport.js sessions, WebSockets for real time |
| Data | | PostgreSQL (Neon or pg) via Drizzle ORM; Redis for rate limiting and queues |
| Production stack | | Docker Compose: Caddy, Postgres, Redis, Uptime Kuma |
| Scale | | 156+ modules, 235 UI pages, 407 schema tables, 1,000+ endpoints, 24 roles, 18 navigation groups |
| Performance targets | | Initial load under 3 s; API under 200 ms average; 99.5%+ uptime; zero TypeScript errors |

## 5. Definition of Ready and Done

| Item | Your rule | SALIS AUTO example |
|---|---|---|
| Ready: acceptance criteria | | Written before sprint entry |
| Ready: Arabic copy | | Drafted; RTL screenshot for any UI work |
| Ready: data and telemetry | | Data-model impact documented; telemetry events listed |
| Done: review | | One reviewer; two for billing, ZATCA, auth, or row-level security |
| Done: tests and checks | | Unit and integration passing on CI; linter and type check clean |
| Done: localization | | Arabic reviewed by Arabic-fluent reviewer; every new string in all seven locale files |
| Done: documentation | | Docs updated; telemetry firing in staging |

## 6. Environments

| Environment | Data | Refresh | SALIS AUTO example |
|---|---|---|---|
| local | | | Faker-generated, on checkout |
| ci | | | Snapshot fixtures, per build |
| dev | | | Synthetic, daily |
| staging | | | Anonymized production copy, PDPL-cleansed, weekly |
| sandbox | | | Tenant-isolated customer test mode, never refreshed |
| prod | | | Live |
| audit | | | Read-only mirror, last full month |

## 7. Quality thresholds

| Metric | Your threshold | SALIS AUTO example |
|---|---|---|
| Test pyramid | | 60% unit, 30% integration, 10% E2E |
| Coverage | | 70% branches, functions, lines, statements |
| Release blockers | | Any open critical bug; any 500 on tested routes |
| Latest readiness result | | January 7 2026: 246 routes in the app, 215 tested via HTTP, zero 404, zero 500 |
| Known gaps | | Reporting and mobile experience rated 3.8 of 5 by customers; flagged for roadmap investment |

## Open items
- Stack discrepancy between the architecture plan (Next.js, Fastify, Prisma) and the shipped code base; shipped stack used.
- Confirm current status of the December 2025 critical bugs (HR probation column, service-bays storage, expenses method) `[to confirm]`.
