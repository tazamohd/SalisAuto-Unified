# API and Integration Specification

| | |
|---|---|
| **Audience** | Integration partners, technical evaluators, engineers building against the platform |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_system_specification.md`, `../../c/Utilities_Openapi/`, `../../salisauto_Full_20_Bundles_MasterPack/salisauto_Integration_Suite_Bundle18/` |

## Summary

The platform exposes a REST API of over 1,000 endpoints, organised into nine domains, secured by session-based authentication with role-based authorisation, and complemented by a set of first-party integrations for invoicing, payments, messaging, calendar, and AI. This document specifies the conventions and the surface; the full endpoint catalogue lives in the OpenAPI utilities folder.

## Conventions

| Convention | Rule |
|---|---|
| Transport | HTTPS only; the reverse proxy terminates TLS and redirects plain HTTP |
| Base path | All application endpoints sit under an `/api` prefix |
| Format | JSON request and response bodies; UTF-8 throughout, which matters for Arabic content |
| Naming | Plural resource nouns, nested where ownership is real, for example a job card's line items |
| Methods | GET to read, POST to create, PATCH to modify, PUT to replace, DELETE to remove |
| Validation | Every request body is validated against a Zod schema at the boundary; failures return a structured error listing the offending fields |
| Tenancy | The tenant is resolved from the session. A client cannot select a tenant by parameter |
| Idempotency | Payment and clearance operations are safe to retry; other writes are not idempotent by default |

### Response envelope

Responses use a consistent envelope: a success indicator, a data payload that is null on failure, an error message that is null on success, and, for list endpoints, a metadata object carrying total, page, and limit.

### Errors

| Status | Meaning |
|---|---|
| 400 | Validation failure; the body lists the invalid fields |
| 401 | No valid session |
| 403 | Authenticated but the role lacks the permission, or the resource belongs to another tenant |
| 404 | Not found within the caller's tenant |
| 409 | State conflict, for example an invalid invoice status transition |
| 429 | Rate limit exceeded |
| 500 | Unhandled server error; the response carries no internal detail |

## Domain catalogue

| Domain | Covers |
|---|---|
| Authentication and platform | Sign-in, sessions, users, roles, invitations, tenant settings, branches, departments, audit log |
| Customers and vehicles | Customers, vehicles, ownership, inspections, history, VIN decoding, fleet records |
| Operations | Appointments, job cards, service templates, bay scheduling, technician assignment, quality control |
| Inventory and purchasing | Parts, stock, suppliers, purchase orders, reordering, the parts network, purchase agent workflows |
| Sales and finance | Estimates, invoices, payments, refunds, chart of accounts, journals, statements |
| Technicians and HR | Technician records, time clock, attendance, payroll, leave, performance, training |
| AI and IoT | Assistant and chat, predictions, diagnostics, telematics, sensor ingestion |
| Marketing and notifications | Campaigns, segments, email and messaging, notification preferences and delivery |
| Compliance, fleet, and miscellaneous | ZATCA operations, regulatory reports, fleet contracts, exports, utilities |

## Authentication and authorisation

Authentication is session-based using Passport.js with sessions persisted in PostgreSQL. A successful sign-in establishes a session cookie; subsequent requests carry it. Authorisation is checked per endpoint against the caller's role, drawn from the 24-role model, and then against tenant ownership of the target resource. Partner and machine access is provisioned separately rather than by sharing a user session.

## First-party integrations

| Integration | Purpose |
|---|---|
| ZATCA e-invoicing | Invoice validation, QR generation, and clearance submission for Phase 2 |
| Payment processing | Card and local payment capture, refunds, reconciliation |
| Messaging | SMS and WhatsApp Business for arrival, quote-ready, approval, completion, and pickup notifications |
| Email | Transactional and campaign email |
| Calendar and mail | Scheduling synchronisation for advisors and managers |
| AI provider | Model access behind an internal abstraction so providers can be swapped |
| Telematics and diagnostics | On-board diagnostics and vehicle data ingestion |

Credentials for every integration are supplied as environment variables and are referenced by name only in all documentation.

## Partner onboarding

1. Scope the integration against the domain catalogue and confirm which endpoints are needed.
2. Receive sandbox access and a scoped account rather than a shared administrator session.
3. Build against the modular endpoint documentation; treat the legacy route catalogue as reference only.
4. Pass an integration review covering error handling, retry behaviour, rate-limit compliance, and data minimisation.
5. Move to production credentials issued per partner and per environment.

## Rate limiting and quotas

Rate limits apply per session and per endpoint class, with stricter limits on authentication, messaging, and clearance operations. Partners exceeding a limit receive 429 and should back off exponentially rather than retry immediately.

## Open items

- Published OpenAPI documents per domain are the target; the current catalogue is documentation-first. `[to confirm]`
- Confirm the partner credential issuance process and whether token-based machine authentication is offered alongside sessions. `[to confirm]`
