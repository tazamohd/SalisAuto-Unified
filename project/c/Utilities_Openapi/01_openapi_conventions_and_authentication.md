# OpenAPI Conventions and Authentication

| | |
|---|---|
| **Audience** | Engineers and integration partners calling the API |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_endpoint_catalogue_by_domain.md`, `03_errors_pagination_and_versioning.md`, `04_client_examples.md` |

## Summary

The conventions every SALIS AUTO endpoint follows, and how a client authenticates and is authorised. Read this once and the rest of the surface becomes predictable.

## Transport and base path

| Item | Value |
|---|---|
| Protocol | HTTPS only. Plain HTTP is redirected by the reverse proxy |
| Base path | Application endpoints sit under an `/api` prefix |
| Content type | `application/json` for request and response bodies |
| Encoding | UTF-8 throughout, which matters because customer names, vehicle notes, and invoice text are frequently Arabic |
| Dates | ISO 8601 in payloads. Hijri presentation is a display concern, not a transport one |
| Amounts | Decimal, in Saudi Riyal unless the tenant is configured otherwise |

## Resource naming

Plural nouns for collections, singular identified members beneath them, and nesting only where ownership is genuine.

| Pattern | Example shape |
|---|---|
| Collection | `/api/customers` |
| Member | `/api/customers/{id}` |
| Genuine child | `/api/job-cards/{id}/line-items` |
| Action that is not a resource | A verb sub-path on the member, used sparingly, for example submitting an invoice for clearance |

Nesting stops at one level. A part on a line item on a job card is reached through the line item, not through a three-level path.

## Methods

| Method | Use |
|---|---|
| GET | Read. Never changes state |
| POST | Create, and the few genuine actions that are not creations |
| PATCH | Partial modification, which is the normal update |
| PUT | Full replacement, used rarely |
| DELETE | Remove. Restricted by role on financial records, where cancellation is preferred |

## Request validation

Every request body is validated at the boundary against a schema before any handler logic runs. Validation failures return a structured body listing each offending field and why it failed, rather than a single opaque message. Clients should surface those field errors rather than a generic failure.

Because validation is schema-driven and shared between client and server where the shape is the same, a client built against the documented shape will not encounter surprise coercion.

## Response shape

Responses use a consistent envelope: a success indicator, a data payload that is null on failure, an error message that is null on success, and, for collections, a metadata object carrying total, page, and limit. Clients should read the envelope rather than inferring success from the status code alone, though the two always agree.

## Authentication

Authentication is session-based. A successful sign-in establishes a server-side session persisted in PostgreSQL, with a signed cookie carried on subsequent requests. Sessions survive application restarts because they are not held in process memory.

| Step | Behaviour |
|---|---|
| Sign in | Credentials exchanged for a session; the response carries the user and their role |
| Subsequent requests | Session cookie sent automatically by a browser client; a non-browser client must persist and resend it |
| Sign out | Server-side session invalidated, not just the cookie cleared |
| Expiry | Sessions expire; a client must handle a 401 by re-authenticating rather than retrying blindly |

Additional factors exist for mobile and kiosk contexts, including biometric and personal identification number setup.

Credentials are supplied to a deployment through environment variables. Documentation and examples name those variables and never carry their values.

## Authorisation

Two checks run on every request that reaches a handler:

1. **Role.** Does the caller's role, drawn from the 24-role model, hold the permission this endpoint requires?
2. **Tenancy.** Does the target record belong to the caller's tenant?

The tenant is resolved from the session. A client cannot select a tenant by parameter, header, or body field. This is enforced at the storage layer as well as the API layer, so a handler that forgets the check still cannot leak across tenants.

A caller who is authenticated but lacks the permission receives 403. A caller asking for a record in another tenant receives 404, not 403, because confirming existence would itself leak information.

## Machine and partner access

Partner integrations are provisioned with their own scoped accounts rather than by sharing an administrator session, and credentials are issued per partner and per environment. Sandbox access precedes production access.

## Open items

- Whether token-based machine authentication is offered alongside sessions for server-to-server integrations. `[to confirm]`
- Published machine-readable OpenAPI documents per domain are the target state; the current catalogue is documentation-first. `[to confirm]`
