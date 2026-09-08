# API Quickstart

| | |
|---|---|
| **Audience** | Engineers making their first calls against the platform |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_module_development_guide.md`, `../../../c/Utilities_Openapi/04_client_examples.md` |

## Summary

From zero to a working authenticated call, then the small number of facts that make the rest of the surface predictable. Full reference lives in the OpenAPI utilities folder; this is the ten-minute version.

## The five facts that explain the surface

1. **Everything is under an `/api` prefix**, served from the same origin as the client. There is no separate API host and no cross-origin setup.
2. **Authentication is a session**, not a bearer token. Sign in once, hold the cookie, send it back.
3. **The tenant comes from the session**, never from a parameter. You cannot ask for another tenant's data by changing a value.
4. **Every response uses the same envelope**: success flag, data, error, and for collections a metadata object with total, page, and limit.
5. **Every request body is validated against a schema** before any handler runs, so a 400 tells you exactly which fields failed.

## First call

Sign in, keeping the cookie:

```bash
curl -s -c cookies.txt \
  -X POST "$SALISAUTO_BASE_URL/api/auth/login" \
  -H 'Content-Type: application/json' \
  -d "{\"username\":\"$SALISAUTO_USERNAME\",\"password\":\"$SALISAUTO_PASSWORD\"}"
```

Then read something:

```bash
curl -s -b cookies.txt "$SALISAUTO_BASE_URL/api/customers?page=1&limit=25"
```

Both variables come from your own environment. Never inline a credential.

## Reading the envelope

```json
{
  "success": true,
  "data": [ ... ],
  "error": null,
  "meta": { "total": 348, "page": 1, "limit": 25 }
}
```

Read `success` rather than inferring from the status code, though the two always agree. Page until the accumulated count reaches `total`; do not guess how many pages there are.

## The nine domains

| Domain | You want it when |
|---|---|
| Authentication and platform | Signing in, users, roles, tenant settings, branches, audit |
| Customers and vehicles | Customer or vehicle data, history, inspections, VIN |
| Operations | Appointments, job cards, bays, assignment, quality control |
| Inventory and purchasing | Stock, suppliers, purchase orders, parts network |
| Sales and finance | Estimates, invoices, payments, accounting |
| Technicians and HR | Technicians, time clock, payroll, leave |
| AI and IoT | Assistant, predictions, telematics, sensors |
| Marketing and notifications | Campaigns, segments, messaging, preferences |
| Compliance, fleet, miscellaneous | E-invoicing operations, regulatory reports, exports |

The API exists in two forms: a legacy monolithic route file with roughly 1,100 routes, and a modular catalogue of about 483 endpoints across roughly 110 files. Build against the modular catalogue.

## Status codes you will actually hit

| Status | Meaning | Do |
|---|---|---|
| 400 | Validation failed | Show the per-field errors; do not retry unchanged |
| 401 | Session expired | Re-authenticate once, then retry |
| 403 | Role lacks permission | Do not retry |
| 404 | Not found in your tenant | Do not retry; cross-tenant records are deliberately indistinguishable from absent ones |
| 409 | State conflict | Re-read and reconcile. Common on invoice status transitions |
| 429 | Rate limited | Back off exponentially with jitter |

## Habits that keep a client healthy

- **Bound every historical query with a date range.** An unbounded query on a mature tenant is the most common cause of a slow response.
- **Handle 401 by re-authenticating once**, not by looping.
- **Re-read before retrying a create that timed out**, so you do not duplicate. Only payment and clearance operations are idempotent.
- **Tolerate unknown fields** in responses. Additive changes are not breaking.
- **Never hold a credential in code.** Environment variables, per environment.

## What not to do

| Anti-pattern | Why it fails |
|---|---|
| Fetching a full collection to filter in the client | Works on a demo tenant, fails on a real one with years of history |
| Retrying immediately on 429 | Turns a brief limit into a sustained one |
| Parsing meaning out of a 500 message | Server errors deliberately carry no internal detail |
| Assuming an endpoint is unpaginated | It may return few records today and many for a large tenant |
| Sharing an administrator session for an integration | Partners get scoped accounts, per environment |

## Open items

- Confirm the exact authentication and health paths against the running build before hard-coding `[to confirm]`.
- Confirm whether a server-to-server token flow exists alongside sessions `[to confirm]`.
