# Api Surface

_Wave-2 discovery doc drafted on 2026-06-18 for theme `theme_02_vertical_plays`. Source: `_ORGANIZED/overview/api_surface_v5.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

_Wave-1 expansion drafted on 2026-06-15 for theme `theme_02_vertical_plays`. Source: `_ORGANIZED/overview/api_surface_v3.md`. This expansion takes the source content and develops the Theme 02 Vertical Plays angle in depth._ SALIS AUTO exposes a REST API at version 14.0.0 (OpenAPI 3.0) consisting of 1,000+ documented endpoints, 350+ internal routes, and 25+ external integration touchpoints spanning customer management, vehicles, job cards, inventory, invoices, payments, accounting, HR, marketing, AI/ML, loyalty, fleet, compliance, IoT, and emerging-technology domains. The web client authenticates via Passport.js session cookies persisted to PostgreSQL through `connect-pg-simple`; mobile and third-party API clients authenticate via JWT Bearer tokens generated at `/api/auth/generate-token`; OAuth 2.0 handles Google Calendar and Gmail with automatic token refresh. The mobile API is namespaced under `/api/mobile/*` and is JWT-only. Three production WebSocket channels (`/ws/chat`, `/ws/servi

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/api_surface_v5.md` as material that belongs in theme `theme_02_vertical_plays` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

The complete OpenAPI 3.0 specification is published at `GET /openapi.json` and an AI plugin manifest at `GET /.well-known/ai-plugin.json` enables GPT and similar agents to invoke the platform programmatically. Rate limits scale from 5/min for auth to 1,000/hour for general authenticated calls and 20/min for AI endpoints. Pagination uses the `?page=1&limit=20` conventi This document expands every domain into endpoint-level reference, with example payloads, the WebSocket protocol, the authentication flows, rate limits, and an industry-API benchmark comparison. [Authentication and Session Management](#1-authentication-and-session-management) 2.

## Connection to the parent theme

[Core REST Endpoints by Domain](#2-core-rest-endpoints-by-domain) 3. [Mobile API Namespace](#3-mobile-api-namespace) 4. [WebSocket Channels and Real-Time Events](#4-websocket-channels-and-real-time-events) 5. [OpenAPI Schemas and the AI Plugin Manifest](#5-openapi-schemas-and-the-ai-plugin-manifest) 6.

## Differences from existing wave-1 expansions

[Rate Limiting, Pagination, and Error Conventions](#6-rate-limiting-pagination-and-error-conventions) 7. [Plugin and Extension Architecture (Planned)](#7-plugin-and-extension-architecture-planned) 8. [Industry API Benchmarks](#8-industry-api-benchmarks) --- SalisAuto supports three authentication modes simultaneously, chosen based on client type. The decision is driven by the channel: browser-based UI uses session cookies, mobile and external API clients use JWT Bearer, and Google service integrations use OAuth 2.0 through Replit connectors.

## Open questions raised

The web client uses Express sessions backed by Passport.js, with state persisted to PostgreSQL via the `connect-pg-simple` package. The cookie name is `connect.sid`, set with `HttpOnly`, `SameSite=Lax`, and (in production) `Secure`. Session TTL is 7 days, with automatic renewal on activity. ``` POST /api/login Content-Type: application/json { "email": "admin@salisauto.com", "password": "admin123" } Response 200: Set-Cookie: connect.sid=s%3A...; Path=/; HttpOnly; SameSite=Lax { "user": { "id": 1, "email": "admin@salisauto.com", "name": "System Administrator", "role": "SYSTEM_ADMIN" } } ``` The session table in PostgreSQL has three columns: `sid varchar PRIMARY KEY`, `sess jsonb`, `expire timestamp`.

## Recommended next steps

The session row is updated on every authenticated request to extend the TTL. Mobile apps and third-party integrations exchange credentials for a JWT at `POST /api/auth/generate-token`. The JWT is signed with HS256 and carries the user ID, role, tenant, and an expiration claim (typically 24 hours, with refresh-token rotation planned). The token is sent on every subsequent request in the `Authorization: Bearer <token>` header.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_02_vertical_plays` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/api_surface_v5.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_02_vertical_plays/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_02_vertical_plays/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
